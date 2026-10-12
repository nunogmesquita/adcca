package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.MappedSuperclass
import jakarta.persistence.PrePersist
import jakarta.persistence.PreUpdate
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID

@MappedSuperclass
abstract class BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null

    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant? = null

    @PrePersist
    fun prePersist() {
        val now = now()
        createdAt = now
        updatedAt = now
    }

    @PreUpdate
    fun preUpdate() {
        updatedAt = now()
    }

    /**
     * Truncated to microseconds, the precision of a Postgres timestamptz. Instant.now() has
     * nanosecond precision on Linux, so without truncation the in-memory value never equals
     * the stored one, and merging a previously persisted entity looks dirty: Hibernate issues
     * a spurious UPDATE and bumps the @Version, risking needless optimistic-lock conflicts.
     */
    private fun now(): Instant = Instant.now().truncatedTo(ChronoUnit.MICROS)
}
