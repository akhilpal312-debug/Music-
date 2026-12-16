package dev.lelonio.square.ui.player

import android.graphics.Path
import android.graphics.PathMeasure
import android.graphics.RectF
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import dev.lelonio.square.data.Lyrics
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.sin

/** One timed stretch of the continuous line: a lyric line, or instrumental line art. */
data class ContinuousSegment(
    val lineIndex: Int,
    val text: String,
    val translation: String?,
    val startMs: Long,
    val endMs: Long,
    val instrumental: Boolean,
)

/**
 * Turns the whole song into one ordered composition of timed segments.
 *
 * Lyric lines keep their own timing. Gaps of more than a moment, the intro
 * and the outro become instrumental segments so the line keeps drawing when
 * nobody is singing. Nothing is timed that the source did not time.
 */
fun buildContinuousSegments(lyrics: Lyrics, durationMs: Long = 0L): List<ContinuousSegment> {
    val lines = lyrics.lines
    val timedLines = lines.mapIndexedNotNull { index, line ->
        val start = line.startTimeMs ?: return@mapIndexedNotNull null
        Triple(index, line, start)
    }
    if (timedLines.isEmpty()) return emptyList()

    val lyricSegments = ArrayList<ContinuousSegment>()
    timedLines.forEach { (index, line, start) ->
        if (LyricsTiming.isGapLine(line.text)) return@forEach
        val end = LyricsTiming.lineEndMs(lines, index, durationMs).coerceAtLeast(start + 200L)
        lyricSegments += ContinuousSegment(index, line.text, line.translation, start, end, false)
    }

    if (lyricSegments.isEmpty()) {
        val first = timedLines.first().third
        val last = timedLines.last().third
        val end = when {
            durationMs > first + 1_000L -> durationMs
            last > first -> last + 6_000L
            else -> first + 6_000L
        }
        return splitInstrumental(first.coerceAtLeast(0L), end)
    }

    val sorted = lyricSegments.sortedBy { it.startMs }
    val out = ArrayList<ContinuousSegment>()
    val gapThreshold = 1_200L
    val firstStart = sorted.first().startMs
    if (firstStart >= gapThreshold) {
        out += ContinuousSegment(-1, "", null, 0L, firstStart, true)
    }
    var cursor = if (firstStart >= gapThreshold) firstStart else 0L
    sorted.forEachIndexed { i, segment ->
        var start = segment.startMs
        var end = segment.endMs
        val nextStart = sorted.getOrNull(i + 1)?.startMs
        if (nextStart != null && nextStart > start) end = min(end, nextStart)
        if (start > cursor + gapThreshold && out.isNotEmpty()) {
            out += ContinuousSegment(-2, "", null, cursor, start, true)
        }
        start = start.coerceAtLeast(cursor)
        if (end > start) {
            out += segment.copy(startMs = start, endMs = end)
            cursor = maxOf(cursor, end)
        }
    }
    if (durationMs > cursor + gapThreshold) {
        out += ContinuousSegment(-3, "", null, cursor, durationMs, true)
    } else if (durationMs > 0L && durationMs < cursor) {
        // Word timing ran a little past the reported duration; keep what the words say.
    }
    return out
}

private fun splitInstrumental(startMs: Long, endMs: Long): List<ContinuousSegment> {
    if (endMs <= startMs) return emptyList()
    val span = endMs - startMs
    val count = ((span + 7_999L) / 8_000L).toInt().coerceIn(1, 12)
    val chunk = span / count
    return (0 until count).map { i ->
        val from = startMs + chunk * i
        val to = if (i == count - 1) endMs else startMs + chunk * (i + 1)
        ContinuousSegment(-1, "", null, from, to, true)
    }
}

/** One sample of a flowing wave, in the row's own coordinates. */
data class WavePoint(val x: Float, val y: Float)

/**
 * Deterministic, smooth flowing wave used by the continuous line and resting
 * lyric art. Pure so tests can check bounds and determinism.
 */
fun waveShapePoints(
    seed: Int,
    width: Float,
    amplitude: Float,
    baseline: Float,
    waves: Float = 3.4f,
    samples: Int = 48,
): List<WavePoint> {
    if (width <= 0f) return emptyList()
    val phase = (seed * 0.6180339f) % 6.2831855f
    val phase2 = (seed * 0.381966f + 1.7f) % 6.2831855f
    return (0..samples).map { i ->
        val t = i.toFloat() / samples
        val x = t * width
        val swell = 0.82f + 0.18f * sin(t * 3.1415927f)
        val y = baseline +
            sin(t * 6.2831855f * waves + phase) * amplitude * 0.56f * swell +
            sin(t * 6.2831855f * waves * 1.65f + phase2) * amplitude * 0.27f +
            sin(t * 6.2831855f * waves * 0.45f + phase2 * 0.6f) * amplitude * 0.22f
        WavePoint(x, y)
    }
}

