package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AddCoGuardianRequest
import pt.adcca.controller.dto.ChangeGuardianRequest
import pt.adcca.controller.dto.CoGuardianResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteCoGuardian
import pt.adcca.model.Parent
import pt.adcca.repository.AthleteCoGuardianRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository

/**
 * Co-guardians (co-encarregados): other people an admin lets follow an athlete in the parent
 * portal, such as a separated parent. Only an admin adds or removes them. They are ordinary parent
 * records, so they sign in like any guardian; the main guardian stays [Athlete.parent] and is the
 * only one billed, emailed and able to enrol.
 */
@Service
@Suppress("LongParameterList")
class CoGuardianService(
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val coGuardianRepository: AthleteCoGuardianRepository,
    private val parentService: ParentService,
    private val guardianChangeService: GuardianChangeService,
    private val athleteArchivingService: AthleteArchivingService,
    private val emailService: EmailService,
) {

    @Transactional(readOnly = true)
    fun list(athleteId: UUID): List<CoGuardianResponse> {
        athlete(athleteId)
        return coGuardianRepository.findByAthleteId(athleteId).sortedBy { it.parent.name }.map { it.toResponse() }
    }

    /** Adds a co-guardian and emails them the portal link: the only email a co-guardian ever gets. */
    @Transactional
    fun add(athleteId: UUID, request: AddCoGuardianRequest): CoGuardianResponse {
        val athlete = athlete(athleteId)
        if (athlete.anonymizedAt != null) throw BadRequestException(Messages.ATHLETE_ERASED)
        val parent = resolve(request)
        if (parent.anonymizedAt != null) throw BadRequestException(Messages.PARENT_ERASED)
        if (parent.id == athlete.parent.id) throw BadRequestException(Messages.CO_GUARDIAN_IS_MAIN)
        if (coGuardianRepository.existsByAthleteIdAndParentId(athleteId, parent.id!!)) {
            throw ConflictException(Messages.CO_GUARDIAN_EXISTS)
        }
        val link = coGuardianRepository.saveAndFlush(
            AthleteCoGuardian(athlete = athlete, parent = parent, createdBy = AthleteEventService.currentActor()),
        )
        athleteArchivingService.syncParent(parent)
        emailService.sendCoGuardianAdded(parent, athlete.name)
        return link.toResponse()
    }

    @Transactional
    fun remove(athleteId: UUID, parentId: UUID) {
        val link = link(athleteId, parentId)
        coGuardianRepository.delete(link)
        coGuardianRepository.flush()
        athleteArchivingService.syncParent(link.parent)
    }

    /**
     * Makes the co-guardian the main guardian and the main guardian a co-guardian, so both keep
     * portal access. Billing and emails follow the new main guardian from now on, as on any change.
     */
    @Transactional
    fun promote(athleteId: UUID, parentId: UUID) {
        val link = link(athleteId, parentId)
        val previous = link.athlete.parent
        coGuardianRepository.delete(link)
        coGuardianRepository.flush()
        guardianChangeService.changeGuardian(athleteId, ChangeGuardianRequest(parentId = parentId))
        coGuardianRepository.saveAndFlush(
            AthleteCoGuardian(
                athlete = athlete(athleteId),
                parent = previous,
                createdBy = AthleteEventService.currentActor(),
            ),
        )
        athleteArchivingService.syncParent(previous)
    }

    private fun resolve(request: AddCoGuardianRequest): Parent = when {
        request.parentId != null -> parentRepository.findByIdIncludingDeleted(request.parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(request.parentId)) }
        request.newParent != null ->
            parentRepository.findByEmailIncludingDeleted(request.newParent.email.trim().lowercase()).orElse(null)
                ?: parentService.createParentEntity(request.newParent)
        else -> throw BadRequestException(Messages.CO_GUARDIAN_REQUIRED)
    }

    private fun link(athleteId: UUID, parentId: UUID): AthleteCoGuardian =
        coGuardianRepository.findByAthleteIdAndParentId(athleteId, parentId)
            ?: throw NotFoundException(Messages.CO_GUARDIAN_NOT_FOUND)

    private fun athlete(id: UUID): Athlete =
        athleteRepository.findById(id).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }

    private fun AthleteCoGuardian.toResponse() = CoGuardianResponse(
        parentId = parent.id!!,
        name = parent.name,
        email = parent.email,
        phone = parent.phone,
        relation = parent.relation.name,
        addedAt = createdAt,
        addedBy = createdBy,
    )
}
