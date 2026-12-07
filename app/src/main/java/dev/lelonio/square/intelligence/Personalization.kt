package dev.lelonio.square.intelligence

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * Comfort's own memory of what this listener likes, kept on the phone.
 *
 * The recommendation engine is only as good as what it is told, so this is
 * where playing, skipping, finishing and liking enter it, and where the
 * resulting profile is kept between launches. A single JSON blob in the app's
 * preferences: small enough that saving it on every change is cheap, and
 * versioned so a later release can migrate it rather than throw it away.
 *
 * Nothing leaves the device. There is no upload, no account and no cloud copy;
 * [reset] deletes the profile outright, which is the whole of the privacy story
 * and is why it is offered as a setting.
 */
class Personalization(context: Context) {

    /** The profile as stored. */
    @Serializable
    data class Profile(
        var version: Int = VERSION,
        var enabled: Boolean = true,
        var manualMood: String? = null,
        var taste: Taste = Taste(),
        var recent: RecentPlays = RecentPlays(),
    )

    /** What the settings screen shows: how much is known, and what it expects. */
    data class Summary(
        val enabled: Boolean = true,
        val mood: Mood = Mood.CHILL,
        val confidence: Double = 0.0,
        val tracks: Int = 0,
        val artists: Int = 0,
        val plays: Int = 0,
        val skips: Int = 0,
        /** The context chosen by hand, or null while it is predicted. */
        val chosen: Mood? = null,
    )

    private val prefs = context.applicationContext
        .getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private val lock = Any()

    private var profile: Profile = load()

    private val _summary = MutableStateFlow(summarize(System.currentTimeMillis()))

    /** Live, so the settings screen can show what has been learned. */
    val summary: StateFlow<Summary> = _summary.asStateFlow()

    /** Whether the engine is allowed to reorder what plays. */
    val enabled: Boolean get() = synchronized(lock) { profile.enabled }

    /** The listener's chosen context, or null when it is being predicted. */
    val chosenMood: Mood? get() = synchronized(lock) { Mood.of(profile.manualMood) }

    fun setEnabled(value: Boolean) = update { it.enabled = value }

    /**
     * Takes a context by hand, or hands it back to the model with null.
     *
     * Optional by design: the predicted context is good enough to play from,
     * and asking would be the questionnaire this engine exists to avoid.
     */
    fun setChosenMood(mood: Mood?) = update { it.manualMood = mood?.name }

    /** What the moment looks like, predicted or chosen. */
    fun moodNow(now: Long = System.currentTimeMillis()): MoodGuess = synchronized(lock) {
        val taste = profile.taste
        val recent = profile.recent
        MoodModel.infer(
            taste = taste,
            now = now,
            recentSkipRate = recent.skipRate(),
            recentCompletionRate = recent.completionRate(),
            manual = Mood.of(profile.manualMood),
        )
    }

    /**
     * A song has started.
     *
     * Recorded at the start rather than at the end so that it is inside the
     * cooldown while it is still playing: skipping it, then immediately asking
     * for something else, must not offer the same song back.
     */
    fun started(track: ProfileTrack, at: Long = System.currentTimeMillis()) = update { profile ->
        if (track.uri.isBlank()) return@update
        profile.taste.notePlay(track, at)
        profile.recent.add(
            PlayRecord(
                uri = track.uri,
                at = at,
                artists = track.artists,
                album = track.album,
            ),
        )
    }

    /**
     * A song is over, one way or the other.
     *
     * [autoAdvanced] is whether it ended by itself rather than being skipped,
     * which is the difference between a completion and a skip — the strongest
     * pair of signals the engine has, and the only ones a listener gives
     * without doing anything at all.
     */
    fun finished(
        track: ProfileTrack,
        at: Long = System.currentTimeMillis(),
        playedMs: Long,
        autoAdvanced: Boolean,
    ) = update { profile ->
        if (track.uri.isBlank()) return@update
        val completed = autoAdvanced || heardOut(track, playedMs)
        if (completed) {
            profile.taste.noteCompletion(track, at)
            profile.recent.finished(track.uri, playedMs, completed = true)
        } else {
            profile.taste.noteSkip(track, at)
            profile.recent.finished(track.uri, playedMs, completed = false)
        }
    }

    /** The heart in the player, as a signal. */
    fun liked(
        track: ProfileTrack,
        liked: Boolean,
        at: Long = System.currentTimeMillis(),
    ) = update { it.taste.noteLiked(track, at, liked) }