/** Smooth Catmull-Rom style cubic curve through the sampled wave points. */
fun buildSmoothCurve(points: List<WavePoint>): Path {
    val path = Path()
    if (points.isEmpty()) return path
    path.moveTo(points[0].x, points[0].y)
    for (i in 0 until points.size - 1) {
        val p0 = points[maxOf(i - 1, 0)]
        val p1 = points[i]
        val p2 = points[i + 1]
        val p3 = points[minOf(i + 2, points.lastIndex)]
        val c1x = p1.x + (p2.x - p0.x) / 6f
        val c1y = p1.y + (p2.y - p0.y) / 6f
        val c2x = p2.x - (p3.x - p1.x) / 6f
        val c2y = p2.y - (p3.y - p1.y) / 6f
        path.cubicTo(c1x, c1y, c2x, c2y, p2.x, p2.y)
    }
    return path
}

/**
 * MODE C — Continuous Line.
 *
 * The whole song is prepared once: every lyric line and instrumental gap
 * owns a precomputed wavy path and its own cached PathMeasure. Playback only
 * moves the playhead: the visible part is cut from the cached geometry with
 * PathMeasure.getSegment, so nothing is laid out or rebuilt per frame. Text is
 * shaped once by the text engine and revealed in step with the line being
 * drawn, which keeps Hindi and Bangla conjuncts intact.
 */
