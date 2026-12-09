package dev.lelonio.square.ui.browse

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.adamglin.PhosphorIcons
import com.adamglin.phosphoricons.Fill
import com.adamglin.phosphoricons.fill.Broadcast
import com.adamglin.phosphoricons.fill.MicrophoneStage
import com.adamglin.phosphoricons.fill.Play
import com.adamglin.phosphoricons.fill.Waveform
import dev.Akhil.comfort.R
import dev.lelonio.square.data.CatalogTrack
import dev.lelonio.square.ui.components.Artwork
import dev.lelonio.square.ui.glass.LiquidButton
import dev.lelonio.square.ui.glass.backdrop.Backdrop
import dev.lelonio.square.ui.glass.pressable
import dev.lelonio.square.ui.theme.Ink
import dev.lelonio.square.ui.theme.InkDim
import dev.lelonio.square.ui.theme.InstrumentSerif
import dev.lelonio.square.ui.theme.softShadow
import kotlin.random.Random

/**
 * Radio: one station per artist the account actually listens to.
 *
 * Spotify has no "browse radio" of its own to read, so the page is built rather
 * than fetched. Every station is seeded from a song — `spotify:station:track:…`
 * is the one form the access point reliably answers — and named after the
 * artist, because two stations seeded from two songs by the same person are the
 * same station to a listener, and "Radio" alone names the feature rather than
 * the station.
 *
 * One card per artist for that reason: seeds are taken from the account's most
 * played songs, and those repeat the same names over and over.
 *
 * Laid out the way the reference lays it out: a section is a small spaced
 * strap, its name in the display face beside a See all, and then a grid of
 * picture cards — cover, a pane along the foot with the name and what it is,
 * a mark in one corner and a play in the other. The cards are the same on both
 * halves of the page; only what is written on them differs.
 */
