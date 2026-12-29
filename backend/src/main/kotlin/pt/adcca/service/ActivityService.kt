package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.ScheduleSlot
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.findActiveName

private const val MIN_BIRTH_YEAR = 2000
private const val CODE_ACTIVITY_DUPLICATE = "ACTIVITY_DUPLICATE"

@Service
class ActivityService(
    private val activityRepository: ActivityRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val feeSuspensionRepository: FeeSuspensionRepository,
    private val seasonRepository: SeasonRepository,
    private val coachRepository: CoachRepository,
    private val kitGroupRepository: EquipmentKitGroupRepository,
    private val teamService: TeamService,
    private val waitlistPromotionService: WaitlistPromotionService,
    private val feeSuspensionService: FeeSuspensionService,
    private val deletionImpact: ActivityDeletionImpactService,
    private val automaticTrainings: AutomaticTrainingsService,
    private val clock: Clock,
) {

    /**
     * Active and fee-suspended enrollments per activity, in two queries however many activities
     * there are. Activities without active enrollments are absent from the map.
     */
    @Transactional(readOnly = true)
    fun enrollmentCounts(activityIds: Collection<UUID>): Map<UUID, ActivityEnrollmentCounts> {
        if (activityIds.isEmpty()) return emptyMap()
        val suspensions = feeSuspensionService.activeOn()
        return enrollmentRepository.findRosterKeys(activityIds, EnrollmentStatus.ACTIVE)
            .groupBy { it.activityId }
            .mapValues { (_, roster) ->
                ActivityEnrollmentCounts(
                    enrolled = roster.size,
                    suspended = roster.count {
                        suspensions.coversEnrollment(
                            it.enrollmentId,
                            it.athleteId,
                            it.parentId,
                        )
                    },
                )
            }
    }

    fun getActivitiesBySeason(season: String): List<Activity> {
        return activityRepository.findBySeason(season)
    }

    fun getActivitiesForActiveSeason(): List<Activity> {
        val season = seasonRepository.findActiveName() ?: throw NotFoundException(Messages.SEASON_NO_ACTIVE)
        return activityRepository.findBySeason(season)
    }

    fun getActivityById(id: UUID): Activity {
        return activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))
    }

    /** Times are HH:mm (checked on the request), so comparing the strings compares the times. */
    private fun requireValidSchedule(schedule: List<ScheduleSlot>) {
        schedule.firstOrNull { it.startTime >= it.endTime }?.let {
            throw BadRequestException(Messages.ACTIVITY_SCHEDULE_END_BEFORE_START.format(it.startTime, it.endTime))
        }
    }

    /** Same season, sport, level, location and the very same set of slots is the same activity twice. */
    private fun requireNotDuplicate(
        season: String,
        sport: String,
        level: String,
        schedule: List<ScheduleSlot>,
        location: String,
        selfId: UUID?,
    ) {
        // Without a schedule yet (a freshly duplicated activity) nothing tells the two apart.
        if (schedule.isEmpty()) return
        val duplicate = activityRepository.findBySeasonAndSportAndLevel(season, sport, level).any {
            it.id != selfId && it.location == location && it.schedule.times() == schedule.times()
        }
        if (duplicate) throw duplicateActivity(sport, level)
    }

    private fun List<ScheduleSlot>.times() = map { it.withoutShare() }.toSet()

    private fun duplicateActivity(sport: String, level: String) =
        ConflictException(Messages.ACTIVITY_DUPLICATE.format(sport, level), CODE_ACTIVITY_DUPLICATE)

    private fun requireValidBirthYears(birthYears: List<Int>) {
        val max = LocalDate.now(clock).year
        birthYears.firstOrNull { it !in MIN_BIRTH_YEAR..max }?.let {
            throw BadRequestException(Messages.ACTIVITY_BIRTH_YEAR_INVALID.format(it, MIN_BIRTH_YEAR, max))
        }
        birthYears.groupingBy { it }.eachCount().entries.firstOrNull { it.value > 1 }?.let {
            throw BadRequestException(Messages.ACTIVITY_BIRTH_YEAR_DUPLICATE.format(it.key))
        }
    }

    /**
     * Only an active coach of the activity's sport can be assigned. The coach already assigned is
     * kept even if they no longer qualify, so editing another field never fails on them.
     */
    private fun resolveCoach(coachId: UUID?, sport: String, assignedId: UUID?): Coach? {
        if (coachId == null) return null
        val coach = coachRepository.findById(coachId)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(coachId)) }
        val eligible = coach.active && coach.kind == CoachKind.COACH && sport in coach.sports
        if (!eligible && coachId != assignedId) {
            throw BadRequestException(Messages.ACTIVITY_COACH_INELIGIBLE.format(coach.name, sport))
        }
        return coach
    }

    private fun resolveKit(kitName: String?): EquipmentKitGroup? {
        if (kitName.isNullOrBlank()) return null
        return kitGroupRepository.findById(kitName)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_KIT_NOT_FOUND.format(kitName)) }
    }

    @Transactional
    fun createActivity(
        season: String,
        sport: String,
        level: String,
        schedule: List<ScheduleSlot>,
        coachId: UUID?,
        price: BigDecimal,
        location: String,
        program: String,
        birthYears: List<Int>,
        schoolYears: List<String>,
        startDate: LocalDate?,
        note: String?,
        insuranceFee: BigDecimal?,
        annualEnrollmentFee: BigDecimal?,
        extras: ActivityExtras = ActivityExtras(),
    ): Activity {
        requireValidBirthYears(birthYears)
        requireValidSchedule(schedule)
        requireNotDuplicate(season, sport, level, schedule, location, selfId = null)
        requireConsistentGroupPrice(season = season, sport = sport, level = level, price = price, selfId = null)

        val activity = Activity(
            sport = sport,
            level = level,
            season = season,
            schedule = schedule,
            coach = resolveCoach(coachId, sport, assignedId = null),
            kit = resolveKit(extras.kitName),
            price = price,
            location = location,
            program = program,
            birthYears = birthYears,
            schoolYears = schoolYears,
            startDate = startDate,
            note = note,
            insuranceFee = insuranceFee,
            annualEnrollmentFee = annualEnrollmentFee,
            whatsappGroupLink = HttpsLinks.optional(extras.whatsappGroupLink),
            googleCalendarLink = HttpsLinks.optional(extras.googleCalendarLink),
            maxAthletes = extras.maxAthletes,
            waitlistEnabled = extras.waitlistEnabled,
        )
        val saved = activityRepository.save(activity)

        // Auto-create default team named after the level, with its trainings of the season
        teamService.getOrCreateDefaultTeam(saved.id!!)

        return saved
    }

    @Transactional
    fun updateActivity(
        id: UUID,
        level: String,
        schedule: List<ScheduleSlot>,
        coachId: UUID?,
        price: BigDecimal,
        location: String,
        program: String,
        birthYears: List<Int>,
        schoolYears: List<String>,
        startDate: LocalDate?,
        note: String?,
        insuranceFee: BigDecimal?,
        annualEnrollmentFee: BigDecimal?,
        extras: ActivityExtras = ActivityExtras(),
    ): Activity {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))

        requireValidBirthYears(birthYears)
        requireValidSchedule(schedule)
        requireNotDuplicate(activity.season, activity.sport, level, schedule, location, selfId = id)
        requireConsistentGroupPrice(
            season = activity.season,
            sport = activity.sport,
            level = level,
            price = price,
            selfId = id,
        )

        val capacityIncreased = isCapacityIncreased(old = activity.maxAthletes, new = extras.maxAthletes)

        val rescheduled = schedule.map { it.withoutShare() } != activity.schedule.map { it.withoutShare() } ||
            location != activity.location ||
            startDate != activity.startDate

        activity.level = level
        activity.schedule = schedule
        activity.coach = resolveCoach(coachId, activity.sport, assignedId = activity.coach?.id)
        activity.kit = resolveKit(extras.kitName)
        activity.price = price
        activity.location = location
        activity.program = program
        activity.birthYears = birthYears
        activity.schoolYears = schoolYears
        activity.startDate = startDate
        activity.note = note
        activity.insuranceFee = insuranceFee
        activity.annualEnrollmentFee = annualEnrollmentFee
        activity.whatsappGroupLink = HttpsLinks.optional(extras.whatsappGroupLink)
        activity.googleCalendarLink = HttpsLinks.optional(extras.googleCalendarLink)
        activity.maxAthletes = extras.maxAthletes
        activity.waitlistEnabled = extras.waitlistEnabled

        val saved = activityRepository.save(activity)
        if (rescheduled) automaticTrainings.syncActivity(saved.id!!)

        // Raising the cap (or removing it) may free spots for waitlisted athletes.
        if (capacityIncreased) {
            waitlistPromotionService.promoteForActivity(saved.id!!)
        }

        return saved
    }

    /**
     * The public enrollment form groups activities by sport + level and shows a single price per
     * group. So all activities sharing (season, sport, level) must agree on price, otherwise the
     * form would silently misprice the group. Reject any create/update that would introduce a
     * differing price within an existing group. Compared with BigDecimal.compareTo so scale
     * differences (27 vs 27.00) don't count as a mismatch.
     */
    private fun requireConsistentGroupPrice(
        season: String,
        sport: String,
        level: String,
        price: BigDecimal,
        selfId: UUID?,
    ) {
        val conflicting = activityRepository.findBySeasonAndSportAndLevel(season, sport, level)
            .firstOrNull { it.id != selfId && it.price.compareTo(price) != 0 }
            ?: return
        throw BadRequestException(
            Messages.ACTIVITY_PRICE_MISMATCH.format(sport, level, conflicting.price.toPlainString()),
        )
    }

    /**
     * True when the new maximum represents more room than the old one: a higher finite cap, or
     * removing the cap entirely (null = unlimited). Lowering or keeping the cap never promotes.
     */
    private fun isCapacityIncreased(old: Int?, new: Int?): Boolean {
        if (old == null) return false // was already unlimited
        if (new == null) return true // became unlimited
        return new > old
    }

    @Transactional
    fun deleteActivity(id: UUID): DeleteActivityResult {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))

        // Teams, sessions and attendance cascade with the activity, so they count as history too.
        val impact = deletionImpact.of(listOf(id))
        if (impact.hasHistory) return DeleteActivityResult.HasHistory(impact)

        activityRepository.delete(activity)
        return DeleteActivityResult.Deleted
    }

    /**
     * Deletes the activity with everything that hangs off it, once the admin typed [confirmation]
     * (its "sport level"). Invoices stay: their lines lose the enrollment and keep athlete and season.
     */
    @Transactional
    fun forceDeleteActivity(id: UUID, confirmation: String?) {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))
        deletionImpact.requireConfirmation(confirmation, ActivityDeletionImpactService.confirmationName(activity))

        val enrollments = enrollmentRepository.findByActivityId(id)
        detachEnrollmentReferences(enrollments.mapNotNull { it.id })
        enrollmentRepository.deleteAll(enrollments)
        activityRepository.delete(activity)
    }

    /**
     * Detaches/cleans up rows that reference the given enrollments via FK, otherwise the
     * enrollment delete fails with a foreign key constraint violation:
     * - invoice line items keep their billing history but drop the enrollment link (nullable FK)
     * - fee suspensions are deleted (they only make sense while the enrollment exists)
     */
    private fun detachEnrollmentReferences(enrollmentIds: List<UUID>) {
        for (enrollmentId in enrollmentIds) {
            val lineItems = invoiceLineItemRepository.findByEnrollmentId(enrollmentId)
            for (lineItem in lineItems) {
                lineItem.enrollment = null
            }
            invoiceLineItemRepository.saveAll(lineItems)

            val suspensions = feeSuspensionRepository.findByEnrollmentId(enrollmentId)
            feeSuspensionRepository.deleteAll(suspensions)
        }
        // Flush so the FK-clearing updates/deletes hit the DB before the enrollment delete,
        // otherwise Hibernate may reorder the enrollment delete first and hit the FK constraint.
        invoiceLineItemRepository.flush()
        feeSuspensionRepository.flush()
    }

    /** Deletes every activity of [sport]; when they carry history the admin must have typed its name. */
    @Transactional
    fun deleteActivitiesBySport(sport: String, confirmation: String?) {
        val activities = activityRepository.findAll().filter { it.sport == sport }
        if (deletionImpact.of(activities.mapNotNull { it.id }).hasHistory) {
            deletionImpact.requireConfirmation(confirmation, sport)
        }
        for (activity in activities) {
            val enrollments = enrollmentRepository.findByActivityId(activity.id!!)
            detachEnrollmentReferences(enrollments.mapNotNull { it.id })
            enrollmentRepository.deleteAll(enrollments)
        }
        activityRepository.deleteAll(activities)
    }
}

sealed class DeleteActivityResult {
    data object Deleted : DeleteActivityResult()
    data class HasHistory(val impact: DeletionImpact) : DeleteActivityResult()
}

/**
 * Optional activity settings grouped to keep the create/update signatures manageable:
 * the WhatsApp group and Google Calendar links plus capacity configuration (max confirmed
 * athletes and waiting-list toggle).
 */
data class ActivityExtras(
    val whatsappGroupLink: String? = null,
    val googleCalendarLink: String? = null,
    val maxAthletes: Int? = null,
    val waitlistEnabled: Boolean = false,
    /** The equipment kit the activity's athletes buy (by name); null for none. */
    val kitName: String? = null,
)

data class ActivityEnrollmentCounts(val enrolled: Int, val suspended: Int)
