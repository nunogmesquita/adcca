package pt.adcca.controller

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.ActivityEnrolledAthleteResponse
import pt.adcca.controller.dto.ActivityResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.TeamAthleteResponse
import pt.adcca.controller.dto.TeamResponse
import pt.adcca.service.CoachScope

/** Coaches must never learn whether a family's fees are suspended. */
class CoachViewsTest {

    @Test
    fun `team view hides the suspension flag of every athlete`() {
        val team = TeamResponse(
            id = UUID.randomUUID(),
            name = "Iniciados A",
            activityId = UUID.randomUUID(),
            sport = "Futsal",
            level = "Iniciados",
            coaches = emptyList(),
            athletes = listOf(
                TeamAthleteResponse(UUID.randomUUID(), "Ana", "2012-01-01", "F", 7, suspended = true),
                TeamAthleteResponse(UUID.randomUUID(), "Rui", "2012-02-02", "M", 9, suspended = false),
            ),
            schedule = emptyList(),
        )

        val view = team.forCoach()

        assertFalse(view.athletes.any { it.suspended })
        assertEquals(listOf(7, 9), view.athletes.map { it.jerseyNumber })
    }

    @Test
    fun `parent view hides the coach-child discount`() {
        val parent = ParentDetailResponse(
            id = UUID.randomUUID().toString(),
            name = "Mãe",
            email = "mae@example.com",
            phone = null,
            nif = null,
            cc = null,
            ccValidity = null,
            address = null,
            postalCode = null,
            city = null,
            relation = "MAE",
            whatsAppConsent = false,
            coachChildDiscount = true,
            isCoachChild = true,
            athletes = emptyList(),
            documents = emptyList(),
            createdAt = "2026-01-01T00:00:00Z",
        )

        val view = parent.forCoach(CoachScope(emptySet(), emptySet(), emptySet(), emptySet()))

        assertFalse(view.coachChildDiscount)
        assertFalse(view.isCoachChild)
    }

    @Test
    fun `parent view never shows archived children, who carry fees and notes`() {
        val archived = org.mockito.Mockito.mock(pt.adcca.controller.dto.ParentAthleteResponse::class.java)
        val parent = ParentDetailResponse(
            id = UUID.randomUUID().toString(), name = "Mãe", email = "mae@example.com", phone = null, nif = null,
            cc = null, ccValidity = null, address = null, postalCode = null, city = null, relation = "MAE",
            whatsAppConsent = false, coachChildDiscount = false, isCoachChild = false, athletes = emptyList(),
            documents = emptyList(), createdAt = "2026-01-01T00:00:00Z", archivedAthletes = listOf(archived),
        )

        val view = parent.forCoach(CoachScope(emptySet(), emptySet(), emptySet(), emptySet()))

        org.junit.jupiter.api.Assertions.assertTrue(view.archivedAthletes.isEmpty())
    }

    @Test
    fun `enrolled athlete view hides the suspension flag`() {
        val athlete = ActivityEnrolledAthleteResponse(
            athleteId = UUID.randomUUID().toString(),
            athleteName = "Ana",
            birthDate = "2012-01-01",
            gender = "F",
            schoolYear = "7º",
            parentName = "Mãe",
            parentEmail = "mae@example.com",
            enrollmentId = UUID.randomUUID().toString(),
            enrollmentStatus = "ACTIVE",
            suspended = true,
        )

        assertFalse(athlete.forCoach().suspended)
    }

    @Test
    fun `activity view hides the suspended athlete count but keeps the enrolled count`() {
        val activity = ActivityResponse(
            id = UUID.randomUUID().toString(),
            sport = "Futsal",
            level = "Iniciados",
            season = "2026/2027",
            schedule = emptyList(),
            coach = null,
            price = 30.0,
            location = "Pavilhão",
            program = "",
            birthYears = emptyList(),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
            enrolledAthleteCount = 14,
            suspendedAthleteCount = 3,
        )

        val view = activity.forCoach()

        assertEquals(0, view.suspendedAthleteCount)
        assertEquals(14, view.enrolledAthleteCount)
    }
}
