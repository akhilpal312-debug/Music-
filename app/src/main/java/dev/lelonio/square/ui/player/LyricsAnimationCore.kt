package dev.lelonio.square.ui.player

import android.content.Context
import android.database.ContentObserver
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.compose.animation.core.snap
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import dev.lelonio.square.data.LyricLine
import dev.lelonio.square.data.LyricWord
import dev.lelonio.square.data.Lyrics
import java.text.BreakIterator
import java.util.Locale
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.sin

/**
 * Shared pieces of the upgraded lyrics experience.
 *
 * Everything here is deliberately small and side-effect free so it can be
 * checked on the JVM: grapheme clustering, timing conversion, the verse
 * falloff tables and the closed-form springs used by the canvas views.
 */
internal object LyricsText {

    /**
     * Splits [text] into user-perceived characters (grapheme clusters).
     *
     * Devanagari and Bengali vowel signs, viramas, conjuncts and nukhtas all
     * stay attached to the consonant they belong to. A lyric animation must
     * never hand a combining mark to the text engine as its own character:
     * that is what used to draw broken Hindi and Bangla glyphs.
     */
    fun graphemes(text: String): List<String> {
        if (text.isEmpty()) return emptyList()
        val iterator = BreakIterator.getCharacterInstance(Locale.ROOT)
        iterator.setText(text)
        val out = ArrayList<String>(text.length)
        var start = iterator.first()
        var end = iterator.next()
        while (end != BreakIterator.DONE) {
            out += text.substring(start, end)
            start = end
            end = iterator.next()
        }
        return out
    }

    /**
     * Whether a word can safely be drawn one grapheme at a time.
     *
     * Only Latin/common text without combining marks qualifies. For every
     * other script (Hindi, Bangla, Arabic, ...) the whole word is shaped once
     * by the text engine and only its scale, lift, glow and gradient sweep
     * are animated.
     */
    fun isSimpleScript(text: String): Boolean {
        if (text.isEmpty()) return false
        var i = 0
        while (i < text.length) {
            val cp = text.codePointAt(i)
            val type = Character.getType(cp)
            if (type in Character.NON_SPACING_MARK..Character.ENCLOSING_MARK) return false
            val script = Character.UnicodeScript.of(cp)
            if (script != Character.UnicodeScript.LATIN && script != Character.UnicodeScript.COMMON) return false
            i += Character.charCount(cp)
        }
        return true
    }

    /** True when the text uses any Indic script, Devanagari and Bengali included. */
    fun hasIndicScript(text: String): Boolean {
        var i = 0
        while (i < text.length) {
            val cp = text.codePointAt(i)
            if (cp in 0x0900..0x0DFF) return true
            i += Character.charCount(cp)
        }
        return false
    }
}

/** Which timing the source actually supplied. Nothing is ever guessed here. */
enum class LyricsTimingLevel { WORD, LINE, NONE }

internal object LyricsTiming {

    /** Word-by-word when the source timed words, line-by-line when it timed lines. */
    fun level(lyrics: Lyrics): LyricsTimingLevel = when {
        !lyrics.synced -> LyricsTimingLevel.NONE
        lyrics.lines.any { it.words.isNotEmpty() } -> LyricsTimingLevel.WORD
        lyrics.lines.any { it.startTimeMs != null } -> LyricsTimingLevel.LINE
        else -> LyricsTimingLevel.NONE
    }

    fun hasTimeline(lyrics: Lyrics): Boolean = lyrics.synced && lyrics.lines.any { it.startTimeMs != null }

    fun isGapLine(text: String): Boolean {
        val trimmed = text.trim()
        return trimmed.isEmpty() || trimmed == "♪" || trimmed.all { it == '♪' || it == ' ' }
    }

