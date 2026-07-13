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
import pt.adcca.model.enums.SubmissionStatus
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

    @Column(name = "has_sibling", nullable = false)
    var hasSibling: Boolean = false,

    @Column(name = "sibling_name")
    var siblingName: String? = null,

    @Column(name = "is_coach_child", nullable = false)
    var isCoachChild: Boolean = false,

    @Column(name = "consent_cancel", nullable = false)
    var consentCancel: Boolean,

    @Column(name = "consent_data", nullable = false)
    var consentData: Boolean,

    @Column(name = "consent_image", nullable = false)
    var consentImage: Boolean = false,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: SubmissionStatus = SubmissionStatus.PENDING,

    @Column(name = "submitted_at", nullable = false)
    var submittedAt: Instant = Instant.now(),

    @OneToMany(mappedBy = "submission", cascade = [CascadeType.ALL], orphanRemoval = true)
    var enrollments: MutableList<Enrollment> = mutableListOf(),

) : BaseEntity()
