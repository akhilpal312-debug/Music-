package dev.lelonio.square.ui.player

import android.graphics.RenderEffect
import android.graphics.Shader
import android.os.Build
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import dev.lelonio.square.data.LyricLine
import dev.lelonio.square.data.LyricWord
import dev.lelonio.square.data.Lyrics
import kotlin.math.abs

/**
 * MODE A — Verse.
 *
 * Apple Music-shaped lyric sheet: the active line stays bright, lines fade
 * and blur with their distance from it, and the highlight sweeps word by word
 * with a feathered edge. Held English words swell letter by letter; Hindi and
 * Bangla words are shaped whole and never split by grapheme.
 *
 * Timing comes only from the source: word timing when present, line timing
 * otherwise, and a readable still sheet when there is none.
 */
@Composable
fun VerseLyricsView(
    lyrics: Lyrics,
    positionMs: State<Long>,
    isPlaying: Boolean,
    modifier: Modifier = Modifier,
    showTranslation: Boolean = false,
    reducedMotion: Boolean = false,
    durationMs: Long = 0L,
    onSeek: (Long) -> Unit,
) {
    if (LyricsTiming.level(lyrics) == LyricsTimingLevel.NONE) {
        UntimedLyricsList(lyrics, showTranslation, modifier)
        return
    }

    val position = rememberLyricPosition(positionMs, isPlaying)
    val listState = remember(lyrics) { LazyListState() }
    val activeLine by remember(lyrics) {
        derivedStateOf { LyricsTiming.activeLine(lyrics.lines, position.value) }
    }
    val inactiveBlur = LocalLyricVisualSettings.current.inactiveBlur
    val blurScale = remember(inactiveBlur) { inactiveBlur / 6f }

    LaunchedEffect(activeLine) {
        if (activeLine < 0) return@LaunchedEffect
        val layout = listState.layoutInfo
        val viewport = layout.viewportSize.height
        if (viewport <= 0) return@LaunchedEffect
        val centre = viewport / 2
        val item = layout.visibleItemsInfo.firstOrNull { it.index == activeLine }
        if (item == null) {
            val target = -centre + 110
            if (reducedMotion) listState.scrollToItem(activeLine, target)
            else listState.animateScrollToItem(activeLine, target)
        } else {
            val delta = item.offset + item.size / 2 - centre
            if (abs(delta) > 4) {
                if (reducedMotion) listState.scrollBy(delta.toFloat())
                else listState.animateScrollBy(
                    value = delta.toFloat(),
                    animationSpec = spring(dampingRatio = 0.86f, stiffness = Spring.StiffnessLow),
                )
            }
        }
    }

    LazyColumn(
        state = listState,
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(vertical = 64.dp),
        modifier = modifier
            .fillMaxSize()
            .graphicsLayer { clip = false },
    ) {
        itemsIndexed(lyrics.lines) { index, line ->
            if (LyricsTiming.isGapLine(line.text)) {
                InterludeDotsItem(
                    isActive = index == activeLine,
                    onClick = { line.startTimeMs?.let(onSeek) },
                )
            } else {
                val active = index == activeLine
                val distance = if (activeLine < 0) 0 else abs(index - activeLine)
                VerseLineItem(
                    line = line,
                    endMs = LyricsTiming.lineEndMs(lyrics.lines, index, durationMs),
                    position = position,
                    active = active,
                    distance = distance,
                    showTranslation = showTranslation,
                    reducedMotion = reducedMotion,
                    blurScale = blurScale,
                    onSeek = onSeek,
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun VerseLineItem(
    line: LyricLine,
    endMs: Long,
    position: State<Long>,
    active: Boolean,
    distance: Int,
    showTranslation: Boolean,
    reducedMotion: Boolean,
    blurScale: Float,
    onSeek: (Long) -> Unit,
) {
    val targetAlpha = if (active) 1f else verseFalloff(distance)
    val targetBlur = if (active) 0f else verseFalloffBlur(distance) * blurScale
    val motion = if (reducedMotion) snap<Float>() else spring<Float>(dampingRatio = 1f, stiffness = Spring.StiffnessLow)
    val animatedAlpha by animateFloatAsState(targetAlpha, motion, label = "verseLineAlpha")
    val animatedBlur by animateFloatAsState(targetBlur, motion, label = "verseLineBlur")
    val animatedScale by animateFloatAsState(if (active) 1f else 0.975f, motion, label = "verseLineScale")

    val style = lyricTextStyle(
        sizeSp = if (active) 27f else 25f,
        weight = if (active) FontWeight.Bold else FontWeight.SemiBold,
        text = line.text,
    )
    val dim = Color.White.copy(alpha = 0.42f)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(enabled = line.startTimeMs != null) { line.startTimeMs?.let(onSeek) }
            .padding(horizontal = 24.dp, vertical = 9.dp)
            .overflowBounds(10.dp)
            .graphicsLayer {
                scaleX = animatedScale
                scaleY = animatedScale
                alpha = animatedAlpha
                transformOrigin = TransformOrigin(0f, 0.5f)
                clip = false
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && animatedBlur > 0.05f) {
                    renderEffect = RenderEffect
                        .createBlurEffect(animatedBlur, animatedBlur, Shader.TileMode.DECAL)
                        .asComposeRenderEffect()
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    renderEffect = null
                }
            },
    ) {
        Column(Modifier.fillMaxWidth()) {
            val pieces = remember(line) { LyricsTiming.wordPieces(line) }
            val wordsLocated = pieces.isNotEmpty() && pieces.all { it.range != null }
            if (active && wordsLocated) {
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.Start,
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    pieces.forEach { piece ->
                        VerseWordItem(
                            word = piece.word,
                            piece = piece.piece,
                            style = style,
                            position = position,
                            reducedMotion = reducedMotion,
                            onSeekWord = { onSeek(piece.word.startMs) },
                        )
                    }
                }
            } else if (active && line.startTimeMs != null) {
                VerseSweepLine(
                    text = line.text,
                    style = style,
                    startMs = line.startTimeMs,
                    endMs = endMs,
                    position = position,
                    reducedMotion = reducedMotion,
                )
            } else {
                Text(
                    text = line.text,
                    style = style,
                    color = dim,
                    softWrap = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            val translation = line.translation
            if (showTranslation && !translation.isNullOrBlank()) {
                Text(
                    text = translation,
                    style = lyricTextStyle(15f, FontWeight.Normal, translation),
                    color = Color.White.copy(alpha = if (active) 0.66f else 0.44f),
                    modifier = Modifier.padding(top = 3.dp),
                )
            }
        }
    }
}

/** Whole-line karaoke for line-timed sources: dim line with a soft bright sweep. */
@Composable
private fun VerseSweepLine(
    text: String,
    style: TextStyle,
    startMs: Long,
    endMs: Long,
    position: State<Long>,
    reducedMotion: Boolean,
) {
    val progress = remember { mutableFloatStateOf(0f) }
    LaunchedEffect(text, startMs, endMs) {
        while (true) {
            withFrameNanos {
                progress.floatValue = LyricsTiming.progressOf(startMs, endMs, position.value)
            }
        }
    }
    Box(Modifier.fillMaxWidth()) {
        Text(
            text = text,
            style = style,
            color = Color.White.copy(alpha = 0.42f),
            softWrap = true,
            modifier = Modifier.fillMaxWidth(),
        )
        if (progress.floatValue > 0f) {
            Text(
                text = text,
                style = style,
                color = Color.White,
                softWrap = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    .drawWithContent {
                        drawContent()
                        val p = progress.floatValue
                        val w = size.width
                        if (w > 0f && p < 0.999f) {
                            val edge = (p * w).coerceAtLeast(1f)
                            val feather = (w * 0.18f).coerceAtLeast(1f)
                            drawRect(
                                brush = Brush.horizontalGradient(
                                    colors = listOf(Color.Black, Color.Black, Color.Transparent),
                                    startX = edge - feather,
                                    endX = edge,
                                ),
                                blendMode = BlendMode.DstIn,
                            )
                        }
                    },
            )
        }
    }
}

@Composable
private fun VerseWordItem(
    word: LyricWord,
    piece: String,
    style: TextStyle,
    position: State<Long>,
    reducedMotion: Boolean,
    onSeekWord: () -> Unit,
) {
    val text = remember(piece) { piece.trimEnd() }
    val trailing = remember(piece) { piece.substring(text.length) }
    val letterGroup = remember(word, text) {
        text.isNotEmpty() &&
            LyricsText.isSimpleScript(text) &&
            LyricsText.graphemes(text).size > 1 &&
            word.endMs - word.startMs >= 1_000L
    }
    val jumpPadding = 12.dp

    if (letterGroup) {
        Row(
            modifier = Modifier
                .wrapContentWidth()
                .pointerInput(word) { detectTapGestures { onSeekWord() } },
        ) {
            VerseLetterGroup(
                word = word,
                text = text,
                style = style,
                position = position,
                reducedMotion = reducedMotion,
                jumpPadding = jumpPadding,
            )
            if (trailing.isNotEmpty()) {
                Text(text = trailing, style = style, color = Color.Transparent, softWrap = false)
            }
        }
    } else {
        VersePlainWord(
            word = word,
            text = text,
            trailing = trailing,
            style = style,
            position = position,
            reducedMotion = reducedMotion,
            jumpPadding = jumpPadding,
            onSeekWord = onSeekWord,
        )
    }
}

@Composable
private fun VersePlainWord(
    word: LyricWord,
    text: String,
    trailing: String,
    style: TextStyle,
    position: State<Long>,
    reducedMotion: Boolean,
    jumpPadding: androidx.compose.ui.unit.Dp,
    onSeekWord: () -> Unit,
) {
    val progress = remember(word) { mutableFloatStateOf(0f) }
    val scale = remember(word) { mutableFloatStateOf(1f) }
    val lift = remember(word) { mutableFloatStateOf(0f) }
    val glow = remember(word) { mutableFloatStateOf(0f) }
    val fontPx = with(LocalDensity.current) { style.fontSize.toPx() }

    LaunchedEffect(word, reducedMotion) {
        if (reducedMotion) {
            while (true) {
                withFrameNanos {
                    val now = position.value
                    progress.floatValue = LyricsTiming.wordProgress(word, now)
                    scale.floatValue = 1f
                    lift.floatValue = 0f
                    glow.floatValue = 0f
                }
            }
        } else {
            val scaleSpring = LyricSpring(VerseWordScale.at(0f), 0.88f, 0.64f)
            val liftSpring = LyricSpring(VerseWordLift.at(0f), 1.45f, 0.4f)
            val glowSpring = LyricSpring(VerseGlowSpline.at(0f), 1.18f, 0.56f)
            var last = 0L
            while (true) {
                withFrameNanos { nanos ->
                    val first = last == 0L
                    val dt = if (first) 0f else ((nanos - last) / 1_000_000_000f).coerceAtMost(0.05f)
                    last = nanos
                    val now = position.value
                    val phase = when {
                        now < word.startMs -> 0
                        now >= word.endMs -> 2
                        else -> 1
                    }
                    val at = when (phase) {
                        0 -> 0f
                        2 -> 1f
                        else -> LyricsTiming.wordProgress(word, now)
                    }
                    scaleSpring.setGoal(VerseWordScale.at(at), first)
                    liftSpring.setGoal(VerseWordLift.at(at), first)
                    glowSpring.setGoal(VerseGlowSpline.at(at), first)
                    scale.floatValue = scaleSpring.step(dt)
                    lift.floatValue = liftSpring.step(dt)
                    glow.floatValue = glowSpring.step(dt)
                    progress.floatValue = when (phase) {
                        0 -> 0f
                        2 -> 1f
                        else -> at
                    }
                }
            }
        }
    }

    Box(
        modifier = Modifier
            .overflowBounds(jumpPadding)
            .pointerInput(word) { detectTapGestures { onSeekWord() } }
            .graphicsLayer {
                scaleX = scale.floatValue
                scaleY = scale.floatValue
                translationY = lift.floatValue * fontPx
                transformOrigin = TransformOrigin(0f, 0.5f)
                clip = false
            }
            .padding(jumpPadding),
        contentAlignment = Alignment.CenterStart,
    ) {
        if (glow.floatValue > 0.01f) {
            Text(
                text = text,
                style = style.copy(
                    shadow = Shadow(
                        color = Color.White.copy(alpha = 0.5f * glow.floatValue.coerceIn(0f, 1f)),
                        offset = Offset.Zero,
                        blurRadius = 10f + 12f * glow.floatValue,
                    ),
                ),
                color = Color.Transparent,
                softWrap = false,
                modifier = Modifier.graphicsLayer { alpha = glow.floatValue.coerceIn(0f, 1f) },
            )
        }
        Text(text = text, style = style, color = Color.White.copy(alpha = 0.42f), softWrap = false)
        if (progress.floatValue > 0f) {
            Text(
                text = text,
                style = style,
                color = Color.White,
                softWrap = false,
                modifier = Modifier
                    .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    .drawWithContent {
                        drawContent()
                        val p = progress.floatValue
                        val w = size.width
                        if (w > 0f && p < 0.999f) {
                            val edge = (p * w).coerceAtLeast(1f)
                            val feather = (w * KARAOKE_FEATHER).coerceAtLeast(1f)
                            drawRect(
                                brush = Brush.horizontalGradient(
                                    colors = listOf(Color.Black, Color.Black, Color.Transparent),
                                    startX = edge - feather,
                                    endX = edge,
                                ),
                                blendMode = BlendMode.DstIn,
                            )
                        }
                    },
            )
        }
    }
    if (trailing.isNotEmpty()) {
        Text(text = trailing, style = style, color = Color.Transparent, softWrap = false)
    }
}

/**
 * Letter-by-letter swelling for a long held word in a simple script.
 * Every item is a full grapheme cluster, never a bare combining mark.
 */
@Composable
private fun VerseLetterGroup(
    word: LyricWord,
    text: String,
    style: TextStyle,
    position: State<Long>,
    reducedMotion: Boolean,
    jumpPadding: androidx.compose.ui.unit.Dp,
) {
    val timings = remember(word, text) { graphemeTimings(word, text) }
    val scales = remember(timings) { List(timings.size) { mutableFloatStateOf(1f) } }
    val lifts = remember(timings) { List(timings.size) { mutableFloatStateOf(0f) } }
    val glows = remember(timings) { List(timings.size) { mutableFloatStateOf(0f) } }
    val progress = remember(timings) { List(timings.size) { mutableFloatStateOf(0f) } }
    val wordScale = remember(word) { mutableFloatStateOf(1f) }
    val wordLift = remember(word) { mutableFloatStateOf(0f) }
    val fontPx = with(LocalDensity.current) { style.fontSize.toPx() }

    LaunchedEffect(timings, reducedMotion) {
        while (true) {
            withFrameNanos {
                val now = position.value
                val wordPhase = when {
                    now < word.startMs -> 0
                    now >= word.endMs -> 2
                    else -> 1
                }
                val wordAt = when (wordPhase) {
                    0 -> 0f
                    2 -> 1f
                    else -> LyricsTiming.wordProgress(word, now)
                }
                wordScale.floatValue = if (reducedMotion) 1f else VerseWordScale.at(wordAt)
                wordLift.floatValue = if (reducedMotion) 0f else VerseWordLift.at(wordAt)

                var activeIndex = -1
                var activePct = 0f
                if (wordPhase == 1) {
                    for (i in timings.indices) {
                        val t = timings[i]
                        if (!t.isWhitespace && now >= t.startMs && now < t.endMs) {
                            activeIndex = i
                            activePct = LyricsTiming.progressOf(t.startMs, t.endMs, now)
                            break
                        }
                    }
                }
                val restScale = VerseLetterScale.at(0f)
                val restLift = VerseLetterLift.at(0f)
                for (i in timings.indices) {
                    val t = timings[i]
                    if (t.isWhitespace) continue
                    var s = restScale
                    var l = restLift
                    var g = 0f
                    var p = 0f
                    when (wordPhase) {
                        0 -> Unit
                        2 -> {
                            s = 1f
                            l = 0f
                            g = 0.22f
                            p = 1f
                        }
                        else -> {
                            val phase = when {
                                now < t.startMs -> 0
                                now >= t.endMs -> 2
                                else -> 1
                            }
                            if (phase == 2) {
                                s = 1f
                                l = 0f
                                g = 0.22f
                                p = 1f
                            } else if (activeIndex >= 0) {
                                val d = abs(i - activeIndex).toFloat()
                                val falloff = 1f / (1f + d * d * d)
                                s = restScale + (VerseLetterScale.at(activePct) - restScale) * falloff
                                l = restLift + (VerseLetterLift.at(activePct) - restLift) * falloff
                                g = (VerseGlowSpline.at(activePct) * falloff).coerceIn(0f, 1f)
                                if (phase == 1) p = activePct
                            }
                            if (reducedMotion) {
                                s = 1f
                                l = 0f
                                g = 0f
                                p = if (phase == 2) 1f else if (phase == 1 && i == activeIndex) activePct else 0f
                            }
                        }
                    }
                    scales[i].floatValue = s
                    lifts[i].floatValue = l
                    glows[i].floatValue = g
                    progress[i].floatValue = p
                }
            }
        }
    }

    Row(
        modifier = Modifier
            .wrapContentWidth()
            .overflowBounds(jumpPadding)
            .graphicsLayer {
                scaleX = wordScale.floatValue
                scaleY = wordScale.floatValue
                translationY = wordLift.floatValue * fontPx
                transformOrigin = TransformOrigin(0f, 0.5f)
                clip = false
            }
            .padding(jumpPadding),
    ) {
        timings.forEachIndexed { index, timing ->
            if (timing.isWhitespace) {
                Text(text = timing.text, style = style, color = Color.Transparent, softWrap = false)
            } else {
                Box(
                    modifier = Modifier
                        .wrapContentWidth()
                        .graphicsLayer {
                            scaleX = scales[index].floatValue
                            scaleY = scales[index].floatValue
                            translationY = lifts[index].floatValue * fontPx
                            transformOrigin = TransformOrigin(0.5f, 0.85f)
                            clip = false
                        },
                ) {
                    if (glows[index].floatValue > 0.01f) {
                        Text(
                            text = timing.text,
                            style = style.copy(
                                shadow = Shadow(
                                    color = Color.White.copy(alpha = 0.6f * glows[index].floatValue),
                                    offset = Offset.Zero,
                                    blurRadius = 8f + 14f * glows[index].floatValue,
                                ),
                            ),
                            color = Color.Transparent,
                            softWrap = false,
                        )
                    }
                    Text(
                        text = timing.text,
                        style = style,
                        color = Color.White.copy(alpha = 0.42f),
                        softWrap = false,
                    )
                    if (progress[index].floatValue > 0f) {
                        Text(
                            text = timing.text,
                            style = style,
                            color = Color.White,
                            softWrap = false,
                            modifier = Modifier
                                .graphicsLayer {
                                    compositingStrategy = CompositingStrategy.Offscreen
                                    if (glows[index].floatValue > 0.01f) {
                                        alpha = 1f
                                    }
                                }
                                .drawWithContent {
                                    drawContent()
                                    val p = progress[index].floatValue
                                    val w = size.width
                                    if (w > 0f && p < 0.999f) {
                                        val edge = (p * w).coerceAtLeast(1f)
                                        val feather = (w * KARAOKE_FEATHER).coerceAtLeast(1f)
                                        drawRect(
                                            brush = Brush.horizontalGradient(
                                                colors = listOf(Color.Black, Color.Black, Color.Transparent),
                                                startX = edge - feather,
                                                endX = edge,
                                            ),
                                            blendMode = BlendMode.DstIn,
                                        )
                                    }
                                },
                        )
                    }
                }
            }
        }
    }
}

/** Readable still sheet for unsynced lyrics; no fake timing is added. */
@Composable
fun UntimedLyricsList(
    lyrics: Lyrics,
    showTranslation: Boolean,
    modifier: Modifier = Modifier,
) {
    val listState = remember(lyrics) { LazyListState() }
    LazyColumn(
        state = listState,
        contentPadding = PaddingValues(horizontal = 26.dp, vertical = 64.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = modifier.fillMaxSize(),
    ) {
        itemsIndexed(lyrics.lines) { _, line ->
            if (LyricsTiming.isGapLine(line.text)) {
                if (line.text.isNotBlank()) {
                    Text(
                        text = "♪",
                        style = lyricTextStyle(20f, FontWeight.SemiBold, "♪"),
                        color = Color.White.copy(alpha = 0.45f),
                    )
                }
            } else {
                Column(Modifier.fillMaxWidth()) {
                    Text(
                        text = line.text,
                        style = lyricTextStyle(24f, FontWeight.SemiBold, line.text),
                        color = Color.White.copy(alpha = 0.88f),
                    )
                    val translation = line.translation
                    if (showTranslation && !translation.isNullOrBlank()) {
                        Text(
                            text = translation,
                            style = lyricTextStyle(15f, FontWeight.Normal, translation),
                            color = Color.White.copy(alpha = 0.55f),
                            modifier = Modifier.padding(top = 4.dp),
                        )
                    }
                }
            }
        }
    }
}

private val VerseWordScale = NaturalCubicSpline(floatArrayOf(0f, 0.7f, 1f), floatArrayOf(0.95f, 1.0505f, 1f))
private val VerseWordLift = NaturalCubicSpline(floatArrayOf(0f, 0.9f, 1f), floatArrayOf(0.012f, -1f / 60f, 0f))
private val VerseLetterScale = NaturalCubicSpline(floatArrayOf(0f, 0.7f, 1f), floatArrayOf(0.95f, 1.175f, 1f))
private val VerseLetterLift = NaturalCubicSpline(floatArrayOf(0f, 0.9f, 1f), floatArrayOf(0.012f, -1f / 32f, 0f))
private val VerseGlowSpline = NaturalCubicSpline(floatArrayOf(0f, 0.15f, 0.6f, 1f), floatArrayOf(0f, 1f, 1f, 0f))
