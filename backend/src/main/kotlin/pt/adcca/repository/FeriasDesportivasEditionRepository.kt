package pt.adcca.repository

import jakarta.persistence.LockModeType
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasType

interface FeriasDesportivasEditionRepository : JpaRepository<FeriasDesportivasEdition, UUID> {
    fun findBySeason(season: String): List<FeriasDesportivasEdition>
    fun findByIsOpenTrue(): List<FeriasDesportivasEdition>
    fun findBySeasonAndType(season: String, type: FeriasDesportivasType): List<FeriasDesportivasEdition>

    /** Locks the edition row so concurrent enrollments serialize on the capacity check. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM FeriasDesportivasEdition e WHERE e.id = :id")
    fun findByIdForUpdate(id: UUID): FeriasDesportivasEdition?
}
