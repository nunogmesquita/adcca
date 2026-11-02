package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Assessment
import pt.adcca.model.AssessmentValue
import pt.adcca.model.AssessmentValueId
import pt.adcca.model.AthleteEmd
import pt.adcca.model.AthleteInjury
import pt.adcca.model.AthleteMeasurement
import pt.adcca.model.AthleteParentHeights
import pt.adcca.model.InjuryStageChange
import pt.adcca.model.MetricDefinition
import pt.adcca.model.enums.MeasurementKind

interface AthleteMeasurementRepository : JpaRepository<AthleteMeasurement, UUID> {

    fun findByAthleteIdAndKindOrderByMeasuredOnDescCreatedAtDesc(
        athleteId: UUID,
        kind: MeasurementKind,
    ): List<AthleteMeasurement>

    fun findByAthleteIdIn(athleteIds: Collection<UUID>): List<AthleteMeasurement>
}

interface AthleteEmdRepository : JpaRepository<AthleteEmd, UUID> {

    fun findByAthleteId(athleteId: UUID): AthleteEmd?

    fun findByAthleteIdIn(athleteIds: Collection<UUID>): List<AthleteEmd>
}

interface AthleteParentHeightsRepository : JpaRepository<AthleteParentHeights, UUID> {

    fun findByAthleteId(athleteId: UUID): AthleteParentHeights?

    fun findByAthleteIdIn(athleteIds: Collection<UUID>): List<AthleteParentHeights>

    fun deleteByAthleteId(athleteId: UUID)
}

interface MetricDefinitionRepository : JpaRepository<MetricDefinition, UUID> {

    fun findAllByOrderByBuiltinDescNameAsc(): List<MetricDefinition>

    fun existsByCode(code: String): Boolean

    fun findByCodeIn(codes: Collection<String>): List<MetricDefinition>
}

interface AssessmentRepository : JpaRepository<Assessment, UUID> {

    fun findByTeamIdOrderByAssessedOnDesc(teamId: UUID): List<Assessment>

    fun findByTeamIdIn(teamIds: Collection<UUID>): List<Assessment>
}

interface AssessmentValueRepository : JpaRepository<AssessmentValue, AssessmentValueId> {

    fun findByIdAssessmentId(assessmentId: UUID): List<AssessmentValue>

    fun findByIdAssessmentIdIn(assessmentIds: Collection<UUID>): List<AssessmentValue>

    fun findByIdAthleteId(athleteId: UUID): List<AssessmentValue>

    fun deleteByIdAssessmentId(assessmentId: UUID)
}

interface InjuryStageChangeRepository : JpaRepository<InjuryStageChange, UUID> {

    fun findByInjuryIdInOrderByChangedOnAscCreatedAtAsc(injuryIds: Collection<UUID>): List<InjuryStageChange>
}

interface AthleteInjuryRepository : JpaRepository<AthleteInjury, UUID> {

    fun findByAthleteIdOrderByStartedOnDesc(athleteId: UUID): List<AthleteInjury>

    fun findByAthleteIdIn(athleteIds: Collection<UUID>): List<AthleteInjury>

    fun findByAthleteIdInAndEndedOnIsNull(athleteIds: Collection<UUID>): List<AthleteInjury>

    fun findByAthleteIdAndEndedOnIsNull(athleteId: UUID): List<AthleteInjury>
}
