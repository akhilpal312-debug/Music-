package dev.lelonio.square.playback

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sqrt

/**
 * A tiny, lock-free level meter fed by the audio Comfort itself decodes.
 *
 * The Spotify engine writes PCM through [AudioOutput] and the YouTube mixer
 * mixes PCM in `PcmMixer`; both hand a cheap RMS reading here. This is the
 * full mix, not a vocal stem: no vocal detection is claimed. When no packet
 * has arrived recently (another output path, paused, silent), [available] is
 * false and callers must not present it as live audio.
 */
object AudioEnergy {

    private const val STALE_NS = 350_000_000L

    @Volatile
    private var smoothed = 0f

    @Volatile
    private var lastTapNanos = 0L

    @Volatile
    private var hasData = false

    fun tapLevel(level: Float) {
        val clamped = level.coerceIn(0f, 1f)
        val previous = smoothed
        val follow = if (clamped > previous) 0.32f else 0.07f
        smoothed = (previous + (clamped - previous) * follow).coerceIn(0f, 1f)
        lastTapNanos = System.nanoTime()
        hasData = true
    }

    fun available(): Boolean = hasData && System.nanoTime() - lastTapNanos <= STALE_NS

    fun level(): Float = if (available()) smoothed else 0f

    fun reset() {
        smoothed = 0f
        lastTapNanos = 0L
        hasData = false
    }

    /** RMS of a 16-bit little-endian PCM packet, mapped gently into 0..1. */
    fun rms16(buffer: ByteBuffer, sizeInBytes: Int, channels: Int): Float {
        if (sizeInBytes <= 0 || channels <= 0) return 0f
        val view = buffer.duplicate().order(ByteOrder.LITTLE_ENDIAN)
        val start = view.position()
        val remaining = view.remaining()
        val bytes = minOf(sizeInBytes, remaining)
        val frameBytes = 2 * channels
        val frames = bytes / frameBytes
        if (frames <= 0) return 0f
        val step = maxOf(1, frames / 256)
        val scale = 1f / 32768f
        var sum = 0.0
        var count = 0
        var frame = 0
        while (frame < frames) {
            val base = start + frame * frameBytes
            var channel = 0
            while (channel < channels) {
                val sample = view.getShort(base + channel * 2) * scale
                sum += (sample * sample).toDouble()
                count++
                channel++
            }
            frame += step
        }
        if (count == 0) return 0f
        val rms = sqrt(sum / count).toFloat()
        // Music RMS usually sits around 0.04..0.25; sqrt lifts quiet passages into view.
        return (sqrt(rms.coerceIn(0f, 1f)) * 1.7f).coerceIn(0f, 1f)
    }

    fun tapPcm16(buffer: ByteBuffer, sizeInBytes: Int, channels: Int) {
        runCatching { tapLevel(rms16(buffer, sizeInBytes, channels)) }
    }

    /** RMS of an interleaved float PCM block, subsampled for the UI thread's sake. */
    fun rmsFloat(block: FloatArray, frames: Int, channels: Int = 2): Float {
        if (frames <= 0 || channels <= 0) return 0f
        val step = maxOf(1, frames / 256)
        var sum = 0.0
        var count = 0
        var frame = 0
        while (frame < frames) {
            var channel = 0
            while (channel < channels) {
                val index = frame * channels + channel
                if (index < block.size) {
                    val sample = block[index].toDouble()
                    sum += sample * sample
                    count++
                }
                channel++
            }
            frame += step
        }
        if (count == 0) return 0f
        val rms = sqrt(sum / count).toFloat()
        return (sqrt(rms.coerceIn(0f, 1f)) * 1.7f).coerceIn(0f, 1f)
    }

    fun tapPcmFloat(block: FloatArray, frames: Int, channels: Int = 2) {
        runCatching { tapLevel(rmsFloat(block, frames, channels)) }
    }
}
