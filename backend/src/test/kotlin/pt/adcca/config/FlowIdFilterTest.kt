package pt.adcca.config

import jakarta.servlet.FilterChain
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.slf4j.MDC
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.mock.web.MockHttpServletResponse

class FlowIdFilterTest {

    private val filter = FlowIdFilter()

    private fun run(header: String?): Pair<String?, String?> {
        val request = MockHttpServletRequest()
        header?.let { request.addHeader(FlowIdFilter.FLOW_ID_HEADER, it) }
        val response = MockHttpServletResponse()
        var seenInMdc: String? = null
        filter.doFilter(request, response, FilterChain { _, _ -> seenInMdc = MDC.get(FlowIdFilter.MDC_KEY) })
        return seenInMdc to response.getHeader(FlowIdFilter.FLOW_ID_HEADER)
    }

    @Test
    fun `keeps a well-formed client flow id`() {
        val (mdc, header) = run("3f2a9c1e-7b4d-4e8a-9f00-1234567890ab")

        assertEquals("3f2a9c1e-7b4d-4e8a-9f00-1234567890ab", mdc)
        assertEquals(mdc, header)
        assertNull(MDC.get(FlowIdFilter.MDC_KEY))
    }

    @Test
    fun `replaces a flow id that could forge or flood log lines`() {
        listOf("abc\nFAKE LOG LINE", "x".repeat(65), "<script>").forEach { hostile ->
            val (mdc, header) = run(hostile)

            assertNotEquals(hostile, mdc)
            assertEquals(36, mdc!!.length)
            assertEquals(mdc, header)
        }
    }

    @Test
    fun `generates a flow id when the client sends none`() {
        val (mdc, header) = run(null)

        assertEquals(36, mdc!!.length)
        assertEquals(mdc, header)
    }
}
