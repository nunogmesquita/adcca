package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.NewsArticle

interface NewsArticleRepository : JpaRepository<NewsArticle, UUID> {

    fun findAllByOrderByPublishedAtDesc(): List<NewsArticle>

    fun findByVisibleTrueOrderByPublishedAtDesc(): List<NewsArticle>
}
