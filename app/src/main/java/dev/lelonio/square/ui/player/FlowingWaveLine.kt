package dev.lelonio.square.ui.player

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalDensity
import dev.lelonio.square.data.Lyrics
import dev.lelonio.square.data.PreferencesStore.LyricsWave
import dev.lelonio.square.playback.AudioEnergy
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.sin

/**
 * How strongly the lyric section at [positionMs] is being sung, in 0..1.
 *
 * Derived only from lyric timing: the wave lifts while a line is on screen
 * and settles through instrumental gaps. No audio claim is made here.
 */
fun waveEnvelope(lyrics: Lyrics?, positionMs: Long, durationMs: Long = 0L): Float {
    if (lyrics == null || !LyricsTiming.hasTimeline(lyrics)) return 0.45f
    val lines = lyrics.lines
    val index = LyricsTiming.activeLine(lines, positionMs)
    if (index < 0) return 0.35f
    val line = lines[index]
    val start = line.startTimeMs ?: return 0.35f
    if (LyricsTiming.isGapLine(line.text)) return 0.25f
    val end = LyricsTiming.lineEndMs(lines, index, durationMs)
    val sinceStart = positionMs - start
    val untilEnd = end - positionMs
    val fadeIn = smoothStep(sinceStart / 450f)
    val fadeOut = smoothStep(untilEnd / 650f)
    return (0.35f + 0.65f * min(fadeIn, fadeOut)).coerceIn(0f, 1f)
}

/**
 * Playback-only motion used when no live audio data reaches the UI.
 * This is timing, not audio analysis, and callers must not call it vocal detection.
 */
fun playbackPulse(lyrics: Lyrics?, positionMs: Long, durationMs: Long = 0L): Float =
    waveEnvelope(lyrics, positionMs, durationMs) * 0.5f

/**
 * Pure sample of the flowing ribbon. [t] is 0..1 across the width, [phase]
 * advances with time (or playback), and [ribbon] separates the faint layers.
 */
fun flowingWaveY(t: Float, amplitude: Float, phase: Float, ribbon: Int): Float {
    val r = ribbon.toFloat()
    return amplitude * (
        sin(t * 6.2831855f * 1.25f - phase + r * 1.7f) * 0.55f +
            sin(t * 6.2831855f * 2.10f + phase * 0.6f + r * 2.4f) * 0.25f +
            sin(t * 6.2831855f * 0.55f - phase * 0.35f + r) * 0.20f
        )
}

private fun buildFlowPath(
    path: Path,
    width: Float,
    baseline: Float,
    amplitude: Float,
    phase: Float,
    ribbon: Int,
    samples: Int = 64,
) {
    path.reset()
    if (width <= 0f) return
    path.moveTo(0f, baseline + flowingWaveY(0f, amplitude, phase, ribbon))
    for (i in 1..samples) {
        val t = i.toFloat() / samples
        path.lineTo(t * width, baseline + flowingWaveY(t, amplitude, phase, ribbon))
    }
}

/**
 * The flowing wave line behind the lyrics.
 *
 * Three honest behaviours:
 *  - AMBIENT: a slow flowing ribbon of light, no audio needed.
 *  - VOCAL_REACTIVE: moves with real RMS energy read from Comfort's own PCM
 *    when that data is fresh; otherwise it falls back to playback motion and
 *    never pretends that vocal detection happened.
 *  - PLAYBACK: phase follows the playback timeline, lifting inside sung lines
 *    and settling through gaps.
 *
 * Kept soft and dim so the words stay the brightest thing on screen.
 */
@Composable
fun LyricsWaveLayer(
    mode: LyricsWave,
    lyrics: Lyrics?,
    positionMs: State<Long>,
    isPlaying: Boolean,
    reducedMotion: Boolean,
    modifier: Modifier = Modifier,
    durationMs: Long = 0L,
) {
    if (mode == LyricsWave.OFF) return
    val density = LocalDensity.current
    val smoothPosition = rememberLyricPosition(positionMs, isPlaying)
    val clock = remember { mutableFloatStateOf(0f) }
    val energy = remember { mutableFloatStateOf(0f) }
    val audioFresh = remember { mutableStateOf(false) }
    val needsClock = !reducedMotion && (mode == LyricsWave.AMBIENT || mode == LyricsWave.VOCAL_REACTIVE)

    LaunchedEffect(mode, needsClock) {
        if (!needsClock) return@LaunchedEffect
        var last = 0L
        while (true) {
            withFrameNanos { nanos ->
                val first = last == 0L
                val dt = if (first) 0f else ((nanos - last) / 1_000_000_000f).coerceAtMost(0.05f)
                last = nanos
                if (mode == LyricsWave.AMBIENT) {
                    clock.floatValue += dt * 0.55f
                } else {
                    val fresh = AudioEnergy.available()
                    audioFresh.value = fresh
                    val target = if (fresh) AudioEnergy.level() else 0f
                    energy.floatValue += (target - energy.floatValue) * (1f - exp(-dt * 8f))
                    clock.floatValue += dt * (0.65f + if (fresh) energy.floatValue * 1.5f else 0f)
                }
            }
        }
    }

    val path = remember { Path() }
    Canvas(modifier.fillMaxSize()) {
        val reduced = reducedMotion
        val now = if (reduced) 0L else smoothPosition.value
        val envelope = if (reduced) 0.55f else waveEnvelope(lyrics, now, durationMs)
        val fresh = mode == LyricsWave.VOCAL_REACTIVE && audioFresh.value && AudioEnergy.available()
        val liveEnergy = when (mode) {
            LyricsWave.VOCAL_REACTIVE -> if (fresh) energy.floatValue else playbackPulse(lyrics, now, durationMs)
            else -> 0f
        }
        val phase = when {
            reduced -> 0.6f
            mode == LyricsWave.AMBIENT -> clock.floatValue
            mode == LyricsWave.PLAYBACK -> (now / 1000f) * 1.1f
            else -> if (fresh) clock.floatValue else (now / 1000f) * 1.05f
        }
        val baseAmplitude = (if (reduced) 8f else 12f) * density.density * (0.72f + 0.28f * envelope) +
            liveEnergy * 13f * density.density
        val lead = if (mode == LyricsWave.VOCAL_REACTIVE) {
            0.62f + 0.5f * liveEnergy
        } else {
            0.72f + 0.28f * envelope
        }
        val baselines = floatArrayOf(0.34f, 0.56f, 0.78f)
        for (ribbon in 0 until 3) {
            val baseline = size.height * baselines[ribbon]
            val amplitude = baseAmplitude * (1f - ribbon * 0.16f)
            buildFlowPath(path, size.width, baseline, amplitude, phase, ribbon)
            val coreAlpha = if (ribbon == 0) 0.30f * lead else if (ribbon == 1) 0.13f else 0.10f
            drawPath(
                path = path,
                color = Color.White.copy(alpha = (coreAlpha * 0.20f).coerceIn(0f, 0.5f)),
                style = Stroke(width = 11f * density.density, cap = StrokeCap.Round, join = StrokeJoin.Round),
            )
            drawPath(
                path = path,
                color = Color.White.copy(alpha = (coreAlpha * 0.50f).coerceIn(0f, 0.5f)),
                style = Stroke(width = 4f * density.density, cap = StrokeCap.Round, join = StrokeJoin.Round),
            )
            drawPath(
                path = path,
                color = Color.White.copy(alpha = coreAlpha.coerceIn(0f, 0.55f)),
                style = Stroke(width = 1.4f * density.density, cap = StrokeCap.Round, join = StrokeJoin.Round),
            )
        }
    }
}
