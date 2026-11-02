package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.repository.AthleteParentHeightsRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository

/** Reads and, for the admin, records the physical monitoring declaration of athletes. */
@Service
class PhysicalConsentService(
    private val submissionRepository: EnrollmentSubmissionRepository,
    private val athleteRepository: AthleteRepository,
    private val parentHeightsRepository: AthleteParentHeightsRepository,
) {

    @Transactional(readOnly = true)
    fun granted(athleteId: UUID): Boolean = PhysicalConsent.granted(submissionRepository.findByAthleteId(athleteId))

    /** For many athletes at once: those without an answer are false. */
    @Transactional(readOnly = true)
    fun grantedFor(athleteIds: Collection<UUID>): Map<UUID, Boolean> {
        if (athleteIds.isEmpty()) return emptyMap()
        val byAthlete = submissionRepository.findByAthleteIdIn(athleteIds).groupBy { it.athlete.id!! }
        return athleteIds.associateWith { PhysicalConsent.granted(byAthlete[it].orEmpty()) }
    }

    @Transactional(readOnly = true)
    fun parentHeightsGranted(athleteId: UUID): Boolean =
        PhysicalConsent.parentHeightsGranted(submissionRepository.findByAthleteId(athleteId))

    @Transactional(readOnly = true)
    fun parentHeightsGrantedFor(athleteIds: Collection<UUID>): Map<UUID, Boolean> {
        if (athleteIds.isEmpty()) return emptyMap()
        val byAthlete = submissionRepository.findByAthleteIdIn(athleteIds).groupBy { it.athlete.id!! }
        return athleteIds.associateWith { PhysicalConsent.parentHeightsGranted(byAthlete[it].orEmpty()) }
    }

    /**
     * Records the answer on the athlete's latest enrollment, for guardians who gave it on paper or by
     * email instead of on the form.
     */
    @Transactional
    fun set(athleteId: UUID, granted: Boolean, by: String) {
        val latest = latestSubmission(athleteId)
        PhysicalConsent.record(latest, granted, by)
        submissionRepository.save(latest)
    }

    /** The same for the parents' heights; saying no removes the heights already kept. */
    @Transactional
    fun setParentHeights(athleteId: UUID, granted: Boolean, by: String) {
        val latest = latestSubmission(athleteId)
        PhysicalConsent.recordParentHeights(latest, granted, by)
        submissionRepository.save(latest)
        if (!granted) parentHeightsRepository.deleteByAthleteId(athleteId)
    }

    private fun latestSubmission(athleteId: UUID): EnrollmentSubmission {
        if (!athleteRepository.existsById(athleteId)) {
            throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
        }
        return submissionRepository.findByAthleteId(athleteId).maxByOrNull { it.createdAt!! }
            ?: throw BadRequestException(Messages.PHYSICAL_CONSENT_NO_ENROLLMENT)
    }
}
