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
 * Lyrics from LiriQo, which gathers what several archives have for a song and
 * answers with the finest timing any of them has.
 *
 * One request by title, artist and length. The answer names the archive it
 * came from, says how finely it is timed, and gives the lines with their words
 * where the archive had them; a line-timed LRC and plain text come with it for
 * the songs where that is all there is.
 *
 * Its terms ask that the upstream archive's name be kept, which is why the
 * credit is the archive's and not LiriQo's, and that a stable client id be sent
 * with every request — [CLIENT_ID] is that. It publishes no numeric limit and
 * asks only that 429s be honoured, which the shared timeouts here do.
 */
object LiriQo {

    private val http = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(7, TimeUnit.SECONDS)
        .callTimeout(10, TimeUnit.SECONDS)
        .build()

    suspend fun lyrics(title: String, artist: String, durationMs: Long): Lyrics? =
        withContext(Dispatchers.IO) {
            val cleaned = title.songTitle()
            if (cleaned.isBlank()) return@withContext null
            val url = buildString {
                append(API).append("/lyrics?title=").append(encode(cleaned))
                append("&artist=").append(encode(artist.primaryArtist()))
                // The service takes seconds here, not milliseconds.
                if (durationMs > 0) append("&duration=").append(durationMs / 1000)
            }
            val body = get(url) ?: return@withContext null
            val root = runCatching { JSONObject(body) }.getOrNull() ?: return@withContext null
            val primary = root.optJSONObject("primary") ?: return@withContext null
            parse(primary)
        }

    /** Word-timed lines first, then the LRC, then plain text. */
    internal fun parse(primary: JSONObject): Lyrics? {
        val credit = creditFor(primary)
        timed(primary)?.let { return it.copy(credit = credit) }
        primary.optString("lrc").takeIf { it.isNotBlank() }?.let { lrc ->
            Lrc.parse(lrc)?.let { return it.copy(credit = credit) }
        }
        primary.optString("plain").takeIf { it.isNotBlank() }?.let { plain ->
            Lrc.plain(plain)?.let { return it.copy(credit = credit) }
        }
        return null
    }

    private fun timed(primary: JSONObject): Lyrics? {
        val timed = primary.optJSONArray("timed") ?: return null
        val lines = (0 until timed.length()).mapNotNull { index ->
            val line = timed.optJSONObject(index) ?: return@mapNotNull null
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
        return lines.takeIf { it.isNotEmpty() }?.let { Lyrics(it, synced = true) }
    }

    /** The archive the words came from, as its terms ask; LiriQo when it names none. */
    private fun creditFor(primary: JSONObject): LyricsCredit {
        val upstream = primary.optString("upstreamProvider").takeIf { it.isNotBlank() }
            ?: primary.optString("lyricsSource").takeIf { it.isNotBlank() }
            ?: primary.optString("provider").takeIf { it.isNotBlank() }
        return LyricsCredit(
            provider = upstream ?: "LiriQo",
            providerUrl = "https://github.com/AlFarrizi-Studio/LiriQo",
        )
    }

    /** Null on anything but a 200, which includes the 404 for "no lyrics". */
    private fun get(url: String): String? = runCatching {
        val request = Request.Builder()
            .url(url)
            .header("Accept", "application/json")
            .header("User-Agent", USER_AGENT)
            .header("X-Client-ID", CLIENT_ID)
            .build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) null else response.body?.string()?.takeIf(String::isNotBlank)
        }
    }.getOrNull()

    private fun encode(value: String): String = URLEncoder.encode(value, "UTF-8")

    private const val API = "https://api.liriqo-alfarrizi.my.id/v1"

    private const val CLIENT_ID = "com.akhil.comfort"

    private const val USER_AGENT = "Comfort/1.2.4 (https://github.com/akhilpal312-debug/Music-)"
}
