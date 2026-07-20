package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import pt.adcca.model.enums.ParentRelation
import java.time.LocalDate

@Entity
@Table(name = "parents")
class Parent(

    @Column(nullable = false)
    var name: String,

    @Column(nullable = false, unique = true)
    var email: String,

    @Column(length = 9)
    var phone: String? = null,

    @Column(length = 9)
    var nif: String? = null,

    @Column(length = 12)
    var cc: String? = null,

    @Column(name = "cc_validity")
    var ccValidity: LocalDate? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var relation: ParentRelation,

    @Column(name = "whats_app_consent", nullable = false)
    var whatsAppConsent: Boolean = false,

    @OneToMany(mappedBy = "parent", cascade = [CascadeType.ALL], orphanRemoval = true)
    var athletes: MutableList<Athlete> = mutableListOf(),

) : BaseEntity()
