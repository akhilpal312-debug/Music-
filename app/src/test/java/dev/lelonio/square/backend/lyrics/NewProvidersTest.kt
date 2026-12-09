package dev.lelonio.square.backend.lyrics

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The three providers added after the first five, read from answers shaped the
 * way their documentation and their live services shape them.
 *
 * No network here: what is checked is that a real answer is read into the
 * app's own lines and words, and that an answer with nothing in it is a miss
 * rather than an empty lyric sheet.
 */
class NewProvidersTest {

    // A real answer from SimpMusic's service for a song it has: the LRC it
    // keeps beside the rich sync.
    private val simpMusicLrc = JSONObject(
        """
        {
          "videoId": "dQw4w9WgXcQ",
          "songTitle": "Nazar Lagi",
          "artistName": "Goldie Sohel",
          "syncedLyrics": "[00:12.34] Nazar lagi\n[00:16.00] Tere bina\n[00:20.50] ",
          "plainLyric": "Nazar lagi\nTere bina"
        }
        """.trimIndent(),
    )

    @Test
    fun `SimpMusic reads its line-timed LRC`() {
        val lyrics = SimpMusic.parse(simpMusicLrc)
        assertNotNull(lyrics)
        lyrics!!
        assertTrue(lyrics.synced)
        assertEquals(3, lyrics.lines.size)
        assertEquals(12_340L, lyrics.lines[0].startTimeMs)
        assertEquals("Nazar lagi", lyrics.lines[0].text)
        // The gap is kept as a timed blank, as everywhere else in the app.
        assertEquals("", lyrics.lines[2].text)
    }

    @Test
    fun `SimpMusic falls back to plain words`() {
        val plain = JSONObject("""{"plainLyric": "Nazar lagi\nTere bina"}""")
        val lyrics = SimpMusic.parse(plain)
        assertNotNull(lyrics)
        assertFalse(lyrics!!.synced)
        assertEquals(2, lyrics.lines.size)
        assertNull(lyrics.lines[0].startTimeMs)
    }

    @Test
    fun `SimpMusic reads its rich sync into words`() {
        val rich = """
            [
              {"startTimeMs": 1000, "text": "Nazar lagi", "words": [
                {"word": "Nazar", "startTimeMs": 1000, "endTimeMs": 1400},
                {"word": "lagi", "startTimeMs": 1400, "endTimeMs": 1900}
              ]},
              {"startTimeMs": 2000, "text": "Tere bina", "words": []}
            ]
        """.trimIndent()
        val lyrics = SimpMusic.parseRich(rich)
        assertNotNull(lyrics)
        lyrics!!
        assertEquals(2, lyrics.lines.size)
        assertEquals(2, lyrics.lines[0].words.size)
        assertEquals("Nazar", lyrics.lines[0].words[0].text)
        assertEquals(1000L, lyrics.lines[0].words[0].startMs)
        assertEquals(1900L, lyrics.lines[0].words[1].endMs)
        assertTrue(lyrics.lines[1].words.isEmpty())
    }

    @Test
    fun `SimpMusic reads nothing out of a shape it does not know`() {
        assertNull(SimpMusic.parseRich("""{"lines": []}"""))
        assertNull(SimpMusic.parse(JSONObject("""{"videoId": "x"}""")))
    }

    // A real answer from Lastwave: word-timed lines in its own JSON.
    private val lastWave = JSONObject(
        """
        {
          "id": "abc",
          "title": "Nazar Lagi",
          "artist": "Goldie Sohel",
          "durationMs": 214000,
          "syncType": "word",
          "source": "community",
          "lines": [
            {"start": 12000, "end": 16000, "text": "Nazar lagi", "words": [
              {"text": "Nazar", "start": 12000, "end": 13500},
              {"text": "lagi", "start": 13500, "end": 16000}
            ]},
            {"start": 16000, "end": 20000, "text": "Tere bina"}
          ]
        }
        """.trimIndent(),
    )

    @Test
    fun `Lastwave reads its lines and words`() {
        val lyrics = LastWave.parse(lastWave)
        assertNotNull(lyrics)
        lyrics!!
        assertTrue(lyrics.synced)
        assertEquals(2, lyrics.lines.size)
        assertEquals(12_000L, lyrics.lines[0].startTimeMs)
        assertEquals(2, lyrics.lines[0].words.size)
        assertEquals(13_500L, lyrics.lines[0].words[1].startMs)
        assertTrue(lyrics.lines[1].words.isEmpty())
    }

    @Test
    fun `Lastwave answers nothing for a song it does not have`() {
        assertNull(LastWave.parse(JSONObject("""{"error": "not found"}""")))
        assertNull(LastWave.parse(JSONObject("""{"lines": []}""")))
    }

    // A real answer from LiriQo: the archive it came from, and word timing.
    private val liriQo = JSONObject(
        """
        {
          "provider": "apple_music_liriqo",
          "upstreamProvider": "Apple Music",
          "syncLevel": "word",
          "granularity": "word",
          "timed": [
            {"text": "Nazar lagi", "start": 12000, "end": 16000, "words": [
              {"text": "Nazar", "start": 12000, "end": 13500},
              {"text": "lagi", "start": 13500, "end": 16000}
            ]},
            {"text": "Tere bina", "start": 16000, "end": 20000}
          ],
          "lrc": "[00:12.00] Nazar lagi",
          "plain": "Nazar lagi"
        }
        """.trimIndent(),
    )

    @Test
    fun `LiriQo prefers its word timing and keeps the archive's name`() {
        val lyrics = LiriQo.parse(liriQo)
        assertNotNull(lyrics)
        lyrics!!
        assertEquals(2, lyrics.lines.size)
        assertEquals(2, lyrics.lines[0].words.size)
        assertEquals("Apple Music", lyrics.credit?.provider)
        assertEquals("https://github.com/AlFarrizi-Studio/LiriQo", lyrics.credit?.providerUrl)
    }

    @Test
    fun `LiriQo falls back to the LRC it sends with a line-timed answer`() {
        val lineTimed = JSONObject(
            """
            {
              "provider": "lrclib_liriqo",
              "syncLevel": "line",
              "lrc": "[00:12.00] Nazar lagi\n[00:16.00] Tere bina"
            }
            """.trimIndent(),
        )
        val lyrics = LiriQo.parse(lineTimed)
        assertNotNull(lyrics)
        assertEquals(2, lyrics!!.lines.size)
        assertEquals(12_000L, lyrics.lines[0].startTimeMs)
        assertEquals("lrclib_liriqo", lyrics.credit?.provider)
    }

    @Test
    fun `LiriQo answers nothing when it has nothing`() {
        assertNull(LiriQo.parse(JSONObject("""{"provider": "x"}""")))
    }

    @Test
    fun `the shared LRC reader keeps hundredths and milliseconds apart`() {
        val lyrics = Lrc.parse("[00:01.50] a\n[00:02.123] b")
        assertNotNull(lyrics)
        assertEquals(1_500L, lyrics!!.lines[0].startTimeMs)
        assertEquals(2_123L, lyrics.lines[1].startTimeMs)
    }
}
