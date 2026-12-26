package id.tracko2.tracker

import kotlin.math.abs
import kotlin.math.ln

object EstimationMath {
    val scenarios = linkedMapOf("short" to (100 to 300), "medium" to (1000 to 1000), "long" to (10000 to 1500))
    fun classify(input: Int, output: Int): String? {
        if (input <= 0 || output <= 0) return null
        return scenarios.minByOrNull { (_, p) -> abs(ln(input.toDouble() / p.first)) + abs(ln(output.toDouble() / p.second)) }?.key
    }
    fun carbon(wh: Double, cif: Double) = wh / 1000 * cif
    fun directWater(wh: Double, pue: Double, wue: Double) = wh / pue * wue
    fun indirectWater(wh: Double, wue: Double) = wh * wue
}
