package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.CoachChild
import pt.adcca.model.CoachKind

interface CoachChildRepository : JpaRepository<CoachChild, UUID> {
    fun findByCoachId(coachId: UUID): List<CoachChild>
    fun findByAthleteId(athleteId: UUID): List<CoachChild>
    fun findByCoachIdAndAthleteId(coachId: UUID, athleteId: UUID): CoachChild?
    fun existsByCoachIdAndAthleteId(coachId: UUID, athleteId: UUID): Boolean

    /** Whether any athlete of this guardian is linked to an active coach of [kind]. */
    fun existsByAthleteParentIdAndCoachActiveTrueAndCoachKind(parentId: UUID, kind: CoachKind): Boolean
}
