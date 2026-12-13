package dev.lelonio.square.analytics

import android.content.Context
import dev.Akhil.comfort.BuildConfig
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

/**
 * One anonymous report the first time this install of Comfort is opened.
 *
 * It exists so the website can show "first app launches" next to the download
 * counts. The report holds a random id made on this device and the app
 * version, and nothing else: no account, no email, no advertising id, and no
 * record of what is played. The id is kept in this app's own preferences, so a
 * second launch does not send a second report.
 *
 * Analytics is not allowed to touch playback. The send happens on a background
 * thread, every failure is swallowed, and a report that never arrives changes
 * nothing about how the app works.
 */
object FirstLaunch {

    private const val PREFS = "comfort_first_launch"
    private const val KEY_INSTALL_ID = "install_id"
    private const val KEY_REPORTED = "reported"
    private const val ENDPOINT = "https://comfort-akhilpal312-9636.vercel.app/api/first-launch"
    private const val TIMEOUT_MS = 10_000

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /** Dev builds never report: the counter is for real installations. */
    fun report(context: Context) {
        if (BuildConfig.DEBUG) return
        val app = context.applicationContext
        val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (prefs.getBoolean(KEY_REPORTED, false)) return

        val installId = prefs.getString(KEY_INSTALL_ID, null)
            ?: UUID.randomUUID().toString().also { created ->
                prefs.edit().putString(KEY_INSTALL_ID, created).apply()
            }

        scope.launch {
            if (send(installId, BuildConfig.VERSION_NAME)) {
                prefs.edit().putBoolean(KEY_REPORTED, true).apply()
            }
        }
    }

    private fun send(installId: String, version: String): Boolean = runCatching {
        val payload = JSONObject()
            .put("installId", installId)
            .put("version", version)
            .toString()

        val connection = URL(ENDPOINT).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "POST"
            connection.connectTimeout = TIMEOUT_MS
            connection.readTimeout = TIMEOUT_MS
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            connection.outputStream.use { it.write(payload.toByteArray()) }
            connection.responseCode in 200..299
        } finally {
            connection.disconnect()
        }
    }.getOrDefault(false)
}