    /**
     * When a line stops.
     *
     * The last timed word is the truth when the source has word timing. A
     * line-timed sheet runs until the next line starts, or to the song's end
     * for the last line. Nothing is invented beyond those bounds.
     */
    fun lineEndMs(lines: List<LyricLine>, index: Int, durationMs: Long = 0L): Long {
        val line = lines.getOrNull(index) ?: return 0L
        val start = line.startTimeMs ?: return 0L
        val lastWordEnd = line.words.maxOfOrNull { it.endMs }?.takeIf { it > start }
        val nextStart = lines.drop(index + 1)
            .firstOrNull { (it.startTimeMs ?: Long.MIN_VALUE) > start }
            ?.startTimeMs
        if (lastWordEnd != null) {
            return if (nextStart != null) lastWordEnd.coerceAtMost(nextStart).coerceAtLeast(start + 200L)
            else lastWordEnd.coerceAtLeast(start + 200L)
        }
        if (nextStart != null) return nextStart.coerceAtLeast(start + 200L)
        val songEnd = if (durationMs > start) durationMs.coerceAtMost(start + 8_000L) else 0L
        return (if (songEnd > start) songEnd else start + 6_000L).coerceAtLeast(start + 600L)
    }

    fun progressOf(startMs: Long, endMs: Long, positionMs: Long): Float {
        if (positionMs <= startMs) return 0f
        if (positionMs >= endMs) return 1f
        return ((positionMs - startMs).toFloat() / (endMs - startMs).coerceAtLeast(1L).toFloat())
            .coerceIn(0f, 1f)
    }

    fun wordProgress(word: LyricWord, positionMs: Long): Float =
        progressOf(word.startMs, word.endMs, positionMs)

    fun lineProgress(line: LyricLine, endMs: Long, positionMs: Long): Float {
        val start = line.startTimeMs ?: return 0f
        return progressOf(start, endMs, positionMs)
    }

    /** Last line that has started; -1 before the first timed line. */
    fun activeLine(lines: List<LyricLine>, positionMs: Long): Int =
        lines.indexOfLast { (it.startTimeMs ?: Long.MAX_VALUE) <= positionMs }

    /** Where each timed word sits inside the line's own text, in order. */
    fun wordRanges(line: LyricLine): List<IntRange?> {
        var cursor = 0
        return line.words.map { word ->
            val needle = word.text
            if (needle.isEmpty()) {
                null
            } else {
                val at = line.text.indexOf(needle, cursor)
                if (at < 0) null else {
                    cursor = at + needle.length
                    at until cursor
                }
            }
        }
    }

    /** All timed words of a line, with their ranges, in one piece. */
    internal data class WordPiece(val word: LyricWord, val piece: String, val range: IntRange?)

    fun wordPieces(line: LyricLine): List<WordPiece> {
        val ranges = wordRanges(line)
        var cursor = 0
        return line.words.mapIndexed { index, word ->
            val range = ranges.getOrNull(index)
            val start = range?.first ?: cursor.coerceAtMost(line.text.length)
            var stop = (range?.last ?: (start + word.text.length - 1)).plus(1).coerceIn(start, line.text.length)
            while (stop < line.text.length && line.text[stop].isWhitespace()) stop++
            val piece = if (start in 0..line.text.length) {
                line.text.substring(start, stop.coerceAtLeast(start))
            } else {
                word.text + " "
            }
            cursor = stop.coerceAtLeast(cursor)
            WordPiece(word, piece, range)
        }
    }
}

/** One timed grapheme cluster inside a source-timed word. */
data class GraphemeTiming(
    val text: String,
    val startMs: Long,
    val endMs: Long,
    val isWhitespace: Boolean,
)

/**
 * Splits a source-timed word into grapheme clusters for letter animation.
 *
 * The word's own start/end remain the only timestamps; the clusters share
 * that span for the visual swell and are never exposed as lyric timing.
 * Callers use this only for simple scripts (see [LyricsText.isSimpleScript]).
 */
fun graphemeTimings(word: LyricWord, text: String): List<GraphemeTiming> {
    val clusters = LyricsText.graphemes(text)
    if (clusters.isEmpty()) return emptyList()
    val visible = clusters.count { !it.isBlank() }
    if (visible == 0) {
        return clusters.map { GraphemeTiming(it, word.startMs, word.endMs, true) }
    }
    val duration = (word.endMs - word.startMs).coerceAtLeast(1L)
    var index = 0
    return clusters.map { cluster ->
        if (cluster.isBlank()) {
            val at = word.startMs + (duration * index) / visible
            GraphemeTiming(cluster, at.coerceAtMost(word.endMs), at.coerceAtMost(word.endMs), true)
        } else {
            val start = word.startMs + (duration * index) / visible
            val end = word.startMs + (duration * (index + 1)) / visible
            index++
            GraphemeTiming(cluster, start, end.coerceAtLeast(start), false)
        }
    }
}

