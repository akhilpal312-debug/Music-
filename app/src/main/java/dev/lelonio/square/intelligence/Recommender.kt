package dev.lelonio.square.intelligence

import kotlin.math.ln

/**
 * The rule set the queue is chosen by.
 *
 * Every number here is a policy rather than a measurement, so they are named,
 * gathered in one place and covered by tests: a suggestion that feels wrong
 * should be traceable to one of them.
 */
data class RankingConfig(
    /** Songs that must not come back; fewer in a small library, see [of]. */
    val trackCooldown: Int = 50,
    /** 1 means "not the artist who is playing right now". */
    val artistCooldown: Int = 1,
    /** Songs looked back over when counting records. */
    val albumWindow: Int = 12,
    /** Records allowed within that window. */
    val albumLimit: Int = 2,
    /** A skip this recent makes a song a bad idea even before the cooldown. */
    val skipCooldownMs: Long = 30 * 60 * 1000L,
    /** How much a song never heard before is worth. */
    val discoveryBonus: Double = 0.9,
    /** Off while the listener has asked for a repeat: they meant it. */
    val repeatEnabled: Boolean = false,
    /** Weight on how recently a song was heard, for everything outside the cooldown. */
    val recencyWeight: Double = 0.9,
) {
    companion object {
        /**
         * The rules for a library of [librarySize] songs.
         *
         * Fifty is the right cooldown for a library worth shuffling; it is
         * impossible in one of fifteen songs, and a player that refuses to play
         * anything because of its own rules is worse than a repeat. The window
         * is therefore half the library, and never more than fifty.
         */
        fun of(librarySize: Int, repeatEnabled: Boolean = false): RankingConfig {
            val cooldown = when {
                librarySize <= 0 -> 0
                librarySize < 6 -> 1
                else -> (librarySize / 2).coerceIn(2, 50)
            }
            return RankingConfig(trackCooldown = cooldown, repeatEnabled = repeatEnabled)
        }
    }
}

/** A candidate, with the score it was given and why. */
data class Ranked(
    val track: ProfileTrack,
    val score: Double,
    val parts: Map<String, Double>,
)

/**
 * Chooses what to play next.
 *
 * The whole of it is one pure function: given the profile, the recent history,
 * the predicted context and the candidates the source offered, it says which
 * song and why. Nothing here touches the network, the clock or the disk, which
 * is what makes the behaviour testable and what keeps it cheap enough to run
 * while a song is ending.
 *
 * Two passes. The first drops what the anti-repeat rules forbid. If that
 * leaves nothing — a library of five songs, a queue all from one record — the
 * second pass keeps everything, penalised, because relevance matters more than
 * a diversity number.
 */
object Recommender {

    /**
     * Sorts [candidates] best first.
     *
     * @param now the wall clock, for the skip cooldown.
     * @param guess the context predicted for this session.
     * @return the same tracks, reordered, with nothing dropped.
     */
    fun rank(
        candidates: List<ProfileTrack>,
        taste: Taste,
        history: RecentPlays,
        guess: MoodGuess,
        now: Long,
        config: RankingConfig,
    ): List<ProfileTrack> = rankScored(candidates, taste, history, guess, now, config).map { it.track }

    /** As [rank], with the score and its parts kept for tests and diagnostics. */
    fun rankScored(
        candidates: List<ProfileTrack>,
        taste: Taste,
        history: RecentPlays,
        guess: MoodGuess,
        now: Long,
        config: RankingConfig,
    ): List<Ranked> {
        val distinct = candidates.distinctBy { it.uri }
        if (distinct.isEmpty()) return emptyList()

        val scored = distinct.mapIndexed { index, track ->
            index to score(track, taste, history, guess, now, config)
        }

        if (config.repeatEnabled) {
            return scored.sortedWith(byScore).map { it.second }
        }

        val allowed = scored.filter { (_, ranked) -> permitted(ranked.track, history, now, config) }
        val chosen = if (allowed.isNotEmpty()) allowed else scored.map { (index, ranked) ->
            // Nothing survived. The same order, but with a note that it had to
            // be eased, so the log can say why a repeat happened.
            index to ranked.copy(parts = ranked.parts + ("eased" to 1.0))
        }
        return chosen.sortedWith(byScore).map { it.second }
    }

    /** Score first, then the order the source gave, so ties stay stable. */
    private val byScore = compareByDescending<Pair<Int, Ranked>> { it.second.score }.thenBy { it.first }