    /**
     * Reorders [tracks] into the order they should play.
     *
     * @param librarySize how many songs the source can choose from, which is
     *   what the cooldown is scaled by; pass [tracks].size when the candidates
     *   are all there is.
     * @param repeatEnabled true when the listener has asked for a repeat, which
     *   deliberately switches the anti-repeat rules off.
     */
    fun rank(
        tracks: List<ProfileTrack>,
        now: Long = System.currentTimeMillis(),
        librarySize: Int = tracks.size,
        repeatEnabled: Boolean = false,
    ): List<ProfileTrack> {
        if (tracks.size < 2) return tracks
        val snapshot = synchronized(lock) { profile }
        if (!snapshot.enabled) return tracks
        val guess = MoodModel.infer(
            taste = snapshot.taste,
            now = now,
            recentSkipRate = snapshot.recent.skipRate(),
            recentCompletionRate = snapshot.recent.completionRate(),
            manual = Mood.of(snapshot.manualMood),
        )
        val config = RankingConfig.of(librarySize, repeatEnabled)
        return Recommender.rank(tracks, snapshot.taste, snapshot.recent, guess, now, config)
    }

    /** How [tracks] were scored, for tests and for the diagnostic log. */
    fun ranked(
        tracks: List<ProfileTrack>,
        now: Long = System.currentTimeMillis(),
        librarySize: Int = tracks.size,
        repeatEnabled: Boolean = false,
    ): List<Ranked> {
        val snapshot = synchronized(lock) { profile }
        val guess = MoodModel.infer(
            taste = snapshot.taste,
            now = now,
            recentSkipRate = snapshot.recent.skipRate(),
            recentCompletionRate = snapshot.recent.completionRate(),
            manual = Mood.of(snapshot.manualMood),
        )
        return Recommender.rankScored(
            tracks,
            snapshot.taste,
            snapshot.recent,
            guess,
            now,
            RankingConfig.of(librarySize, repeatEnabled),
        )
    }

    /** Forgets everything this engine learned. */
    fun reset() = update { profile ->
        profile.taste.clear()
        profile.recent.clear()
        profile.manualMood = null
    }

    /** A finished play: either heard through, or long enough to have been. */
    private fun heardOut(track: ProfileTrack, playedMs: Long): Boolean {
        if (playedMs <= 0) return false
        return if (track.durationMs > 0) {
            playedMs >= (track.durationMs * HEARD_SHARE).toLong()
        } else {
            playedMs >= UNKNOWN_LENGTH_MS
        }
    }

    private fun update(change: (Profile) -> Unit) {
        synchronized(lock) {
            change(profile)
            // Bumped on every change so a profile written by an older release
            // is recognisable when it is read back.
            profile.version = VERSION
            save(profile)
        }
        _summary.value = summarize(System.currentTimeMillis())
    }

    private fun summarize(now: Long): Summary {
        val snapshot = synchronized(lock) { profile }
        val guess = MoodModel.infer(
            taste = snapshot.taste,
            now = now,
            recentSkipRate = snapshot.recent.skipRate(),
            recentCompletionRate = snapshot.recent.completionRate(),
            manual = Mood.of(snapshot.manualMood),
        )
        return Summary(
            enabled = snapshot.enabled,
            mood = guess.mood,
            confidence = guess.confidence,
            tracks = snapshot.taste.tracks.size,
            artists = snapshot.taste.artists.size,
            plays = snapshot.taste.plays,
            skips = snapshot.taste.skips,
            chosen = Mood.of(snapshot.manualMood),
        )
    }

    private fun load(): Profile {
        val stored = prefs.getString(KEY_PROFILE, null) ?: return Profile()
        return runCatching { json.decodeFromString(Profile.serializer(), stored) }
            .getOrElse {
                // A profile that cannot be read is not a reason to fail to
                // start: the next play begins a new one, and the old blob is
                // left in place until then rather than being deleted on a
                // parse that might have been interrupted.
                android.util.Log.w(TAG, "could not read the listening profile", it)
                Profile()
            }
    }

    private fun save(profile: Profile) {
        runCatching {
            prefs.edit().putString(KEY_PROFILE, json.encodeToString(Profile.serializer(), profile)).apply()
        }.onFailure { android.util.Log.w(TAG, "could not save the listening profile", it) }
    }

    companion object {
        private const val TAG = "ComfortPersonalization"
        private const val PREFERENCES = "comfort_personalization"
        private const val KEY_PROFILE = "profile"

        /** Bump only with a migration in [load]; see the requirement. */
        const val VERSION = 1

        /** Share of a song that counts as having heard it. */
        const val HEARD_SHARE = 0.6

        /** The same, for a track whose length is not known. */
        const val UNKNOWN_LENGTH_MS = 90_000L
    }
}
