package pt.adcca.service

import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ArchiveAthleteRequest
import pt.adcca.controller.dto.ArchivedEnrollmentPreview
import pt.adcca.controller.dto.AthleteArchivePreview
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

        live.forEach { adminEnrollmentService.cancelSettled(it, adjustmentsById[it.id] ?: emptyList()) }
        athleteArchivingService.archive(athleteId, ArchivedReason.ADMIN_ARCHIVED)

        if (live.isNotEmpty()) {
            emailService.sendEnrollmentChanges(
                athlete.parent,
                athlete.name,
                emptyList(),
                live.map { adminEnrollmentService.activityLabel(it) },
                live.first().activity.season,
            )
        }
    }

    @Transactional
    fun restore(athleteId: UUID) {
        val athlete = findAthlete(athleteId)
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
