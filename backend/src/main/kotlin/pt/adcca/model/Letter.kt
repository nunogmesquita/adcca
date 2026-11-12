package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.time.Instant
import java.time.LocalDate
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

enum class LetterStatus { DRAFT, ISSUED }

/** An ofício: a document printed on the letterhead. Issued ones no longer change. */
@Entity
@Table(name = "letters")
class Letter(

    /** The template it was created from, for reference only: its text was copied. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_id")
    var template: LetterTemplate? = null,

    @Column(name = "letter_date", nullable = false)
    var date: LocalDate,

    @Embedded
    var content: LetterContent = LetterContent(),

    /** Values typed for the template's blanks, by key. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "field_values", columnDefinition = "jsonb", nullable = false)
    var fieldValues: Map<String, String> = emptyMap(),

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: LetterStatus = LetterStatus.DRAFT,

    @Column(name = "issued_at")
    var issuedAt: Instant? = null,

) : BaseEntity()
