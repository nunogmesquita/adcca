package pt.adcca.service.familychanges

import java.time.Instant
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission

/**
 * The frozen copy of what a parent sent with a submission: the child's and the parent's data as
 * typed, each activity with its prices and outcome, and the consents with their wording. Taken once,
 * when the submission is first saved, so later edits never rewrite what the enrolment said.
 */
object SubmissionSnapshot {

    const val FORMAT = 1

    fun of(submission: EnrollmentSubmission, at: Instant = Instant.now()): Map<String, Any?> = linkedMapOf(
        "format" to FORMAT,
        "takenAt" to at.toString(),
        "season" to submission.season,
        "athlete" to FamilyFields.of(submission.athlete) + alsoAsked(submission.athlete),
        "parent" to FamilyFields.of(submission.parent),
        "activities" to submission.enrollments.map { enrollment ->
            linkedMapOf(
                "name" to "${enrollment.activity.sport} ${enrollment.activity.level}",
                "sport" to enrollment.activity.sport,
                "level" to enrollment.activity.level,
                "status" to enrollment.status.name,
                "monthlyFee" to enrollment.activity.price.toPlainString(),
                "insuranceFee" to enrollment.activity.insuranceFee?.toPlainString(),
                "enrollmentFee" to enrollment.activity.annualEnrollmentFee?.toPlainString(),
                "startDate" to enrollment.effectiveStartDate.toString(),
            )
        },
        "consents" to linkedMapOf(
            "cancel" to submission.consentCancel,
            "data" to submission.consentData,
            "image" to submission.consentImage,
        ),
        "observations" to submission.observations,
    )

    /** What the form asks about the athlete that the change log does not follow. */
    private fun alsoAsked(athlete: Athlete) = mapOf(
        "height" to athlete.height,
        "weight" to athlete.weight,
        "isCaldinhasStudent" to athlete.isCaldinhasStudent,
        "isEducatorChild" to athlete.isEducatorChild,
    )
}
