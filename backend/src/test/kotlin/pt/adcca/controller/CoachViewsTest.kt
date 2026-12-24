package pt.adcca.controller

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.ActivityEnrolledAthleteResponse
import pt.adcca.controller.dto.ActivityResponse
import pt.adcca.controller.dto.AthleteListResponse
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
    fun `athlete list view hides government ids, documents and fees`() {
        val row = AthleteListResponse(
            id = "a1", name = "Tiago", birthDate = "2015-01-01", gender = "M", schoolYear = null, phone = null,
            isCaldinhasStudent = false, parentName = "Ana", parentEmail = "ana@test.com", enrollmentCount = 1,
            activeSports = listOf("Futsal"), siblingCount = 0, futsalLevel = null, totalMonthlyFee = BigDecimal("30.00"),
            status = "ACTIVE", nif = "123456789", cc = "12345678", ccValidity = "2030-01-01",
            parentNif = "234567899", isEducatorChild = true, documentTypes = listOf("CITIZEN_CARD"), city = "Famalicão",
        )

        val view = row.forCoach()

        assertEquals(null, view.nif)
        assertEquals(null, view.cc)
        assertEquals(null, view.ccValidity)
        assertEquals(null, view.parentNif)
        assertFalse(view.isEducatorChild)
        assertEquals(emptyList<String>(), view.documentTypes)
        assertEquals(null, view.totalMonthlyFee)
        assertEquals("Famalicão", view.city)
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
            relation = "MAE",
            whatsAppConsent = false,
            isCoachChild = true,
            athletes = emptyList(),
            documents = emptyList(),
            createdAt = "2026-01-01T00:00:00Z",
        )

        val view = parent.forCoach(CoachScope(emptySet(), emptySet(), emptySet(), emptySet()))

        assertFalse(view.isCoachChild)
    }

    @Test
    fun `parent view never shows archived children, who carry fees and notes`() {
        val archived = org.mockito.Mockito.mock(pt.adcca.controller.dto.ParentAthleteResponse::class.java)
        val parent = ParentDetailResponse(
            id = UUID.randomUUID().toString(), name = "Mãe", email = "mae@example.com", phone = null, nif = null,
            cc = null, ccValidity = null, relation = "MAE",
            whatsAppConsent = false, isCoachChild = false, athletes = emptyList(),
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
            price = BigDecimal("30.00"),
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

    @Test
    fun `parent list view names only the children in the coach's teams`() {
        val mine = UUID.randomUUID()
        val other = UUID.randomUUID()
        val row = pt.adcca.controller.dto.ParentListResponse(
            id = UUID.randomUUID().toString(), name = "Mãe", email = "mae@example.com", phone = null,
            nif = "123456789", cc = "12345678", ccValidity = "2030-01-01", relation = "MAE",
            whatsAppConsent = false, athleteCount = 2, athleteNames = listOf("Rui", "Ana"),
            totalMonthlyFee = BigDecimal("50.00"), athleteIds = listOf(other.toString(), mine.toString()),
        )

        val view = row.forCoach(CoachScope(emptySet(), emptySet(), setOf(mine), emptySet()))

        assertEquals(listOf("Ana"), view.athleteNames)
        assertEquals(listOf(mine.toString()), view.athleteIds)
        assertEquals(1, view.athleteCount)
        assertEquals(null, view.totalMonthlyFee)
    }

    @Test
    fun `parent list view gives a coach the document number, not the NIF or validity`() {
        val row = pt.adcca.controller.dto.ParentListResponse(
            id = UUID.randomUUID().toString(), name = "Mãe", email = "mae@example.com", phone = null,
            nif = "123456789", cc = "12345678", ccValidity = "2030-01-01", relation = "MAE",
            whatsAppConsent = false, athleteCount = 0, athleteNames = emptyList(), totalMonthlyFee = null,
            idDocumentType = pt.adcca.model.enums.IdDocumentType.PASSPORT,
        )

        val view = row.forCoach(CoachScope(emptySet(), emptySet(), emptySet(), emptySet()))

        assertEquals("12345678", view.cc)
        assertEquals(null, view.nif)
        assertEquals(null, view.ccValidity)
        assertEquals(null, view.idDocumentType)
    }
}
