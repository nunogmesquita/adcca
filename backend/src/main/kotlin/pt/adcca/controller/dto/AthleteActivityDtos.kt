package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal
import java.util.UUID
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.service.CapacityDecision

data class ActivityName(val sport: String, val level: String)

/** What an athlete is enrolled in now, for the list on their page. */
data class AthleteActivitiesResponse(
    /** The current season, then any later one already created. */
    val seasons: List<String>,
    val activities: List<AthleteActivityResponse>,
    /** Whether the guardian's required consents are on record; without them the club needs them on paper. */
    val consentsOnFile: Boolean,
)

data class AthleteActivityResponse(
    val enrollmentId: UUID,
    val season: String,
    val activityId: UUID,
    val sport: String,
    val level: String,
    /** ACTIVE or WAITLISTED. */
    val status: String,
    val teams: List<AthleteActivityTeam>,
    /** The full activity this one turns into once it has a place. */
    val waitingFor: ActivityName?,
    /** The enrolments the athlete keeps until this one has a place. */
    val replaces: List<ReplacedActivity>,
)

data class ReplacedActivity(val enrollmentId: UUID, val sport: String, val level: String)

data class AthleteActivityTeam(
    val teamId: UUID,
    val activityId: UUID,
    val name: String,
    val level: String,
    val jerseyNumber: Int?,
    val position: PlayerPosition?,
    /** The athlete is younger than the team's activity asks. */
    val playsUp: Boolean,
)

/** What the add and edit dialogs offer for one season. */
data class ActivityChoicesResponse(val activities: List<ActivityChoice>, val teams: List<TeamChoice>)

data class ActivityChoice(
    val activityId: UUID,
    val sport: String,
    val level: String,
    /** ALLOW with places left, WAITLIST when full, BLOCK when full and without a waiting list. */
    val places: CapacityDecision,
    /** The athlete is already in it or waiting for it. */
    val enrolled: Boolean,
    /** The athlete is younger than it asks. */
    val playsUp: Boolean,
    /** The team a new athlete goes to unless another is picked; null when the choice is not obvious. */
    val defaultTeamId: UUID?,
    /** Whether it has a team yet: one without any gets its first when an athlete joins. */
    val hasTeams: Boolean,
)

data class TeamChoice(
    val teamId: UUID,
    val activityId: UUID,
    val name: String,
    val sport: String,
    val level: String,
)

/** What adding an activity, or changing one to another, does; shown before it is confirmed. */
data class ActivityChangePreview(
    /** The activity is full: the athlete goes to its waiting list. */
    val waitlisted: Boolean,
    val cost: ActivityChangeCost,
    /** The place left in the old activity goes to the first on its waiting list. */
    val promotes: Boolean,
    /** What the athlete stays in until there is a place in the full activity. */
    val keeps: List<ActivityName>,
    /** Places the athlete stops waiting for. */
    val stopsWaitingFor: List<ActivityName>,
    /** Other activities, kept until now for a place in another, that end with this change. */
    val ends: List<ActivityName>,
)

data class ActivityChangeCost(
    val monthlyBefore: BigDecimal,
    val monthlyAfter: BigDecimal,
    /** Set when the club fixed the fee, for the athlete or for this activity: it stays as it is. */
    val fixedFee: FixedFee? = null,
    /** The family's, the athlete's or this activity's fees are suspended: nothing is billed for now. */
    val suspended: Boolean = false,
    /** First month (yyyy-MM) billed at the new value; null when none is left this season. */
    val billedFrom: String? = null,
    /** What a new place costs in that first month; null for a place the athlete already had. */
    val firstMonth: FirstMonthCharge? = null,
    /** What insurance and enrolment fee go up by. */
    val initialFees: BigDecimal = BigDecimal.ZERO,
    /** Whether an invoice for it goes out today, as this month's have already gone. */
    val invoicedToday: Boolean = false,
    /** This month (yyyy-MM), when it is already billed at the old value and stays so. */
    val alreadyBilledMonth: String? = null,
)

/** [percentage] of the month's fee, by the day the athlete joins (see BillingCalendar). */
data class FirstMonthCharge(val month: String, val amount: BigDecimal, val percentage: Int)

enum class FixedFee { ATHLETE, ACTIVITY }

/** What removing an activity does, shown before it is confirmed. */
data class ActivityRemovalPreview(
    val monthlyBefore: BigDecimal,
    val monthlyAfter: BigDecimal,
    /** The place goes to the first on the activity's waiting list. */
    val promotes: Boolean,
    /** Issued invoices from this month on that carry the activity, with the allowed decisions. */
    val invoices: List<InvoiceToSettle>,
    /** It is the athlete's last activity, so the athlete is archived. */
    val athleteArchived: Boolean,
    /** The athlete was the guardian's last active one, so the guardian is archived too. */
    val parentArchived: Boolean,
    /** Camp enrolments and equipment orders still in progress when the athlete is archived: not cancelled. */
    val pendingPurchases: List<String>,
)

data class AddAthleteActivityRequest(
    @field:NotNull
    val activityId: UUID,

    /** The teams the athlete joins; ignored on a waiting list. */
    val teamIds: List<UUID>,

    /** The club has the guardian's required consents on paper; needed when none are on record. */
    val paperConsents: Boolean,

    /** Whether the dialog said the athlete goes to the waiting list; refused if that changed since. */
    val waitlisted: Boolean,
)

data class ChangeAthleteActivityRequest(
    /** The activity the enrolment is for from now on: the same one to change the teams only. */
    @field:NotNull
    val activityId: UUID,

    /** All the teams the enrolment has from now on. */
    val teamIds: List<UUID>,

    /** As in [AddAthleteActivityRequest]. */
    val waitlisted: Boolean,
)

/** The decision for each invoice in the preview; those not named stay as they are. */
data class RemoveAthleteActivityRequest(
    val adjustments: List<@Valid InvoiceAdjustment>,
)
