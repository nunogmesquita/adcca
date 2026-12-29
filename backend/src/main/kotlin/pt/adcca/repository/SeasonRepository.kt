package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Season

interface SeasonRepository : JpaRepository<Season, UUID> {
    fun findByName(name: String): Optional<Season>
    fun findByIsActiveTrue(): Optional<Season>

    @Modifying
    @Query("UPDATE Season s SET s.isActive = false WHERE s.isActive = true")
    fun deactivateAll()
}

/** The active season's name, or null before any season is active. */
fun SeasonRepository.findActiveName(): String? = findByIsActiveTrue().map { it.name }.orElse(null)
