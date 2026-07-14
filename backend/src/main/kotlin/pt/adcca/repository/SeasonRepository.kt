package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Season
import java.util.Optional
import java.util.UUID

interface SeasonRepository : JpaRepository<Season, UUID> {
    fun findByName(name: String): Optional<Season>
    fun findByIsActiveTrue(): Optional<Season>

    @Modifying
    @Query("UPDATE Season s SET s.isActive = false WHERE s.isActive = true")
    fun deactivateAll()
}
