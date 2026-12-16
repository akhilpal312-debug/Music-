package dev.lelonio.square.ui.player

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.lerp
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import dev.lelonio.square.data.Lyrics
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random

/** One star of a constellation: one timed word, or one line when only lines are timed. */
data class ConstellationStar(
    val x: Float,
    val y: Float,
    val startMs: Long,
    val endMs: Long,
    val text: String,
)

/** A lyric line's star figure and the camera point it is centred on. */
data class ConstellationFigure(
    val lineIndex: Int,
    val startMs: Long,
    val endMs: Long,
    val centerX: Float,
    val centerY: Float,
    val stars: List<ConstellationStar>,
    val translation: String?,
)

/**
 * Deterministic constellation layout, following the reference generator:
 * every line advances the camera along X, every timed word becomes a star
 * spread across the line's band, and the same song always makes the same sky.
 */
fun buildConstellationFigures(
    lyrics: Lyrics,
    width: Float,
    height: Float,
    durationMs: Long = 0L,
): List<ConstellationFigure> {
    if (width <= 0f || height <= 0f) return emptyList()
    val lines = lyrics.lines
    val random = Random(17)
    var centerX = width / 2f
    var centerY = height / 2f
    val out = ArrayList<ConstellationFigure>()
    lines.forEachIndexed { index, line ->
        val start = line.startTimeMs ?: return@forEachIndexed
        centerX += width * 0.9f
        centerY += (random.nextFloat() - 0.5f) * height * 0.4f
        if (LyricsTiming.isGapLine(line.text)) return@forEachIndexed
        val end = LyricsTiming.lineEndMs(lines, index, durationMs)
        val words = line.words.filter { it.text.isNotBlank() }
        val stars = if (words.isNotEmpty()) {
            words.mapIndexed { wordIndex, word ->
                val x = if (words.size == 1) 0f
                else -width * 0.35f + wordIndex * (width * 0.7f) / (words.size - 1)
                val y = (random.nextFloat() - 0.5f) * height * 0.25f
                ConstellationStar(
                    x = centerX + x,
                    y = centerY + y,
                    startMs = word.startMs,
                    endMs = word.endMs.coerceAtLeast(word.startMs + 1L),
                    text = word.text,
                )
            }
        } else {
            listOf(
                ConstellationStar(
                    x = centerX,
                    y = centerY + (random.nextFloat() - 0.5f) * height * 0.1f,
                    startMs = start,
                    endMs = end.coerceAtLeast(start + 1L),
                    text = line.text.trim(),
                ),
            )
        }
        out += ConstellationFigure(
            lineIndex = index,
            startMs = start,
            endMs = end,
            centerX = centerX,
            centerY = centerY,
            stars = stars,
            translation = line.translation,
        )
    }
    return out
}

/**
 * MODE B — Constellations.
 *
 * Each timed word is a star. Completed words join into the line's figure,
 * the word being sung blooms large and bright, and a spring camera drifts to
 * the current line's constellation. Hindi and Bangla labels are measured and
 * drawn with Compose's own shaper, so conjuncts and matras stay correct.
 */
