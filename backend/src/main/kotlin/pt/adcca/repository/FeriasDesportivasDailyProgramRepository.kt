package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FeriasDesportivasDailyProgram
import java.util.UUID

interface FeriasDesportivasDailyProgramRepository : JpaRepository<FeriasDesportivasDailyProgram, UUID> {
    fun findByEditionIdOrderByDateAsc(editionId: UUID): List<FeriasDesportivasDailyProgram>
    fun deleteByEditionId(editionId: UUID)
}
