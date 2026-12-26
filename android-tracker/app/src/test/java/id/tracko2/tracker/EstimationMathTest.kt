package id.tracko2.tracker

import org.junit.Assert.*
import org.junit.Test

class EstimationMathTest {
    @Test fun benchmarkCarbon() {
        assertEquals(0.2983419, EstimationMath.carbon(0.423, 705.3), 1e-10)
        assertEquals(29.83419, EstimationMath.carbon(42.3, 705.3), 1e-10)
    }
    @Test fun classifyBenchmarks() {
        assertEquals("short", EstimationMath.classify(100, 300))
        assertEquals("medium", EstimationMath.classify(1000, 1000))
        assertEquals("long", EstimationMath.classify(10000, 1500))
        assertNull(EstimationMath.classify(0, 300))
    }
    @Test fun water() {
        assertEquals(0.423 / 1.12 * 0.30, EstimationMath.directWater(0.423, 1.12, 0.30), 1e-10)
        assertEquals(0.423 * 4.35, EstimationMath.indirectWater(0.423, 4.35), 1e-10)
    }
    @Test fun onlyConfiguredSendControls() {
        val pkg = "com.openai.chatgpt"
        val id = "${pkg}:id/send_button"
        assertTrue(AIRequestDetector.matches(pkg, id, id))
        assertFalse(AIRequestDetector.matches(pkg, "${pkg}:id/scroll", id))
        assertFalse(AIRequestDetector.matches(pkg, id, ""))
        assertFalse(AIRequestDetector.validId(pkg, "other:id/send_button"))
        assertTrue(AIRequestDetector.isSendButton("android.widget.ImageButton", "Send message"))
        assertFalse(AIRequestDetector.isSendButton("android.widget.TextView", "Send message"))
        assertFalse(AIRequestDetector.isSendButton("android.widget.Button", "Share"))
    }
}
