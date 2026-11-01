package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.UtPlan
import pt.adcca.model.UtPlanExercise

interface UtPlanRepository : JpaRepository<UtPlan, UUID> {

    fun findByEventId(eventId: UUID): UtPlan?

    fun findByEventIdIn(eventIds: Collection<UUID>): List<UtPlan>

    fun findByTemplateNameIsNotNullOrderByTemplateName(): List<UtPlan>
}

interface UtPlanExerciseRepository : JpaRepository<UtPlanExercise, UUID> {

    fun findByPlanIdOrderByPosition(planId: UUID): List<UtPlanExercise>

    fun findByPlanIdInOrderByPosition(planIds: Collection<UUID>): List<UtPlanExercise>

    fun deleteByPlanId(planId: UUID)
}
