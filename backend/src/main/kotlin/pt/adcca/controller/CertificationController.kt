package pt.adcca.controller

import jakarta.validation.Valid
import java.time.LocalDate
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CertificationFileResponse
import pt.adcca.controller.dto.CertificationResponse
import pt.adcca.controller.dto.CertificationUploadRequest
import pt.adcca.controller.dto.DossierResponse
import pt.adcca.controller.dto.InjuryRegisterResponse
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.service.CertificationDossierService
import pt.adcca.service.CertificationFileService
import pt.adcca.service.CertificationService

/** The admin's Certificação page: what the app holds for FPF's yearly certification of the club. */
@RestController
@RequestMapping("/api/v1/admin/certification")
@PreAuthorize("hasRole('ADMIN')")
class CertificationController(
    private val certification: CertificationService,
    private val dossiers: CertificationDossierService,
    private val files: CertificationFileService,
) {

    @GetMapping
    fun overview(@RequestParam(required = false) season: String?): CertificationResponse =
        certification.overview(season)

    @GetMapping("/injuries")
    fun injuries(@RequestParam(required = false) season: String?): InjuryRegisterResponse =
        certification.injuryRegister(season)

    @GetMapping("/teams/{teamId}/dossier")
    fun dossier(
        @PathVariable teamId: UUID,
        @RequestParam(required = false) from: LocalDate?,
        @RequestParam(required = false) to: LocalDate?,
    ): DossierResponse = dossiers.dossier(teamId, from, to)

    @PostMapping("/files/upload-url")
    fun requestUpload(@Valid @RequestBody request: CertificationUploadRequest): UploadUrlResponse =
        files.requestUpload(request)

    @PostMapping("/files/{documentId}/confirm")
    fun confirm(@PathVariable documentId: UUID): CertificationFileResponse = files.confirm(documentId)

    @DeleteMapping("/files/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable documentId: UUID) = files.delete(documentId)
}
