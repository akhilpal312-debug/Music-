package dev.lelonio.square.intelligence

import kotlin.math.exp

/**
 * The listening contexts Comfort predicts between.
 *
 * These are preferences, not feelings: "this sounds like an evening", not
 * "you are sad". Nothing here is ever shown as a claim about the listener, and
 * nothing is inferred about their health.
 */
enum class Mood(val label: String) {
    CALM("Calm"),
    ENERGETIC("Energetic"),
    ROMANTIC("Romantic"),
    MELANCHOLIC("Emotional"),
    FOCUS("Focus"),
    WORKOUT("Workout"),
    TRAVEL("Travel"),
    CHILL("Chill"),
    ;

    companion object {
        fun of(id: String?): Mood? = entries.firstOrNull { it.name.equals(id, ignoreCase = true) }
    }
}

/** What the model thinks of the moment: the likeliest context and how sure it is. */
data class MoodGuess(
    val mood: Mood,
    val confidence: Double,
    val distribution: Map<Mood, Double>,
)

/**
 * Predicts the kind of listening a session is, from the clock and from how the
 * last few songs actually went.
 *
 * Deliberately probabilistic and deliberately quiet: the result only reorders
 * what would have played anyway, and the distribution it returns is what makes
 * a bad guess survivable — a 0.3 is a nudge, not a decision.
 *
 * No questionnaires, no prompts, and no claim that any of this is known. The
 * inputs are the hour of the day and the listener's own history at that hour.
 */
object MoodModel {

    /**
     * How much a context belongs to each hour, before anything is known about
     * the listener. Peaks are the obvious ones — evenings for calm, mornings
     * and early evenings for movement, late night for the slower end — and the
     * curve is wide enough that no hour is claimed outright.
     */
    private val peaks: Map<Mood, List<Int>> = mapOf(
        Mood.CALM to listOf(6, 21, 22, 23),
        Mood.ENERGETIC to listOf(8, 17, 18, 19),
        Mood.ROMANTIC to listOf(22, 23, 0, 1),
        Mood.MELANCHOLIC to listOf(2, 3, 4),
        Mood.FOCUS to listOf(9, 10, 11),
        Mood.WORKOUT to listOf(6, 7, 18),
        Mood.TRAVEL to listOf(7, 8, 16),
        Mood.CHILL to listOf(12, 13, 14, 15, 20),
    )

    /**
     * The guess for [now], given what is known.
     *
     * [recentSkipRate] is the share of the last handful of songs that were left
     * early, and [recentCompletionRate] the share heard out. A session that is
     * being skipped through pulls the guess away from the busy contexts and
     * towards the quiet ones; one heard out leaves it where the clock puts it.
     */
    fun infer(
        taste: Taste,
        now: Long,
        recentSkipRate: Double = 0.0,
        recentCompletionRate: Double = 0.0,
        manual: Mood? = null,
    ): MoodGuess {
        if (manual != null) {
            return MoodGuess(
                mood = manual,
                confidence = 1.0,
                distribution = Mood.entries.associateWith { if (it == manual) 1.0 else 0.0 },
            )
        }

        val hour = java.util.Calendar.getInstance()
            .apply { timeInMillis = now }
            .get(java.util.Calendar.HOUR_OF_DAY)

        val raw = Mood.entries.associateWith { mood ->
            val byClock = peaks[mood].orEmpty().maxOfOrNull { distanceWeight(hour, it) } ?: 0.05
            // How this hour has gone before, for this listener: the clock's
            // opinion corrected by their own.
            val learned = taste.hours[hour.toString()]
            val skipRate = learned?.skipRate ?: 0.0
            val plays = learned?.plays ?: 0
            val trust = (plays / (plays + 6.0)).coerceIn(0.0, 0.85)
            val busy = mood == Mood.ENERGETIC || mood == Mood.WORKOUT || mood == Mood.TRAVEL
            val own = if (busy) 1.0 - skipRate else 0.15 + skipRate
            byClock * (1.0 + trust * (own - 0.6))
        }

        // The last few songs, which say more about now than the hour does.
        val session = 1.0 + (recentCompletionRate - recentSkipRate).coerceIn(-0.7, 0.7)
        val adjusted = raw.mapValues { (mood, weight) ->
            val busy = mood == Mood.ENERGETIC || mood == Mood.WORKOUT || mood == Mood.TRAVEL
            if (busy) weight * session else weight * (2.0 - session)
        }

        val total = adjusted.values.sum().takeIf { it > 0.0 } ?: 1.0
        val distribution = adjusted.mapValues { (_, weight) -> weight / total }
        val best = distribution.maxByOrNull { it.value }?.key ?: Mood.CHILL
        return MoodGuess(best, distribution[best] ?: 1.0, distribution)
    }

    /** How strongly [hour] belongs to [peak]: 1 at the peak, tapering either side. */
    private fun distanceWeight(hour: Int, peak: Int): Double {
        val direct = kotlin.math.abs(hour - peak)
        val wrapped = 24 - direct
        val distance = minOf(direct, wrapped).toDouble()
        return exp(-(distance * distance) / 9.0)
    }

    /**
     * How much a context suits a track, from what the profile knows about it.
     *
     * The catalogue on this app's main source has no genre, energy or language
     * to rank on, so this is learned rather than looked up: a song that is
     * usually heard out in the evening is an evening song. Where the source
     * does give tempo ([ProfileTrack.bpm]), it is used as an extra signal
     * rather than as a substitute.
     */
    fun affinity(mood: Mood, track: ProfileTrack, taste: Taste, now: Long, distribution: Map<Mood, Double>): Double {
        val entry = taste.tracks[track.uri]
        val confidence = distribution[mood] ?: 0.0
        var score = confidence * 2.0

        // What the song's own record says it is like, when it says anything.
        if (track.bpm != null) {
            val busy = mood == Mood.ENERGETIC || mood == Mood.WORKOUT
            val quiet = mood == Mood.CALM || mood == Mood.CHILL || mood == Mood.FOCUS
            val fast = track.bpm >= 115f
            val slow = track.bpm <= 95f
            when {
                busy && fast -> score += 1.4
                quiet && slow -> score += 1.2
                busy && slow -> score -= 0.8
                quiet && fast -> score -= 0.6
            }
        }

        // A song skipped again and again, at roughly this hour, is not what the
        // hour is for.
        if (entry != null && entry.lastSkippedAt > 0) {
            val sameHour = hoursApart(entry.lastSkippedAt, now) < 1
            if (sameHour && entry.skips > entry.completions) score -= 1.0
        }
        return score
    }

    private fun hoursApart(a: Long, b: Long): Int {
        val diff = kotlin.math.abs(a - b)
        return (diff / (60 * 60 * 1000L)).toInt()
    }
}
