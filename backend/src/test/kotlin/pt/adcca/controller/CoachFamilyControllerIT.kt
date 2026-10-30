package pt.adcca.controller

import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.CoachService
import pt.adcca.service.PermanentDeletionService

class CoachFamilyControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var coachChildRepository: CoachChildRepository
    @Autowired private lateinit var coachService: CoachService
    @Autowired private lateinit var permanentDeletionService: PermanentDeletionService

    private fun coach(email: String? = null, nif: String? = null, active: Boolean = true, kind: CoachKind = CoachKind.COACH) =
        coachRepository.saveAndFlush(
            Coach(name = "Rui Treinador", email = email, nif = nif, kind = kind).also { it.active = active },
        )

    private fun parent(email: String = "mae-${System.nanoTime()}@test.com", nif: String? = null) =
        parentRepository.saveAndFlush(Parent(name = "Ana Mãe", email = email, nif = nif, relation = ParentRelation.MAE))

    private fun athlete(parent: Parent, name: String = "Tiago") = athleteRepository.saveAndFlush(
        Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
    )

    private fun link(coach: Coach, athlete: Athlete, applyDiscount: Boolean = false) =
        mockMvc.post("/api/v1/admin/coaches/${coach.id}/children") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteId":"${athlete.id}","applyDiscount":$applyDiscount}"""
        }

    @Test
    fun `a coach's child with the mother as guardian shows from both sides`() {
        val coach = coach()
        val athlete = athlete(parent())

        link(coach, athlete).andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/coaches/${coach.id}/family").andExpect {
            jsonPath("$.children[0].athleteId") { value(athlete.id.toString()) }
            jsonPath("$.children[0].linked") { value(true) }
            jsonPath("$.children[0].guardian") { value(false) }
        }
        mockMvc.get("/api/v1/admin/coaches/family/athletes/${athlete.id}").andExpect {
            jsonPath("$.coaches[0].coachId") { value(coach.id.toString()) }
            jsonPath("$.coaches[0].linked") { value(true) }
            jsonPath("$.discountApplies") { value(false) }
        }
    }

    @Test
    fun `linking leaves billing alone unless the admin asks`() {
        val coach = coach()
        val mother = parent()

        link(coach, athlete(mother)).andExpect { status { isNoContent() } }
        assertFalse(parentRepository.findById(mother.id!!).get().coachChildDiscount)

        link(coach, athlete(mother, "Rita"), applyDiscount = true).andExpect { status { isNoContent() } }
        assertTrue(parentRepository.findById(mother.id!!).get().coachChildDiscount)
    }

    @Test
    fun `staff can be linked but never grant the discount`() {
        val mother = parent()

        link(coach(kind = CoachKind.STAFF), athlete(mother), applyDiscount = true).andExpect { status { isNoContent() } }

        assertFalse(parentRepository.findById(mother.id!!).get().coachChildDiscount)
    }

    @Test
    fun `removing a link keeps the discount`() {
        val coach = coach()
        val mother = parent()
        val athlete = athlete(mother)
        link(coach, athlete, applyDiscount = true)

        mockMvc.delete("/api/v1/admin/coaches/${coach.id}/children/${athlete.id}").andExpect { status { isNoContent() } }

        assertNull(coachChildRepository.findByCoachIdAndAthleteId(coach.id!!, athlete.id!!))
        assertTrue(parentRepository.findById(mother.id!!).get().coachChildDiscount)
    }

    @Test
    fun `linking twice is harmless and an inactive coach cannot be picked`() {
        val coach = coach()
        val athlete = athlete(parent())
        link(coach, athlete)
        link(coach, athlete).andExpect { status { isNoContent() } }
        assertEquals(1, coachChildRepository.findByCoachId(coach.id!!).size)

        link(coach(active = false), athlete).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an athlete can have two coaches as parents`() {
        val athlete = athlete(parent())
        link(coach(), athlete)
        link(coach(), athlete)

        mockMvc.get("/api/v1/admin/coaches/family/athletes/${athlete.id}").andExpect {
            jsonPath("$.coaches.length()") { value(2) }
        }
    }

    @Test
    fun `a coach who is the guardian matches by email or NIF, also when inactive`() {
        val coach = coach(email = "Rui@Test.com", active = false)
        val sameEmail = parent(email = "rui@test.com")
        val child = athlete(sameEmail)
        val otherCoach = coach(nif = "123456789")
        val sameNif = parent(nif = "123456789")

        mockMvc.get("/api/v1/admin/coaches/${coach.id}/family").andExpect {
            jsonPath("$.children[0].athleteId") { value(child.id.toString()) }
            jsonPath("$.children[0].guardian") { value(true) }
            jsonPath("$.children[0].linked") { value(false) }
            jsonPath("$.guardianRecords[0].parentId") { value(sameEmail.id.toString()) }
        }
        mockMvc.get("/api/v1/admin/coaches/family/parents").andExpect {
            jsonPath("$.length()") { value(2) }
            jsonPath("$[?(@.parentId == '${sameNif.id}')].coaches[0].coachId") { value(otherCoach.id.toString()) }
            jsonPath("$[?(@.parentId == '${sameEmail.id}')].coaches[0].active") { value(false) }
        }
    }

    @Test
    fun `a coach and an athlete can be deleted with a link between them`() {
        val coach = coach()
        val athlete = athlete(parent())
        link(coach, athlete)

        coachService.deleteCoach(coach.id!!)
        assertTrue(coachChildRepository.findByAthleteId(athlete.id!!).isEmpty())

        val other = coach()
        link(other, athlete)
        athleteRepository.saveAndFlush(athlete.also { it.deletedAt = Instant.now() })
        permanentDeletionService.deleteAthlete(athlete.id!!)
        assertTrue(coachChildRepository.findByCoachId(other.id!!).isEmpty())
    }
}
