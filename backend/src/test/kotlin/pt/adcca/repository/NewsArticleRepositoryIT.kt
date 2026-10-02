package pt.adcca.repository

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.NewsArticle

class NewsArticleRepositoryIT : IntegrationTestBase() {

    @Autowired
    private lateinit var newsArticleRepository: NewsArticleRepository

    @Test
    fun `save creates article with generated id and timestamps`() {
        // When
        val article = newsArticleRepository.saveAndFlush(newsArticle())

        // Then
        assertNotNull(article.id)
        assertNotNull(article.createdAt)
        assertNotNull(article.updatedAt)
    }

    @Test
    fun `findByVisibleTrueOrderByPublishedAtDesc returns only visible articles newest first`() {
        // Given
        val oldestVisible = newsArticleRepository.saveAndFlush(
            newsArticle(title = "Oldest", publishedAt = LocalDate.of(2025, 1, 1)),
        )
        val hidden = newsArticleRepository.saveAndFlush(
            newsArticle(title = "Hidden", publishedAt = LocalDate.of(2025, 3, 1), visible = false),
        )
        val newestVisible = newsArticleRepository.saveAndFlush(
            newsArticle(title = "Newest", publishedAt = LocalDate.of(2025, 2, 1)),
        )

        // When
        val articles = newsArticleRepository.findByVisibleTrueOrderByPublishedAtDesc()
            .filter { it.id in setOf(oldestVisible.id, hidden.id, newestVisible.id) }

        // Then
        assertEquals(listOf(newestVisible.id, oldestVisible.id), articles.map { it.id })
    }

    private fun newsArticle(
        title: String = "Article title",
        visible: Boolean = true,
        publishedAt: LocalDate = LocalDate.of(2025, 1, 1),
    ) = NewsArticle(
        title = title,
        summary = "Article summary",
        body = "Article body",
        externalLink = "https://example.com/article",
        visible = visible,
        publishedAt = publishedAt,
    )
}