    /**
     * Whether a candidate may play now.
     *
     * The cooldown is about the same song; the artist and album rules are about
     * the same *session*. Both are only ever applied above the alternatives, so
     * a queue of one artist still plays.
     */
    fun permitted(track: ProfileTrack, history: RecentPlays, now: Long, config: RankingConfig): Boolean {
        if (config.repeatEnabled) return true
        val distance = history.distanceOf(track.uri)
        if (distance < config.trackCooldown) return false
        if (history.skippedRecently(track.uri, now, config.skipCooldownMs) &&
            history.distanceOf(track.uri) < config.trackCooldown
        ) {
            return false
        }
        if (config.artistCooldown > 0 &&
            history.artistDistance(track.artists) < config.artistCooldown
        ) {
            return false
        }
        if (history.albumCount(track.album, config.albumWindow) >= config.albumLimit) return false
        return true
    }

    /**
     * One candidate's score, and the parts it was made of.
     *
     * Weights are in the order the product asks for them: what this listener
     * thinks of the song, how it fits the moment, then how recently it was
     * heard and how much that has worn off.
     */
    fun score(
        track: ProfileTrack,
        taste: Taste,
        history: RecentPlays,
        guess: MoodGuess,
        now: Long,
        config: RankingConfig,
    ): Ranked {
        val entry = taste.tracks[track.uri]
        val parts = LinkedHashMap<String, Double>()

        // What the listener has made of this song, and of who made it.
        val preference = taste.trackScore(track.uri) * PREFERENCE
        parts["preference"] = preference
        val artist = taste.artistScore(track.artists) * ARTIST
        parts["artist"] = artist
        val album = taste.albumScore(track.album) * ALBUM
        parts["album"] = album
        val liked = if (entry?.liked == true) LIKED else 0.0
        parts["liked"] = liked

        // How it fits the predicted context.
        val context = MoodModel.affinity(guess.mood, track, taste, now, guess.distribution) * CONTEXT
        parts["context"] = context

        // Genre and language, where the source gives them. Spotify's own
        // catalogue on this app does not, so this is a no-op rather than a
        // guess: a made-up genre is worse than no genre.
        val genre = genreFit(track, taste) * GENRE
        parts["genre"] = genre
        val language = 0.0
        parts["language"] = language

        // Their own history with it, not anyone else's popularity.
        val plays = entry?.plays ?: 0
        val popularity = ln(1.0 + plays) * POPULARITY
        parts["popularity"] = popularity

        val completions = entry?.completions ?: 0
        val skips = entry?.skips ?: 0
        val outcome = when {
            completions + skips == 0 -> 0.0
            else -> ((completions - skips).toDouble() / (completions + skips)) * OUTCOME
        }
        parts["outcome"] = outcome

        val skippedRecently = if (entry != null && entry.lastSkippedAt > 0 &&
            now - entry.lastSkippedAt <= config.skipCooldownMs
        ) {
            SKIPPED_RECENTLY
        } else {
            0.0
        }
        parts["recentSkip"] = skippedRecently

        // Discovery: something new is worth a little, because a profile that
        // only ever replays what it knows stops learning.
        val discovery = when {
            plays == 0 -> config.discoveryBonus
            plays <= 2 -> config.discoveryBonus * 0.4
            else -> 0.0
        }
        parts["discovery"] = discovery

        // Everything outside the cooldown still fades with distance, so the
        // song played fifty-first ago is not equal to one never heard.
        val distance = history.distanceOf(track.uri)
        val recency = if (distance == Int.MAX_VALUE) 0.0 else {
            -config.recencyWeight * (1.0 / (1.0 + distance / 10.0))
        }
        parts["recency"] = recency

        val total = parts.values.sum()
        return Ranked(track, total, parts)
    }

    /**
     * Genre fit, from the artist's own learned weight rather than a tag.
     *
     * Only used when a candidate actually carries a genre and the profile has
     * heard that genre before; otherwise 0. Kept as a hook so a source with
     * tags gains from them without the ranking changing shape.
     */
    private fun genreFit(track: ProfileTrack, taste: Taste): Double {
        val genre = track.genre ?: return 0.0
        val key = "genre:$genre"
        return when {
            taste.artists.isEmpty() -> 0.0
            else -> (taste.artists[key] ?: taste.artists[genre] ?: 0.0).coerceIn(-2.0, 2.0)
        }
    }

    const val PREFERENCE = 0.9
    const val ARTIST = 0.5
    const val ALBUM = 0.2
    const val LIKED = 2.5
    const val CONTEXT = 1.0
    const val GENRE = 0.4
    const val POPULARITY = 0.6
    const val OUTCOME = 1.2
    const val SKIPPED_RECENTLY = -4.0
}