/** Verse distance falloff from the technical reference. */
internal val VerseFalloff = floatArrayOf(1f, 0.74f, 0.60f, 0.48f, 0.40f, 0.34f)
internal val VerseFalloffBlur = floatArrayOf(0f, 1f, 1f, 1.7f, 2.4f)

fun verseFalloff(distance: Int): Float = VerseFalloff[distance.coerceIn(0, VerseFalloff.lastIndex)]

fun verseFalloffBlur(distance: Int): Float = VerseFalloffBlur[distance.coerceIn(0, VerseFalloffBlur.lastIndex)]

/**
 * Closed-form underdamped spring step used for word/star pops.
 *
 * 0 at the start, reaches 1 at [durationMs] and overshoots slightly on the
 * way, which is the small bounce in the reference animation.
 */
fun springProgress(elapsedMs: Long, durationMs: Long): Float {
    if (elapsedMs <= 0L) return 0f
    if (durationMs <= 0L) return 1f
    if (elapsedMs >= durationMs) return 1f
    val t = elapsedMs.toFloat() / durationMs.toFloat()
    val decay = exp(-6f * t)
    val wave = cos(7f * t) + 0.857f * sin(7f * t)
    return (1f - decay * wave).coerceAtLeast(0f)
}

/** Smooth 0..1 curve used by the flowing wave and soft UI transitions. */
fun smoothStep(value: Float): Float {
    val t = value.coerceIn(0f, 1f)
    return t * t * (3f - 2f * t)
}

/** The song's own direction, already worked out in LyricsStage; kept near the views. */
internal fun glyphSafe(word: String): Boolean = LyricsText.isSimpleScript(word)

/**
 * Text style for lyric lines.
 *
 * Hindi and Bangla get the platform sans face (Noto Devanagari / Noto Bengali
 * on Android) with extra line height, so matras and conjuncts are neither
 * drawn with the wrong glyph nor clipped by the line box.
 */
fun lyricTextStyleFrom(base: TextStyle, sizeSp: Float, weight: FontWeight, text: String): TextStyle {
    val indic = LyricsText.hasIndicScript(text)
    return base.copy(
        fontWeight = weight,
        fontSize = sizeSp.sp,
        lineHeight = (sizeSp * if (indic) 1.62f else 1.3f).sp,
        fontFamily = if (indic) FontFamily.SansSerif else null,
        letterSpacing = 0.sp,
    )
}

@Composable
fun lyricTextStyle(sizeSp: Float, weight: FontWeight, text: String): TextStyle =
    lyricTextStyleFrom(MaterialTheme.typography.headlineSmall, sizeSp, weight, text)

/** Frame-smooth playback position between the player's own reports. */
@Composable
fun rememberLyricPosition(source: State<Long>, isPlaying: Boolean): State<Long> {
    val smoothed = remember { mutableLongStateOf(source.value) }
    val reported = source.value

    LaunchedEffect(reported, isPlaying) {
        smoothed.longValue = reported
        if (!isPlaying) return@LaunchedEffect
        val startedAt = withFrameMillis { it }
        while (true) {
            withFrameMillis { frame ->
                smoothed.longValue = reported + (frame - startedAt)
            }
        }
    }
    return smoothed
}

/** Animations snap instead of moving when the system asks to remove animations. */
@Composable
fun rememberReducedMotion(): Boolean {
    val context = LocalContext.current
    var reduced by remember { mutableStateOf(readReducedMotion(context)) }
    DisposableEffect(context) {
        val resolver = context.contentResolver
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) {
                reduced = readReducedMotion(context)
            }
        }
        runCatching {
            resolver.registerContentObserver(
                Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE),
                false,
                observer,
            )
        }
        onDispose { runCatching { resolver.unregisterContentObserver(observer) } }
    }
    return reduced
}

fun readReducedMotion(context: Context): Boolean {
    val scale = runCatching {
        Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f)
    }.getOrDefault(1f)
    return scale == 0f
}

/** Duration-independent helper for the reduced-motion branch. */
internal fun <T> androidx.compose.animation.core.AnimationSpec<T>.respectingMotion(reduced: Boolean) =
    if (reduced) snap() else this

/** Percent of a word's width that the karaoke edge feathers over. */
internal const val KARAOKE_FEATHER = 0.42f

internal fun absDistance(a: Int, b: Int): Int = abs(a - b)
