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

enum class DiscountClaimKind { SIBLING, COACH_CHILD }

/**
 * The sibling and coach-child discounts a parent declares on the enrolment form. Billing never
 * trusts the declaration: a claim the records cannot confirm waits in the admin bell until an admin
 * links the sibling or coach, or says there is none.
 */
@Service
class DiscountClaimService(
    private val athleteRepository: AthleteRepository,
    private val coachChildRule: CoachChildRule,
) {

    /** Records the form's claims that the club's records do not already confirm. */
    @Transactional
    fun record(athlete: Athlete, claimsSibling: Boolean, claimsCoachChild: Boolean) {
        if (claimsSibling && !hasSibling(athlete)) athlete.siblingClaimPending = true
        if (claimsCoachChild && !coachChildRule.applies(athlete.parent)) athlete.coachChildClaimPending = true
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
    }

    /** An admin settled the claim: linked the sibling or coach, or found there is none. */
    @Transactional
    fun resolve(athleteId: UUID, kind: DiscountClaimKind) {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        when (kind) {
            DiscountClaimKind.SIBLING -> athlete.siblingClaimPending = false
            DiscountClaimKind.COACH_CHILD -> athlete.coachChildClaimPending = false
        }
        athleteRepository.save(athlete)
    }

    private fun hasSibling(athlete: Athlete) = SiblingRule.applies(
        athlete,
        athletesOfParent = athleteRepository.findByParentIdAndDeletedAtIsNull(athlete.parent.id!!).size,
    )
}
