package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "news_articles")
class NewsArticle(

    @Column(nullable = false, length = 200)
    var title: String,

    @Column(nullable = false, length = 500)
    var summary: String,

    @Column(nullable = false, columnDefinition = "TEXT")
    var body: String,

    @Column(name = "image_document_id")
    var imageDocumentId: UUID? = null,

    @Column(name = "external_link", length = 500)
    var externalLink: String? = null,

    @Column(nullable = false)
    var visible: Boolean = false,

    @Column(name = "published_at", nullable = false)
    var publishedAt: LocalDate,

) : BaseEntity()
