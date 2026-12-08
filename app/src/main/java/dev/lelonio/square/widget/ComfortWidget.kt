package dev.lelonio.square.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import androidx.media3.common.Player
import dev.Akhil.comfort.R
import java.util.Locale

/**
 * The five Comfort widgets: Mini, Classic, Wide, Immersive and Vinyl.
 *
 * Each is its own provider so that each is offered, and placed, on its own,
 * but they share everything else with the widget the app already had: the same
 * song kept on disk, the same glass, the same presses sent to the player. They
 * are drawn by [SquareWidget.refresh], which asks [build] for each one.
 */
open class ComfortWidget : AppWidgetProvider() {

    /** Two by one: the cover, the song and its waveform, in a capsule. */
    class Mini : ComfortWidget()

    /** Two by two: the cover, the song and all five controls. */
    class Classic : ComfortWidget()

    /** Four by two: the record on its turntable, with the time. */
    class Wide : ComfortWidget()

    /** Four by four: the cover large, the song, the line and every control. */
    class Immersive : ComfortWidget()

    /** Two by two: the record, with the three controls. */
    class Vinyl : ComfortWidget()

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = SquareWidget.refresh(context)

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
        SquareWidget.refresh(context)

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action
        when (action) {
            in SquareWidget.CONTROLS -> SquareWidget.command(context, action!!, goAsync())
            else -> super.onReceive(context, intent)
        }
    }

    companion object {
        /** The providers, and what each of them draws. */
        internal enum class Kind(val layout: Int, val provider: Class<*>) {
            MINI(R.layout.widget_comfort_mini, Mini::class.java),
            CLASSIC(R.layout.widget_comfort_classic, Classic::class.java),
            WIDE(R.layout.widget_comfort_wide, Wide::class.java),
            IMMERSIVE(R.layout.widget_comfort_immersive, Immersive::class.java),
            VINYL(R.layout.widget_comfort_vinyl, Vinyl::class.java),
        }

        /** Every Comfort widget on the home screen, and which one it is. */
        internal fun targets(context: Context): List<Pair<Kind, Int>> {
            val manager = AppWidgetManager.getInstance(context)
            return Kind.values().flatMap { kind ->
                manager.getAppWidgetIds(android.content.ComponentName(context, kind.provider)).map { kind to it }
            }
        }

        /** One widget's RemoteViews, drawn from what is playing. */
        internal fun build(
            context: Context,
            kind: Kind,
            options: Bundle,
            now: SquareWidget.NowPlaying?,
            cover: Bitmap?,
            density: Float,
        ): RemoteViews {
            val widthDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250).coerceAtLeast(60)
            val heightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 120).coerceAtLeast(40)
            val views = RemoteViews(context.packageName, kind.layout)

            // A capsule at two by one, a rounded pane at the rest.
            val scale = minOf(density, MAX_PANEL_PX / maxOf(widthDp, heightDp).toFloat())
            val radius = if (kind == Kind.MINI) heightDp * scale / 2f else CORNER_DP * scale
            views.setImageViewBitmap(
                R.id.widget_glass,
                SquareWidget.glass(
                    cover, now?.artworkUri,
                    (widthDp * scale).toInt(), (heightDp * scale).toInt(), radius, scale,
                ),
            )

            views.setTextViewText(R.id.widget_title, now?.title ?: context.getString(R.string.widget_nothing_playing))
            views.setTextViewText(R.id.widget_artist, now?.artist.orEmpty())
            views.setViewVisibility(R.id.widget_artist, if (now?.artist.isNullOrBlank()) View.GONE else View.VISIBLE)

            when (kind) {
                Kind.MINI -> {
                    val px = (MINI_COVER_DP * density).toInt()
                    art(views, cover?.let { WidgetGlass.rounded(it, px, px * 0.24f) })
                    views.setImageViewBitmap(
                        R.id.widget_wave,
                        WidgetGlass.waveform(
                            seed = now?.title,
                            fraction = now?.fraction ?: 0f,
                            width = ((widthDp * scale) - MINI_TEXT_INSET_DP * scale).toInt().coerceAtLeast(48),
                            height = (MINI_WAVE_DP * scale).toInt().coerceAtLeast(8),
                            density = scale,
                        ),
                    )
                }
                Kind.CLASSIC -> {
                    art(views, cover?.let { WidgetGlass.rounded(it, CLASSIC_COVER_PX, CLASSIC_COVER_PX * 0.06f) })
                    line(views, now)
                }
                Kind.IMMERSIVE -> {
                    // The room to spare goes into the sleeve, so the glass
                    // behind it is a wide soft field rather than a second
                    // picture of the same cover tiled inside it.
                    art(views, cover?.let { WidgetGlass.rounded(it, IMMERSIVE_COVER_PX, IMMERSIVE_COVER_PX * 0.07f) })
                    line(views, now)
                }
                Kind.WIDE, Kind.VINYL -> {
                    val px = (VINYL_DP * density).toInt().coerceIn(180, 512)
                    art(views, WidgetGlass.vinyl(cover, px, density, arm = kind == Kind.WIDE))
                    if (kind == Kind.WIDE) line(views, now)
                }
            }

            val playing = now?.playing == true
            views.setImageViewResource(R.id.widget_toggle, if (playing) R.drawable.ic_pip_pause else R.drawable.ic_pip_play)
            views.setContentDescription(R.id.widget_toggle, context.getString(if (playing) R.string.pause else R.string.play))
            views.setOnClickPendingIntent(R.id.widget_toggle, SquareWidget.control(context, kind.provider, SquareWidget.ACTION_TOGGLE))
            views.setOnClickPendingIntent(R.id.widget_previous, SquareWidget.control(context, kind.provider, SquareWidget.ACTION_PREVIOUS))
            views.setOnClickPendingIntent(R.id.widget_next, SquareWidget.control(context, kind.provider, SquareWidget.ACTION_NEXT))
            views.setOnClickPendingIntent(R.id.widget_now, SquareWidget.openApp(context, player = true))

            if (kind == Kind.CLASSIC || kind == Kind.IMMERSIVE) {
                val shuffled = now?.shuffle == true
                views.setInt(R.id.widget_shuffle, "setColorFilter", if (shuffled) Color.WHITE else OFF_WHITE)
                views.setOnClickPendingIntent(R.id.widget_shuffle, SquareWidget.control(context, kind.provider, SquareWidget.ACTION_SHUFFLE))

                val repeat = now?.repeat ?: Player.REPEAT_MODE_OFF
                views.setImageViewResource(
                    R.id.widget_repeat,
                    if (repeat == Player.REPEAT_MODE_ONE) R.drawable.ic_widget_repeat_one else R.drawable.ic_widget_repeat,
                )
                views.setInt(R.id.widget_repeat, "setColorFilter", if (repeat == Player.REPEAT_MODE_OFF) OFF_WHITE else Color.WHITE)
                views.setContentDescription(
                    R.id.widget_repeat,
                    context.getString(
                        when (repeat) {
                            Player.REPEAT_MODE_ALL -> R.string.widget_repeat_all
                            Player.REPEAT_MODE_ONE -> R.string.widget_repeat_one
                            else -> R.string.repeat
                        },
                    ),
                )
                views.setOnClickPendingIntent(R.id.widget_repeat, SquareWidget.control(context, kind.provider, SquareWidget.ACTION_REPEAT))
            }
            return views
        }

        /** The progress line and the two times, for the widgets that show them. */
        private fun line(views: RemoteViews, now: SquareWidget.NowPlaying?) {
            views.setProgressBar(R.id.widget_progress, 1000, ((now?.fraction ?: 0f) * 1000).toInt(), false)
            views.setTextViewText(R.id.widget_position, clock(now?.positionMs ?: 0))
            views.setTextViewText(R.id.widget_duration, clock(now?.durationMs ?: 0))
        }

        /** A picture, or the placeholder when there is none to draw. */
        private fun art(views: RemoteViews, bitmap: Bitmap?) {
            if (bitmap != null) views.setImageViewBitmap(R.id.widget_now, bitmap)
            else views.setImageViewResource(R.id.widget_now, R.drawable.widget_cover_placeholder)
        }

        /** Minutes and seconds, as a player shows them. */
        private fun clock(ms: Long): String {
            val seconds = (ms.coerceAtLeast(0) / 1000).toInt()
            return String.format(Locale.US, "%d:%02d", seconds / 60, seconds % 60)
        }

        private const val MINI_COVER_DP = 38
        private const val MINI_WAVE_DP = 12

        /** What the cover, the gap and the play of the Mini take of its width. */
        private const val MINI_TEXT_INSET_DP = 108
        private const val CLASSIC_COVER_PX = 420

        /** The sleeve of the four-by-four, drawn for a panel up to 600px wide. */
        private const val IMMERSIVE_COVER_PX = 560
        private const val VINYL_DP = 124
        private const val CORNER_DP = 24f
        private const val MAX_PANEL_PX = 600f
        private val OFF_WHITE = Color.argb(0x8A, 255, 255, 255)
    }
}
