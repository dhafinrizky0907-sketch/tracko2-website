package id.tracko2.tracker

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONObject

object NotificationHelper {
    fun show(context: Context, estimate: JSONObject) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.createNotificationChannel(NotificationChannel("estimates", "Estimasi AI", NotificationManager.IMPORTANCE_DEFAULT))
        val carbon = if (estimate.isNull("carbonG")) "N/A" else "%.4f gCO₂e".format(java.util.Locale.US, estimate.optDouble("carbonG"))
        val content = "${estimate.optString("modelName")} · ${estimate.optDouble("totalWh")} Wh · $carbon"
        manager.notify(1001, Notification.Builder(context, "estimates")
            .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("TraCkO₂ · Estimasi awal")
            .setContentText(content).setStyle(Notification.BigTextStyle().bigText(content)).setAutoCancel(true).build())
    }
}

