package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import java.time.LocalDate
import pt.adcca.model.enums.ParentRelation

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

    @Column(length = 14)
    var cc: String? = null,

    @Column(name = "cc_validity")
    var ccValidity: LocalDate? = null,

    @Column(length = 255)
    var address: String? = null,

    @Column(name = "postal_code", length = 20)
    var postalCode: String? = null,

    @Column(length = 120)
    var city: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var relation: ParentRelation,

    @Column(name = "whatsapp_consent", nullable = false)
    var whatsAppConsent: Boolean = false,

    /** Set by an admin: the coach-child discount applies. An active coach match applies it too. */
    @Column(name = "coach_child_discount", nullable = false)
    var coachChildDiscount: Boolean = false,

    @Column(name = "deleted_at")
    var deletedAt: Instant? = null,

    /** Set when the parent was erased: personal data stripped, kept only for the records that need it. */
    @Column(name = "anonymized_at")
    var anonymizedAt: Instant? = null,

    @OneToMany(mappedBy = "parent", cascade = [CascadeType.PERSIST, CascadeType.MERGE])
    var athletes: MutableList<Athlete> = mutableListOf(),

) : BaseEntity() {
    /** Bumped on every save, so a parent's stale edit is refused instead of overwriting the club's. */
    @Version
    var version: Long = 0
}
