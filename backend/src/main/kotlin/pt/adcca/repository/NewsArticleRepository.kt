package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.NewsArticle
import java.util.UUID

interface NewsArticleRepository : JpaRepository<NewsArticle, UUID> {

    fun findAllByOrderByPublishedAtDesc(): List<NewsArticle>

    fun findByVisibleTrueOrderByPublishedAtDesc(): List<NewsArticle>
}
