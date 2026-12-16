package dev.lelonio.square.ui.player

import dev.lelonio.square.data.LyricLine
import dev.lelonio.square.data.LyricWord
import dev.lelonio.square.data.Lyrics
import dev.lelonio.square.playback.AudioEnergy
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LyricsAnimationTest {

    private val wordTimed = Lyrics(
        lines = listOf(
            LyricLine(
                1_000L,
                "Raat ke aasmaan mein",
                words = listOf(
                    LyricWord(1_000L, 1_300L, "Raat"),
                    LyricWord(1_300L, 1_600L, "ke"),
                    LyricWord(1_600L, 2_600L, "aasmaan"),
                    LyricWord(2_600L, 3_200L, "mein"),
                ),
            ),
            LyricLine(
                3_400L,
                "Ek taara jaagta hai",
                words = listOf(
                    LyricWord(3_400L, 3_800L, "Ek"),
                    LyricWord(3_800L, 4_200L, "taara"),
                    LyricWord(4_200L, 5_200L, "jaagta"),
                    LyricWord(5_200L, 5_500L, "hai"),
                ),
            ),
            LyricLine(5_800L, "Dheere dheere roshni"),
        ),
        synced = true,
    )

    @Test
    fun graphemesKeepIndicMarksWithTheirConsonants() {
        val hindi = LyricsText.graphemes("नमस्ते दुनिया")
        assertEquals("नमस्ते दुनिया", hindi.joinToString(""))
        val bangla = LyricsText.graphemes("বাংলা গান")
        assertEquals("বাংলা গান", bangla.joinToString(""))
        val devanagariMarks = 0x093E..0x094D
        val bengaliMarks = 0x09BE..0x09CD
        for (text in listOf("नमस्ते", "कि", "क्ष", "বাংলা", "গান")) {
            for (cluster in LyricsText.graphemes(text)) {
                assertTrue(cluster.isNotEmpty())
                val first = cluster[0].code
                assertFalse("cluster starts with a Devanagari mark: $cluster", first in devanagariMarks)
                assertFalse("cluster starts with a Bengali mark: $cluster", first in bengaliMarks)
            }
        }
        assertEquals(1, LyricsText.graphemes("कि").size)
        assertEquals("कि", LyricsText.graphemes("कि").single())
    }

    @Test
    fun onlySimpleScriptsAllowLetterSplitting() {
        assertTrue(LyricsText.isSimpleScript("Raat"))
        assertTrue(LyricsText.isSimpleScript("I've"))
        assertTrue(LyricsText.isSimpleScript("café"))
        assertFalse(LyricsText.isSimpleScript("नमस्ते"))
        assertFalse(LyricsText.isSimpleScript("বাংলা"))
        assertFalse(LyricsText.isSimpleScript(""))
        assertTrue(LyricsText.hasIndicScript("सावन"))
        assertTrue(LyricsText.hasIndicScript("বৃষ্টি"))
        assertFalse(LyricsText.hasIndicScript("Raat"))
    }

    @Test
    fun timingUsesSourceWordAndLineBoundsWithoutGuessing() {
        assertEquals(LyricsTimingLevel.WORD, LyricsTiming.level(wordTimed))
        val lines = wordTimed.lines
        assertEquals(3_200L, LyricsTiming.lineEndMs(lines, 0))
        // A word-timed line stops at its last word, not at its neighbour.
        assertEquals(5_500L, LyricsTiming.lineEndMs(lines, 1))
        // Line timed, no words: runs to the next line.
        val lineTimed = listOf(LyricLine(1_000L, "One"), LyricLine(4_000L, "Two"))
        assertEquals(4_000L, LyricsTiming.lineEndMs(lineTimed, 0))
        // Last line with duration: bounded by the song end, never endless.
        assertEquals(9_000L, LyricsTiming.lineEndMs(lines, 2, durationMs = 9_000L))
        assertEquals(5_800L + 6_000L, LyricsTiming.lineEndMs(lines, 2, durationMs = 0L))
        // Word progress and line progress clamp.
        assertEquals(0f, LyricsTiming.wordProgress(lines[0].words[0], 900L))
        assertEquals(0.5f, LyricsTiming.wordProgress(lines[0].words[0], 1_150L), 0.001f)
        assertEquals(1f, LyricsTiming.wordProgress(lines[0].words[0], 1_300L))
        assertEquals(0, LyricsTiming.activeLine(lines, 1_200L))
        assertEquals(1, LyricsTiming.activeLine(lines, 4_000L))
        assertEquals(2, LyricsTiming.activeLine(lines, 6_000L))
        assertEquals(-1, LyricsTiming.activeLine(lines, 100L))
    }

    @Test
    fun timingLevelFallsBackToLineThenNone() {
        val lineTimed = wordTimed.copy(lines = wordTimed.lines.map { it.copy(words = emptyList()) })
        assertEquals(LyricsTimingLevel.LINE, LyricsTiming.level(lineTimed))
        val plain = Lyrics(listOf(LyricLine(null, "One"), LyricLine(null, "Two")), synced = false)
        assertEquals(LyricsTimingLevel.NONE, LyricsTiming.level(plain))
        assertEquals(LyricsTimingLevel.LINE, LyricsTiming.level(Lyrics(listOf(LyricLine(0, "♪")), synced = true)))
        assertEquals(emptyList<ContinuousSegment>(), buildContinuousSegments(plain, 30_000L))
        assertTrue(LyricsTiming.isGapLine("♪"))
        assertTrue(LyricsTiming.isGapLine("   "))
        assertFalse(LyricsTiming.isGapLine("Raat"))
    }

    @Test
    fun wordPiecesKeepOrderAndTrailingSpace() {
        val pieces = LyricsTiming.wordPieces(wordTimed.lines[0])
        assertEquals(4, pieces.size)
        assertEquals("Raat ", pieces[0].piece)
        assertEquals("mein", pieces[3].piece)
        assertNotNull(pieces[0].range)
        assertEquals(0 until 4, pieces[0].range)

        val repeated = LyricLine(
            0L,
            "la la la",
            words = listOf(LyricWord(0, 10, "la"), LyricWord(20, 30, "la"), LyricWord(40, 50, "la")),
        )
        val repeatedPieces = LyricsTiming.wordPieces(repeated)
        assertEquals(listOf(0 until 2, 3 until 5, 6 until 8), repeatedPieces.map { it.range })
    }

    @Test
    fun verseFalloffMatchesReference() {
        assertEquals(1f, verseFalloff(0))
        assertEquals(0.74f, verseFalloff(1))
        assertEquals(0.60f, verseFalloff(2))
        assertEquals(0.34f, verseFalloff(50))
        assertEquals(0f, verseFalloffBlur(0))
        assertEquals(1f, verseFalloffBlur(1))
        assertEquals(2.4f, verseFalloffBlur(9))
    }

    @Test
    fun springProgressSettlesWithSmallBounce() {
        assertEquals(0f, springProgress(0L, 500L))
        assertEquals(1f, springProgress(500L, 500L))
        assertEquals(1f, springProgress(2_000L, 500L))
        val mid = springProgress(260L, 500L)
        assertTrue("spring should overshoot slightly: $mid", mid > 1.0f && mid < 1.12f)
        val early = springProgress(100L, 500L)
        assertTrue(early > 0f && early < 1f)
    }

    @Test
    fun constellationLayoutIsDeterministicAndFollowsTiming() {
        val first = buildConstellationFigures(wordTimed, 1080f, 1920f, 30_000L)
        val second = buildConstellationFigures(wordTimed, 1080f, 1920f, 30_000L)
        assertEquals(first, second)
        assertEquals(3, first.size)
        assertEquals(4, first[0].stars.size)
        assertEquals("Raat", first[0].stars[0].text)
        assertEquals(3_200L, first[0].stars.last().endMs)
        // Each constellation advances the camera along X.
        assertTrue(first[1].centerX > first[0].centerX)
        assertTrue(first[2].centerX > first[1].centerX)
        for (figure in first) {
            for (star in figure.stars) {
                assertTrue(abs(star.x - figure.centerX) <= 1080f * 0.36f)
                assertTrue(abs(star.y - figure.centerY) <= 1920f * 0.13f)
                assertTrue(star.endMs > star.startMs)
            }
        }
        // A line without word timing becomes one star for the whole line, not invented words.
        assertEquals(1, first[2].stars.size)
        assertEquals("Dheere dheere roshni", first[2].stars.single().text)
        assertEquals(5_800L, first[2].stars.single().startMs)
        assertEquals(emptyList<ConstellationFigure>(), buildConstellationFigures(
            Lyrics(listOf(LyricLine(null, "plain")), synced = false), 1080f, 1920f,
        ))
    }

    @Test
    fun continuousSegmentsCoverLyricsAndInstrumentalGaps() {
        val withGap = wordTimed.copy(
            lines = listOf(
                wordTimed.lines[0],
                LyricLine(10_000L, "Ek taara jaagta hai"),
                LyricLine(10_500L, "Dheere dheere roshni"),
            ),
        )
        val segments = buildContinuousSegments(withGap, durationMs = 16_000L)
        assertTrue(segments.zipWithNext().all { (a, b) -> a.startMs <= b.startMs })
        assertTrue(segments.zipWithNext().all { (a, b) -> a.endMs <= b.endMs })
        assertEquals("Raat ke aasmaan mein", segments.first().text)
        assertEquals(1_000L, segments.first().startMs)
        assertEquals(3_200L, segments.first().endMs)
        assertFalse(segments.first().instrumental)
        // Between 3.2s and 10s is a long instrumental gap.
        assertTrue(segments.any { it.instrumental && it.startMs == 3_200L && it.endMs == 10_000L })
        // Short gap between 10s and 10.5s is not stretched into fake art.
        assertFalse(segments.any { it.startMs == 10_000L && it.endMs == 10_500L && it.instrumental })
        assertEquals(10_500L, segments.last().startMs)
        // Instrumental-only timeline still gets line art for a real duration.
        val instrumentalOnly = Lyrics(listOf(LyricLine(0L, "♪"), LyricLine(20_000L, "")), synced = true)
        val art = buildContinuousSegments(instrumentalOnly, 24_000L)
        assertTrue(art.isNotEmpty())
        assertTrue(art.all { it.instrumental })
        assertEquals(0L, art.first().startMs)
        assertEquals(24_000L, art.last().endMs)
    }

    @Test
    fun waveSamplesAreDeterministicAndBounded() {
        val points = waveShapePoints(seed = 7, width = 800f, amplitude = 12f, baseline = 100f, samples = 32)
        assertEquals(33, points.size)
        assertEquals(points, waveShapePoints(seed = 7, width = 800f, amplitude = 12f, baseline = 100f, samples = 32))
        assertEquals(0f, points.first().x)
        assertEquals(800f, points.last().x)
        assertTrue(points.all { abs(it.y - 100f) <= 12f + 0.001f })
        val different = waveShapePoints(seed = 8, width = 800f, amplitude = 12f, baseline = 100f, samples = 32)
        assertTrue(points != different)
        assertTrue(waveShapePoints(1, 0f, 10f, 0f).isEmpty())
    }

    @Test
    fun waveEnvelopeAndFlowAreHonestToTiming() {
        val insideLine = waveEnvelope(wordTimed, 2_000L, 30_000L)
        assertEquals(1f, insideLine, 0.001f)
        val inGap = waveEnvelope(wordTimed, 3_300L, 30_000L)
        assertTrue(inGap < insideLine)
        val unsynced = Lyrics(listOf(LyricLine(null, "plain")), synced = false)
        assertEquals(0.45f, waveEnvelope(unsynced, 1_000L))
        val y0 = flowingWaveY(0.25f, 10f, 0f, 0)
        val y1 = flowingWaveY(0.25f, 10f, 1.4f, 0)
        assertTrue(abs(y0) <= 10f + 0.001f)
        assertTrue(abs(y1) <= 10f + 0.001f)
        assertTrue(y0 != y1)
    }

    @Test
    fun audioEnergyReadsRmsWithoutTouchingTheAudioBuffer() {
        AudioEnergy.reset()
        assertFalse(AudioEnergy.available())
        assertEquals(0f, AudioEnergy.level())

        val silent = ByteBuffer.allocate(64 * 2 * 2).order(ByteOrder.LITTLE_ENDIAN)
        assertEquals(0f, AudioEnergy.rms16(silent, silent.capacity(), channels = 2))

        val loud = ByteBuffer.allocate(1024).order(ByteOrder.LITTLE_ENDIAN)
        while (loud.remaining() >= 2) loud.putShort(16_000)
        loud.flip()
        val beforePosition = loud.position()
        val beforeLimit = loud.limit()
        val level = AudioEnergy.rms16(loud, loud.limit(), channels = 2)
        assertTrue(level in 0.8f..1f)
        AudioEnergy.tapPcm16(loud, loud.limit(), channels = 2)
        // The playback thread's buffer must come back exactly as it was handed over.
        assertEquals(beforePosition, loud.position())
        assertEquals(beforeLimit, loud.limit())
        assertTrue(AudioEnergy.available())
        assertTrue(AudioEnergy.level() > 0.1f)

        val quiet = ByteBuffer.allocate(1024).order(ByteOrder.LITTLE_ENDIAN)
        while (quiet.remaining() >= 2) quiet.putShort(400)
        quiet.flip()
        val quietLevel = AudioEnergy.rms16(quiet, quiet.limit(), channels = 2)
        assertTrue(quietLevel in 0f..level)
        assertTrue(quietLevel < 0.2f)

        AudioEnergy.tapPcmFloat(floatArrayOf(0.25f, 0.25f, 0.25f, 0.25f), frames = 2)
        assertTrue(AudioEnergy.level() in 0f..1f)
        AudioEnergy.tapLevel(5f)
        assertTrue(AudioEnergy.level() <= 1f)
        AudioEnergy.reset()
        assertFalse(AudioEnergy.available())
        assertEquals(0f, AudioEnergy.rmsFloat(FloatArray(8), frames = 0))
    }
}
