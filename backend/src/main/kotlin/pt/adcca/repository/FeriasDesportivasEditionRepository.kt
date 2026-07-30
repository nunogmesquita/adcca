package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FeriasDesportivasEdition
import java.util.UUID

interface FeriasDesportivasEditionRepository : JpaRepository<FeriasDesportivasEdition, UUID> {
    fun findBySeason(season: String): List<FeriasDesportivasEdition>
    fun findByIsOpenTrue(): List<FeriasDesportivasEdition>
}
