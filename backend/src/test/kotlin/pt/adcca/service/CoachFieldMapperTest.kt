package pt.adcca.service

import java.time.Instant
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.CoachAccountStatus
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.model.Coach

class CoachFieldMapperTest {

    private fun apply(request: UpdateCoachRequest) = Coach(name = "Antigo").apply { applyFieldsFrom(request) }

    @Test
    fun `the given name is the first word and the family name the last`() {
        val coach = apply(UpdateCoachRequest(fullName = "  Maria  da Silva Santos "))

        assertEquals("Maria", coach.givenName)
        assertEquals("Santos", coach.familyName)
        assertEquals("Maria da Silva Santos", coach.fullName)
        assertEquals("Maria Santos", coach.name)
    }

    @Test
    fun `a single word has no family name`() {
        val coach = apply(UpdateCoachRequest(fullName = "Bruno"))

        assertEquals("Bruno", coach.givenName)
        assertNull(coach.familyName)
        assertEquals("Bruno", coach.name)
    }

    @Test
    fun `blank optional fields become null and the email is trimmed`() {
        val coach = apply(
            UpdateCoachRequest(fullName = "Rui", phone = "", email = " rui@adcca.pt ", tptdNumber = " ", nif = ""),
        )

        assertNull(coach.phone)
        assertNull(coach.nif)
        assertNull(coach.tptdNumber)
        assertEquals("rui@adcca.pt", coach.email)
    }

    @Test
    fun `the full name is filled from the name when only that was set`() {
        val coach = Coach(name = "Carla Mendes").apply { syncNames() }

        assertEquals("Carla Mendes", coach.fullName)
        assertEquals("Carla", coach.givenName)
        assertEquals("Mendes", coach.familyName)
    }

    @Test
    fun `account status follows the lifecycle`() {
        val coach = Coach(name = "Rui")
        assertEquals(CoachAccountStatus.NO_ACCOUNT, coach.accountStatus())

        coach.cognitoSub = "sub"
        assertEquals(CoachAccountStatus.INVITED, coach.accountStatus())

        coach.activatedAt = Instant.now()
        assertEquals(CoachAccountStatus.PROFILE_PENDING, coach.accountStatus())

        coach.profileCompletedAt = Instant.now()
        assertEquals(CoachAccountStatus.ACTIVE, coach.accountStatus())

        coach.active = false
        assertEquals(CoachAccountStatus.INACTIVE, coach.accountStatus())
    }

    @Test
    fun `Should store the address and profession trimmed, and blanks as nothing`() {
        val coach = Coach(name = "Rui")

        coach.applyFieldsFrom(
            UpdateCoachRequest(
                fullName = "Rui",
                address = " Rua A, 1 ",
                postalCode = "4000-123",
                city = " Porto ",
                profession = " ",
            ),
        )

        assertEquals("Rua A, 1", coach.address)
        assertEquals("4000-123", coach.postalCode)
        assertEquals("Porto", coach.city)
        assertNull(coach.profession)
    }
}
