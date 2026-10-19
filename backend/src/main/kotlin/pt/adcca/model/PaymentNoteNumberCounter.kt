package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table

/**
 * Per-calendar-year Nota de Pagamento counter. Same shape and usage as [ReceiptNumberCounter]:
 * allocation is a native upsert in the repository, so this entity is never saved through JPA.
 */
@Entity
@Table(name = "payment_note_number_counter")
class PaymentNoteNumberCounter(

    @Id
    @Column(name = "year")
    var year: Int = 0,

    @Column(name = "last_number", nullable = false)
    var lastNumber: Int = 0,
)
