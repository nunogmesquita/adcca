package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.Table

/** Recurring text for ofícios, such as a facility request or a declaration of attendance. */
@Entity
@Table(name = "letter_templates")
class LetterTemplate(

    @Column(nullable = false, length = 200)
    var name: String,

    @Column(length = 500)
    var description: String? = null,

    @Embedded
    var content: LetterContent = LetterContent(),

) : BaseEntity()
