package pt.adcca.service.parentportal

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ParentPortalInvoiceSeasonTest {

    @Test
    fun `an invoice's season turns over in August, like every other season window`() {
        assertEquals("2025/2026", ParentPortalInvoiceService.seasonOf("2026-07"))
        assertEquals("2026/2027", ParentPortalInvoiceService.seasonOf("2026-08"))
        assertEquals("2026/2027", ParentPortalInvoiceService.seasonOf("2026-11"))
        assertEquals("2026/2027", ParentPortalInvoiceService.seasonOf("2027-07"))
    }
}