@Composable
fun RadioScreen(
    /** Seeds, already reduced to one per artist by the caller. */
    seeds: List<CatalogTrack>,
    /**
     * Spotify's own mixes and stations, as it makes them for this account.
     *
     * The grid below is built here — one station per artist the account plays —
     * and it can only ever be as varied as what has been listened to. These are
     * assembled on their side, out of things the listener has not played yet,
     * and they change from one day to the next.
     */
    shelves: List<dev.lelonio.square.data.HomeShelf>,
    /** Whether those rows are still coming; see SkeletonRow. */
    shelvesLoading: Boolean,
    loading: Boolean,
    contentPadding: PaddingValues,
    onOpen: (CatalogTrack) -> Unit,
    /** Opens one of Spotify's own, which is a context rather than a seed. */
    onOpenMix: (dev.lelonio.square.data.CatalogPlaylist) -> Unit,
    /** The layer the glass in the header refracts; see the note in SquareApp. */
    backdrop: Backdrop,
) {
    if (seeds.isEmpty() && shelves.isEmpty() && !shelvesLoading) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            if (loading) {
                CircularProgressIndicator(strokeWidth = 2.dp)
            } else {
                Text(
                    stringResource(R.string.radio_empty),
                    style = MaterialTheme.typography.bodyMedium,
                    color = InkDim,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 40.dp),
                )
            }
        }
        return
    }

    // Which shelf is showing everything instead of its first four. One at a
    // time: two open sections make a page that is mostly a long scroll of
    // covers, and the reader who opened the second has finished with the first.
    var expandedShelf by rememberSaveable { mutableStateOf<String?>(null) }

    // Read here rather than inside the grid: the grid's builder is not a
    // composable scope, and these labels are plain strings by the time a card
    // gets one.
    val strap = stringResource(R.string.radio_moods)
    val radioLabel = stringResource(R.string.radio)
    val stationsTitle = stringResource(R.string.stations_for_you)
    val playlistLabel = stringResource(R.string.playlist)

    LazyVerticalGrid(
        // As many as fit: two on a phone held upright, five or six on its side,
        // where two filled the screen with a pair of tiles taller than it.
        columns = GridCells.Adaptive(minSize = 150.dp),
        contentPadding = PaddingValues(
            start = 16.dp,
            end = 16.dp,
            top = contentPadding.calculateTopPadding(),
            bottom = contentPadding.calculateBottomPadding(),
        ),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Where every main tab's heading is (see TabHeader), out of the
        // grid's own 16 to the page's edge.
        item(key = "tab_radio_title", span = { GridItemSpan(maxLineSpan) }) {
            dev.lelonio.square.ui.components.TabHeader(
                title = stringResource(R.string.tab_radio),
                modifier = Modifier
                    .layout { measurable, constraints ->
                        val bleed = 16.dp.roundToPx()
                        val placeable = measurable.measure(
                            constraints.copy(
                                minWidth = constraints.maxWidth + 2 * bleed,
                                maxWidth = constraints.maxWidth + 2 * bleed,
                            ),
                        )
                        layout(constraints.maxWidth, placeable.height) { placeable.place(-bleed, 0) }
                    }
                    .padding(bottom = 6.dp),
                // The reference's one round control at the top of the page. It
                // starts a station the listener did not pick, which is what a
                // radio does; with no seeds yet there is nothing to start, so
                // it is not drawn at all.
                trailing = if (seeds.isEmpty()) null else {
                    {
                        LiquidButton(
                            onClick = {
                                seeds.randomOrNull(Random.Default)?.let(onOpen)
                            },
                            backdrop = backdrop,
                            modifier = Modifier.size(46.dp),
                            contentHeight = 46.dp,
                            contentPadding = 0.dp,
                        ) {
                            Icon(
                                PhosphorIcons.Fill.Waveform,
                                contentDescription = stringResource(R.string.radio_surprise),
                                tint = Ink,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                },
            )
        }

        // The outline of what is coming, while it is coming.
        if (shelvesLoading && shelves.isEmpty()) {
            items(
                count = SKELETON_ROWS,
                span = { GridItemSpan(maxLineSpan) },
                key = { "skeleton $it" },
                contentType = { "skeleton" },
            ) {
                SkeletonRow(tiles = 3)
            }
        }

        // Spotify's own first, under its own headings: they are titled for
        // this listener, and they are the half of the page that is new every
        // day rather than as old as the listening behind it.
        val uniqueShelves = shelves
            .filter { it.title.isNotBlank() }
            .distinctBy { it.title.lowercase() }

        uniqueShelves.forEachIndexed { shelfIndex, shelf ->
            val mixes = shelf.items
                .filter { it.uri.isNotBlank() }
                .distinctBy { it.uri }
            val expanded = expandedShelf == shelf.title
            val shown = if (expanded) mixes else mixes.take(COLLAPSED_CARDS)

            item(key = "shelf_${shelfIndex}_${shelf.title}", span = { GridItemSpan(maxLineSpan) }) {
                SectionHeading(
                    strap = strap,
                    title = shelf.title,
                    expanded = expanded,
                    // Nothing to open out when everything is already there.
                    onSeeAll = if (mixes.size > COLLAPSED_CARDS) {
                        { expandedShelf = if (expanded) null else shelf.title }
                    } else {
                        null
                    },
                    backdrop = backdrop,
                )
            }
            items(shown, key = { it.uri }) { mix ->
                RadioCard(
                    artworkUrl = mix.artworkUrl,
                    title = mix.name,
                    // What the tile is, in the reference's one word under the
                    // name.
                    kind = playlistLabel,
                    badge = PhosphorIcons.Fill.MicrophoneStage,
                    onOpen = { onOpenMix(mix) },
                )
            }
        }

        val uniqueSeeds = seeds
            .filter { it.uri.isNotBlank() }
            .distinctBy { it.uri }

        if (uniqueSeeds.isNotEmpty()) {
            val stationsExpanded = expandedShelf == STATIONS_KEY
            val shown = if (stationsExpanded) uniqueSeeds else uniqueSeeds.take(COLLAPSED_CARDS)
            item(key = "stations_title", span = { GridItemSpan(maxLineSpan) }) {
                SectionHeading(
                    strap = radioLabel,
                    title = stationsTitle,
                    expanded = stationsExpanded,
                    onSeeAll = if (uniqueSeeds.size > COLLAPSED_CARDS) {
                        { expandedShelf = if (stationsExpanded) null else STATIONS_KEY }
                    } else {
                        null
                    },
                    backdrop = backdrop,
                )
            }

            items(shown, key = { it.uri }) { seed ->
                RadioCard(
                    artworkUrl = seed.artworkUrl,
                    title = seed.artist,
                    kind = seed.name,
                    badge = PhosphorIcons.Fill.Broadcast,
                    onOpen = { onOpen(seed) },
                )
            }
        }
    }
}

/** How many cards a section shows before See all. */
private const val COLLAPSED_CARDS = 4

/** How many outlines stand in for the rows that are coming. */
private const val SKELETON_ROWS = 2

/** The station section's key in the open-shelf state. */
private const val STATIONS_KEY = "stations"

/**
 * A section's two lines and its one control.
 *
 * The strap is small, spaced and quiet; the name is the display face, which is
 * what the reference sets it in. The See all is a pane of glass rather than a
 * link: it is the only thing on the line that can be pressed.
 */
@Composable
private fun SectionHeading(
    strap: String,
    title: String,
    expanded: Boolean,
    onSeeAll: (() -> Unit)?,
    backdrop: Backdrop,
) {
    Column(Modifier.padding(top = 20.dp, bottom = 6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            // The small upright mark the reference puts before the strap.
            Box(
                Modifier
                    .width(3.dp)
                    .height(13.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(Ink.copy(alpha = 0.55f)),
            )
            Spacer(Modifier.width(9.dp))
            Text(
                strap.uppercase(),
                style = MaterialTheme.typography.labelMedium,
                letterSpacing = 1.6.sp,
                color = InkDim,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Row(
            Modifier.fillMaxWidth().padding(top = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                title,
                style = TextStyle(
                    fontFamily = InstrumentSerif,
                    fontSize = 30.sp,
                    lineHeight = 34.sp,
                    platformStyle = PlatformTextStyle(includeFontPadding = false),
                ),
                color = Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            if (onSeeAll != null) {
                LiquidButton(
                    onClick = onSeeAll,
                    backdrop = backdrop,
                    contentHeight = 36.dp,
                    contentPadding = 14.dp,
                    modifier = Modifier.padding(start = 12.dp),
                ) {
                    Text(
                        stringResource(if (expanded) R.string.show_less else R.string.see_all),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Medium,
                        color = Ink,
                    )
                    Icon(
                        PhosphorIcons.Fill.Play,
                        contentDescription = null,
                        tint = Ink,
                        modifier = Modifier.padding(start = 6.dp).size(11.dp),
                    )
                }
            }
        }
    }
}

/**
 * One station or mix, drawn as a picture with its name on a pane over the foot.
 *
 * The pane is what makes the card readable over any cover: the artwork is a
 * photograph from any album in the catalogue, and half of them are too light
 * for white type. Its top edge is a line of light, so the pane reads as glass
 * laid on the picture rather than as a gradient that happens to be there.
 */
@Composable
private fun RadioCard(
    artworkUrl: String?,
    title: String,
    kind: String,
    badge: ImageVector,
    onOpen: () -> Unit,
) {
    val shape = RoundedCornerShape(CARD_CORNER)
    Box(
        Modifier
            .fillMaxWidth()
            .aspectRatio(CARD_RATIO)
            .softShadow(shape, elevation = 20.dp, spot = 0.45f)
            .clip(shape)
            .background(Color.Black)
            .pressable(onOpen, shape = shape, pressedScale = 0.97f),
    ) {
        Artwork(
            url = artworkUrl,
            title = title,
            modifier = Modifier.fillMaxSize(),
            corner = 0.dp,
            decodeSize = 300.dp,
        )
        // The picture stays legible at the top and gives the name a dark foot.
        Box(
            Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0f to Color.Black.copy(alpha = 0.10f),
                        0.55f to Color.Black.copy(alpha = 0.14f),
                        1f to Color.Black.copy(alpha = 0.62f),
                    ),
                ),
        )

        // The mark in the corner: what kind of thing this card is.
        Box(
            Modifier
                .align(Alignment.TopStart)
                .padding(10.dp)
                .size(30.dp)
                .clip(CircleShape)
                .background(Color.Black.copy(alpha = 0.34f))
                .border(1.dp, Color.White.copy(alpha = 0.22f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                badge,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(15.dp),
            )
        }

        // The name's pane, laid across the foot of the picture.
        Column(
            Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth()
                .background(Color.Black.copy(alpha = 0.30f))
                .border(
                    width = 0.5.dp,
                    color = Color.White.copy(alpha = 0.16f),
                )
                .padding(start = 12.dp, end = 56.dp, top = 9.dp, bottom = 10.dp),
        ) {
            Text(
                title,
                style = TextStyle(
                    fontFamily = InstrumentSerif,
                    fontSize = 20.sp,
                    lineHeight = 22.sp,
                    platformStyle = PlatformTextStyle(includeFontPadding = false),
                ),
                color = Color.White,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                kind,
                style = MaterialTheme.typography.labelMedium,
                color = Color.White.copy(alpha = 0.72f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(top = 2.dp),
            )
        }

        // The play the reference gives every card, in its foot's corner.
        Box(
            Modifier
                .align(Alignment.BottomEnd)
                .padding(10.dp)
                .size(34.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.22f))
                .border(1.dp, Color.White.copy(alpha = 0.38f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                PhosphorIcons.Fill.Play,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(14.dp),
            )
        }
    }
}

/** A portrait card, as the reference draws them: taller than it is wide. */
private const val CARD_RATIO = 0.80f

private val CARD_CORNER = 22.dp
