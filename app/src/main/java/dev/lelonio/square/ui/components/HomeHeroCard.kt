package dev.lelonio.square.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.adamglin.PhosphorIcons
import com.adamglin.phosphoricons.Fill
import com.adamglin.phosphoricons.fill.Pause
import com.adamglin.phosphoricons.fill.Play
import dev.Akhil.comfort.R
import dev.lelonio.square.ui.glass.pressable
import dev.lelonio.square.ui.theme.softShadow

/**
 * What is playing, as the first thing on the home page.
 *
 * The reference the brief carries is not another row of covers: it is one card,
 * the record's own colours blown up past the point of being a picture, the
 * greeting over them, and a single way to start the music. Three things, and
 * the card is nothing else.
 *
 * The background is the current artwork decoded small and drawn across the whole
 * card — see [Artwork]'s `decodeSize`, which is the same softening the release
 * cards use, and for the same reason: Spotify serves 640px and no more, so a
 * full-width card would upscale it anyway. Decoding it at [WASH_PX] and letting
 * the draw enlarge it means the enlargement is the effect rather than a fault,
 * and it costs a thumbnail of memory. `Modifier.blur` was not used: it renders
 * into a layer of its own that is not bound by the card's clip, and on this same
 * card shape it painted a black rectangle past the rounded corners.
 *
 * A track change cross-fades the whole picture rather than cutting to the next
 * one, and the title with it. The card's own size never changes, so a new song
 * arrives in place.
 */
@Composable
fun HomeHeroCard(
    /** "Good evening, Akhil" — the hour, and whose hour it is. */
    greeting: String,
    artworkUrl: String?,
    title: String,
    subtitle: String,
    /** Whether the player is playing (or is about to), rather than paused. */
    playing: Boolean,
    modifier: Modifier = Modifier,
    /** A track still being fetched; see PlaybackState.isBuffering. */
    buffering: Boolean = false,
    onPlay: () -> Unit,
) {
    val shape = remember { RoundedCornerShape(HERO_CORNER) }
    Box(
        modifier
            .padding(horizontal = 20.dp)
            .fillMaxWidth()
            .height(HERO_HEIGHT)
            .softShadow(shape, elevation = 26.dp, spot = 0.5f)
            .clip(shape)
            // Under the picture rather than as a stand-in for it: a cover that
            // has not arrived yet leaves the card dark, not transparent.
            .background(Color.Black),
    ) {
        // The record's colours, filling the card. Enlarged a little so the
        // crop has something to move inside when the picture changes.
        Crossfade(
            targetState = artworkUrl,
            animationSpec = tween(ART_MS),
            label = "heroArtwork",
        ) { art ->
            Box(Modifier.fillMaxSize()) {
                Artwork(
                    url = art,
                    title = title,
                    modifier = Modifier
                        .matchParentSize()
                        .graphicsLayer {
                            scaleX = WASH_ZOOM
                            scaleY = WASH_ZOOM
                        },
                    corner = 0.dp,
                    decodeSize = WASH_PX,
                    crossfadeMs = 0,
                    fallback = false,
                )
                // Legibility, and the cinematic falloff: the picture stays
                // readable at the top and gives the greeting and the controls
                // a dark foot to sit on.
                Box(
                    Modifier
                        .matchParentSize()
                        .background(
                            Brush.verticalGradient(
                                0f to Color.Black.copy(alpha = 0.16f),
                                0.42f to Color.Black.copy(alpha = 0.30f),
                                1f to Color.Black.copy(alpha = 0.76f),
                            ),
                        ),
                )
            }
        }

        Column(Modifier.fillMaxSize().padding(20.dp)) {
            Text(
                greeting,
                style = MaterialTheme.typography.titleMedium,
                color = Color.White.copy(alpha = 0.84f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.weight(1f))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Crossfade(
                    targetState = artworkUrl,
                    animationSpec = tween(ART_MS),
                    label = "heroThumb",
                ) { art ->
                    Artwork(
                        url = art,
                        title = title,
                        modifier = Modifier
                            .size(THUMB)
                            .softShadow(RoundedCornerShape(14.dp), elevation = 12.dp),
                        corner = 14.dp,
                        decodeSize = THUMB,
                        fallback = false,
                    )
                }
                Spacer(Modifier.width(14.dp))
                // The song, arriving with its own cover: one half of the card
                // changing without the other read as two events.
                AnimatedContent(
                    targetState = title to subtitle,
                    transitionSpec = {
                        (
                            fadeIn(tween(TEXT_MS)) +
                                slideInVertically(tween(TEXT_MS + 60)) { it / 5 }
                            ).togetherWith(fadeOut(tween(140)))
                    },
                    modifier = Modifier.weight(1f),
                    label = "heroTrack",
                ) { line ->
                    Column(Modifier.fillMaxWidth()) {
                        Text(
                            line.first,
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            line.second,
                            style = MaterialTheme.typography.bodySmall,
                            color = Color.White.copy(alpha = 0.72f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(top = 2.dp),
                        )
                    }
                }
                Spacer(Modifier.width(12.dp))
                // White on the record's own colours, the one bright thing on
                // the card, and the only control it has.
                Box(
                    Modifier
                        .size(PLAY_SIZE)
                        .clip(CircleShape)
                        .background(
                            Brush.verticalGradient(
                                0f to Color.White,
                                1f to Color.White.copy(alpha = 0.86f),
                            ),
                        )
                        .border(1.dp, Color.White.copy(alpha = 0.5f), CircleShape)
                        .pressable(onPlay, shape = CircleShape, pressedScale = 0.90f),
                    contentAlignment = Alignment.Center,
                ) {
                    if (buffering) {
                        // The ring the full player and the bar both draw: a
                        // tap that is still fetching is not a tap that missed.
                        CircularProgressIndicator(
                            color = Color.Black.copy(alpha = 0.55f),
                            strokeWidth = 1.5.dp,
                            modifier = Modifier.size(22.dp),
                        )
                    } else {
                        Icon(
                            if (playing) PhosphorIcons.Fill.Pause else PhosphorIcons.Fill.Play,
                            contentDescription = stringResource(
                                if (playing) R.string.pause else R.string.play,
                            ),
                            tint = Color.Black,
                            modifier = Modifier.size(24.dp),
                        )
                    }
                }
            }
        }
    }
}

/** What the card is given: the track it is about, and what the player is doing. */
data class HomeHero(
    val artworkUrl: String?,
    val title: String,
    val subtitle: String,
    val playing: Boolean,
    val buffering: Boolean = false,
)

/** Tall enough for the greeting and the row to breathe, short enough to stay a card. */
private val HERO_HEIGHT = 188.dp

private val HERO_CORNER = 30.dp

/** The cover's own size in the row. */
private val THUMB = 56.dp

/** Big enough to find with a thumb on a card that scrolls. */
private val PLAY_SIZE = 56.dp

/** The wash is decoded at this size and drawn across the card. */
private val WASH_PX = 34.dp

/** More than the card, so the enlarged picture is cropped rather than fitted. */
private const val WASH_ZOOM = 1.2f

/** Slow enough to read as the room changing around the song rather than a cut. */
private const val ART_MS = 620

/** The song's own lines, a touch quicker than the picture behind them. */
private const val TEXT_MS = 380
