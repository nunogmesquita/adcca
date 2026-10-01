package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FeriasDesportivasDailyProgram

interface FeriasDesportivasDailyProgramRepository : JpaRepository<FeriasDesportivasDailyProgram, UUID> {
    fun findByEditionIdOrderByDateAsc(editionId: UUID): List<FeriasDesportivasDailyProgram>
    fun deleteByEditionId(editionId: UUID)
}
