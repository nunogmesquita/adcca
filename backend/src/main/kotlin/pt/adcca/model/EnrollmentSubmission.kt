package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table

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

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

    /** The form's key for this sign-up: a resend with the same key gets the first result back. */
    @Column(name = "idempotency_key", length = 64)
    var idempotencyKey: String? = null,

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
