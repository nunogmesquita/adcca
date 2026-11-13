package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.ContentDisposition
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CreateLetterRequest
import pt.adcca.controller.dto.LetterContentDto
import pt.adcca.controller.dto.LetterResponse
import pt.adcca.controller.dto.LetterSummaryResponse
import pt.adcca.controller.dto.UpdateLetterRequest
import pt.adcca.controller.dto.toModel
import pt.adcca.controller.dto.toResponse
import pt.adcca.controller.dto.toSummary
import pt.adcca.service.letters.LetterPdfService
import pt.adcca.service.letters.LetterService

@RestController
@RequestMapping("/api/v1/admin/letters")
@PreAuthorize("hasRole('ADMIN')")
class LetterController(private val letterService: LetterService) {

    @GetMapping
    fun listAll(): List<LetterSummaryResponse> = letterService.findAll().map { it.toSummary() }

    @GetMapping("/{id}")
    fun getById(@PathVariable id: UUID): LetterResponse = letterService.findById(id).toResponse()

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(@RequestBody request: CreateLetterRequest): LetterResponse =
        letterService.create(request.templateId).toResponse()

    @PutMapping("/{id}")
    fun update(@PathVariable id: UUID, @Valid @RequestBody request: UpdateLetterRequest): LetterResponse {
        val content = (request.content ?: LetterContentDto()).toModel()
        return letterService.update(id, request.date!!, content, request.fieldValues.orEmpty()).toResponse()
    }

    @PostMapping("/{id}/issue")
    fun issue(@PathVariable id: UUID): LetterResponse = letterService.issue(id).toResponse()

    @PostMapping("/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    fun duplicate(@PathVariable id: UUID): LetterResponse = letterService.duplicate(id).toResponse()

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable id: UUID) = letterService.delete(id)

    @GetMapping("/{id}/pdf", produces = [MediaType.APPLICATION_PDF_VALUE])
    fun pdf(@PathVariable id: UUID): ResponseEntity<ByteArray> {
        val (bytes, fileName) = letterService.pdf(id)
        return pdfResponse(bytes, fileName)
    }

    /** Renders the form as it stands, without saving, for the preview beside it. */
    @PostMapping("/preview", produces = [MediaType.APPLICATION_PDF_VALUE])
    fun preview(@Valid @RequestBody request: UpdateLetterRequest): ResponseEntity<ByteArray> {
        val content = (request.content ?: LetterContentDto()).toModel()
        val bytes = letterService.preview(request.date!!, content, request.fieldValues.orEmpty())
        return pdfResponse(bytes, LetterPdfService.fileName(content.subject, request.date))
    }

    private fun pdfResponse(bytes: ByteArray, fileName: String): ResponseEntity<ByteArray> {
        val headers = HttpHeaders().apply {
            contentType = MediaType.APPLICATION_PDF
            contentDisposition = ContentDisposition.inline().filename(fileName).build()
        }
        return ResponseEntity(bytes, headers, HttpStatus.OK)
    }
}
