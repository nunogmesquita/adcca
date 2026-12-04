package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.PrePersist
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** Places offered to a waiting child: held for them until the parent answers or the offer expires. */
@Entity
@Table(name = "ferias_offers")
class FeriasOffer(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "waitlisted_enrollment_id", nullable = false)
    var waitlistedEnrollment: FeriasDesportivasEnrollment,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    var days: List<String>,

    @Column(name = "expires_at", nullable = false)
    var expiresAt: Instant,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: FeriasOfferStatus = FeriasOfferStatus.OPEN,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "accepted_days", columnDefinition = "jsonb", nullable = false)
    var acceptedDays: List<String> = emptyList(),

    @Column(name = "answered_at")
    var answeredAt: Instant? = null,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null

    @Version
    @Column(nullable = false)
    var version: Long = 0

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null

    @PrePersist
    fun prePersist() {
        if (createdAt == null) createdAt = Instant.now()
    }
}

enum class FeriasOfferStatus { OPEN, ANSWERED, EXPIRED, WITHDRAWN }
