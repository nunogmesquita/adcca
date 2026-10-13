package pt.adcca.repository

import jakarta.persistence.LockModeType
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.ColoniasEdition

interface ColoniasEditionRepository : JpaRepository<ColoniasEdition, UUID> {
    fun findBySeason(season: String): List<ColoniasEdition>
    fun findByIsOpenTrue(): List<ColoniasEdition>

    /** Locks the edition row so concurrent enrollments serialize on the capacity check. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM ColoniasEdition e WHERE e.id = :id")
    fun findByIdForUpdate(id: UUID): ColoniasEdition?
}
