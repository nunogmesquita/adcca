package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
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
import pt.adcca.controller.dto.LetterContentDto
import pt.adcca.controller.dto.LetterTemplateRequest
import pt.adcca.controller.dto.LetterTemplateResponse
import pt.adcca.controller.dto.toModel
import pt.adcca.controller.dto.toResponse
import pt.adcca.service.letters.LetterTemplateService

@RestController
@RequestMapping("/api/v1/admin/letter-templates")
@PreAuthorize("hasRole('ADMIN')")
class LetterTemplateController(private val templateService: LetterTemplateService) {

    @GetMapping
    fun listAll(): List<LetterTemplateResponse> = templateService.findAll().map { it.toResponse() }

    @GetMapping("/{id}")
    fun getById(@PathVariable id: UUID): LetterTemplateResponse = templateService.findById(id).toResponse()

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(@Valid @RequestBody request: LetterTemplateRequest): LetterTemplateResponse {
        val content = (request.content ?: LetterContentDto()).toModel()
        return templateService.create(request.name, request.description, content).toResponse()
    }

    @PutMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: LetterTemplateRequest,
    ): LetterTemplateResponse {
        val content = (request.content ?: LetterContentDto()).toModel()
        return templateService.update(id, request.name, request.description, content).toResponse()
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable id: UUID) = templateService.delete(id)
}
