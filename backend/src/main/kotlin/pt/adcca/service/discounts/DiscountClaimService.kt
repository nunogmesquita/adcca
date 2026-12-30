package pt.adcca.service.discounts

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.repository.AthleteRepository
import pt.adcca.service.CoachChildRule
import pt.adcca.service.SiblingRule

enum class DiscountClaimKind { SIBLING, COACH_CHILD, EDUCATOR_CHILD }

/**
 * The sibling and coach-child discounts a parent declares on the enrolment form. Billing never
 * trusts the declaration: a claim the records cannot confirm waits in the admin bell until an admin
 * links the sibling or coach, or says there is none. The educator-child answer is the exception: it
 * counts at once, and the bell only asks an admin to confirm or reject it.
 */
@Service
class DiscountClaimService(
    private val athleteRepository: AthleteRepository,
    private val coachChildRule: CoachChildRule,
) {

    /**
     * Records the form's claims that the club's records do not already confirm. [newEducatorChild]
     * is a "Sim" to the educator question from an athlete who was not one before.
     */
    @Transactional
    fun record(
        athlete: Athlete,
        claimsSibling: Boolean,
        claimsCoachChild: Boolean,
        newEducatorChild: Boolean = false,
    ) {
        if (claimsSibling && !hasSibling(athlete)) athlete.siblingClaimPending = true
        if (claimsCoachChild && !coachChildRule.applies(athlete.parent)) athlete.coachChildClaimPending = true
        if (newEducatorChild) athlete.educatorChildClaimPending = true
        athleteRepository.save(athlete)
    }

    /** Claims still waiting for an admin; one the records now confirm is left out. */
    @Transactional(readOnly = true)
    fun pending(kind: DiscountClaimKind): List<Athlete> = when (kind) {
        DiscountClaimKind.SIBLING ->
            athleteRepository.findBySiblingClaimPendingTrueAndDeletedAtIsNull().filterNot(::hasSibling)
        DiscountClaimKind.COACH_CHILD ->
            athleteRepository.findByCoachChildClaimPendingTrueAndDeletedAtIsNull()
                .filterNot { coachChildRule.applies(it.parent) }
        // An admin who already unticked it on the athlete has answered.
        DiscountClaimKind.EDUCATOR_CHILD ->
            athleteRepository.findByEducatorChildClaimPendingTrueAndDeletedAtIsNull().filter { it.isEducatorChild }
    }

    /**
     * An admin found there is no sibling, coach or educator: the item goes. The educator answer is
     * undone too, as it already counted.
     */
    @Transactional
    fun resolve(athleteId: UUID, kind: DiscountClaimKind) {
        val athlete = findAthlete(athleteId)
        when (kind) {
            DiscountClaimKind.SIBLING -> athlete.siblingClaimPending = false
            DiscountClaimKind.COACH_CHILD -> athlete.coachChildClaimPending = false
            DiscountClaimKind.EDUCATOR_CHILD -> {
                athlete.educatorChildClaimPending = false
                athlete.isEducatorChild = false
            }
        }
        athleteRepository.save(athlete)
    }

    /** An admin confirmed the athlete is an educator's child: the discount stays, the item goes. */
    @Transactional
    fun confirmEducatorChild(athleteId: UUID) {
        val athlete = findAthlete(athleteId)
        athlete.educatorChildClaimPending = false
        athleteRepository.save(athlete)
    }

    private fun findAthlete(athleteId: UUID): Athlete = athleteRepository.findById(athleteId)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

    /** On record at the club, enrolled this season or not: all an admin could link. */
    private fun hasSibling(athlete: Athlete) = SiblingRule.siblingsOf(
        athlete,
        athletesOfParent = athleteRepository.findByParentIdAndDeletedAtIsNull(athlete.parent.id!!),
    ).isNotEmpty()
}
