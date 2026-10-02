package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CreateNewsArticleRequest
import pt.adcca.controller.dto.NewsArticleResponse
import pt.adcca.controller.dto.UpdateNewsArticleRequest
import pt.adcca.controller.dto.UpdateNewsArticleVisibilityRequest
import pt.adcca.service.NewsArticleService

@RestController
@RequestMapping("/api/v1")
class NewsArticleController(
    private val newsArticleService: NewsArticleService,
) {

    @GetMapping("/news")
    fun listVisible(): List<NewsArticleResponse> = newsArticleService.findVisible()
        .map(newsArticleService::toResponse)

    @GetMapping("/admin/news")
    @PreAuthorize("hasRole('ADMIN')")
    fun listAll(): List<NewsArticleResponse> = newsArticleService.findAll()
        .map(newsArticleService::toResponse)

    @GetMapping("/admin/news/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun getById(@PathVariable id: UUID): NewsArticleResponse =
        newsArticleService.toResponse(newsArticleService.findById(id))

    @PostMapping("/admin/news")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun create(@Valid @RequestBody request: CreateNewsArticleRequest): NewsArticleResponse =
        newsArticleService.toResponse(newsArticleService.create(request))

    @PutMapping("/admin/news/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateNewsArticleRequest,
    ): NewsArticleResponse = newsArticleService.toResponse(newsArticleService.update(id, request))

    @PatchMapping("/admin/news/{id}/visibility")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateVisibility(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateNewsArticleVisibilityRequest,
    ): NewsArticleResponse = newsArticleService.toResponse(
        newsArticleService.updateVisibility(id, request.visible),
    )

    @DeleteMapping("/admin/news/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun delete(@PathVariable id: UUID) {
        newsArticleService.delete(id)
    }
}
