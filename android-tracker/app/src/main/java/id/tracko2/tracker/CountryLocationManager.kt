package id.tracko2.tracker

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.location.Geocoder
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import java.util.Locale

/** Foreground one-shot lookup. Only the country code is retained. */
object CountryLocationManager {
    fun refresh(activity: Activity, done: (String?) -> Unit) {
        if (activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            done(null); return
        }
        val manager = activity.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        fun resolve(location: Location) {
            Thread {
                val code = try {
                    @Suppress("DEPRECATION")
                    val country = Geocoder(activity, Locale.ENGLISH).getFromLocation(location.latitude, location.longitude, 1)?.firstOrNull()?.countryCode
                    country?.let { Locale("", it).getISO3Country() }
                } catch (_: Exception) { null }
                activity.runOnUiThread { done(code) }
            }.start()
        }
        try {
            val provider = listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)
                .firstOrNull { manager.isProviderEnabled(it) } ?: run { done(null); return }
            if (Build.VERSION.SDK_INT >= 30) {
                val cancel = android.os.CancellationSignal()
                val handler = android.os.Handler(activity.mainLooper)
                val timeout = Runnable { cancel.cancel(); done(null) }
                handler.postDelayed(timeout, 15000)
                manager.getCurrentLocation(provider, cancel, activity.mainExecutor) { location ->
                    handler.removeCallbacks(timeout)
                    if (location == null) done(null) else resolve(location)
                }
            } else {
                @Suppress("DEPRECATION")
                manager.requestSingleUpdate(provider, object : LocationListener {
                    override fun onLocationChanged(location: Location) { resolve(location) }
                    override fun onStatusChanged(p: String?, s: Int, e: Bundle?) {}
                    override fun onProviderEnabled(p: String) {}
                    override fun onProviderDisabled(p: String) { done(null) }
                }, activity.mainLooper)
            }
        } catch (_: Exception) { done(null) }
    }
}
