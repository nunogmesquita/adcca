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
    fun `a whole name is split at the first space`() {
        val coach = apply(UpdateCoachRequest(name = "  Maria da Silva Santos "))

        assertEquals("Maria", coach.givenName)
        assertEquals("da Silva Santos", coach.familyName)
        assertEquals("Maria da Silva Santos", coach.name)
    }

    @Test
    fun `a single word has no family name`() {
        val coach = apply(UpdateCoachRequest(name = "Bruno"))

        assertEquals("Bruno", coach.givenName)
        assertNull(coach.familyName)
        assertEquals("Bruno", coach.name)
    }

    @Test
    fun `the name parts win over a whole name and the name follows them`() {
        val coach = apply(UpdateCoachRequest(name = "Ignorado Totalmente", givenName = " Ana Rita ", familyName = "Costa"))

        assertEquals("Ana Rita", coach.givenName)
        assertEquals("Costa", coach.familyName)
        assertEquals("Ana Rita Costa", coach.name)
    }

    @Test
    fun `blank optional fields become null and the email is trimmed`() {
        val coach = apply(
            UpdateCoachRequest(name = "Rui", phone = "", email = " rui@adcca.pt ", licenseNumber = " ", nif = ""),
        )

        assertNull(coach.phone)
        assertNull(coach.nif)
        assertNull(coach.licenseNumber)
        assertEquals("rui@adcca.pt", coach.email)
    }

    @Test
    fun `entity names are filled from the whole name when only that was set`() {
        val coach = Coach(name = "Carla Mendes").apply { syncNames() }

        assertEquals("Carla", coach.givenName)
        assertEquals("Mendes", coach.familyName)
    }

    @Test
    fun `entity name follows the parts when they are set`() {
        val coach = Coach(name = "Velho", givenName = "Novo", familyName = "Nome").apply { syncNames() }

        assertEquals("Novo Nome", coach.name)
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
}
