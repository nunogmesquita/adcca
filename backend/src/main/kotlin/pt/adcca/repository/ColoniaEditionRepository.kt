package pt.adcca.repository

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.ColoniaEdition
import java.util.UUID

interface ColoniaEditionRepository : JpaRepository<ColoniaEdition, UUID> {
    fun findBySeason(season: String): List<ColoniaEdition>
    fun findByIsOpenTrue(): List<ColoniaEdition>

    /** Locks the edition row so concurrent enrollments serialize on the capacity check. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM ColoniaEdition e WHERE e.id = :id")
    fun findByIdForUpdate(id: UUID): ColoniaEdition?
}
