package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import java.time.LocalDate
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.IdDocumentType

@Entity
@Table(name = "athletes")
@Suppress("LongParameterList")
class Athlete(

    @Column(nullable = false)
    var name: String,

    @Column(name = "birth_date", nullable = false)
    var birthDate: LocalDate,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 1)
    var gender: Gender,

    @Column(name = "school_year")
    var schoolYear: String? = null,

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

    @Column
    var address: String? = null,

    @Column(name = "zip_code", length = 10)
    var zipCode: String? = null,

    @Column(length = 100)
    var city: String? = null,

    @Column(length = 9)
    var phone: String? = null,

    @Column
    var height: Int? = null,

    @Column
    var weight: Int? = null,

    @Column(name = "is_caldinhas_student", nullable = false)
    var isCaldinhasStudent: Boolean = false,

    /** Son or daughter of an educator of the Colégio das Caldinhas (Férias educator discount). */
    @Column(name = "is_educator_child", nullable = false)
    var isEducatorChild: Boolean = false,

    /**
     * Whether the athlete's images may be published; null when never answered. The one answer that
     * counts: forms, the parent portal and the admin all write it here.
     */
    @Column(name = "image_consent")
    var imageConsent: Boolean? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @OneToMany(mappedBy = "athlete")
    var enrollments: MutableList<Enrollment> = mutableListOf(),

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "athlete_siblings",
        joinColumns = [JoinColumn(name = "athlete_id")],
        inverseJoinColumns = [JoinColumn(name = "sibling_id")],
    )
    var siblings: MutableSet<Athlete> = mutableSetOf(),

    @Column(name = "fee_override_amount", precision = 10, scale = 2)
    var feeOverrideAmount: java.math.BigDecimal? = null,

    @Column(name = "fee_override_note", length = 500)
    var feeOverrideNote: String? = null,

    /** What the club writes for itself about the athlete: never sent to coaches or parents. */
    @Column(columnDefinition = "TEXT")
    var notes: String? = null,

    @Column(name = "deleted_at")
    var deletedAt: java.time.Instant? = null,

    /** Why the athlete was archived; cleared on restore. */
    @Enumerated(EnumType.STRING)
    @Column(name = "archived_reason", length = 40)
    var archivedReason: ArchivedReason? = null,

    /** Set when the athlete was erased: personal data stripped, kept only for the records that need it. */
    @Column(name = "anonymized_at")
    var anonymizedAt: java.time.Instant? = null,

    /** When an admin last asked the parent for a new CC; cleared when [ccValidity] changes. */
    @Column(name = "cc_renewal_requested_at")
    var ccRenewalRequestedAt: java.time.Instant? = null,

    /** The parent said on the form the athlete has a sibling here, and no sibling was found yet. */
    @Column(name = "sibling_claim_pending", nullable = false)
    var siblingClaimPending: Boolean = false,

    /** The parent said on the form the athlete is a coach's child, and that is not confirmed yet. */
    @Column(name = "coach_child_claim_pending", nullable = false)
    var coachChildClaimPending: Boolean = false,

    /** The parent answered "filho/a de educador/a" on a form; the bell asks an admin to confirm it. */
    @Column(name = "educator_child_claim_pending", nullable = false)
    var educatorChildClaimPending: Boolean = false,

) : BaseEntity(), HoldsIdDocument {
    /** Bumped on every save, so a parent's stale edit is refused instead of overwriting the club's. */
    @jakarta.persistence.Version
    var version: Long = 0
}

enum class ArchivedReason {
    /** An admin archived the athlete (cancelling whatever was still live). */
    ADMIN_ARCHIVED,

    /** The parent removed the athlete's last activity. */
    PARENT_REMOVED_ACTIVITIES,

    /** The athlete's last live enrollment ended some other way (admin cancel, reassignment, bulk archive). */
    NO_LIVE_ENROLLMENTS,
}
