package dev.lelonio.square.ui.components

import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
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
 * The greeting card at the top of the home page.
 *
 * The reference is one wide card: the hour, the listener's own name set large
 * beside a sparkle, a soft line inviting them to start something, and one Play
 * pill. Nothing on the card is a list.
 *
 * Behind it is the record's own colours, decoded at [WASH_PX] and enlarged, so
 * the picture is soft by construction rather than by a blur pass — see the note
 * on [Artwork]'s `decodeSize`. A sideways gradient sits over it: dark under the
 * words on the left, clear on the right so the wash still reads as a picture.
 *
 * A track change cross-fades the wash instead of cutting to the next one.
 */
@Composable
fun HomeHeroCard(
    /** "Good evening" — the hour, without a name after it. */
    greeting: String,
    /** The listener's first name, set large under the greeting. */
    name: String,
    artworkUrl: String?,
    title: String,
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
                // Legibility: the words sit on the left third, so the shade is
                // there and the right of the card is left to the picture.
                Box(
                    Modifier
                        .matchParentSize()
                        .background(
                            Brush.horizontalGradient(
                                0f to Color.Black.copy(alpha = 0.52f),
                                0.62f to Color.Black.copy(alpha = 0.18f),
                                1f to Color.Black.copy(alpha = 0.04f),
                            ),
                        ),
                )
                // A little darkening at the foot, which is what seats the card
                // on the page instead of letting the picture run out of it.
                Box(
                    Modifier
                        .matchParentSize()
                        .background(
                            Brush.verticalGradient(
                                0f to Color.Transparent,
                                1f to Color.Black.copy(alpha = 0.34f),
                            ),
                        ),
                )
            }
        }

        Column(Modifier.fillMaxSize().padding(22.dp)) {
            Text(
                greeting,
                style = MaterialTheme.typography.titleMedium,
                color = Color.White.copy(alpha = 0.86f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(top = 2.dp),
            ) {
                Text(
                    name,
                    style = MaterialTheme.typography.headlineLarge,
                    fontWeight = FontWeight.Bold,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                Text(
                    " ✨",
                    style = MaterialTheme.typography.headlineSmall,
                )
            }
            Text(
                stringResource(R.string.hero_prompt),
                style = MaterialTheme.typography.bodyMedium,
                color = Color.White.copy(alpha = 0.72f),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(top = 6.dp),
            )
            Spacer(Modifier.weight(1f))
            // One control, and the only bright thing on the card: a pane of
            // light glass rather than a filled accent, so it belongs to the
            // same material as the bars.
            Row(
                Modifier
                    .clip(PLAY_SHAPE)
                    .background(Color.White.copy(alpha = 0.20f))
                    .border(1.dp, Color.White.copy(alpha = 0.34f), PLAY_SHAPE)
                    .pressable(onPlay, shape = PLAY_SHAPE, pressedScale = 0.95f)
                    .padding(horizontal = 22.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (buffering) {
                    CircularProgressIndicator(
                        color = Color.White.copy(alpha = 0.9f),
                        strokeWidth = 1.5.dp,
                        modifier = Modifier.size(16.dp),
                    )
                } else {
                    Text(
                        stringResource(if (playing) R.string.pause else R.string.play),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White,
                    )
                    Spacer(Modifier.width(8.dp))
                    Icon(
                        if (playing) PhosphorIcons.Fill.Pause else PhosphorIcons.Fill.Play,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(16.dp),
                    )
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

/** Tall enough for three lines of welcome, the invitation and the pill. */
private val HERO_HEIGHT = 216.dp

private val HERO_CORNER = 30.dp

private val PLAY_SHAPE = RoundedCornerShape(50)

/** The wash is decoded at this size and drawn across the card. */
private val WASH_PX = 34.dp

/** More than the card, so the enlarged picture is cropped rather than fitted. */
private const val WASH_ZOOM = 1.2f

/** Slow enough to read as the room changing around the song rather than a cut. */
private const val ART_MS = 620
