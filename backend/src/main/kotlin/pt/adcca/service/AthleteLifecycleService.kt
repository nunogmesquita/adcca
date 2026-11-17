package pt.adcca.service

import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ArchiveAthleteRequest
import pt.adcca.controller.dto.ArchivedEnrollmentPreview
import pt.adcca.controller.dto.AthleteArchivePreview
import pt.adcca.controller.dto.InactiveAthleteResponse
import pt.adcca.controller.dto.InvoiceToSettle
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository

/**
 * The admin's archive and restore of an athlete. Archiving ends the athlete's participation: every
 * live (ACTIVE or WAITLISTED) enrollment of the active season is cancelled with the admin's invoice
 * decisions, then [AthleteArchivingService] archives the athlete (teams, history, parent). The
 * cancelled enrollments stay as the log; restoring never re-activates them.
 */
@Service
class AthleteLifecycleService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val settlementService: CancelledEnrollmentSettlementService,
    private val seasonRepository: SeasonRepository,
    private val adminEnrollmentService: AdminEnrollmentService,
    private val athleteArchivingService: AthleteArchivingService,
    private val pendingPurchases: PendingPurchases,
    private val emailService: EmailService,
    private val cancelledInvoiceNotices: CancelledInvoiceNotices,
) {

    @Transactional(readOnly = true)
    fun archivePreview(athleteId: UUID): AthleteArchivePreview {
        val athlete = findAthlete(athleteId)
        if (athlete.deletedAt != null) throw BadRequestException(Messages.ATHLETE_ALREADY_ARCHIVED)
        val parentHasOtherActive = athleteRepository.findByParentId(athlete.parent.id!!)
            .any { it.id != athleteId && it.deletedAt == null }
        return AthleteArchivePreview(
            athleteName = athlete.name,
            enrollments = liveEnrollments(athleteId).map { enrollment ->
                ArchivedEnrollmentPreview(
                    enrollmentId = enrollment.id.toString(),
                    label = adminEnrollmentService.activityLabel(enrollment),
                    status = enrollment.status.name,
                    invoices = invoicesFromThisMonth(enrollment),
                )
            },
            pendingPurchases = pendingPurchases.ofAthlete(athleteId),
            parentArchived = !parentHasOtherActive,
        )
    }

    @Transactional
    fun archive(athleteId: UUID, request: ArchiveAthleteRequest = ArchiveAthleteRequest()) {
        val athlete = findAthlete(athleteId)
        if (athlete.deletedAt != null) throw BadRequestException(Messages.ATHLETE_ALREADY_ARCHIVED)

        val live = liveEnrollments(athleteId)
        val liveIds = live.map { it.id!! }.toSet()
        request.enrollments.firstOrNull { it.enrollmentId !in liveIds }?.let {
            throw BadRequestException(Messages.ATHLETE_ARCHIVE_ENROLLMENT_MISMATCH.format(it.enrollmentId))
        }
        val adjustmentsById = request.enrollments.associate { it.enrollmentId to it.adjustments }

        // Invoices the decisions leave at zero are cancelled; the parent hears of them in the change email.
        val (_, cancelledInvoices) = cancelledInvoiceNotices.collect(athlete.parent.id!!) {
            live.forEach { adminEnrollmentService.cancelSettled(it, adjustmentsById[it.id] ?: emptyList()) }
        }
        athleteArchivingService.archive(athleteId, ArchivedReason.ADMIN_ARCHIVED)

        if (live.isNotEmpty()) {
            emailService.sendEnrollmentChanges(
                athlete.parent,
                athlete.name,
                emptyList(),
                live.map { adminEnrollmentService.activityLabel(it) },
                live.first().activity.season,
                cancelledInvoices,
            )
        }
    }

    /** Active athletes with no live enrollment in the active season (they did not renew). */
    @Transactional(readOnly = true)
    fun inactiveIn(season: String? = null): List<InactiveAthleteResponse> {
        val athletes = inactiveAthletes(season)
        val lastSeasonByAthlete = enrollmentRepository.findByAthleteIdIn(athletes.map { it.id!! })
            .groupBy { it.athlete.id }
            .mapValues { (_, enrollments) -> enrollments.maxOf { it.activity.season } }
        return athletes.map { athlete ->
            InactiveAthleteResponse(
                id = athlete.id.toString(),
                name = athlete.name,
                parentName = athlete.parent.name,
                lastSeason = lastSeasonByAthlete[athlete.id],
            )
        }
    }

    /**
     * Archives [athleteIds] (the admin's pick from [inactiveIn] for [season]) with NO_LIVE_ENROLLMENTS.
     * An athlete that gained a live enrollment in that season or was archived meanwhile is skipped;
     * returns how many were archived.
     */
    @Transactional
    fun archiveInactive(athleteIds: List<UUID>, season: String? = null): Int {
        val eligible = inactiveAthletes(season).map { it.id!! }.toSet()
        val toArchive = athleteIds.distinct().filter { it in eligible }
        toArchive.forEach { athleteArchivingService.archive(it, ArchivedReason.NO_LIVE_ENROLLMENTS) }
        return toArchive.size
    }

    /** Active athletes with nothing live in [season] (an existing one), or in the active season. */
    private fun inactiveAthletes(season: String?): List<Athlete> {
        val name = if (season != null) {
            seasonRepository.findByName(season).orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }.name
        } else {
            seasonRepository.findByIsActiveTrue().orElse(null)?.name ?: return emptyList()
        }
        return athleteRepository.findActiveWithoutLiveEnrollmentIn(name)
    }

    @Transactional
    fun restore(athleteId: UUID) {
        val athlete = findAthlete(athleteId)
        if (athlete.anonymizedAt != null) throw BadRequestException(Messages.ATHLETE_ERASED)
        if (athlete.deletedAt == null) throw BadRequestException(Messages.ATHLETE_NOT_ARCHIVED)
        athleteArchivingService.restore(athleteId)
    }

    private fun liveEnrollments(athleteId: UUID): List<Enrollment> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyList()
        return enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athleteId, season.name)
    }

    /** Same decisions as settling a cancelled enrollment, for the invoices from this month on. */
    private fun invoicesFromThisMonth(enrollment: Enrollment): List<InvoiceToSettle> =
        settlementService.describe(
            enrollment,
            settlementService.invoicesFrom(enrollment, YearMonth.now(CalendarRules.LISBON).toString()),
        )

    private fun findAthlete(id: UUID): Athlete = athleteRepository.findById(id)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }
}
