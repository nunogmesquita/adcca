package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository

/** Reads and, for the admin, records the physical monitoring declaration of athletes. */
@Service
class PhysicalConsentService(
    private val submissionRepository: EnrollmentSubmissionRepository,
    private val athleteRepository: AthleteRepository,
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

    /**
     * Records the answer on the athlete's latest enrollment, for guardians who gave it on paper or by
     * email instead of on the form.
     */
    @Transactional
    fun set(athleteId: UUID, granted: Boolean, by: String) {
        if (!athleteRepository.existsById(athleteId)) {
            throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
        }
        val latest = submissionRepository.findByAthleteId(athleteId).maxByOrNull { it.createdAt!! }
            ?: throw BadRequestException(Messages.PHYSICAL_CONSENT_NO_ENROLLMENT)
        PhysicalConsent.record(latest, granted, by)
        submissionRepository.save(latest)
    }
}
