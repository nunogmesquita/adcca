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
import pt.adcca.controller.dto.CreateFinancialCategoryRequest
import pt.adcca.controller.dto.FinancialCategoryResponse
import pt.adcca.controller.dto.UpdateFinancialCategoryRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.service.FinancialCategoryService

@RestController
@RequestMapping("/api/v1/admin/financial/categories")
@PreAuthorize("hasRole('ADMIN')")
class FinancialCategoryController(
    private val categoryService: FinancialCategoryService,
) {

    @GetMapping
    fun listAll(): List<FinancialCategoryResponse> =
        categoryService.findAll().map { it.toResponse() }

    @GetMapping("/{id}")
    fun getById(@PathVariable id: UUID): FinancialCategoryResponse =
        categoryService.findById(id).toResponse()

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @Valid @RequestBody request: CreateFinancialCategoryRequest,
    ): FinancialCategoryResponse =
        categoryService.create(request.name, request.type).toResponse()

    @PutMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateFinancialCategoryRequest,
    ): FinancialCategoryResponse =
        categoryService.update(id, request.name, request.type).toResponse()

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable id: UUID) = categoryService.delete(id)
}
