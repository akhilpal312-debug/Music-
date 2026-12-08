package dev.lelonio.square.ui.player

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.dp
import dev.lelonio.square.ui.components.Artwork
import dev.lelonio.square.ui.theme.softShadow
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * One sleeve in the carousel.
 *
 * @param index the player's own media item index, so a card that is swiped to
 *   can be played by seeking to it rather than by walking to the next track and
 *   hoping that is the same one.
 */
data class CoverCard(
    val index: Int,
    val artworkUrl: String?,
    val title: String,
    val artist: String,
)

/**
 * The player's picture, as the stack of cards the reference shows.
 *
 * The screen used to have one sleeve and nothing else: no card, because the
 * record's own artwork was already spread across the whole page as the ground,
 * and drawing a square of the same image on top of it was the same picture
 * twice. What was missing was the *music*: the page could say what was playing,
 * but the queue around it existed only behind the queue panel's button.
 *
 * So the middle of the stage now carries the artwork as a card with the tracks
 * either side of it tucked behind it — smaller, turned away, dimmed — and a
 * drag across them turns the page: the card under the finger comes to the
 * middle and starts playing. The blurred ground underneath is untouched, which
 * is what keeps the screen recognisable while the cards move over it.
 *
 * Positions are a single float in card widths, [pos]: the centre of the stack,
 * in indices. Everything is read inside a `graphicsLayer` from that one value,
 * so a drag moves the cards by redrawing them and never by recomposing the
 * player — the same rule the rest of this screen follows. Only the cards near
 * the middle are composed at all: a queue can hold thousands, and a carousel
 * that laid all of them out would cost the same as one that drew none.
 *
 * @param cards the queue as cards, in play order.
 * @param current which of them is playing.
 * @param onSelect plays a card, by its media item index.
 */
@Composable
fun CoverCarousel(
    cards: List<CoverCard>,
    current: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (cards.isEmpty()) return
    val here = current.coerceIn(0, cards.lastIndex)

    val density = LocalDensity.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()

    val pos = remember { Animatable(here.toFloat()) }
    // Moved from somewhere else — the transport's next, an auto-advance, the
    // queue panel — rather than by this gesture. The stack follows, so the
    // playing sleeve is always the one in the middle.
    LaunchedEffect(here) {
        val target = here.toFloat()
        if (pos.targetValue == target) return@LaunchedEffect
        pos.animateTo(target, tween(TURN_MS))
    }

    BoxWithConstraints(modifier, contentAlignment = Alignment.Center) {
        // As large as the stage allows and no larger: a square card in a slot
        // that is taller than it is wide would otherwise run into the title.
        val cardSize = (maxWidth * CARD_FRACTION).coerceAtMost(maxHeight * 0.96f)
        val spacingPx = with(density) { (cardSize * SPACING).toPx() }
        val camera = 18f * density.density

        val window = ((here - WINDOW)..(here + WINDOW))
            .filter { it in cards.indices }
            // Furthest first, so the playing card is drawn over its neighbours
            // rather than under them. The order only has to hold while a drag
            // is in flight, and a card never passes through the middle without
            // the queue index changing with it.
            .sortedByDescending { abs(it - here) }

        Box(
            Modifier
                .fillMaxSize()
                .pointerInput(spacingPx, here, cards.size) {
                    fun room(step: Int) = when (step) {
                        -1 -> here > 0
                        else -> here < cards.lastIndex
                    }

                    detectHorizontalDragGestures(
                        onDragEnd = {
                            val delta = pos.value - here
                            val step = when {
                                delta <= -COMMIT && room(1) -> 1
                                delta >= COMMIT && room(-1) -> -1
                                else -> 0
                            }
                            scope.launch {
                                if (step == 0) {
                                    pos.animateTo(
                                        here.toFloat(),
                                        spring(dampingRatio = 0.86f, stiffness = Spring.StiffnessLow),
                                    )
                                } else {
                                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                    // The page turns first and the playing
                                    // changes after it: the card that arrives in
                                    // the middle is the one being asked for, and
                                    // asking for it can take a moment.
                                    pos.animateTo(
                                        (here + step).toFloat(),
                                        spring(dampingRatio = 0.9f, stiffness = Spring.StiffnessLow),
                                    )
                                    onSelect(cards[here + step].index)
                                }
                            }
                        },
                        onDragCancel = {
                            scope.launch { pos.animateTo(here.toFloat(), tween(200)) }
                        },
                    ) { change, drag ->
                        change.consume()
                        // The way that has nowhere to go resists rather than
                        // refusing to move: a dead gesture is indistinguishable
                        // from a broken one.
                        val blocked = (drag > 0 && !room(-1)) || (drag < 0 && !room(1))
                        val travel = if (blocked) drag * 0.22f else drag
                        scope.launch {
                            pos.snapTo((pos.value - travel / spacingPx).coerceIn(here - 1f, here + 1f))
                        }
                    }
                },
        ) {
            window.forEach { i ->
                val card = cards[i]
                Box(
                    Modifier
                        .size(cardSize)
                        .graphicsLayer {
                            val p = (i - pos.value).coerceIn(-2.4f, 2.4f)
                            val d = abs(p)
                            translationX = p * spacingPx
                            // Straighter and smaller the further out it sits,
                            // and turned to face the middle — which is the whole
                            // of what makes a stack of squares read as a row of
                            // records rather than as overlapping pictures.
                            val shrink = 1f - SCALE_DROP * d.coerceAtMost(1f)
                            scaleX = shrink
                            scaleY = shrink
                            rotationY = TURN * p.coerceIn(-1f, 1f)
                            cameraDistance = camera
                            alpha = (1f - FADE * d).coerceIn(0f, 1f)
                        }
                        .softShadow(
                            RoundedCornerShape(CARD_CORNER),
                            elevation = 24.dp,
                            ambient = 0.16f,
                            spot = 0.26f,
                        ),
                ) {
                    Artwork(
                        url = card.artworkUrl,
                        title = card.title,
                        modifier = Modifier.fillMaxSize(),
                        corner = CARD_CORNER,
                        decodeSize = cardSize,
                    )
                }
            }
        }
    }
}

/** How much of the stage's width the playing card takes. */
private const val CARD_FRACTION = 0.6f

/** Distance between two cards, in card widths. Under 1, so they overlap. */
private const val SPACING = 0.62f

/** How much smaller a neighbour is than the card in the middle. */
private const val SCALE_DROP = 0.24f

/** Degrees a neighbour is turned by, at most. */
private const val TURN = 26f

/** How much of a neighbour is faded out, per card of distance. */
private const val FADE = 0.34f

/** Cards composed either side of the playing one. */
private const val WINDOW = 2

/** How far a drag has to go, in cards, before letting go turns the page. */
private const val COMMIT = 0.28f

/** How long the stack takes to follow a track change made elsewhere. */
private const val TURN_MS = 300

private val CARD_CORNER = 22.dp
