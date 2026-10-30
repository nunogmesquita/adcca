package pt.adcca.controller.dto

import jakarta.validation.constraints.NotNull
import java.util.UUID

/** An athlete in a coach's family: linked by an admin, the coach is their guardian, or both. */
data class CoachFamilyChildResponse(
    val athleteId: String,
    val name: String,
    val archived: Boolean,
    val linked: Boolean,
    val guardian: Boolean,
)

/** The guardian record of a coach who is also an encarregado de educação. */
data class CoachGuardianRecordResponse(
    val parentId: String,
    val name: String,
)

data class CoachFamilyResponse(
    val children: List<CoachFamilyChildResponse>,
    val guardianRecords: List<CoachGuardianRecordResponse>,
)

/** A coach in an athlete's or guardian's family. */
data class FamilyCoachResponse(
    val coachId: String,
    val name: String,
    val active: Boolean,
    val linked: Boolean,
    val guardian: Boolean,
)

data class AthleteCoachFamilyResponse(
    val coaches: List<FamilyCoachResponse>,
    /** Whether the athlete's guardian already gets the coach-child discount. */
    val discountApplies: Boolean,
)

/** A guardian who is also a coach, for the guardians list. */
data class GuardianCoachesResponse(
    val parentId: String,
    val coaches: List<FamilyCoachResponse>,
)

data class LinkCoachChildRequest(
    @field:NotNull
    val athleteId: UUID,
    /** Also sets the coach-child discount on the athlete's guardian. */
    val applyDiscount: Boolean = false,
)

data class ApproveCoachChildClaimRequest(
    /** The coach to link to the parent's athletes, if the admin knows who it is. */
    val coachId: UUID? = null,
)
