package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.extension.ExtendWith
import org.junit.jupiter.api.Test
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.transaction.support.TransactionSynchronizationManager
import pt.adcca.controller.dto.CreateNewsArticleRequest
import pt.adcca.controller.dto.UpdateNewsArticleRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.NewsArticle
import pt.adcca.repository.NewsArticleRepository
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class NewsArticleServiceTest {

    @Mock
    private lateinit var newsArticleRepository: NewsArticleRepository

    @Mock
    private lateinit var documentService: DocumentService

    @InjectMocks
    private lateinit var newsArticleService: NewsArticleService

    @Test
    fun `findAll returns articles newest first from repository`() {
        val articles = listOf(newsArticle("New"), newsArticle("Old"))
        whenever(newsArticleRepository.findAllByOrderByPublishedAtDesc()).thenReturn(articles)

        assertEquals(articles, newsArticleService.findAll())
    }

    @Test
    fun `findVisible returns visible articles from repository`() {
        val articles = listOf(newsArticle("Visible", visible = true))
        whenever(newsArticleRepository.findByVisibleTrueOrderByPublishedAtDesc()).thenReturn(articles)

        assertEquals(articles, newsArticleService.findVisible())
    }

    @Test
    fun `findById throws when article does not exist`() {
        val id = UUID.randomUUID()
        whenever(newsArticleRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows<NotFoundException> { newsArticleService.findById(id) }
    }

    @Test
    fun `create trims content and validates attached image`() {
        val id = UUID.randomUUID()
        val imageDocumentId = UUID.randomUUID()
        whenever(newsArticleRepository.save(any<NewsArticle>())).thenAnswer {
            it.getArgument<NewsArticle>(0).apply { this.id = id }
        }

        val result = newsArticleService.create(
            CreateNewsArticleRequest(
                title = "  Article title  ",
                summary = "  Article summary  ",
                body = "  Article body  ",
                imageDocumentId = imageDocumentId,
                externalLink = "  https://example.com  ",
                visible = true,
                publishedAt = LocalDate.of(2026, 8, 7),
            ),
        )

        assertEquals("Article title", result.title)
        assertEquals("Article summary", result.summary)
        assertEquals("Article body", result.body)
        assertEquals("https://example.com", result.externalLink)
        verify(documentService).validateNewsImage(imageDocumentId, id)
    }

    @Test
    fun `update validates image and replaces editable fields`() {
        val article = newsArticle()
        val imageDocumentId = UUID.randomUUID()
        whenever(newsArticleRepository.findById(article.id!!)).thenReturn(Optional.of(article))
        whenever(newsArticleRepository.save(article)).thenReturn(article)

        val result = newsArticleService.update(
            article.id!!,
            updateRequest(imageDocumentId = imageDocumentId, visible = true),
        )

        assertEquals("Updated title", result.title)
        assertEquals("Updated summary", result.summary)
        assertEquals("Updated body", result.body)
        assertEquals(imageDocumentId, result.imageDocumentId)
        assertEquals(true, result.visible)
        verify(documentService).validateNewsImage(imageDocumentId, article.id!!)
    }

    @Test
    fun `update defers previous image deletion until after commit`() {
        val previousImageDocumentId = UUID.randomUUID()
        val replacementImageDocumentId = UUID.randomUUID()
        val article = newsArticle(imageDocumentId = previousImageDocumentId)
        whenever(newsArticleRepository.findById(article.id!!)).thenReturn(Optional.of(article))
        whenever(newsArticleRepository.save(article)).thenReturn(article)

        TransactionSynchronizationManager.initSynchronization()
        try {
            newsArticleService.update(article.id!!, updateRequest(imageDocumentId = replacementImageDocumentId))

            verify(documentService, never()).deleteDocumentAfterArticleCommit(previousImageDocumentId)
            TransactionSynchronizationManager.getSynchronizations().single().afterCommit()
            verify(documentService).deleteDocumentAfterArticleCommit(previousImageDocumentId)
        } finally {
            TransactionSynchronizationManager.clearSynchronization()
        }
    }

    @Test
    fun `update removes previous image when request clears it`() {
        val imageDocumentId = UUID.randomUUID()
        val article = newsArticle(imageDocumentId = imageDocumentId)
        whenever(newsArticleRepository.findById(article.id!!)).thenReturn(Optional.of(article))
        whenever(newsArticleRepository.save(article)).thenReturn(article)

        newsArticleService.update(article.id!!, updateRequest())

        assertEquals(null, article.imageDocumentId)
        verify(documentService).deleteDocumentAfterArticleCommit(imageDocumentId)
    }

    @Test
    fun `updateVisibility persists requested value`() {
        val article = newsArticle(visible = false)
        whenever(newsArticleRepository.findById(article.id!!)).thenReturn(Optional.of(article))
        whenever(newsArticleRepository.save(article)).thenReturn(article)

        val result = newsArticleService.updateVisibility(article.id!!, true)

        assertEquals(true, result.visible)
    }

    @Test
    fun `delete removes image and article after commit`() {
        val imageDocumentId = UUID.randomUUID()
        val article = newsArticle(imageDocumentId = imageDocumentId)
        whenever(newsArticleRepository.findById(article.id!!)).thenReturn(Optional.of(article))

        newsArticleService.delete(article.id!!)

        verify(documentService).deleteDocumentAfterArticleCommit(imageDocumentId)
        verify(newsArticleRepository).delete(article)
    }

    @Test
    fun `toResponse includes signed image url`() {
        val imageDocumentId = UUID.randomUUID()
        val article = newsArticle(imageDocumentId = imageDocumentId)
        whenever(documentService.getDownloadUrl(imageDocumentId)).thenReturn("https://storage.example/image")

        val result = newsArticleService.toResponse(article)

        assertEquals("https://storage.example/image", result.imageUrl)
        assertEquals(imageDocumentId.toString(), result.imageDocumentId)
    }

    @Test
    fun `create without image does not validate document`() {
        whenever(newsArticleRepository.save(any<NewsArticle>())).thenAnswer { it.getArgument<NewsArticle>(0) }

        newsArticleService.create(
            CreateNewsArticleRequest(
                title = "Article",
                summary = "Summary",
                body = "Body",
                publishedAt = LocalDate.of(2026, 8, 7),
            ),
        )

        verify(documentService, never()).validateNewsImage(any(), any())
    }

    private fun newsArticle(
        title: String = "Original title",
        visible: Boolean = false,
        imageDocumentId: UUID? = null,
    ): NewsArticle = NewsArticle(
        title = title,
        summary = "Original summary",
        body = "Original body",
        imageDocumentId = imageDocumentId,
        externalLink = "https://example.com/original",
        visible = visible,
        publishedAt = LocalDate.of(2026, 8, 1),
    ).apply {
        id = UUID.randomUUID()
        createdAt = Instant.parse("2026-08-01T10:00:00Z")
        updatedAt = Instant.parse("2026-08-01T10:00:00Z")
    }

    private fun updateRequest(
        imageDocumentId: UUID? = null,
        visible: Boolean = false,
    ) = UpdateNewsArticleRequest(
        title = "Updated title",
        summary = "Updated summary",
        body = "Updated body",
        imageDocumentId = imageDocumentId,
        externalLink = "https://example.com/updated",
        visible = visible,
        publishedAt = LocalDate.of(2026, 8, 7),
    )
}
