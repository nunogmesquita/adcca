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
import pt.adcca.model.enums.IdDocumentType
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

    /** The number of the document [idDocumentType] names, despite the column's name. */
    @Column(length = 14)
    override var cc: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(name = "id_document_type", nullable = false, length = 20)
    override var idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,

    @Column(name = "cc_validity")
    var ccValidity: LocalDate? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var relation: ParentRelation,

    @Column(name = "whatsapp_consent", nullable = false)
    var whatsAppConsent: Boolean = false,

    @Column(name = "deleted_at")
    var deletedAt: Instant? = null,

    /** When an archived EE came back by signing up again with the same email. */
    @Column(name = "reactivated_at")
    var reactivatedAt: Instant? = null,

    /** Set when the parent was erased: personal data stripped, kept only for the records that need it. */
    @Column(name = "anonymized_at")
    var anonymizedAt: Instant? = null,

    @OneToMany(mappedBy = "parent", cascade = [CascadeType.PERSIST, CascadeType.MERGE])
    var athletes: MutableList<Athlete> = mutableListOf(),

) : BaseEntity(), HoldsIdDocument {
    /** Bumped on every save, so a parent's stale edit is refused instead of overwriting the club's. */
    @Version
    var version: Long = 0
}
