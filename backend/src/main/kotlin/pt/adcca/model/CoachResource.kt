package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.enums.CoachResourceCategory
import pt.adcca.model.enums.CoachResourceKind

/** A manual, study or video in Documentação: a link, or a PDF held as a document. */
@Entity
@Table(name = "coach_resources")
class CoachResource(

    @Column(nullable = false, length = 200)
    var title: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var category: CoachResourceCategory,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var kind: CoachResourceKind,

    @Column(length = 160)
    var source: String? = null,

    @Column(length = 2000)
    var url: String? = null,

    @Column(name = "document_id")
    var documentId: UUID? = null,

    @Column(name = "author_id")
    var authorId: UUID? = null,

) : BaseEntity()
