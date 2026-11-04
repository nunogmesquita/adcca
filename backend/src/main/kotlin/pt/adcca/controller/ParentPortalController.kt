package pt.adcca.controller

import java.time.LocalDate
import java.util.UUID
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.ContentDisposition
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.config.OtpProperties
import pt.adcca.controller.dto.PortalAthleteResponse
import pt.adcca.controller.dto.PortalAttendanceResponse
import pt.adcca.controller.dto.PortalCalendarResponse
import pt.adcca.controller.dto.PortalCamp
import pt.adcca.controller.dto.PortalChildSummary
import pt.adcca.controller.dto.PortalCreditsResponse
import pt.adcca.controller.dto.PortalEquipmentOrder
import pt.adcca.controller.dto.PortalInvoiceDetail
import pt.adcca.controller.dto.PortalInvoiceSummary
import pt.adcca.controller.dto.PortalMeResponse
import pt.adcca.controller.dto.PortalSeasonsResponse
import pt.adcca.controller.dto.PortalSessionResponse
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.parentportal.ParentPortalAuth
import pt.adcca.service.parentportal.ParentPortalCalendarService
import pt.adcca.service.parentportal.ParentPortalInvoiceService
import pt.adcca.service.parentportal.ParentPortalService

/**
 * The parent portal (Portal do Encarregado). Every call carries the verification token a parent
 * gets by typing the emailed code, in [ParentVerificationTokenService.HEADER]; [ParentPortalAuth]
 * turns it into the parent, and each view only reads that parent's rows.
 */
@RestController
@RequestMapping("/api/v1/parent")
@Suppress("TooManyFunctions")
class ParentPortalController(
    private val auth: ParentPortalAuth,
    private val tokenService: ParentVerificationTokenService,
    private val otpProperties: OtpProperties,
    private val portalService: ParentPortalService,
    private val invoiceService: ParentPortalInvoiceService,
    private val calendarService: ParentPortalCalendarService,
) {

    /** Swaps the token for a fresh one while the parent keeps using the portal, up to the session limit. */
    @PostMapping("/session/refresh")
    fun refresh(@RequestHeader(HEADER, required = false) token: String?): PortalSessionResponse {
        auth.parent(token)
        val fresh = tokenService.refresh(token)
            ?: throw ForbiddenException(Messages.PARENT_PORTAL_SESSION_EXPIRED, ParentPortalAuth.SESSION_EXPIRED)
        return PortalSessionResponse(fresh, otpProperties.tokenTtlMinutes)
    }

    @GetMapping("/me")
    fun me(@RequestHeader(HEADER, required = false) token: String?): PortalMeResponse =
        portalService.me(auth.parent(token))

    @GetMapping("/athletes")
    fun athletes(@RequestHeader(HEADER, required = false) token: String?): List<PortalChildSummary> =
        portalService.me(auth.parent(token)).children

    @GetMapping("/athletes/{id}")
    fun athlete(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
    ): PortalAthleteResponse {
        val parent = auth.parent(token)
        return portalService.athlete(auth.ownAthlete(parent, id))
    }

    @GetMapping("/athletes/{id}/attendance")
    fun attendance(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @RequestParam(required = false) season: String?,
    ): PortalAttendanceResponse {
        val parent = auth.parent(token)
        return portalService.attendance(auth.ownAthlete(parent, id), season)
    }

    @GetMapping("/invoices")
    fun invoices(
        @RequestHeader(HEADER, required = false) token: String?,
        @RequestParam(required = false) season: String?,
    ): List<PortalInvoiceSummary> = invoiceService.list(auth.parent(token), season)

    @GetMapping("/invoices/{id}")
    fun invoice(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
    ): PortalInvoiceDetail = invoiceService.detail(auth.parent(token), id)

    @GetMapping("/invoices/{id}/payment-note.pdf", produces = [MediaType.APPLICATION_PDF_VALUE])
    fun paymentNote(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
    ): ResponseEntity<ByteArray> {
        val (invoice, pdf) = invoiceService.paymentNotePdf(auth.parent(token), id)
        return pdf(pdf, "nota-de-pagamento-${invoice.referenceMonth}.pdf")
    }

    @GetMapping("/invoices/{id}/receipt.pdf", produces = [MediaType.APPLICATION_PDF_VALUE])
    fun receipt(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
    ): ResponseEntity<ByteArray> {
        val (invoice, pdf) = invoiceService.receiptPdf(auth.parent(token), id)
        return pdf(pdf, "recibo-${invoice.receiptNumber!!.replace('/', '-')}.pdf")
    }

    @GetMapping("/credits")
    fun credits(@RequestHeader(HEADER, required = false) token: String?): PortalCreditsResponse =
        portalService.credits(auth.parent(token))

    @GetMapping("/equipment-orders")
    fun equipmentOrders(@RequestHeader(HEADER, required = false) token: String?): List<PortalEquipmentOrder> =
        portalService.equipmentOrders(auth.parent(token))

    @GetMapping("/camps")
    fun camps(@RequestHeader(HEADER, required = false) token: String?): List<PortalCamp> =
        portalService.camps(auth.parent(token))

    @GetMapping("/calendar")
    fun calendar(
        @RequestHeader(HEADER, required = false) token: String?,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) from: LocalDate,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) to: LocalDate,
    ): PortalCalendarResponse = calendarService.calendar(auth.parent(token), from, to)

    @GetMapping("/seasons")
    fun seasons(@RequestHeader(HEADER, required = false) token: String?): PortalSeasonsResponse =
        portalService.seasons(auth.parent(token))

    private fun pdf(body: ByteArray, fileName: String): ResponseEntity<ByteArray> {
        val headers = HttpHeaders().apply {
            contentType = MediaType.APPLICATION_PDF
            contentDisposition = ContentDisposition.attachment().filename(fileName).build()
        }
        return ResponseEntity.ok().headers(headers).body(body)
    }

    private companion object {
        const val HEADER = ParentVerificationTokenService.HEADER
    }
}
