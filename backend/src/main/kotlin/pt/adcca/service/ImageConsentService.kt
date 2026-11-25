package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.SeasonRepository

/** An athlete whose guardian did not authorise images (refused, or never answered). */
data class NoImageConsentAthlete(val id: UUID, val name: String, val activities: List<String> = emptyList())

/**
 * Whose images may be published. The latest enrollment decides, as for every consent: only an
 * explicit "yes" counts, so a refusal and a question never answered both mean no images.
 */
@Service
class ImageConsentService(
    private val submissionRepository: EnrollmentSubmissionRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
) {

    /** The image answer of each of [athleteIds] (null when never answered). */
    @Transactional(readOnly = true)
    fun answers(athleteIds: Collection<UUID>): Map<UUID, Boolean?> {
        if (athleteIds.isEmpty()) return emptyMap()
        val latest = submissionRepository.findByAthleteIdIn(athleteIds)
            .groupBy { it.athlete.id!! }
            .mapValues { (_, submissions) -> submissions.maxByOrNull { it.createdAt ?: Instant.EPOCH }?.consentImage }
        return athleteIds.associateWith { latest[it] }
    }

    /** Those of [athleteIds] whose images may not be published, by name. */
    @Transactional(readOnly = true)
    fun without(athleteIds: Collection<UUID>): List<NoImageConsentAthlete> {
        val refused = answers(athleteIds).filterValues { it != true }.keys
        return athleteRepository.findAllById(refused)
            .filter { it.anonymizedAt == null }
            .map { NoImageConsentAthlete(it.id!!, it.name) }
            .sortedBy { it.name }
    }

    /** Every athlete enrolled this season whose images may not be published, with their activities. */
    @Transactional(readOnly = true)
    fun withoutInActiveSeason(): List<NoImageConsentAthlete> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null)?.name ?: return emptyList()
        val activities = enrollmentRepository.findLiveBySeason(season)
            .groupBy({ it.athlete.id!! }, { "${it.activity.sport} ${it.activity.level}" })
        return without(activities.keys).map { it.copy(activities = activities[it.id].orEmpty().distinct()) }
    }
}
