package pt.adcca.service.familychanges

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

class SubmissionSnapshotTest {

    @Test
    fun `keeps the data as typed, the activities with prices and the consents`() {
        val parent = Parent(name = "Ana", email = "ana@test.com", relation = ParentRelation.MAE, phone = "912345678")
        val athlete = Athlete(name = "Tomás", birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent)
            .apply {
                height = 132
                isEducatorChild = true
            }
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
            consentImage = false,
        )
        val activity = Activity(
            sport = "Futsal",
            level = "Sub-11",
            season = "2026/2027",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            annualEnrollmentFee = BigDecimal("10.00"),
        )
        submission.enrollments += Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            effectiveStartDate = LocalDate.of(2026, 9, 15),
            status = EnrollmentStatus.WAITLISTED,
        )

        val snapshot = SubmissionSnapshot.of(submission, Instant.parse("2026-09-12T10:00:00Z"))

        assertThat(snapshot["takenAt"]).isEqualTo("2026-09-12T10:00:00Z")
        assertThat((snapshot["athlete"] as Map<*, *>)["birthDate"]).isEqualTo("2016-03-03")
        assertThat((snapshot["athlete"] as Map<*, *>)["height"]).isEqualTo(132)
        assertThat((snapshot["athlete"] as Map<*, *>)["isEducatorChild"]).isEqualTo(true)
        assertThat((snapshot["parent"] as Map<*, *>)["phone"]).isEqualTo("912345678")
        val first = (snapshot["activities"] as List<*>).single() as Map<*, *>
        assertThat(first["name"]).isEqualTo("Futsal Sub-11")
        assertThat(first["sport"]).isEqualTo("Futsal")
        assertThat(first["level"]).isEqualTo("Sub-11")
        assertThat(first["monthlyFee"]).isEqualTo("30.00")
        assertThat(first["status"]).isEqualTo("WAITLISTED")
        assertThat((snapshot["consents"] as Map<*, *>)["image"]).isEqualTo(false)
    }
}
