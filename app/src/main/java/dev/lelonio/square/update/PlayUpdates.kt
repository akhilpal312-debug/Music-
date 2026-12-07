package dev.lelonio.square.update

import android.app.Activity
import android.content.Context
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory.create
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.UpdateAvailability

/**
 * Google Play's own in-app update flow, for the builds that came from Play.
 *
 * The APK route below is the only channel this project publishes to, and it
 * has to stay: it is how an install that has never been near a store gets a
 * new version. But a build that *was* installed from Play can be updated by
 * Play, which is better in every way it can be — the download is Play's, the
 * install needs no permission, and the listener is not handed a file manager.
 *
 * Both flows are offered through this one object, and the caller picks which it
 * has: no Play — no Play Core answer, or nothing available — and the APK path
 * runs exactly as before. Nothing here installs anything silently; Play's
 * immediate flow still restarts the app with the listener's agreement.
 */
object PlayUpdates {

    /** Which of Play's two flows an update is being offered as. */
    enum class Flow { IMMEDIATE, FLEXIBLE }

    /**
     * Asks Play whether it has a newer build.
     *
     * [onResult] null is not an error worth reporting: an app that was not
     * installed from Play, a phone without Play services and "you are up to
     * date" all look the same from here, and the APK updater answers all three.
     */
    fun check(context: Context, onResult: (AppUpdateInfo?) -> Unit) {
        val manager = manager(context)
        if (manager == null) {
            onResult(null)
            return
        }
        runCatching {
            manager.appUpdateInfo
                .addOnSuccessListener { info ->
                    onResult(
                        info.takeIf { it.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE },
                    )
                }
                .addOnFailureListener { onResult(null) }
        }.onFailure { onResult(null) }
    }

    /**
     * Starts Play's update flow.
     *
     * Immediate when Play allows it and [preferImmediate] is set — the
     * security-oriented case, where the app should not keep running the build
     * it is on — and flexible otherwise, which downloads in the background and
     * installs the next time the app is put away.
     *
     * @return false when Play will not take the flow, so the caller can fall
     *   back to the APK rather than leaving the listener with nothing.
     */
    fun start(
        activity: Activity,
        info: AppUpdateInfo,
        preferImmediate: Boolean = true,
    ): Boolean {
        val manager = manager(activity) ?: return false
        val type = when {
            preferImmediate && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) ->
                AppUpdateType.IMMEDIATE

            info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) -> AppUpdateType.FLEXIBLE
            info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) -> AppUpdateType.IMMEDIATE
            else -> return false
        }
        return runCatching {
            manager.startUpdateFlowForResult(info, type, activity, REQUEST_CODE)
            true
        }.getOrElse {
            android.util.Log.w(TAG, "Play would not start the flow", it)
            false
        }
    }

    /** Which flow [info] would be offered as, for the row's own words. */
    fun flowOf(info: AppUpdateInfo): Flow? = when {
        info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) -> Flow.IMMEDIATE
        info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) -> Flow.FLEXIBLE
        else -> null
    }

    /**
     * Installs a flexible update whose download has finished.
     *
     * Called when the app comes back to the front: Play has downloaded it by
     * then, and asking again is how a flexible update actually lands. Harmless
     * when there is nothing pending.
     */
    fun completeFlexible(context: Context) {
        val manager = manager(context) ?: return
        runCatching {
            manager.appUpdateInfo.addOnSuccessListener { info ->
                if (info.installStatus() ==
                    com.google.android.play.core.install.model.InstallStatus.DOWNLOADED
                ) {
                    manager.completeUpdate()
                }
            }
        }.onFailure { android.util.Log.w(TAG, "could not complete a flexible update", it) }
    }

    private fun manager(context: Context): AppUpdateManager? =
        runCatching { create(context.applicationContext) }.getOrElse {
            android.util.Log.i(TAG, "Play updates are not available here: $it")
            null
        }

            private const val TAG = "ComfortPlayUpdates"

        /** Opaque: Play answers through the activity's own result, not through us. */
        private const val REQUEST_CODE = 4_202
}
