package pt.adcca.service

import java.time.Clock
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.EnrollmentSelectionAdmin
import pt.adcca.controller.dto.EnrollmentSubmissionAdminResponse
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.controller.dto.InvoiceAdjustmentResult
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentOrigin
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.service.familychanges.SubmissionSnapshot

/**
 * What parents sent, for the admin to read, and the cancelling of an enrolment with its invoices
 * settled. The club changes an athlete's activities through AthleteActivityChangeService.
 */
@Service
class AdminEnrollmentService(
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val enrollmentCancellationService: EnrollmentCancellationService,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
    private val clock: Clock,
) {

    @Transactional(readOnly = true)
    fun getEnrollmentsBySeason(season: String): List<EnrollmentSubmissionAdminResponse> {
        return enrollmentSubmissionRepository.findBySeason(season).map { mapToAdminResponse(it) }
    }

    @Transactional(readOnly = true)
    fun getEnrollment(submissionId: UUID): EnrollmentSubmissionAdminResponse =
        enrollmentSubmissionRepository.findById(submissionId).map(::mapToAdminResponse)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(submissionId)) }

    /**
     * Cancels [enrollment] applying the admin's per-invoice decision (keep / disable / change-value /
     * credit) for every invoice that already carried its charges, and marks its billing settled. No
     * email and no archive reconciliation: callers cancelling several at once do those once.
     */
    @Transactional
    fun cancelSettled(
        enrollment: Enrollment,
        invoiceAdjustments: List<InvoiceAdjustment>,
    ): List<InvoiceAdjustmentResult> {
        if (enrollment.status == EnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_ALREADY_CANCELLED)
        }
        val adjustmentResults = invoiceAdjustmentService.applyForCancelledEnrollment(enrollment, invoiceAdjustments)

        enrollmentCancellationService.cancel(enrollment)
        // The admin has just decided what happens to the issued invoices, so nothing is left to settle.
        enrollment.billingSettledAt = clock.instant()
        enrollmentRepository.save(enrollment)
        return adjustmentResults
    }

    fun activityLabel(enrollment: Enrollment): String =
        "${enrollment.activity.sport} - ${enrollment.activity.level}"

    private fun mapToAdminResponse(submission: EnrollmentSubmission) = EnrollmentSubmissionAdminResponse(
        id = submission.id.toString(),
        athleteId = submission.athlete.id.toString(),
        season = submission.season,
        createdAt = submission.createdAt.toString(),
        byClub = submission.origin == EnrollmentOrigin.CLUB,
        selections = submission.enrollments.map { enrollment ->
            EnrollmentSelectionAdmin(
                enrollmentId = enrollment.id.toString(),
                sport = enrollment.activity.sport,
                level = enrollment.activity.level,
                status = enrollment.status.name,
            )
        },
        sent = submission.snapshot ?: SubmissionSnapshot.of(submission),
    )
}
