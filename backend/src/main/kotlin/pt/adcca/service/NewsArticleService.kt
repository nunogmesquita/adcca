package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import pt.adcca.controller.dto.CreateNewsArticleRequest
import pt.adcca.controller.dto.NewsArticleResponse
import pt.adcca.controller.dto.UpdateNewsArticleRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.NewsArticle
import pt.adcca.repository.NewsArticleRepository
import java.util.UUID

@Service
class NewsArticleService(
    private val newsArticleRepository: NewsArticleRepository,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun findAll(): List<NewsArticle> = newsArticleRepository.findAllByOrderByPublishedAtDesc()

    @Transactional(readOnly = true)
    fun findVisible(): List<NewsArticle> = newsArticleRepository.findByVisibleTrueOrderByPublishedAtDesc()

    @Transactional(readOnly = true)
    fun findById(id: UUID): NewsArticle = newsArticleRepository.findById(id)
        .orElseThrow { NotFoundException(Messages.NEWS_ARTICLE_NOT_FOUND.format(id)) }

    @Transactional
    fun create(request: CreateNewsArticleRequest): NewsArticle {
        val article = NewsArticle(
            title = request.title.trim(),
            summary = request.summary.trim(),
            body = request.body.trim(),
            imageDocumentId = request.imageDocumentId,
            externalLink = request.externalLink?.trim()?.ifBlank { null },
            visible = request.visible,
            publishedAt = request.publishedAt,
        )
        val saved = newsArticleRepository.save(article)
        request.imageDocumentId?.let { documentService.validateNewsImage(it, saved.id!!) }
        return saved
    }

    @Transactional
    fun update(id: UUID, request: UpdateNewsArticleRequest): NewsArticle {
        val article = findById(id)
        val previousImageDocumentId = article.imageDocumentId
        request.imageDocumentId?.let { documentService.validateNewsImage(it, id) }

        article.title = request.title.trim()
        article.summary = request.summary.trim()
        article.body = request.body.trim()
        article.imageDocumentId = request.imageDocumentId
        article.externalLink = request.externalLink?.trim()?.ifBlank { null }
        article.visible = request.visible
        article.publishedAt = request.publishedAt
        val saved = newsArticleRepository.save(article)

        if (previousImageDocumentId != null && previousImageDocumentId != request.imageDocumentId) {
            deleteDocumentAfterCommit(previousImageDocumentId)
        }
        return saved
    }

    @Transactional
    fun updateVisibility(id: UUID, visible: Boolean): NewsArticle {
        val article = findById(id)
        article.visible = visible
        return newsArticleRepository.save(article)
    }

    @Transactional
    fun delete(id: UUID) {
        val article = findById(id)
        newsArticleRepository.delete(article)
        article.imageDocumentId?.let(::deleteDocumentAfterCommit)
    }

    fun toResponse(article: NewsArticle): NewsArticleResponse {
        val imageUrl = article.imageDocumentId?.let(documentService::getDownloadUrl)
        return article.toResponse(imageUrl)
    }

    private fun deleteDocumentAfterCommit(documentId: UUID) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            documentService.deleteDocumentAfterArticleCommit(documentId)
            return
        }

        TransactionSynchronizationManager.registerSynchronization(
            object : TransactionSynchronization {
                override fun afterCommit() {
                    documentService.deleteDocumentAfterArticleCommit(documentId)
                }
            },
        )
    }
}
