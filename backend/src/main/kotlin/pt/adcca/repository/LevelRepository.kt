package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Level
import java.util.UUID

interface LevelRepository : JpaRepository<Level, UUID> {
    fun findBySport(sport: String): List<Level>
    fun findBySportAndName(sport: String, name: String): Level?
}
