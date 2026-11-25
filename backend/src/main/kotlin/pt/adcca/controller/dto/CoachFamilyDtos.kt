package pt.adcca.controller.dto

import jakarta.validation.constraints.NotNull
import java.util.UUID
import pt.adcca.model.enums.Gender

/** An athlete in a coach's family: linked by an admin, the coach is their guardian, or both. */
data class CoachFamilyChildResponse(
    val athleteId: String,
    val name: String,
    val archived: Boolean,
    val linked: Boolean,
    val guardian: Boolean,
    /** Signed link to the athlete's photo; null when there is none. */
    val photoUrl: String? = null,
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
    /** Decides Treinador or Treinadora; null on older records. */
    val gender: Gender? = null,
    /** Signed link to the coach's photo; null when there is none. */
    val photoUrl: String? = null,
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
