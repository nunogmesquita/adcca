package pt.adcca.controller

import java.time.LocalDate
import java.util.UUID
import jakarta.validation.Valid
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.http.ContentDisposition
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.config.OtpProperties
import pt.adcca.controller.dto.PortalAthleteResponse
import pt.adcca.controller.dto.PortalAttendanceResponse
import pt.adcca.controller.dto.PortalCalendarResponse
import pt.adcca.controller.dto.PortalAthleteUpdate
import pt.adcca.controller.dto.PortalCamp
import pt.adcca.controller.dto.PortalOfferAnswer
import pt.adcca.controller.dto.PortalCampOptions
import pt.adcca.controller.dto.PortalConsentUpdate
import pt.adcca.controller.dto.PortalEmailChangeRequest
import pt.adcca.controller.dto.PortalParentUpdate
import pt.adcca.controller.dto.PortalChildSummary
import pt.adcca.controller.dto.PortalCreditsResponse
import pt.adcca.controller.dto.PortalEquipmentOrder
import pt.adcca.controller.dto.PortalInvoiceDetail
import pt.adcca.controller.dto.PortalInvoiceSummary
import pt.adcca.controller.dto.PortalMeResponse
import pt.adcca.controller.dto.PortalSeasonsResponse
import pt.adcca.controller.dto.PortalSessionResponse
import pt.adcca.controller.dto.PortalOwnCardUploadRequest
import pt.adcca.controller.dto.PortalUploadConfirm
import pt.adcca.controller.dto.PortalUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.parentportal.ParentPortalAuth
import pt.adcca.service.parentportal.ParentPortalCalendarService
import pt.adcca.service.parentportal.ParentPortalCampOptionsService
import pt.adcca.service.parentportal.ParentPortalInvoiceService
import pt.adcca.service.parentportal.ParentPortalPaperworkService
import pt.adcca.service.familychanges.EmailChangeService
import pt.adcca.service.parentportal.ParentPortalService
import pt.adcca.service.parentportal.ParentSelfEditService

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
    private val campOptionsService: ParentPortalCampOptionsService,
    private val selfEditService: ParentSelfEditService,
    private val emailChangeService: EmailChangeService,
    private val paperworkService: ParentPortalPaperworkService,
    private val feriasWaitlistService: pt.adcca.service.FeriasWaitlistService,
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
        return portalService.athlete(parent, auth.ownAthlete(parent, id))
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

    /** The parent accepts some (or none) of the days a Férias waiting-list offer holds for their child. */
    @PostMapping("/ferias-offers/{id}/answer")
    fun answerFeriasOffer(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @RequestBody answer: PortalOfferAnswer,
    ): List<PortalCamp> {
        val parent = auth.parent(token)
        feriasWaitlistService.answer(id, parent, answer.acceptedDays)
        return portalService.camps(parent)
    }

    @GetMapping("/camps/options")
    fun campOptions(@RequestHeader(HEADER, required = false) token: String?): PortalCampOptions =
        campOptionsService.options(auth.parent(token))

    @GetMapping("/calendar")
    fun calendar(
        @RequestHeader(HEADER, required = false) token: String?,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) from: LocalDate,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) to: LocalDate,
    ): PortalCalendarResponse = calendarService.calendar(auth.parent(token), from, to)

    @GetMapping("/seasons")
    fun seasons(@RequestHeader(HEADER, required = false) token: String?): PortalSeasonsResponse =
        portalService.seasons(auth.parent(token))

    @PutMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun updateMe(
        @RequestHeader(HEADER, required = false) token: String?,
        @Valid @RequestBody request: PortalParentUpdate,
    ) = selfEditService.updateParent(auth.parent(token), request)

    @PostMapping("/me/email-change-request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun requestEmailChange(
        @RequestHeader(HEADER, required = false) token: String?,
        @Valid @RequestBody request: PortalEmailChangeRequest,
    ) {
        emailChangeService.request(auth.parent(token), request.email, request.note)
    }

    @PutMapping("/athletes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun updateAthlete(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @Valid @RequestBody request: PortalAthleteUpdate,
    ) {
        val parent = auth.parent(token)
        selfEditService.updateAthlete(parent, auth.ownAthlete(parent, id), request)
    }

    @PutMapping("/athletes/{id}/consents")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun updateConsents(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @RequestBody request: PortalConsentUpdate,
    ) {
        val parent = auth.parent(token)
        paperworkService.updateConsents(parent, auth.ownAthlete(parent, id), request)
    }

    @PostMapping("/me/documents/upload-url")
    fun requestOwnCardUpload(
        @RequestHeader(HEADER, required = false) token: String?,
        @Valid @RequestBody request: PortalOwnCardUploadRequest,
    ): UploadUrlResponse = paperworkService.requestOwnCardUpload(auth.parent(token), request)

    @PostMapping("/me/documents/{documentId}/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun confirmOwnCard(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable documentId: UUID,
        @RequestBody request: PortalUploadConfirm,
    ) {
        paperworkService.confirmOwnCard(auth.parent(token), documentId, request.ccValidity)
    }

    @PostMapping("/athletes/{id}/documents/upload-url")
    fun requestUpload(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @Valid @RequestBody request: PortalUploadRequest,
    ): UploadUrlResponse {
        val parent = auth.parent(token)
        return paperworkService.requestUpload(activeChild(parent, id), request)
    }

    @PostMapping("/athletes/{id}/documents/{documentId}/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun confirmUpload(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @PathVariable documentId: UUID,
        @RequestBody request: PortalUploadConfirm,
    ) {
        val parent = auth.parent(token)
        paperworkService.confirmUpload(parent, activeChild(parent, id), documentId, request.ccValidity)
    }

    @DeleteMapping("/athletes/{id}/documents/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun removeDocument(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
        @PathVariable documentId: UUID,
    ) {
        val parent = auth.parent(token)
        paperworkService.removeDocument(parent, activeChild(parent, id), documentId)
    }

    @GetMapping("/submissions/{id}/original")
    fun original(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable id: UUID,
    ): Map<String, Any?> = portalService.original(auth.parent(token), id)

    private fun activeChild(parent: pt.adcca.model.Parent, id: UUID): pt.adcca.model.Athlete {
        val athlete = auth.ownAthlete(parent, id)
        if (athlete.deletedAt != null) throw ForbiddenException(Messages.PARENT_PORTAL_CHILD_LOCKED)
        return athlete
    }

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
