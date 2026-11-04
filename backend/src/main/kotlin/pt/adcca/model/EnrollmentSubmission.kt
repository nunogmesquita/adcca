package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import java.time.Instant

@Entity
@Table(name = "enrollment_submissions")
class EnrollmentSubmission(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    var athlete: Athlete,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @Column(nullable = false, length = 20)
    var season: String,

    @Column(name = "consent_cancel", nullable = false)
    var consentCancel: Boolean,

    @Column(name = "consent_data", nullable = false)
    var consentData: Boolean,

    @Column(name = "consent_image")
    var consentImage: Boolean? = null,

    /** Lets the club record the athlete's physical tests, training load and injuries. */
    @Column(name = "consent_physical")
    var consentPhysical: Boolean? = null,

    @Column(name = "consent_physical_at")
    var consentPhysicalAt: Instant? = null,

    /** Who gave the answer: the guardian's form, or the admin who recorded it. */
    @Column(name = "consent_physical_by")
    var consentPhysicalBy: String? = null,

    /** Which wording of the declaration they answered. */
    @Column(name = "consent_physical_wording")
    var consentPhysicalWording: String? = null,

    /** Lets the club record the parents' heights, a separate answer because it is about the parents. */
    @Column(name = "consent_parent_heights")
    var consentParentHeights: Boolean? = null,

    @Column(name = "consent_parent_heights_at")
    var consentParentHeightsAt: Instant? = null,

    @Column(name = "consent_parent_heights_by")
    var consentParentHeightsBy: String? = null,

    @Column(name = "consent_parent_heights_wording")
    var consentParentHeightsWording: String? = null,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

    /**
     * What the parent sent, frozen at submission: child and parent data as typed, activities with
     * their prices, consents with their wording. Null for submissions made before it existed.
     */
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    var snapshot: Map<String, Any?>? = null,

    @OneToMany(mappedBy = "submission", cascade = [CascadeType.ALL], orphanRemoval = true)
    var enrollments: MutableList<Enrollment> = mutableListOf(),

) : BaseEntity()