@Composable
fun ContinuousLineLyricsView(
    lyrics: Lyrics,
    positionMs: State<Long>,
    isPlaying: Boolean,
    modifier: Modifier = Modifier,
    showTranslation: Boolean = false,
    reducedMotion: Boolean = false,
    durationMs: Long = 0L,
    onSeek: (Long) -> Unit,
) {
    if (!LyricsTiming.hasTimeline(lyrics)) {
        UntimedLyricsList(lyrics, showTranslation, modifier)
        return
    }

    val position = rememberLyricPosition(positionMs, isPlaying)
    val density = LocalDensity.current
    val baseStyle = MaterialTheme.typography.headlineSmall
    val textMeasurer = rememberTextMeasurer()

    // Segment order and pure wave samples are prepared away from the main thread.
    val prepared by produceState(initialValue = emptyList<ContinuousSegment>(), lyrics, durationMs) {
        value = withContext(Dispatchers.Default) {
            buildContinuousSegments(lyrics, durationMs)
        }
    }

    BoxWithConstraints(modifier.fillMaxSize()) {
        val width = constraints.maxWidth.toFloat()
        val height = constraints.maxHeight.toFloat()
        val horizontal = with(density) { 26.dp.toPx() }
        val waveHeight = with(density) { 42.dp.toPx() }
        val rowGap = with(density) { 24.dp.toPx() }
        val textGap = with(density) { 9.dp.toPx() }

        val geometry = remember(prepared, width, density, baseStyle, showTranslation, textMeasurer) {
            buildContinuousGeometry(
                segments = prepared,
                width = width,
                horizontal = horizontal,
                waveHeight = waveHeight,
                rowGap = rowGap,
                textGap = textGap,
                baseStyle = baseStyle,
                densityValue = density.density,
                showTranslation = showTranslation,
                textMeasurer = textMeasurer,
            )
        }
        val totalHeight = geometry.lastOrNull()?.bottom ?: 0f

        val activeIndex by remember(geometry, lyrics) {
            derivedStateOf {
                val now = position.value
                val at = geometry.indexOfLast { it.segment.startMs <= now }
                if (at < 0) 0 else at
            }
        }
        val scrollY = remember(geometry) { mutableFloatStateOf(0f) }
        val anchor = height * 0.3f

        LaunchedEffect(activeIndex, geometry, reducedMotion) {
            val row = geometry.getOrNull(activeIndex) ?: return@LaunchedEffect
            val target = (row.top - anchor).coerceAtLeast(0f)
            if (reducedMotion) {
                scrollY.floatValue = target
                return@LaunchedEffect
            }
            val springs = LyricSpring(scrollY.floatValue, 0.72f, 0.86f)
            springs.setGoal(target)
            if (abs(target - scrollY.floatValue) < 0.5f) {
                scrollY.floatValue = target
                return@LaunchedEffect
            }
            var last = 0L
            var settled = 0
            while (true) {
                var done = false
                withFrameNanos { nanos ->
                    val first = last == 0L
                    val dt = if (first) 0f else ((nanos - last) / 1_000_000_000f).coerceAtMost(0.05f)
                    last = nanos
                    val old = scrollY.floatValue
                    val next = springs.step(dt)
                    scrollY.floatValue = next
                    if (!first && abs(next - old) < 0.05f) settled++ else settled = 0
                    if (settled > 6) done = true
                }
                if (done) break
            }
        }

        val corePaint = remember {
            android.graphics.Paint().apply {
                isAntiAlias = true
                style = android.graphics.Paint.Style.STROKE
                strokeCap = android.graphics.Paint.Cap.ROUND
                strokeJoin = android.graphics.Paint.Join.ROUND
            }
        }
        val glowPaint = remember {
            android.graphics.Paint().apply {
                isAntiAlias = true
                style = android.graphics.Paint.Style.STROKE
                strokeCap = android.graphics.Paint.Cap.ROUND
                strokeJoin = android.graphics.Paint.Join.ROUND
            }
        }
        val visiblePath = remember { Path() }
        val dotPosition = remember { FloatArray(2) }

        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .pointerInput(geometry, horizontal, width) {
                    detectTapGestures { tap ->
                        if (geometry.isEmpty()) return@detectTapGestures
                        val worldY = tap.y + scrollY.floatValue
                        val row = geometry.firstOrNull { worldY >= it.top && worldY <= it.bottom }
                            ?: geometry.minByOrNull { abs((it.top + it.bottom) / 2f - worldY) }
                            ?: return@detectTapGestures
                        val fraction = if (row.waveWidth > 0f) {
                            ((tap.x - row.waveLeft) / row.waveWidth).coerceIn(0f, 1f)
                        } else 0f
                        val span = row.segment.endMs - row.segment.startMs
                        onSeek(row.segment.startMs + (span * fraction).toLong())
                    }
                },
        ) {
            val now = position.value
            val scroll = scrollY.floatValue
            val core = corePaint
            val glow = glowPaint
            val pos = dotPosition

            geometry.forEach { row ->
                val topOnScreen = row.top - scroll
                val bottomOnScreen = row.bottom - scroll
                if (bottomOnScreen < -80f || topOnScreen > size.height + 80f) return@forEach
                val segment = row.segment
                val progress = LyricsTiming.progressOf(segment.startMs, segment.endMs, now)
                val active = now >= segment.startMs && now < segment.endMs

                // Text: dim while upcoming, bright as the line is written, quiet once passed.
                val layout = row.textLayout
                if (!segment.instrumental && layout != null) {
                    val textTop = Offset(row.waveLeft, row.top - scroll)
                    when {
                        progress <= 0f -> drawText(
                            textLayoutResult = layout,
                            color = Color.White,
                            topLeft = textTop,
                            alpha = if (active) 0.34f else 0.28f,
                        )
                        progress >= 1f -> drawText(
                            textLayoutResult = layout,
                            color = Color.White,
                            topLeft = textTop,
                            alpha = 0.52f,
                        )
                        else -> {
                            drawText(
                                textLayoutResult = layout,
                                color = Color.White,
                                topLeft = textTop,
                                alpha = 0.34f,
                            )
                            val right = row.waveLeft + layout.size.width * progress
                            clipRect(
                                left = row.waveLeft,
                                top = row.top - scroll,
                                right = right,
                                bottom = row.top - scroll + layout.size.height,
                            ) {
                                drawText(
                                    textLayoutResult = layout,
                                    color = Color.White,
                                    topLeft = textTop,
                                    alpha = 1f,
                                )
                            }
                        }
                    }
                    val translation = row.translationLayout
                    if (translation != null) {
                        drawText(
                            textLayoutResult = translation,
                            color = Color.White,
                            topLeft = Offset(row.waveLeft, row.top - scroll + layout.size.height + 2.dp.toPx()),
                            alpha = if (active) 0.72f else 0.4f,
                        )
                    }
                }

                // Wave path: faint guide track, then the part playback has drawn.
                if (row.pathLength > 0f) {
                    val canvas = drawContext.canvas.nativeCanvas
                    val trackAlpha = when {
                        segment.instrumental -> if (active) 0.16f else 0.10f
                        progress >= 1f -> 0.26f
                        progress <= 0f -> 0.13f
                        else -> 0.16f
                    }
                    core.color = Color.White.copy(alpha = trackAlpha).toArgb()
                    core.strokeWidth = if (segment.instrumental) 1.6.dp.toPx() else 1.3.dp.toPx()
                    canvas.save()
                    canvas.translate(row.waveLeft, -scroll)
                    canvas.drawPath(row.path, core)
                    canvas.restore()

                    if (progress > 0f) {
                        visiblePath.reset()
                        row.measure.getSegment(0f, row.pathLength * progress, visiblePath, true)
                        val widthDp = if (active) 2.1.dp.toPx() else 1.5.dp.toPx()
                        val alpha = if (active) 0.95f else 0.34f
                        if (active) {
                            glow.color = Color.White.copy(alpha = 0.10f).toArgb()
                            glow.strokeWidth = 8.dp.toPx()
                            canvas.save()
                            canvas.translate(row.waveLeft, -scroll)
                            canvas.drawPath(visiblePath, glow)
                            canvas.restore()
                        }
                        core.color = Color.White.copy(alpha = alpha).toArgb()
                        core.strokeWidth = widthDp
                        canvas.save()
                        canvas.translate(row.waveLeft, -scroll)
                        canvas.drawPath(visiblePath, core)
                        canvas.restore()

                        if (active && row.measure.getPosTan(row.pathLength * progress, pos, null)) {
                            val dot = Offset(
                                row.waveLeft + pos[0],
                                pos[1] - scroll,
                            )
                            if (!reducedMotion) {
                                drawCircle(
                                    brush = Brush.radialGradient(
                                        colors = listOf(
                                            Color.White.copy(alpha = 0.30f),
                                            Color.White.copy(alpha = 0.08f),
                                            Color.Transparent,
                                        ),
                                        center = dot,
                                        radius = 17.dp.toPx(),
                                    ),
                                    radius = 17.dp.toPx(),
                                    center = dot,
                                )
                            }
                            drawCircle(color = Color.White, radius = 4.dp.toPx(), center = dot)
                        }
                    }
                }
            }
        }
    }
}