@Composable
fun ConstellationsLyricsView(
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
    val textMeasurer = rememberTextMeasurer()
    val baseStyle = MaterialTheme.typography.headlineSmall
    val density = LocalDensity.current

    BoxWithConstraints(modifier.fillMaxSize()) {
        val width = constraints.maxWidth.toFloat()
        val height = constraints.maxHeight.toFloat()
        val figures = remember(lyrics, width, height, durationMs) {
            buildConstellationFigures(lyrics, width, height, durationMs)
        }
        val activeIndex by remember(figures, lyrics) {
            derivedStateOf {
                val now = position.value
                val at = figures.indexOfLast { it.startMs <= now }
                if (at < 0) 0 else at
            }
        }

        val activeLayouts: Map<String, TextLayoutResult> = remember(figures, baseStyle, width) {
            val maxWidth = (width * 0.82f).toInt().coerceAtLeast(1)
            figures.asSequence().flatMap { it.stars.asSequence() }.map { it.text }.distinct()
                .associateWith { text ->
                    textMeasurer.measure(
                        text = AnnotatedString(text),
                        style = lyricTextStyleFrom(baseStyle, 34f, FontWeight.Bold, text),
                        overflow = TextOverflow.Ellipsis,
                        softWrap = true,
                        maxLines = 2,
                        constraints = Constraints(maxWidth = maxWidth),
                    )
                }
        }
        val dimLayouts: Map<String, TextLayoutResult> = remember(figures, baseStyle, width) {
            val maxWidth = (width * 0.5f).toInt().coerceAtLeast(1)
            figures.asSequence().flatMap { it.stars.asSequence() }.map { it.text }.distinct()
                .associateWith { text ->
                    textMeasurer.measure(
                        text = AnnotatedString(text),
                        style = lyricTextStyleFrom(baseStyle, 11.5f, FontWeight.SemiBold, text),
                        overflow = TextOverflow.Ellipsis,
                        softWrap = false,
                        maxLines = 1,
                        constraints = Constraints(maxWidth = maxWidth),
                    )
                }
        }

        val particles = remember(width, height) {
            val random = Random(2026)
            List(54) {
                floatArrayOf(
                    random.nextFloat(),
                    random.nextFloat(),
                    0.5f + random.nextFloat() * 1.3f,
                    random.nextFloat() * 6.283f,
                    0.025f + random.nextFloat() * 0.06f,
                )
            }
        }

        val cameraX = remember(figures) { mutableFloatStateOf(figures.firstOrNull()?.centerX ?: (width / 2f)) }
        val cameraY = remember(figures) { mutableFloatStateOf(figures.firstOrNull()?.centerY ?: (height / 2f)) }
        val target = figures.getOrNull(activeIndex) ?: figures.firstOrNull()

        LaunchedEffect(target?.centerX, target?.centerY, reducedMotion, figures) {
            if (target == null) return@LaunchedEffect
            if (reducedMotion) {
                cameraX.floatValue = target.centerX
                cameraY.floatValue = target.centerY
                return@LaunchedEffect
            }
            val xSpring = LyricSpring(cameraX.floatValue, 0.62f, 0.82f)
            val ySpring = LyricSpring(cameraY.floatValue, 0.62f, 0.82f)
            xSpring.setGoal(target.centerX)
            ySpring.setGoal(target.centerY)
            var last = 0L
            var settled = 0
            while (true) {
                var done = false
                withFrameNanos { nanos ->
                    val first = last == 0L
                    val dt = if (first) 0f else ((nanos - last) / 1_000_000_000f).coerceAtMost(0.05f)
                    last = nanos
                    val oldX = cameraX.floatValue
                    val oldY = cameraY.floatValue
                    val newX = xSpring.step(dt)
                    val newY = ySpring.step(dt)
                    cameraX.floatValue = newX
                    cameraY.floatValue = newY
                    if (!first && abs(newX - oldX) < 0.05f && abs(newY - oldY) < 0.05f) settled++ else settled = 0
                    if (settled > 6) done = true
                }
                if (done) break
            }
        }

        val figureTranslation = target?.translation?.takeIf { showTranslation && !it.isNullOrBlank() }

        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .pointerInput(figures, width, height) {
                    detectTapGestures { tap ->
                        val now = position.value
                        val at = figures.indexOfLast { it.startMs <= now }.let { if (it < 0) 0 else it }
                        val figure = figures.getOrNull(at) ?: return@detectTapGestures
                        val focus = Offset(width / 2f, height * 0.47f)
                        val ox = focus.x - cameraX.floatValue
                        val oy = focus.y - cameraY.floatValue
                        var best: ConstellationStar? = null
                        var bestDistance = Float.MAX_VALUE
                        for (star in figure.stars) {
                            val d = hypot(tap.x - (ox + star.x), tap.y - (oy + star.y))
                            if (d < bestDistance) {
                                bestDistance = d
                                best = star
                            }
                        }
                        val threshold = 78.dp.toPx()
                        val hit = best
                        if (hit != null && bestDistance <= threshold) onSeek(hit.startMs)
                    }
                },
        ) {
            val now = position.value
            val focus = Offset(size.width / 2f, size.height * 0.47f)
            val origin = Offset(focus.x - cameraX.floatValue, focus.y - cameraY.floatValue)
            val timeSeconds = if (reducedMotion) 0f else now / 1000f

            // Floating dust: slow parallax and a soft twinkle, never competing with the words.
            particles.forEach { p ->
                val px = ((p[0] * size.width - cameraX.floatValue * 0.035f) % size.width + size.width) % size.width
                val py = ((p[1] * size.height - cameraY.floatValue * 0.035f) % size.height + size.height) % size.height
                val twinkle = if (reducedMotion) 0.5f else 0.5f + 0.5f * sin(timeSeconds * 0.55f + p[3])
                drawCircle(
                    color = Color.White.copy(alpha = 0.08f + 0.14f * twinkle),
                    radius = p[2] * density.density * 0.7f,
                    center = Offset(px, py),
                )
            }

            val figure = figures.getOrNull(activeIndex) ?: return@Canvas
            // Connections, drawn from the previous completed word to this one.
            for (i in 1 until figure.stars.size) {
                val star = figure.stars[i]
                if (now < star.startMs) continue
                val previous = figure.stars[i - 1]
                val connection = if (reducedMotion) 1f else springProgress(now - star.startMs, 500L)
                val start = Offset(origin.x + previous.x, origin.y + previous.y)
                val end = Offset(origin.x + star.x, origin.y + star.y)
                val shownEnd = lerp(start, end, connection.coerceIn(0f, 1f))
                drawLine(
                    color = Color.White.copy(alpha = 0.10f),
                    start = start,
                    end = shownEnd,
                    strokeWidth = 6.dp.toPx(),
                    cap = StrokeCap.Round,
                )
                drawLine(
                    color = Color.White.copy(alpha = 0.65f),
                    start = start,
                    end = shownEnd,
                    strokeWidth = 1.dp.toPx(),
                    cap = StrokeCap.Round,
                )
            }

            // Stars: the active word blooms, the rest wait as small points with quiet labels.
            for (star in figure.stars) {
                val sx = origin.x + star.x
                val sy = origin.y + star.y
                val active = now >= star.startMs && now < star.endMs
                if (active) {
                    val elapsed = (now - star.startMs).coerceAtLeast(0L)
                    val pop = if (reducedMotion) 1f else springProgress(elapsed, 520L)
                    val scale = 0.72f + 0.28f * pop
                    val rise = (1f - pop) * 10.dp.toPx()
                    val bloom = if (reducedMotion) 1f else 0.9f + 0.1f * sin(elapsed / 1000f * 2.2f)
                    val glowCenter = Offset(sx, sy - rise)
                    val radius = 95.dp.toPx() * bloom
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.20f * bloom),
                                Color.White.copy(alpha = 0.06f * bloom),
                                Color.Transparent,
                            ),
                            center = glowCenter,
                            radius = radius,
                        ),
                        radius = radius,
                        center = glowCenter,
                    )
                    drawCircle(
                        color = Color.White.copy(alpha = 0.14f * bloom),
                        radius = 28.dp.toPx() * bloom,
                        center = glowCenter,
                    )
                    drawCircle(color = Color.White, radius = 5.dp.toPx(), center = glowCenter)

                    val layout = activeLayouts[star.text] ?: continue
                    val labelLift = 14.dp.toPx()
                    withTransform({
                        translate(left = sx, top = sy - rise - labelLift)
                        scale(scale, scale, pivot = Offset(0f, -layout.size.height / 2f))
                    }) {
                        drawText(
                            textLayoutResult = layout,
                            color = Color.White,
                            topLeft = Offset(-layout.size.width / 2f, -layout.size.height.toFloat()),
                            alpha = pop.coerceIn(0f, 1f),
                        )
                    }
                } else {
                    val sung = now >= star.endMs
                    val dotAlpha = if (sung) 0.78f else 0.5f
                    drawCircle(
                        color = Color.White.copy(alpha = dotAlpha),
                        radius = 4.dp.toPx(),
                        center = Offset(sx, sy),
                    )
                    val layout = dimLayouts[star.text] ?: continue
                    drawText(
                        textLayoutResult = layout,
                        color = Color.White,
                        topLeft = Offset(sx + 6.dp.toPx(), sy + 3.dp.toPx()),
                        alpha = if (sung) 0.58f else 0.42f,
                    )
                }
            }
        }

        if (figureTranslation != null) {
            val translation = figureTranslation
            val alpha by animateFloatAsState(
                targetValue = 1f,
                animationSpec = if (reducedMotion) snap() else spring(dampingRatio = 1f, stiffness = Spring.StiffnessLow),
                label = "constellationTranslation",
            )
            Text(
                text = translation,
                style = lyricTextStyle(15f, FontWeight.Normal, translation),
                color = Color.White.copy(alpha = 0.68f * alpha),
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(start = 32.dp, end = 32.dp, bottom = 28.dp),
            )
        }
    }
}
