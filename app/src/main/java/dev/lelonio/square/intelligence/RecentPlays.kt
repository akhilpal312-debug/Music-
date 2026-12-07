package dev.lelonio.square.intelligence

import kotlinx.serialization.Serializable

/**
 * One song heard, kept for the anti-repeat rules.
 *
 * Timestamped rather than only ordered because a cooldown in songs and a
 * penalty in minutes are different questions: "not in the last fifty" is about
 * a library, "not again in the next three hours" is about a session.
 */
@Serializable
data class PlayRecord(
    val uri: String,
    val at: Long,
    val artists: List<String> = emptyList(),
    val album: String = "",
    val playedMs: Long = 0L,
    val completed: Boolean = false,
    val skipped: Boolean = false,
)

/**
 * What was played recently, newest last.
 *
 * A queue of its own rather than a view over [dev.lelonio.square.data.ListeningStore]:
 * that history is per account, capped by what the account remembers, and does
 * not record skips at all. This one is the recommender's own short memory and
 * is written with it, so the two cannot get out of step.
 */
@Serializable
data class RecentPlays(
    var records: MutableList<PlayRecord> = mutableListOf(),
) {

    /** The songs in play order, newest last. */
    fun ordered(): List<PlayRecord> = records

    /**
     * How long ago [uri] was played, in songs: 1 is the song before the current
     * one, 0 is now. [Int.MAX_VALUE] when it has not been played at all.
     */
    fun distanceOf(uri: String): Int {
        for (index in records.indices.reversed()) {
            if (records[index].uri == uri) return records.size - 1 - index
        }
        return Int.MAX_VALUE
    }

    /**
     * The same, for an artist: the closest any of their songs was played.
     *
     * Read from both sides of the collaboration: a track credited to two
     * artists counts for both, which is what "the same artist twice in a row"
     * means to a listener.
     */
    fun artistDistance(artists: List<String>): Int {
        var best = Int.MAX_VALUE
        for (index in records.indices.reversed()) {
            val record = records[index]
            if (record.artists.any { it in artists }) {
                best = minOf(best, records.size - 1 - index)
            }
        }
        return best
    }

    /** How many of the last [within] songs were on [album]. */
    fun albumCount(album: String, within: Int = 12): Int {
        if (album.isBlank()) return 0
        return records.takeLast(within).count { it.album == album }
    }

    /** Whether [uri] was left early less than [windowMs] ago. */
    fun skippedRecently(uri: String, now: Long, windowMs: Long): Boolean =
        records.asReversed().any {
            it.uri == uri && it.skipped && now - it.at <= windowMs
        }

    /** Share of the last [within] songs that were skipped. */
    fun skipRate(within: Int = 8): Double {
        val recent = records.takeLast(within)
        if (recent.isEmpty()) return 0.0
        return recent.count { it.skipped }.toDouble() / recent.size
    }

    /** Share of the last [within] songs that were heard out. */
    fun completionRate(within: Int = 8): Double {
        val recent = records.takeLast(within)
        if (recent.isEmpty()) return 0.0
        return recent.count { it.completed }.toDouble() / recent.size
    }

    /** Adds a play, keeping the history to [max] songs. */
    fun add(record: PlayRecord, max: Int = MAX) {
        records += record
        if (records.size > max) records.subList(0, records.size - max).clear()
    }

    /**
     * Settles how a play ended.
     *
     * The play was added when it started, so that a track playing right now is
     * already inside the cooldown; this only fills in what happened next.
     */
    fun finished(uri: String, playedMs: Long, completed: Boolean) {
        // The newest record for the uri, which is the play that just ended:
        // looked up by uri rather than by timestamp because the record was
        // written when the song started, not when it stopped.
        val index = records.indexOfLast { it.uri == uri }
        if (index < 0) {
            add(
                PlayRecord(
                    uri = uri,
                    at = System.currentTimeMillis(),
                    playedMs = playedMs,
                    completed = completed,
                    skipped = !completed,
                ),
            )
            return
        }
        records[index] = records[index].copy(
            playedMs = playedMs,
            completed = completed,
            skipped = !completed,
        )
    }

    /** Adds a skip for a song that was not in the history, e.g. one tapped past. */
    fun skipped(track: ProfileTrack, at: Long, playedMs: Long) {
        add(
            PlayRecord(
                uri = track.uri,
                at = at,
                artists = track.artists,
                album = track.album,
                playedMs = playedMs,
                completed = false,
                skipped = true,
            ),
        )
    }

    fun clear() = records.clear()

    companion object {
        /** About a fortnight of ordinary listening; the cooldown needs the tail. */
        const val MAX = 200
    }
}