private class ContinuousRow(
    val segment: ContinuousSegment,
    val top: Float,
    val bottom: Float,
    val waveLeft: Float,
    val waveWidth: Float,
    val waveTop: Float,
    val textLayout: TextLayoutResult?,
    val translationLayout: TextLayoutResult?,
    val path: Path,
    val measure: PathMeasure,
    val pathLength: Float,
)

private fun buildContinuousGeometry(
    segments: List<ContinuousSegment>,
    width: Float,
    horizontal: Float,
    waveHeight: Float,
    rowGap: Float,
    textGap: Float,
    baseStyle: TextStyle,
    densityValue: Float,
    showTranslation: Boolean,
    textMeasurer: TextMeasurer,
): List<ContinuousRow> {
    if (segments.isEmpty() || width <= horizontal * 2f + 4f) return emptyList()
    val waveWidth = width - horizontal * 2f
    val out = ArrayList<ContinuousRow>(segments.size)
    var y = 0f

    fun px(dp: Float): Float = dp * densityValue
    fun measure(text: String, style: TextStyle): TextLayoutResult =
        textMeasurer.measure(
            text = AnnotatedString(text),
            style = style,
            maxLines = 3,
            constraints = Constraints(maxWidth = waveWidth.toInt().coerceAtLeast(1)),
        )

    segments.forEachIndexed { index, segment ->
        val top = y
        var textLayout: TextLayoutResult? = null
        var translationLayout: TextLayoutResult? = null
        var textHeight = 0f
        if (!segment.instrumental) {
            val layout = measure(segment.text, lyricTextStyleFrom(baseStyle, 21f, FontWeight.SemiBold, segment.text))
            textLayout = layout
            textHeight = layout.size.height.toFloat()
            val translation = segment.translation
            if (showTranslation && !translation.isNullOrBlank()) {
                val t = measure(translation, lyricTextStyleFrom(baseStyle, 14f, FontWeight.Normal, translation))
                translationLayout = t
                textHeight += t.size.height.toFloat() + px(2f)
            }
            textHeight += textGap
        }
        val waveTop = top + textHeight
        val baseline = waveTop + waveHeight / 2f
        val amplitude = if (segment.instrumental) px(13f) else px(8f)
        val waves = if (segment.instrumental) 2.2f else 3.4f
        val seed = if (segment.instrumental) 1_000 + index * 13 else (segment.lineIndex + 3) * 31 + 7
        val points = waveShapePoints(seed, waveWidth, amplitude, baseline, waves, 52)
        val path = buildSmoothCurve(points)
        val measure = PathMeasure(path, false)
        val length = measure.length
        val bottom = waveTop + waveHeight
        out += ContinuousRow(
            segment = segment,
            top = top,
            bottom = bottom,
            waveLeft = horizontal,
            waveWidth = waveWidth,
            waveTop = waveTop,
            textLayout = textLayout,
            translationLayout = translationLayout,
            path = path,
            measure = measure,
            pathLength = length,
        )
        y = bottom + rowGap
    }
    return out
}

