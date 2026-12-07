package dev.lelonio.square.intelligence

import kotlinx.serialization.Serializable
import kotlin.math.exp

/**
 * One track's part of the listening profile.
 *
 * [score] is the whole of what is remembered about how much this song is
 * wanted: raised by plays and completions, lowered by skips, and a like is
 * worth several plays because it is a decision rather than an accident. It is
 * decayed on the way in, so a song liked two years ago no longer outranks one
 * liked last month.
 */
@Serializable
data class TrackTaste(
    var score: Double = 0.0,
    var plays: Int = 0,
    var completions: Int = 0,
    var skips: Int = 0,
    var liked: Boolean = false,
    var lastPlayedAt: Long = 0L,
    var lastSkippedAt: Long = 0L,
)

/** How this hour of the day has gone: how much was played, and how much skipped. */
@Serializable
data class HourTaste(
    var plays: Int = 0,
    var skips: Int = 0,
) {
    /** Skipped share of the hour, 0 when nothing has been played in it yet. */
    val skipRate: Double get() = if (plays <= 0) 0.0 else skips.toDouble() / plays
}

/**
 * What Comfort has learned about one listener, from listening alone.
 *
 * Everything here is derived from plays, skips, completions and likes that
 * already happen in the app. Nothing is asked, and nothing leaves the phone:
 * the profile is a JSON blob in this app's own preferences (see
 * [Personalization]).
 *
 * The model is small on purpose. A phone that has to keep a queue fed cannot
 * afford a ranking pass that takes longer than the crossfade it starts, and a
 * profile that is too complicated to explain is one whose wrong suggestions can
 * never be traced.
 */
