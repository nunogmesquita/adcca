package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Assessment
import pt.adcca.model.AssessmentExemption
import pt.adcca.model.AssessmentValue
import pt.adcca.model.AssessmentValueId
import pt.adcca.model.AthleteEmd
import pt.adcca.model.AthleteInjury
import pt.adcca.model.AthleteMeasurement
import pt.adcca.model.AthleteModelo2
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

    fun findByAthleteIdAndSeason(athleteId: UUID, season: String): AthleteEmd?

    fun findByAthleteIdInAndSeason(athleteIds: Collection<UUID>, season: String): List<AthleteEmd>
}

interface AthleteModelo2Repository : JpaRepository<AthleteModelo2, UUID> {

    fun findByAthleteIdAndSeason(athleteId: UUID, season: String): AthleteModelo2?

    fun findByAthleteIdInAndSeason(athleteIds: Collection<UUID>, season: String): List<AthleteModelo2>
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

interface AssessmentExemptionRepository : JpaRepository<AssessmentExemption, AssessmentValueId> {

    fun findByIdAssessmentId(assessmentId: UUID): List<AssessmentExemption>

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
