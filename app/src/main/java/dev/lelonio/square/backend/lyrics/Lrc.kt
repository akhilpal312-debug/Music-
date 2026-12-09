package dev.lelonio.square.backend.lyrics

import dev.lelonio.square.data.LyricLine
import dev.lelonio.square.data.Lyrics

/**
 * `[mm:ss.xx] words` per line, the one format every archive speaks.
 *
 * Shared by the providers added after the first five, so that a change to how
 * a timestamp is read is a change in one place. The older providers keep their
 * own copies: they were written before this and their tests pin their
 * behaviour, and rewriting them would be a change to working code for no gain.
 */
internal object Lrc {

    /** Null when nothing in [raw] is timed; plain text is not this. */
    fun parse(raw: String): Lyrics? {
        val lines = raw.lineSequence().mapNotNull { line ->
            val match = LINE.find(line) ?: return@mapNotNull null
            val (minutes, seconds, fraction, text) = match.destructured
            val startMs = minutes.toLong() * 60_000 +
                seconds.toLong() * 1_000 +
                // Two digits are hundredths, three are milliseconds.
                fraction.padEnd(3, '0').take(3).toLong()
            LyricLine(startTimeMs = startMs, text = text.trim())
        }.toList()
        return lines.takeIf { it.isNotEmpty() }?.let { Lyrics(it, synced = true) }
    }

    /** Words with no timing at all, one line each. */
    fun plain(raw: String): Lyrics? {
        val lines = raw.lineSequence()
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .map { LyricLine(startTimeMs = null, text = it) }
            .toList()
        return lines.takeIf { it.isNotEmpty() }?.let { Lyrics(it, synced = false) }
    }

    private val LINE = Regex("\\[(\\d{1,2}):(\\d{2})[.:](\\d{2,3})\\](.*)")
}
