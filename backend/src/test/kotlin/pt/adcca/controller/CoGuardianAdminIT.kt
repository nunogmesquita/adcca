package pt.adcca.controller

import java.time.LocalDate
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteCoGuardianRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.AthleteArchivingService
import pt.adcca.service.PermanentDeletionService

/** An admin adds, removes and promotes co-guardians; they follow the child's archive state. */
class CoGuardianAdminIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var coGuardianRepository: AthleteCoGuardianRepository
    @Autowired private lateinit var archivingService: AthleteArchivingService
    @Autowired private lateinit var deletionService: PermanentDeletionService

    private val admin = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    @Test
    fun `adds a new person as co-guardian and lists them`() {
        val athlete = athlete(parent("Ana Ferreira"))
        val email = "Rui-${System.nanoTime()}@Test.com"

        add(athlete, """{"newParent":{"name":"Rui Costa","email":"$email","relation":"PAI","whatsAppConsent":false}}""")
            .andExpect {
                status { isCreated() }
                jsonPath("$.name") { value("Rui Costa") }
                jsonPath("$.email") { value(email.lowercase()) }
            }
        mockMvc.get("/api/v1/admin/athletes/${athlete.id}/co-guardians") { with(admin) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].relation") { value("PAI") }
        }
    }

    @Test
    fun `the co-guardian's own page lists the child, with the main guardian`() {
        val main = parent("Ana Ferreira")
        val athlete = athlete(main)
        val co = parent("Rui Costa")
        add(athlete, """{"parentId":"${co.id}"}""").andExpect { status { isCreated() } }

        mockMvc.get("/api/v1/admin/parents/${co.id}") { with(admin) }.andExpect {
            status { isOk() }
            jsonPath("$.athletes.length()") { value(0) }
            jsonPath("$.coGuardedAthletes.length()") { value(1) }
            jsonPath("$.coGuardedAthletes[0].id") { value(athlete.id.toString()) }
            jsonPath("$.coGuardedAthletes[0].mainGuardianName") { value("Ana Ferreira") }
        }
    }

    @Test
    fun `a known email reuses its record, and an archived one comes back`() {
        val athlete = athlete(parent("Ana Ferreira"))
        val known = parent("Rui Costa").apply { deletedAt = java.time.Instant.now() }.let(parentRepository::saveAndFlush)

        add(athlete, """{"newParent":{"name":"Outro","email":"${known.email}","relation":"PAI","whatsAppConsent":false}}""")
            .andExpect { status { isCreated() } }

        val reloaded = parentRepository.findById(known.id!!).get()
        assertThat(reloaded.name).isEqualTo("Rui Costa")
        assertThat(reloaded.deletedAt).isNull()
    }

    @Test
    fun `refuses the main guardian, a repeat and an empty request`() {
        val main = parent("Ana Ferreira")
        val athlete = athlete(main)
        val co = parent("Rui Costa")

        add(athlete, """{"parentId":"${main.id}"}""").andExpect { status { isBadRequest() } }
        add(athlete, "{}").andExpect { status { isBadRequest() } }
        add(athlete, """{"parentId":"${co.id}"}""").andExpect { status { isCreated() } }
        add(athlete, """{"parentId":"${co.id}"}""").andExpect { status { isConflict() } }
    }

    @Test
    fun `promoting swaps the main guardian and the co-guardian`() {
        val main = parent("Ana Ferreira")
        val athlete = athlete(main)
        val co = parent("Rui Costa")
        add(athlete, """{"parentId":"${co.id}"}""")

        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/co-guardians/${co.id}/promote") { with(admin) }
            .andExpect { status { isNoContent() } }

        assertThat(athleteRepository.findById(athlete.id!!).get().parent.id).isEqualTo(co.id)
        assertThat(coGuardianRepository.findByAthleteId(athlete.id!!).map { it.parent.id }).containsExactly(main.id)
        assertThat(parentRepository.findById(main.id!!).get().deletedAt).isNull()
    }

    @Test
    fun `removing a co-guardian archives them when they follow no other child`() {
        val athlete = athlete(parent("Ana Ferreira"))
        val co = parent("Rui Costa")
        add(athlete, """{"parentId":"${co.id}"}""")

        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/co-guardians/${co.id}") { with(admin) }
            .andExpect { status { isNoContent() } }

        assertThat(coGuardianRepository.findByAthleteId(athlete.id!!)).isEmpty()
        assertThat(parentRepository.findByIdIncludingDeleted(co.id!!).get().deletedAt).isNotNull()
    }

    @Test
    fun `a co-guardian is archived and restored with the child`() {
        val athlete = athlete(parent("Ana Ferreira"))
        val co = parent("Rui Costa")
        add(athlete, """{"parentId":"${co.id}"}""")

        archivingService.archive(athlete.id!!)
        assertThat(parentRepository.findByIdIncludingDeleted(co.id!!).get().deletedAt).isNotNull()

        archivingService.restore(athlete.id!!)
        assertThat(parentRepository.findByIdIncludingDeleted(co.id!!).get().deletedAt).isNull()
    }

    @Test
    fun `erasing a co-guardian drops their links and leaves the child with the main guardian`() {
        val main = parent("Ana Ferreira")
        val athlete = athlete(main)
        val co = parent("Rui Costa")
        add(athlete, """{"parentId":"${co.id}"}""")
        mockMvc.delete("/api/v1/admin/athletes/${athlete.id}/co-guardians/${co.id}") { with(admin) }

        add(athlete, """{"parentId":"${co.id}"}""")
        archivingService.archive(athlete.id!!)
        deletionService.deleteParent(co.id!!)

        assertThat(coGuardianRepository.findByAthleteId(athlete.id!!)).isEmpty()
        assertThat(athleteRepository.findById(athlete.id!!).get().parent.id).isEqualTo(main.id)
    }

    private fun add(athlete: Athlete, body: String) =
        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/co-guardians") {
            with(admin)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun parent(name: String): Parent = parentRepository.saveAndFlush(
        Parent(name = name, email = "cg-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
    )

    private fun athlete(parent: Parent): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = "Tomás", birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent),
    )
}
