package pt.adcca.repository

import java.time.LocalDate
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TeamSeasonPlan
import pt.adcca.model.TeamWeekPlan
import pt.adcca.model.TrainingBlock

interface TeamSeasonPlanRepository : JpaRepository<TeamSeasonPlan, UUID> {
    fun findByTeamId(teamId: UUID): TeamSeasonPlan?
}

interface TrainingBlockRepository : JpaRepository<TrainingBlock, UUID> {

    fun findByTeamIdOrderByStartsOn(teamId: UUID): List<TrainingBlock>

    fun existsByTeamIdAndStartsOnLessThanEqualAndEndsOnGreaterThanEqual(
        teamId: UUID,
        day: LocalDate,
        sameDay: LocalDate,
    ): Boolean
}

interface TeamWeekPlanRepository : JpaRepository<TeamWeekPlan, UUID> {
    fun findByTeamId(teamId: UUID): List<TeamWeekPlan>

    fun findByTeamIdAndWeekStart(teamId: UUID, weekStart: LocalDate): TeamWeekPlan?
}
