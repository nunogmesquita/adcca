package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ChangeGuardianRequest
import pt.adcca.controller.dto.CreateParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteEventType
import pt.adcca.model.Parent
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.ParentRepository

/**
 * An admin changes the athlete's guardian (encarregado de educação). The athlete record decides who
 * is responsible from now on: future invoices, the parent portal and every ownership check follow
 * the new parent. What the old parent did stays with them as the log: submissions (and the consents
 * given in them), issued invoices, credits and pending camp/equipment purchases.
 */
@Service
class GuardianChangeService(
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val coachRepository: CoachRepository,
    private val parentService: ParentService,
    private val athleteArchivingService: AthleteArchivingService,
    private val athleteEventService: AthleteEventService,
    private val emailService: EmailService,
    private val coGuardianRepository: pt.adcca.repository.AthleteCoGuardianRepository,
) {

    @Transactional
    fun changeGuardian(athleteId: UUID, request: ChangeGuardianRequest) {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        if (athlete.anonymizedAt != null) throw BadRequestException(Messages.ATHLETE_ERASED)
        val previous = athlete.parent
        val next = when {
            request.parentId != null -> parentRepository.findByIdIncludingDeleted(request.parentId)
                .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(request.parentId)) }
            request.newParent != null -> parentService.createParentEntity(request.newParent)
            request.coachId != null -> parentForCoach(request.coachId, request.relation)
            else -> throw BadRequestException(Messages.ATHLETE_GUARDIAN_REQUIRED)
        }
        if (next.id == previous.id) throw BadRequestException(Messages.ATHLETE_SAME_GUARDIAN)
        if (next.anonymizedAt != null) throw BadRequestException(Messages.PARENT_ERASED)

        athlete.parent = next
        athleteRepository.saveAndFlush(athlete)
        // A co-guardian who becomes the main guardian is no longer a co-guardian too.
        coGuardianRepository.findByAthleteIdAndParentId(athleteId, next.id!!)?.let {
            coGuardianRepository.delete(it)
            coGuardianRepository.flush()
        }

        athleteArchivingService.syncParent(previous)
        athleteArchivingService.syncParent(next)
        athleteEventService.record(
            athleteId,
            AthleteEventType.PARENT_CHANGED,
            details = mapOf(
                "fromParentId" to previous.id.toString(),
                "fromParentName" to previous.name,
                "toParentId" to next.id.toString(),
                "toParentName" to next.name,
            ),
        )
        emailService.sendGuardianChanged(previous, athlete.name, isNewGuardian = false)
        emailService.sendGuardianChanged(next, athlete.name, isNewGuardian = true)
    }

    /** The coach's parent record, by email then NIF, or a new one from their data. */
    private fun parentForCoach(coachId: UUID, relation: String?): Parent {
        val coach = coachRepository.findById(coachId)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(coachId)) }
        val email = coach.email?.trim()?.ifBlank { null }
            ?: throw BadRequestException(Messages.COACH_GUARDIAN_NO_EMAIL)
        parentRepository.findByEmailIncludingDeleted(email).orElse(null)?.let { return it }

        val nif = coach.nif?.trim()?.ifBlank { null }
        val sameNif = nif?.let { parentRepository.findActiveByNif(it) }.orEmpty()
        if (sameNif.size > 1) throw BadRequestException(Messages.COACH_GUARDIAN_AMBIGUOUS)
        sameNif.firstOrNull()?.let { return it }

        return parentService.createParentEntity(
            CreateParentRequest(
                name = coach.fullName,
                email = email,
                phone = coach.phone,
                nif = nif,
                relation = relation ?: throw BadRequestException(Messages.COACH_GUARDIAN_RELATION_REQUIRED),
            ),
        )
    }
}