@Serializable
data class Taste(
    var version: Int = VERSION,
    var tracks: MutableMap<String, TrackTaste> = mutableMapOf(),
    var artists: MutableMap<String, Double> = mutableMapOf(),
    var albums: MutableMap<String, Double> = mutableMapOf(),
    var hours: MutableMap<String, HourTaste> = mutableMapOf(),
    var plays: Int = 0,
    var skips: Int = 0,
    var updatedAt: Long = 0L,
) {

    /** How much a track is wanted, liking included; 0 for one never heard. */
    fun trackScore(uri: String): Double = tracks[uri]?.score ?: 0.0

    /**
     * How much an artist is wanted: the best of their songs, not their average.
     *
     * Someone who loves one song by an artist and skips the rest should still
     * hear that one, so the strongest affinity is the honest summary. The whole
     * sum would be an artist score, which is a different question.
     */
    fun artistScore(names: List<String>): Double =
        names.mapNotNull { artists[it]?.let(::finite) }.maxOrNull() ?: 0.0

    /** As [artistScore], for the record a song is on. */
    fun albumScore(album: String): Double =
        album.takeIf { it.isNotBlank() }?.let { albums[it]?.let(::finite) } ?: 0.0

    /** How this hour has been going; null before anything has been heard in it. */
    fun hour(at: Long): HourTaste? = hours[hourKey(at)]

    /** Every hour's skip rate, for the context model. */
    fun hourSkipRate(at: Long): Double = hours[hourKey(at)]?.skipRate ?: 0.0

    /**
     * Ages every weight towards the present.
     *
     * Called before each update, never on read: a score is only ever compared
     * with another score, so what matters is that both are current, not that a
     * particular timestamp is. Thirty days is the half-life — long enough that
     * a song from a month ago still counts, short enough that taste can move.
     */
    fun decay(now: Long) {
        if (updatedAt == 0L) {
            updatedAt = now
            return
        }
        if (now <= updatedAt) return
        val factor = decaySince(updatedAt, now)
        updatedAt = now
        if (factor >= 0.9999) return
        tracks.values.forEach { it.score *= factor }
        decayMap(artists, factor)
        decayMap(albums, factor)
    }

    /** A play of [track], whether it finished or not. */
    fun notePlay(track: ProfileTrack, at: Long) {
        decay(at)
        plays++
        val entry = tracks.getOrPut(track.uri) { TrackTaste() }
        entry.plays++
        entry.lastPlayedAt = at
        entry.score = clamp(entry.score + PLAY)
        track.artists.forEach { artist ->
            artists[artist] = clamp(artists[artist].orZero() + ARTIST_PLAY)
        }
        if (track.album.isNotBlank()) {
            albums[track.album] = clamp(albums[track.album].orZero() + ALBUM_PLAY)
        }
        val hour = hours.getOrPut(hourKey(at)) { HourTaste() }
        hour.plays++
        prune()
    }

    /** A song heard out rather than left part-way. */
    fun noteCompletion(track: ProfileTrack, at: Long) {
        decay(at)
        val entry = tracks.getOrPut(track.uri) { TrackTaste() }
        entry.completions++
        entry.score = clamp(entry.score + COMPLETE)
        track.artists.forEach { artist ->
            artists[artist] = clamp(artists[artist].orZero() + ARTIST_COMPLETE)
        }
    }

    /**
     * A skip: the next button, or another song chosen over this one.
     *
     * Weighted well below a play because a skip is often about the moment
     * rather than the song — traffic, a phone call, a queue that arrived
     * somewhere the listener did not want to be. Repeated skips of the same
     * song in the same kind of session are what should change the profile, and
     * that is what adding them up does.
     */
    fun noteSkip(track: ProfileTrack, at: Long) {
        decay(at)
        skips++
        val entry = tracks.getOrPut(track.uri) { TrackTaste() }
        entry.skips++
        entry.lastSkippedAt = at
        entry.score = clamp(entry.score + SKIP)
        track.artists.forEach { artist ->
            artists[artist] = clamp(artists[artist].orZero() + ARTIST_SKIP)
        }
        val hour = hours.getOrPut(hourKey(at)) { HourTaste() }
        hour.skips++
    }

    /**
     * A like, from the app's own heart rather than from Spotify's account.
     *
     * Kept separate from plays so that the strongest signal a listener can give
     * is not diluted by a hundred background listens: a like is worth several
     * completions, and losing it should cost as much.
     */
    fun noteLiked(track: ProfileTrack, at: Long, liked: Boolean) {
        decay(at)
        val entry = tracks.getOrPut(track.uri) { TrackTaste() }
        if (entry.liked == liked) return
        entry.liked = liked
        entry.score = clamp(entry.score + if (liked) LIKE else -LIKE)
        track.artists.forEach { artist ->
            artists[artist] = clamp(artists[artist].orZero() + if (liked) ARTIST_LIKE else -ARTIST_LIKE)
        }
    }

    /**
     * Keeps the profile the size of a profile rather than the size of a library.
     *
     * Only ever called after something was added, and only in the thousands of
     * entries: a listener with a large library would otherwise carry every song
     * they ever heard around in a preferences file.
     */
    fun prune() {
        if (tracks.size > MAX_TRACKS) {
            val keep = tracks.entries
                .sortedWith(
                    compareByDescending<Map.Entry<String, TrackTaste>> { kotlin.math.abs(it.value.score) }
                        .thenByDescending { it.value.lastPlayedAt },
                )
                .take(MAX_TRACKS)
                .mapTo(mutableSetOf()) { it.key }
            tracks.keys.retainAll(keep)
        }
        if (artists.size > MAX_ARTISTS) trim(artists, MAX_ARTISTS)
        if (albums.size > MAX_ALBUMS) trim(albums, MAX_ALBUMS)
    }

    /** Forgets everything; see Personalization.reset. */
    fun clear() {
        tracks.clear()
        artists.clear()
        albums.clear()
        hours.clear()
        plays = 0
        skips = 0
        updatedAt = 0L
    }

    private fun trim(map: MutableMap<String, Double>, size: Int) {
        if (map.size <= size) return
        val keep = map.entries
            .sortedByDescending { kotlin.math.abs(it.value) }
            .take(size)
            .mapTo(mutableSetOf()) { it.key }
        map.keys.retainAll(keep)
    }

    private fun decayMap(map: MutableMap<String, Double>, factor: Double) {
        map.entries.forEach { it.setValue(it.value * factor) }
    }

    companion object {
        const val VERSION = 1

        /** Big enough for a library, small enough for a preferences file. */
        const val MAX_TRACKS = 600
        const val MAX_ARTISTS = 400
        const val MAX_ALBUMS = 300

        const val PLAY = 1.0
        const val COMPLETE = 1.6
        const val SKIP = -2.2
        const val LIKE = 6.0

        const val ARTIST_PLAY = 0.35
        const val ARTIST_COMPLETE = 0.5
        const val ALBUM_PLAY = 0.2
        const val ALBUM_COMPLETE = 0.3
        const val ARTIST_SKIP = -0.8
        const val ARTIST_LIKE = 2.5

        /** Half the weight goes after this long; see [decay]. */
        const val HALF_LIFE_DAYS = 30.0

        /** A month's day in milliseconds, for the half-life arithmetic. */
        private const val DAY_MS = 24L * 60 * 60 * 1000

        /** Keeps a score inside a range where one song cannot outweigh a library. */
        const val SCORE_FLOOR = -20.0
        const val SCORE_CEILING = 40.0

        fun clamp(value: Double): Double = value.coerceIn(SCORE_FLOOR, SCORE_CEILING)

        fun decaySince(from: Long, to: Long): Double {
            if (from <= 0L || to <= from) return 1.0
            val days = (to - from).toDouble() / DAY_MS
            return exp(-ln2 * days / HALF_LIFE_DAYS)
        }

        private const val ln2 = 0.6931471805599453

        fun hourKey(at: Long): String {
            val hour = java.util.Calendar.getInstance()
                .apply { timeInMillis = at }
                .get(java.util.Calendar.HOUR_OF_DAY)
            return hour.coerceIn(0, 23).toString()
        }

        private fun Double?.orZero(): Double = this ?: 0.0

        private fun finite(value: Double): Double = if (value.isFinite()) value else 0.0
    }
}

/**
 * The parts of a track the profile needs, in one shape.
 *
 * The app has three track types — the catalogue's, the queue's and the
 * player's media item — and ranking has no business knowing which one it was
 * given.
 */
data class ProfileTrack(
    val uri: String,
    val artists: List<String> = emptyList(),
    val album: String = "",
    val durationMs: Long = 0L,
    val genre: String? = null,
    val language: String? = null,
    /** Tempo, when the source gives one; never invented. */
    val bpm: Float? = null,
)
