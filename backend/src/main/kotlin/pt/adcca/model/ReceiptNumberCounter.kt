package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table

/**
 * Per-calendar-year receipt counter. One row per year; [lastNumber] holds the most recently
 * allocated sequence value. Allocation is done atomically via a native upsert in the repository,
 * so this entity is read-only in practice (never saved through JPA).
 */
@Entity
@Table(name = "receipt_number_counter")
class ReceiptNumberCounter(

    @Id
    @Column(name = "year")
    var year: Int = 0,

    @Column(name = "last_number", nullable = false)
    var lastNumber: Int = 0,
)
