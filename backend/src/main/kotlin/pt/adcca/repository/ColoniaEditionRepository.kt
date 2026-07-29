package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.ColoniaEdition
import java.util.UUID

interface ColoniaEditionRepository : JpaRepository<ColoniaEdition, UUID> {
    fun findBySeason(season: String): List<ColoniaEdition>
    fun findByIsOpenTrue(): List<ColoniaEdition>
}
