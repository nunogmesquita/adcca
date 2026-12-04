package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeeSuspension
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.ParentRepository

@Service
class FeeSuspensionService(
    private val feeSuspensionRepository: FeeSuspensionRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
) {

    @Transactional
    fun createForParent(parentId: UUID, startDate: LocalDate, endDate: LocalDate?, reason: String): FeeSuspension {
        val parent = parentRepository.findById(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }
        validateDates(startDate, endDate)
        val suspension = FeeSuspension(
            parent = parent,
            startDate = startDate,
            endDate = endDate,
            reason = reason.trim(),
        )
        return feeSuspensionRepository.save(suspension)
    }

    @Transactional
    fun createForAthlete(athleteId: UUID, startDate: LocalDate, endDate: LocalDate?, reason: String): FeeSuspension {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        validateDates(startDate, endDate)
        val suspension = FeeSuspension(
            athlete = athlete,
            startDate = startDate,
            endDate = endDate,
            reason = reason.trim(),
        )
        return feeSuspensionRepository.save(suspension)
    }

    @Transactional
    fun createForEnrollment(
        enrollmentId: UUID,
        startDate: LocalDate,
        endDate: LocalDate?,
        reason: String,
    ): FeeSuspension {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        validateDates(startDate, endDate)
        val suspension = FeeSuspension(
            enrollment = enrollment,
            startDate = startDate,
            endDate = endDate,
            reason = reason.trim(),
        )
        return feeSuspensionRepository.save(suspension)
    }

    @Transactional
    fun endSuspension(suspensionId: UUID, endDate: LocalDate = BusinessTime.today()): FeeSuspension {
        val suspension = feeSuspensionRepository.findById(suspensionId)
            .orElseThrow { NotFoundException(Messages.FEE_SUSPENSION_NOT_FOUND.format(suspensionId)) }
        suspension.endDate = endDate
        return feeSuspensionRepository.save(suspension)
    }

    @Transactional
    fun deleteSuspension(suspensionId: UUID) {
        if (!feeSuspensionRepository.existsById(suspensionId)) {
            throw NotFoundException(Messages.FEE_SUSPENSION_NOT_FOUND.format(suspensionId))
        }
        feeSuspensionRepository.deleteById(suspensionId)
    }

    @Transactional(readOnly = true)
    fun findById(suspensionId: UUID): FeeSuspension =
        feeSuspensionRepository.findById(suspensionId)
            .orElseThrow { NotFoundException(Messages.FEE_SUSPENSION_NOT_FOUND.format(suspensionId)) }

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<FeeSuspension> = feeSuspensionRepository.findByParentId(parentId)

    @Transactional(readOnly = true)
    fun listByAthlete(athleteId: UUID): List<FeeSuspension> = feeSuspensionRepository.findByAthleteId(athleteId)

    @Transactional(readOnly = true)
    fun listByEnrollment(enrollmentId: UUID): List<FeeSuspension> =
        feeSuspensionRepository.findByEnrollmentId(enrollmentId)

    @Transactional(readOnly = true)
    fun isParentSuspended(parentId: UUID, date: LocalDate = BusinessTime.today()): Boolean =
        feeSuspensionRepository.findActiveByParentId(parentId, date).isNotEmpty()

    @Transactional(readOnly = true)
    fun isAthleteSuspended(athleteId: UUID, date: LocalDate = BusinessTime.today()): Boolean =
        feeSuspensionRepository.findActiveByAthleteId(athleteId, date).isNotEmpty()

    @Transactional(readOnly = true)
    fun isEnrollmentSuspended(enrollmentId: UUID, date: LocalDate = BusinessTime.today()): Boolean =
        feeSuspensionRepository.findActiveByEnrollmentId(enrollmentId, date).isNotEmpty()

    /** Every suspension in force on [date], for checking many enrollments at once. */
    @Transactional(readOnly = true)
    fun activeOn(date: LocalDate = BusinessTime.today()): ActiveSuspensions {
        val targets = feeSuspensionRepository.findActiveTargets(date)
        return ActiveSuspensions(
            parentIds = targets.mapNotNullTo(HashSet()) { it[0] },
            athleteIds = targets.mapNotNullTo(HashSet()) { it[1] },
            enrollmentIds = targets.mapNotNullTo(HashSet()) { it[2] },
        )
    }

    private fun validateDates(startDate: LocalDate, endDate: LocalDate?) {
        if (endDate != null && endDate.isBefore(startDate)) {
            throw BadRequestException(Messages.FEE_SUSPENSION_END_BEFORE_START)
        }
    }
}
