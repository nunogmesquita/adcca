package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteCoachFamilyResponse
import pt.adcca.controller.dto.CoachFamilyChildResponse
import pt.adcca.controller.dto.CoachFamilyResponse
import pt.adcca.controller.dto.CoachGuardianRecordResponse
import pt.adcca.controller.dto.FamilyCoachResponse
import pt.adcca.controller.dto.GuardianCoachesResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.CoachChild
import pt.adcca.model.CoachKind
import pt.adcca.model.Parent
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.ParentRepository

/**
 * Who is family to a coach. An admin links an athlete as a coach's son or daughter; separately, a
 * guardian with the same email or NIF as a coach is that coach. The second follows the same match
 * as [CoachChildRule], but also counts inactive coaches and staff: it is for reference only, so
 * nothing here changes billing unless an admin asks for the discount.
 */
@Service
class CoachFamilyService(
    private val coachChildRepository: CoachChildRepository,
    private val coachRepository: CoachRepository,
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val coachChildRule: CoachChildRule,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun forCoach(coachId: UUID): CoachFamilyResponse {
        val coach = coach(coachId)
        val guardianRecords = guardianRecordsOf(coach)
        val asGuardian = guardianRecords
            .flatMap { athleteRepository.findByParentId(it.id!!) }
            .filter { it.anonymizedAt == null }
        val linked = coachChildRepository.findByCoachId(coachId).map { it.athlete }
        val linkedIds = linked.map { it.id }.toSet()
        val guardianIds = asGuardian.map { it.id }.toSet()
        val children = (linked + asGuardian).distinctBy { it.id }.sortedBy { it.name }
        val photoUrls = documentService.getPhotoUrls(EntityType.ATHLETE, children.map { it.id!! })
        return CoachFamilyResponse(
            children = children.map {
                CoachFamilyChildResponse(
                    athleteId = it.id.toString(),
                    name = it.name,
                    archived = it.deletedAt != null,
                    linked = it.id in linkedIds,
                    guardian = it.id in guardianIds,
                    photoUrl = photoUrls[it.id],
                )
            },
            guardianRecords = guardianRecords.map { CoachGuardianRecordResponse(it.id.toString(), it.name) },
        )
    }

    @Transactional(readOnly = true)
    fun forAthlete(athleteId: UUID): AthleteCoachFamilyResponse {
        val athlete = athlete(athleteId)
        val linked = coachChildRepository.findByAthleteId(athleteId).map { it.coach }
        val guardians = coachesMatching(athlete.parent)
        return AthleteCoachFamilyResponse(
            coaches = familyCoaches(linked, guardians),
            discountApplies = coachChildRule.applies(athlete.parent),
        )
    }

    /** Every guardian who is also a coach, in one pass, for the guardians list. */
    @Transactional(readOnly = true)
    fun guardians(): List<GuardianCoachesResponse> {
        val coaches = coachRepository.findAll()
        return parentRepository.findAllActive().mapNotNull { parent ->
            val matches = coaches.filter { it.isSamePersonAs(parent) }
            matches.takeIf { it.isNotEmpty() }?.let {
                GuardianCoachesResponse(parent.id.toString(), familyCoaches(emptyList(), it))
            }
        }
    }

    @Transactional
    fun link(coachId: UUID, athleteId: UUID, applyDiscount: Boolean) {
        val coach = coach(coachId)
        if (!coach.active) throw BadRequestException(Messages.COACH_INACTIVE)
        val athlete = athlete(athleteId)
        if (athlete.anonymizedAt != null) throw BadRequestException(Messages.ATHLETE_ERASED)
        save(coach, athlete)
        // Linking a coach settles a parent's "filho(a) de treinador".
        athlete.coachChildClaimPending = false
        if (applyDiscount && coach.kind == CoachKind.COACH && !coachChildRule.applies(athlete.parent)) {
            athlete.parent.coachChildDiscount = true
        }
    }

    @Transactional
    fun unlink(coachId: UUID, athleteId: UUID) {
        coachChildRepository.findByCoachIdAndAthleteId(coachId, athleteId)?.let { coachChildRepository.delete(it) }
    }

    /** Links all the guardian's current athletes: an approved claim does not say which one it meant. */
    @Transactional
    fun linkChildrenOf(parent: Parent, coachId: UUID) {
        val coach = coach(coachId)
        if (!coach.active) throw BadRequestException(Messages.COACH_INACTIVE)
        athleteRepository.findByParentIdAndDeletedAtIsNull(parent.id!!).forEach { save(coach, it) }
    }

    private fun save(coach: Coach, athlete: Athlete) {
        if (!coachChildRepository.existsByCoachIdAndAthleteId(coach.id!!, athlete.id!!)) {
            coachChildRepository.save(CoachChild(coach = coach, athlete = athlete))
        }
    }

    /** The parent records of the same person as [coach]: same email, or same NIF. */
    fun guardianRecordsOf(coach: Coach): List<Parent> {
        val byEmail = coach.normalizedEmail?.let { parentRepository.findByEmail(it).orElse(null) }
        val byNif = coach.normalizedNif?.let { parentRepository.findActiveByNif(it) }.orEmpty()
        return (listOfNotNull(byEmail) + byNif).distinctBy { it.id }
    }

    private fun coachesMatching(parent: Parent): List<Coach> {
        val byEmail = coachRepository.findByEmailIgnoreCase(parent.email.trim())
        val byNif = parent.nif?.trim()?.ifBlank { null }?.let { coachRepository.findByNif(it) }.orEmpty()
        return (byEmail + byNif).distinctBy { it.id }
    }

    private fun familyCoaches(linked: List<Coach>, guardians: List<Coach>): List<FamilyCoachResponse> {
        val linkedIds = linked.map { it.id }.toSet()
        val guardianIds = guardians.map { it.id }.toSet()
        val all = (linked + guardians).distinctBy { it.id }
        val photos = documentService.getPhotoUrls(EntityType.COACH, all.mapNotNull { it.id })
        return all.sortedBy { it.name }.map {
            FamilyCoachResponse(
                coachId = it.id.toString(),
                name = it.name,
                active = it.active,
                linked = it.id in linkedIds,
                guardian = it.id in guardianIds,
                gender = it.gender,
                photoUrl = photos[it.id],
            )
        }
    }

    private fun Coach.isSamePersonAs(parent: Parent): Boolean =
        normalizedEmail?.equals(parent.email.trim(), ignoreCase = true) == true ||
            (normalizedNif != null && normalizedNif == parent.nif?.trim())

    private val Coach.normalizedEmail get() = email?.trim()?.ifBlank { null }
    private val Coach.normalizedNif get() = nif?.trim()?.ifBlank { null }

    private fun coach(id: UUID): Coach =
        coachRepository.findById(id).orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }

    private fun athlete(id: UUID): Athlete =
        athleteRepository.findById(id).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }
}
