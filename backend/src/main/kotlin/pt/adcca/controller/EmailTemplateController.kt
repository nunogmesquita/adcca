package pt.adcca.controller

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EmailTemplate
import pt.adcca.repository.EmailTemplateRepository
import java.util.UUID

@RestController
@RequestMapping("/api/v1/admin/email-templates")
@PreAuthorize("hasRole('ADMIN')")
class EmailTemplateController(
    private val emailTemplateRepository: EmailTemplateRepository,
) {

    @GetMapping
    fun listTemplates(): List<EmailTemplateResponse> {
        return emailTemplateRepository.findAll().map { it.toResponse() }
    }

    @PutMapping("/{id}")
    fun updateTemplate(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateEmailTemplateRequest,
    ): EmailTemplateResponse {
        val template = emailTemplateRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.EMAIL_TEMPLATE_NOT_FOUND.format(id)) }
        template.subject = request.subject.trim()
        template.bodyHtml = request.bodyHtml
        return emailTemplateRepository.save(template).toResponse()
    }

    private fun EmailTemplate.toResponse() = EmailTemplateResponse(
        id = id.toString(),
        templateKey = templateKey,
        subject = subject,
        bodyHtml = bodyHtml,
        updatedAt = updatedAt?.toString(),
    )
}

data class EmailTemplateResponse(
    val id: String,
    val templateKey: String,
    val subject: String,
    val bodyHtml: String,
    val updatedAt: String?,
)

data class UpdateEmailTemplateRequest(
    @field:NotBlank(message = Messages.EMAIL_SUBJECT_REQUIRED)
    val subject: String,
    @field:NotBlank(message = Messages.EMAIL_BODY_REQUIRED)
    val bodyHtml: String,
)
