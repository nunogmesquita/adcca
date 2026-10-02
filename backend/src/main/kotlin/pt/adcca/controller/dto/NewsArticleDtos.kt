package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.NewsArticle

data class CreateNewsArticleRequest(
    @field:NotBlank
    @field:Size(max = 200)
    val title: String,

    @field:NotBlank
    @field:Size(max = 500)
    val summary: String,

    @field:NotBlank
    val body: String,

    val imageDocumentId: UUID? = null,

    @field:Size(max = 500)
    val externalLink: String? = null,

    val visible: Boolean = false,

    @field:NotNull
    val publishedAt: LocalDate,
)

data class UpdateNewsArticleRequest(
    @field:NotBlank
    @field:Size(max = 200)
    val title: String,

    @field:NotBlank
    @field:Size(max = 500)
    val summary: String,

    @field:NotBlank
    val body: String,

    val imageDocumentId: UUID? = null,

    @field:Size(max = 500)
    val externalLink: String? = null,

    val visible: Boolean = false,

    @field:NotNull
    val publishedAt: LocalDate,
)

data class UpdateNewsArticleVisibilityRequest(
    val visible: Boolean,
)

data class NewsArticleResponse(
    val id: String,
    val title: String,
    val summary: String,
    val body: String,
    val imageDocumentId: String?,
    val imageUrl: String?,
    val externalLink: String?,
    val visible: Boolean,
    val publishedAt: String,
    val createdAt: String,
    val updatedAt: String,
)

fun NewsArticle.toResponse(imageUrl: String?): NewsArticleResponse = NewsArticleResponse(
    id = id.toString(),
    title = title,
    summary = summary,
    body = body,
    imageDocumentId = imageDocumentId?.toString(),
    imageUrl = imageUrl,
    externalLink = externalLink,
    visible = visible,
    publishedAt = publishedAt.toString(),
    createdAt = createdAt.toString(),
    updatedAt = updatedAt.toString(),
)
