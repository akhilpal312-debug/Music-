package dev.lelonio.square.backend.lyrics

import dev.lelonio.square.data.LyricLine
import dev.lelonio.square.data.LyricWord
import dev.lelonio.square.data.Lyrics
import dev.lelonio.square.data.LyricsCredit
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject

/**
 * Lyrics from Lastwave, a community catalogue that answers in its own JSON.
 *
 * One request by title, artist and length. The answer says whether it is timed
 * to the line or to the word, and gives each line's words with their own
 * times, so nothing has to be parsed out of a text format.
 *
 * Its terms ask for two things this does: a User-Agent that names the app, and
 * the words shown under the name "Lastwave Lyrics" with a link to
 * clashgram.org — which is what [credit] is for. It asks for no more than 30
 * requests a minute per address, and it forbids mirroring the catalogue; one
 * lookup per song is neither.
 */
object LastWave {

    private val http = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .callTimeout(9, TimeUnit.SECONDS)
        .build()

    suspend fun lyrics(title: String, artist: String, durationMs: Long): Lyrics? =
        withContext(Dispatchers.IO) {
            val cleaned = title.songTitle()
            if (cleaned.isBlank()) return@withContext null
            val url = buildString {
                append(API).append("/v1/lyrics?title=").append(encode(cleaned))
                append("&artist=").append(encode(artist.primaryArtist()))
                if (durationMs > 0) {
                    append("&duration_ms=").append(durationMs)
                    // The catalogue matches within a tolerance of its own; this
                    // says how far apart two lengths may be and still be the
                    // same recording.
                    append("&tolerance=").append(MAX_DRIFT_MS / 1000)
                }
            }
            val body = get(url) ?: return@withContext null
            parse(runCatching { JSONObject(body) }.getOrNull() ?: return@withContext null)
        }

    /** The lines and their words, as the answer gives them. */
    internal fun parse(json: JSONObject): Lyrics? {
        val lines = json.optJSONArray("lines") ?: return null
        val parsed = (0 until lines.length()).mapNotNull { index ->
            val line = lines.optJSONObject(index) ?: return@mapNotNull null
            val start = line.optLong("start", -1L).takeIf { it >= 0 } ?: return@mapNotNull null
            val text = line.optString("text").trim()
            if (text.isEmpty()) return@mapNotNull null
            val words = line.optJSONArray("words")?.let { array ->
                (0 until array.length()).mapNotNull { at ->
                    val word = array.optJSONObject(at) ?: return@mapNotNull null
                    val wordText = word.optString("text").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                    val wordStart = word.optLong("start", start)
                    val end = word.optLong("end", wordStart)
                    LyricWord(wordStart, maxOf(end, wordStart), wordText)
                }
            }.orEmpty()
            LyricLine(startTimeMs = start, text = text, words = words)
        }
        return parsed.takeIf { it.isNotEmpty() }?.let { Lyrics(it, synced = true) }
    }

    /** Null on anything but a 200, which includes the 404 for "not in the catalogue". */
    private fun get(url: String): String? = runCatching {
        val request = Request.Builder()
            .url(url)
            .header("Accept", "application/json")
            .header("User-Agent", USER_AGENT)
            .build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) null else response.body?.string()?.takeIf(String::isNotBlank)
        }
    }.getOrNull()

    private fun encode(value: String): String = URLEncoder.encode(value, "UTF-8")

    /** The name and the link the service's terms ask to be shown with its words. */
    internal val credit = LyricsCredit(provider = "Lastwave Lyrics", providerUrl = "https://clashgram.org")

    /** Further apart than this, the answer is another recording. */
    private const val MAX_DRIFT_MS = 4_000L

    private const val API = "https://clashgram.org"

    private const val USER_AGENT = "Comfort/1.2.4 (https://github.com/akhilpal312-debug/Music-)"
}
