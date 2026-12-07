package dev.lelonio.square.intelligence

import java.util.Calendar
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The rules the queue is chosen by, tested without a phone.
 *
 * Everything the recommender needs is a value passed in — the profile, the
 * history, the context and the clock — so these run as ordinary JVM tests and
 * the behaviour they pin down is the behaviour the player gets.
 */
class RecommenderTest {

    private fun track(id: String, artist: String = "artist:$id", album: String = "album:$id") =
        ProfileTrack(
            uri = "spotify:track:$id",
            artists = listOf(artist),
            album = album,
            durationMs = 180_000,
        )

    private fun played(track: ProfileTrack, at: Long = 1_000L, skipped: Boolean = false) =
        PlayRecord(
            uri = track.uri,
            at = at,
            artists = track.artists,
            album = track.album,
            skipped = skipped,
            completed = !skipped,
        )

    private fun guess(mood: Mood = Mood.CHILL) = MoodGuess(
        mood = mood,
        confidence = 1.0,
        distribution = Mood.entries.associateWith { if (it == mood) 1.0 else 0.0 },
    )

    // -- anti-repeat ---------------------------------------------------------

    @Test
    fun `the cooldown is fifty songs in a large library and smaller in a small one`() {
        assertEquals(50, RankingConfig.of(400).trackCooldown)
        assertTrue(RankingConfig.of(10).trackCooldown < 10)
        assertEquals(1, RankingConfig.of(3).trackCooldown)
    }

    @Test
    fun `a song just played is not offered while there is an alternative`() {
        val a = track("a")
        val b = track("b")
        val c = track("c")
        val history = RecentPlays().apply { add(played(a)) }

        val ranked = Recommender.rank(
            candidates = listOf(a, b, c),
            taste = Taste(),
            history = history,
            guess = guess(),
            now = 2_000L,
            config = RankingConfig.of(3),
        )

        assertFalse(ranked.any { it.uri == a.uri })
        assertEquals(2, ranked.size)
    }

    @Test
    fun `a library of one still plays`() {
        val only = track("only")
        val history = RecentPlays().apply { add(played(only)) }

        val ranked = Recommender.rank(
            listOf(only), Taste(), history, guess(), 2_000L, RankingConfig.of(1),
        )

        // Nothing survived the rules, so they are eased rather than leaving the
        // queue with nothing to play.
        assertEquals(listOf(only.uri), ranked.map { it.uri })
    }

    @Test
    fun `the same artist does not play twice in a row`() {
        val first = track("a1", artist = "A")
        val sameArtist = track("a2", artist = "A")
        val other = track("b1", artist = "B")
        val history = RecentPlays().apply { add(played(first)) }

        val ranked = Recommender.rank(
            candidates = listOf(sameArtist, other),
            taste = Taste(),
            history = history,
            guess = guess(),
            now = 2_000L,
            config = RankingConfig.of(200),
        )

        assertEquals(other.uri, ranked.first().uri)
        assertFalse(ranked.any { it.uri == sameArtist.uri })
    }

    @Test
    fun `one album cannot take over the queue`() {
        val r1 = track("r1", artist = "A", album = "R")
        val r2 = track("r2", artist = "A", album = "R")
        val r3 = track("r3", artist = "A", album = "R")
        val other = track("o1", artist = "B", album = "O")
        val history = RecentPlays().apply {
            add(played(r1))
            add(played(r2))
        }

        val ranked = Recommender.rank(
            candidates = listOf(r3, other),
            taste = Taste(),
            history = history,
            guess = guess(),
            now = 2_000L,
            config = RankingConfig.of(200),
        )

        assertEquals(other.uri, ranked.first().uri)
    }

    @Test
    fun `repeat mode switches the rules off`() {
        val a = track("a")
        val history = RecentPlays().apply { add(played(a)) }

        val ranked = Recommender.rank(
            candidates = listOf(a),
            taste = Taste(),
            history = history,
            guess = guess(),
            now = 2_000L,
            config = RankingConfig.of(1, repeatEnabled = true),
        )

        assertEquals(listOf(a.uri), ranked.map { it.uri })
    }

    // -- learning ------------------------------------------------------------

    @Test
    fun `a completed song outranks one that was only started`() {
        val heardOut = track("heardOut")
        val started = track("started")
        val taste = Taste().apply {
            notePlay(heardOut, 1_000L)
            noteCompletion(heardOut, 2_000L)
            notePlay(started, 1_000L)
        }

        val scored = Recommender.rankScored(
            candidates = listOf(started, heardOut),
            taste = taste,
            history = RecentPlays(),
            guess = guess(),
            now = 3_000L,
            config = RankingConfig.of(200),
        )

        assertEquals(heardOut.uri, scored.first().track.uri)
    }

    @Test
    fun `a skipped song is pushed down`() {
        val skipped = track("skipped")
        val fresh = track("fresh")
        val taste = Taste().apply {
            notePlay(skipped, 1_000L)
            noteSkip(skipped, 2_000L)
            notePlay(fresh, 1_000L)
        }

        val scored = Recommender.rankScored(
            candidates = listOf(skipped, fresh),
            taste = taste,
            history = RecentPlays(),
            guess = guess(),
            now = 3_000L,
            config = RankingConfig.of(200),
        )

        assertEquals(fresh.uri, scored.first().track.uri)
        assertTrue(scored.first { it.track.uri == skipped.uri }.score < 0.0)
    }

    @Test
    fun `a liked song outranks a played one`() {
        val liked = track("liked")
        val playedOnce = track("played")
        val taste = Taste().apply {
            notePlay(liked, 1_000L)
            noteLiked(liked, 1_000L, liked = true)
            notePlay(playedOnce, 1_000L)
            notePlay(playedOnce, 1_500L)
        }

        val scored = Recommender.rankScored(
            listOf(playedOnce, liked), taste, RecentPlays(), guess(), 2_000L, RankingConfig.of(200),
        )

        assertEquals(liked.uri, scored.first().track.uri)
    }

    @Test
    fun `weights decay with age`() {
        val month = 30L * 24 * 60 * 60 * 1000
        val taste = Taste().apply { notePlay(track("a"), 1_000L) }
        val before = taste.trackScore("spotify:track:a")
        taste.decay(1_000L + month)

        val after = taste.trackScore("spotify:track:a")
        assertEquals(before / 2, after, 0.05)
    }

    // -- context -------------------------------------------------------------

    @Test
    fun `three in the morning is not predicted as a workout`() {
        val at = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 3)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis

        val result = MoodModel.infer(Taste(), at)
        val distribution = result.distribution

        assertTrue(distribution.getValue(Mood.WORKOUT) < distribution.getValue(Mood.MELANCHOLIC))
        assertEquals(1.0, distribution.values.sum(), 0.0001)
    }

    @Test
    fun `a chosen context wins over the prediction`() {
        val result = MoodModel.infer(Taste(), System.currentTimeMillis(), manual = Mood.FOCUS)
        assertEquals(Mood.FOCUS, result.mood)
        assertEquals(1.0, result.confidence, 0.0001)
    }

    @Test
    fun `a session skipped through moves the guess away from the busy contexts`() {
        val at = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 18)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis

        val busy = MoodModel.infer(Taste(), at)
        val skipping = MoodModel.infer(Taste(), at, recentSkipRate = 0.9, recentCompletionRate = 0.0)

        assertTrue(
            skipping.distribution.getValue(Mood.WORKOUT) < busy.distribution.getValue(Mood.WORKOUT),
        )
    }
}
