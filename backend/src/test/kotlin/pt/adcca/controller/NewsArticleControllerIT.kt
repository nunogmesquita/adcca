package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.patch
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.NewsArticle
import pt.adcca.repository.NewsArticleRepository

class NewsArticleControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var newsArticleRepository: NewsArticleRepository

    @Test
    fun `public list returns only visible articles ordered newest first`() {
        val oldest = saveArticle(title = "Oldest", visible = true, publishedAt = LocalDate.of(2026, 7, 1))
        saveArticle(title = "Hidden", visible = false, publishedAt = LocalDate.of(2026, 8, 3))
        val newest = saveArticle(title = "Newest", visible = true, publishedAt = LocalDate.of(2026, 8, 1))

        mockMvc.get("/api/v1/news")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${newest.id}')].title") { value("Newest") }
                jsonPath("$[?(@.id == '${oldest.id}')].title") { value("Oldest") }
                jsonPath("$[?(@.title == 'Hidden')]") { isEmpty() }
            }
    }

    @Test
    fun `admin can create article`() {
        mockMvc.post("/api/v1/admin/news") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(newsBody(title = "Nova notícia", visible = true))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.title") { value("Nova notícia") }
            jsonPath("$.summary") { value("Resumo da notícia") }
            jsonPath("$.body") { value("Texto completo da notícia") }
            jsonPath("$.visible") { value(true) }
            jsonPath("$.publishedAt") { value("2026-08-07") }
            jsonPath("$.id") { exists() }
        }
    }

    @Test
    fun `admin list and get include hidden articles`() {
        val article = saveArticle(title = "Hidden", visible = false)

        mockMvc.get("/api/v1/admin/news")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${article.id}')].visible") { value(false) }
            }

        mockMvc.get("/api/v1/admin/news/${article.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.title") { value("Hidden") }
                jsonPath("$.visible") { value(false) }
            }
    }

    @Test
    fun `admin can update article`() {
        val article = saveArticle()

        mockMvc.put("/api/v1/admin/news/${article.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                newsBody(title = "Atualizada", summary = "Novo resumo", body = "Novo texto", visible = true),
            )
        }.andExpect {
            status { isOk() }
            jsonPath("$.title") { value("Atualizada") }
            jsonPath("$.summary") { value("Novo resumo") }
            jsonPath("$.body") { value("Novo texto") }
            jsonPath("$.visible") { value(true) }
        }
    }

    @Test
    fun `admin can change article visibility`() {
        val article = saveArticle(visible = false)

        mockMvc.patch("/api/v1/admin/news/${article.id}/visibility") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("visible" to true))
        }.andExpect {
            status { isOk() }
            jsonPath("$.visible") { value(true) }
        }
    }

    @Test
    fun `admin can delete article`() {
        val article = saveArticle()

        mockMvc.delete("/api/v1/admin/news/${article.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/news/${article.id}")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `admin receives bad request for invalid article`() {
        mockMvc.post("/api/v1/admin/news") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(newsBody(title = ""))
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `admin receives not found for unknown article`() {
        mockMvc.get("/api/v1/admin/news/${UUID.randomUUID()}")
            .andExpect { status { isNotFound() } }
    }

    private fun newsBody(
        title: String = "Título da notícia",
        summary: String = "Resumo da notícia",
        body: String = "Texto completo da notícia",
        visible: Boolean = false,
    ) = mapOf(
        "title" to title,
        "summary" to summary,
        "body" to body,
        "externalLink" to "https://example.com/news",
        "visible" to visible,
        "publishedAt" to "2026-08-07",
    )

    private fun saveArticle(
        title: String = "Notícia",
        visible: Boolean = false,
        publishedAt: LocalDate = LocalDate.of(2026, 8, 7),
    ): NewsArticle = newsArticleRepository.save(
        NewsArticle(
            title = title,
            summary = "Resumo",
            body = "Texto completo",
            visible = visible,
            publishedAt = publishedAt,
        ),
    )
}
