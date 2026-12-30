package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Athlete
import pt.adcca.model.FieldChange
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.ParentChangeKind
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.findActiveName
import pt.adcca.service.familychanges.FamilyChangeLogService

/** An athlete whose guardian did not authorise images (refused, or never answered). */
data class NoImageConsentAthlete(val id: UUID, val name: String, val activities: List<String> = emptyList())

/**
 * Whose images may be published. The consent is the athlete's own, enrolled or not: only an
 * explicit "yes" counts, so a refusal and a question never answered both mean no images.
 */
@Service
class ImageConsentService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
    private val familyChangeLog: FamilyChangeLogService,
) {

    /** An admin records the image answer, e.g. from a paper form. */
    @Transactional
    fun setByAdmin(athlete: Athlete, granted: Boolean) {
        val previous = athlete.imageConsent
        if (previous == granted) return
        athlete.imageConsent = granted
        athleteRepository.save(athlete)
        familyChangeLog.record(
            athlete.parent.id!!,
            athlete.id,
            ParentChangeKind.CONSENT,
            ParentChangeActor.ADMIN,
            listOf(FieldChange("consentImage", previous?.toString(), granted.toString())),
        )
    }

    /** The image answer of each of [athleteIds] (null when never answered). */
    @Transactional(readOnly = true)
    fun answers(athleteIds: Collection<UUID>): Map<UUID, Boolean?> {
        if (athleteIds.isEmpty()) return emptyMap()
        val answered = athleteRepository.findAllById(athleteIds).associate { it.id!! to it.imageConsent }
        return athleteIds.associateWith { answered[it] }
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
        val season = seasonRepository.findActiveName() ?: return emptyList()
        val activities = enrollmentRepository.findLiveBySeason(season)
            .groupBy({ it.athlete.id!! }, { "${it.activity.sport} ${it.activity.level}" })
        return without(activities.keys).map { it.copy(activities = activities[it.id].orEmpty().distinct()) }
    }
}
