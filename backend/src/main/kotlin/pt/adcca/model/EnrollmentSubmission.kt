package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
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

    /** Null until the guardian answered: never assumed. */
    @Column(name = "consent_cancel")
    var consentCancel: Boolean? = null,

    /** Null until the guardian answered: never assumed. */
    @Column(name = "consent_data")
    var consentData: Boolean? = null,

    @Column(name = "consent_image")
    var consentImage: Boolean? = null,

    /** When and how the consents above were given, and which wording they were given to. */
    @Column(name = "consented_at")
    var consentedAt: java.time.Instant? = null,

    @Enumerated(EnumType.STRING)
    @Column(name = "consent_source", length = 20)
    var consentSource: ConsentSource? = null,

    @Column(name = "consent_policy_version", length = 20)
    var consentPolicyVersion: String? = null,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

    /** Who made it; null when it was made before this was recorded. */
    @Enumerated(EnumType.STRING)
    @Column(length = 20, updatable = false)
    val origin: EnrollmentOrigin? = null,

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

) : BaseEntity() {

    /** True while the guardian has not answered the required consents. */
    val consentsPending: Boolean get() = consentData != true || consentCancel != true

    /** Records the guardian's answers, now, from [source]. */
    fun recordConsents(cancel: Boolean, data: Boolean, image: Boolean?, source: ConsentSource) {
        consentCancel = cancel
        consentData = data
        consentImage = image
        consentedAt = java.time.Instant.now()
        consentSource = source
        consentPolicyVersion = CONSENT_POLICY_VERSION
    }

    /** Keeps what the guardian answered on [latest] (a new activity, an enrolment by the club). */
    fun carryConsentsFrom(latest: EnrollmentSubmission?) {
        if (latest == null) return
        consentCancel = latest.consentCancel
        consentData = latest.consentData
        consentImage = latest.consentImage
        consentedAt = latest.consentedAt
        consentSource = latest.consentSource
        consentPolicyVersion = latest.consentPolicyVersion
    }

    companion object {
        /** The wording the consents on the forms refer to; bump it when that text changes. */
        const val CONSENT_POLICY_VERSION = "2026-11"
    }
}

/** Who made an enrolment: the parent (public form, renewal, portal) or the club, for them. */
enum class EnrollmentOrigin { PARENT, CLUB }

/** Where a guardian's consents were given. */
enum class ConsentSource { FORM, PAPER, PORTAL }
