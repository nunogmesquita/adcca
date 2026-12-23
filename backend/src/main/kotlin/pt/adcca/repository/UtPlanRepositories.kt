package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.UtPlan
import pt.adcca.model.UtPlanExercise

interface UtPlanRepository : JpaRepository<UtPlan, UUID> {

    fun findByEventId(eventId: UUID): UtPlan?

    fun findByEventIdIn(eventIds: Collection<UUID>): List<UtPlan>

    fun findByTemplateNameIsNotNullOrderByTemplateName(): List<UtPlan>

    /** Which of these teams have a training with a saved plan. */
    @Query("SELECT DISTINCT e.teamId FROM UtPlan p, TeamEvent e WHERE e.id = p.eventId AND e.teamId IN :teamIds")
    fun findTeamIdsWithPlan(@Param("teamIds") teamIds: Collection<UUID>): List<UUID>

    /** Whether the team's most recently saved training plan split the goalkeepers off; null without one. */
    @Query(
        value = """
            SELECT p.split_goalkeepers FROM ut_plans p JOIN team_events e ON e.id = p.event_id
            WHERE e.team_id = :teamId ORDER BY p.updated_at DESC LIMIT 1
        """,
        nativeQuery = true,
    )
    fun lastSplitGoalkeepers(@Param("teamId") teamId: UUID): Boolean?
}

interface UtPlanExerciseRepository : JpaRepository<UtPlanExercise, UUID> {

    fun findByPlanIdInOrderByPosition(planIds: Collection<UUID>): List<UtPlanExercise>

    fun deleteByPlanId(planId: UUID)
}
