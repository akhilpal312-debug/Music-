package dev.lelonio.square.backend.lyrics

import dev.lelonio.square.data.LyricLine
import dev.lelonio.square.data.LyricWord
import dev.lelonio.square.data.Lyrics
import dev.lelonio.square.data.LyricsCredit
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlin.math.abs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject

/**
 * Lyrics from SimpMusic's open lyrics service.
 *
 * A community archive, like LrcLib, but one that also carries word-timed
 * lines: its answers have a plain text, a line-timed LRC and, for the songs it
 * has them for, a rich sync. The code is MIT and the read endpoints need no
 * key; the README asks for no more than 30 requests a minute per address,
 * which one lookup per song is far under.
 *
 * Two requests: a search that names candidates by video id, then the words for
 * the closest one. A miss answers null, as everywhere else here.
 */
object SimpMusic {

    private val http = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .callTimeout(9, TimeUnit.SECONDS)
        .build()

    suspend fun lyrics(title: String, artist: String, durationMs: Long): Lyrics? =
        withContext(Dispatchers.IO) {
            val cleaned = title.songTitle()
            if (cleaned.isBlank()) return@withContext null
            val videoId = search(cleaned, artist.primaryArtist(), durationMs) ?: return@withContext null
            val body = get("$API/$videoId") ?: return@withContext null
            val items = runCatching { JSONObject(body).optJSONArray("data") }.getOrNull()
                ?: return@withContext null
            val best = (0 until items.length())
                .mapNotNull { items.optJSONObject(it) }
                .firstOrNull { it.optString("syncedLyrics").isNotBlank() || it.optString("plainLyric").isNotBlank() }
                ?: return@withContext null
            parse(best)?.takeIf { it.lines.isNotEmpty() }
        }

    /** The video id of the candidate closest in length, or null. */
    private fun search(title: String, artist: String, durationMs: Long): String? {
        val query = listOf(title, artist).filter { it.isNotBlank() }.joinToString(" ")
        val body = get("$API/search?q=${encode(query)}&limit=5") ?: return null
        val results = runCatching { JSONObject(body).optJSONArray("data") }.getOrNull() ?: return null
        return (0 until results.length())
            .mapNotNull { results.optJSONObject(it) }
            .mapNotNull { item ->
                val id = item.optString("videoId").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                val seconds = item.optDouble("durationSeconds", 0.0)
                val drift = if (durationMs > 0 && seconds > 0) abs(seconds * 1000 - durationMs) else 0.0
                // A cover or a live take timed to another master would sing
                // along out of step; the length is what tells them apart.
                if (durationMs > 0 && seconds > 0 && drift > MAX_DRIFT_MS) null else id to drift
            }
            .minByOrNull { it.second }
            ?.first
    }

    /** Word-timed first, then line-timed, then plain. */
    internal fun parse(item: JSONObject): Lyrics? {
        item.optString("richSyncLyrics").takeIf { it.isNotBlank() }?.let { rich ->
            parseRich(rich)?.takeIf { it.lines.any { line -> line.words.isNotEmpty() } }?.let { return it }
        }
        item.optString("syncedLyrics").takeIf { it.isNotBlank() }?.let { synced ->
            Lrc.parse(synced)?.let { return it }
        }
        item.optString("plainLyric").takeIf { it.isNotBlank() }?.let { plain ->
            Lrc.plain(plain)?.let { return it }
        }
        return null
    }

    /**
     * The rich sync: a JSON array of lines, each with a start and its words.
     *
     * The service has changed the names of these fields before, so each is
     * read under the names it has been seen with, and anything that does not
     * read is left out rather than guessed at. Null when nothing reads, which
     * sends the caller to the LRC.
     */
    internal fun parseRich(raw: String): Lyrics? {
        val array = runCatching { JSONArray(raw) }.getOrNull() ?: return null
        val lines = (0 until array.length()).mapNotNull { index ->
            val line = array.optJSONObject(index) ?: return@mapNotNull null
            val start = time(line, "startTimeMs", "startTime", "start", "t") ?: return@mapNotNull null
            val words = line.optJSONArray("words") ?: line.optJSONArray("w")
            val text = line.optString("text").takeIf { it.isNotBlank() }
                ?: line.optString("line").takeIf { it.isNotBlank() }
                ?: words?.let { array -> (0 until array.length()).joinToString("") { at -> wordText(array.opt(at)) } }
                ?: return@mapNotNull null
            val timed = words?.let { array ->
                (0 until array.length()).mapNotNull { at ->
                    val word = array.opt(at)
                    val text = wordText(word).takeIf { it.isNotBlank() } ?: return@mapNotNull null
                    val fields = word as? JSONObject
                    val wordStart = fields?.let { time(it, "startTimeMs", "startTime", "start", "t") } ?: start
                    val end = fields?.let { time(it, "endTimeMs", "endTime", "end") } ?: wordStart
                    LyricWord(wordStart, maxOf(end, wordStart), text)
                }
            }.orEmpty()
            LyricLine(startTimeMs = start, text = text.trim(), words = timed)
        }
        return lines.takeIf { it.isNotEmpty() }?.let { Lyrics(it, synced = true) }
    }

    private fun wordText(word: Any?): String = when (word) {
        is String -> word
        is JSONObject -> word.optString("word").takeIf { it.isNotBlank() }
            ?: word.optString("text").takeIf { it.isNotBlank() }
            ?: word.optString("w")
        else -> ""
    }

    private fun time(json: JSONObject, vararg names: String): Long? {
        for (name in names) {
            if (!json.has(name)) continue
            val value = json.optDouble(name, -1.0)
            if (value >= 0) return value.toLong()
        }
        return null
    }

    /** Null on anything but a 200, which includes the 404 for "no match". */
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

    /** The credit the service's own page is shown under. */
    internal val credit = LyricsCredit(provider = "SimpMusic", providerUrl = "https://simpmusic.org")

    /** Further apart than this, the candidate is another recording. */
    private const val MAX_DRIFT_MS = 5_000.0

    private const val API = "https://api-lyrics.simpmusic.org/v1"

    private const val USER_AGENT = "Comfort (https://github.com/akhilpal312-debug/Music-)"
}
