package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.PaymentNoteNumberCounter

interface PaymentNoteNumberCounterRepository : JpaRepository<PaymentNoteNumberCounter, Int> {

    /**
     * Atomically allocates the next payment note number for [year] and returns it: the first call
     * of a year inserts 1, every later call increments the stored value (see
     * [ReceiptNumberCounterRepository.allocateNext] for why a single upsert is gapless).
     */
    @Query(
        value = """
            INSERT INTO payment_note_number_counter (year, last_number)
            VALUES (:year, 1)
            ON CONFLICT (year)
            DO UPDATE SET last_number = payment_note_number_counter.last_number + 1
            RETURNING last_number
        """,
        nativeQuery = true,
    )
    fun allocateNext(@Param("year") year: Int): Int
}
