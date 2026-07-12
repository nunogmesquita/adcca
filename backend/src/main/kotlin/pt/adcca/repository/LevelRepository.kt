package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Level
import pt.adcca.model.enums.Sport
import java.util.UUID

interface LevelRepository : JpaRepository<Level, UUID> {
    fun findBySport(sport: Sport): List<Level>
    fun findBySportAndName(sport: Sport, name: String): Level?
}
