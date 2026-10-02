package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.ReceiptNumberCounter

interface ReceiptNumberCounterRepository : JpaRepository<ReceiptNumberCounter, Int> {

    /**
     * Atomically allocates the next sequence value for [year] and returns it.
     *
     * First allocation of a year inserts the row at [start]; every subsequent allocation
     * increments the stored value by one. The whole thing is a single INSERT ... ON CONFLICT
     * statement, so concurrent webhook transactions serialize on the year's row lock and can
     * never hand out the same number twice (gapless per year).
     */
    @Query(
        value = """
            INSERT INTO receipt_number_counter (year, last_number)
            VALUES (:year, :start)
            ON CONFLICT (year)
            DO UPDATE SET last_number = receipt_number_counter.last_number + 1
            RETURNING last_number
        """,
        nativeQuery = true,
    )
    fun allocateNext(@Param("year") year: Int, @Param("start") start: Int): Int
}
