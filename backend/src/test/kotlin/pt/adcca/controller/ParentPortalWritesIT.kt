package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentChangeLogRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.ParentVerificationTokenService

/** Parents edit their family's data in the portal; each save is versioned and lands in the change log. */
class ParentPortalWritesIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var tokenService: ParentVerificationTokenService
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var changeLogRepository: ParentChangeLogRepository
    @Autowired private lateinit var documentRepository: pt.adcca.repository.DocumentRepository

    private val season = "2026/2027"
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    @BeforeEach
    fun activeSeason() {
        seasonRepository.saveAndFlush(Season(name = season, isActive = true))
    }

    @Test
    fun `a parent edits their data and the change waits in the admin bell until seen`() {
        val parent = parent()

        mockMvc.put("/api/v1/parent/me") {
            header(HEADER, tokenService.issue(parent.email))
            contentType = MediaType.APPLICATION_JSON
            content = parentJson(parent, phone = "912345678")
        }.andExpect { status { isNoContent() } }

        assertThat(parentRepository.findById(parent.id!!).get().phone).isEqualTo("912345678")
        val entry = changeLogRepository.findByParentIdOrderByCreatedAtDesc(parent.id!!).single()
        assertThat(entry.actor).isEqualTo(ParentChangeActor.PARENT)
        assertThat(entry.changes.map { it.field }).containsExactly("phone")

        mockMvc.get("/api/v1/admin/notifications") { with(adminJwt) }.andExpect {
            jsonPath("$.parentChanges.total") { value(1) }
            jsonPath("$.parentChanges.items[0].fields[0]") { value("phone") }
        }
        mockMvc.post("/api/v1/admin/parent-changes/${entry.id}/seen") { with(adminJwt) }
            .andExpect { status { isNoContent() } }
        mockMvc.get("/api/v1/admin/notifications") { with(adminJwt) }.andExpect {
            jsonPath("$.parentChanges.total") { value(0) }
        }
    }

    @Test
    fun `an old value in the wrong format does not block saving another field, a new one is checked`() {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "Ana", email = "legacy-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, cc = "10000002ZZ2"),
        )
        val token = tokenService.issue(parent.email)

        mockMvc.put("/api/v1/parent/me") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"version":${parent.version},"name":"Ana","phone":"912345678","cc":"10000002ZZ2","relation":"MAE","whatsAppConsent":false}"""
        }.andExpect { status { isNoContent() } }

        val saved = parentRepository.findById(parent.id!!).get()
        mockMvc.put("/api/v1/parent/me") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"version":${saved.version},"name":"Ana","phone":"12","cc":"10000002ZZ2","relation":"MAE","whatsAppConsent":false}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a save made on stale data is refused`() {
        val parent = parent()
        val stale = parent.version
        parent.phone = "913000000"
        parentRepository.saveAndFlush(parent)

        mockMvc.put("/api/v1/parent/me") {
            header(HEADER, tokenService.issue(parent.email))
            contentType = MediaType.APPLICATION_JSON
            content = parentJson(parent, phone = "912345678", version = stale)
        }.andExpect {
            status { isConflict() }
        }
    }

    @Test
    fun `an archived parent may fix their contacts but not their identity`() {
        val parent = parent().apply { deletedAt = Instant.now() }.let(parentRepository::saveAndFlush)
        val token = tokenService.issue(parent.email)

        mockMvc.put("/api/v1/parent/me") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = parentJson(parent, phone = "912345678")
        }.andExpect { status { isNoContent() } }

        mockMvc.put("/api/v1/parent/me") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = parentJson(parentRepository.findByIdIncludingDeleted(parent.id!!).get(), name = "Outro Nome")
        }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `a new birth date outside the child's age group is flagged for the club`() {
        val parent = parent()
        val child = athlete(parent)
        enroll(parent, child, activity(birthYears = listOf(2016)))

        mockMvc.put("/api/v1/parent/athletes/${child.id}") {
            header(HEADER, tokenService.issue(parent.email))
            contentType = MediaType.APPLICATION_JSON
            content = athleteJson(child, birthDate = "2014-03-03")
        }.andExpect { status { isNoContent() } }

        assertThat(athleteRepository.findById(child.id!!).get().birthDate).isEqualTo(LocalDate.of(2014, 3, 3))
        mockMvc.get("/api/v1/admin/notifications") { with(adminJwt) }.andExpect {
            jsonPath("$.parentChanges.items[0].outOfAgeGroup") { value(true) }
            jsonPath("$.parentChanges.items[0].athleteName") { value("Tomás") }
        }
    }

    @Test
    fun `an archived child's data waits for a renewal`() {
        val parent = parent()
        val child = athlete(parent).apply { deletedAt = Instant.now() }.let(athleteRepository::saveAndFlush)

        mockMvc.put("/api/v1/parent/athletes/${child.id}") {
            header(HEADER, tokenService.issue(parent.email))
            contentType = MediaType.APPLICATION_JSON
            content = athleteJson(child, birthDate = "2016-03-03")
        }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `another family's child cannot be edited`() {
        val mine = parent()
        val theirs = athlete(parent())

        mockMvc.put("/api/v1/parent/athletes/${theirs.id}") {
            header(HEADER, tokenService.issue(mine.email))
            contentType = MediaType.APPLICATION_JSON
            content = athleteJson(theirs, birthDate = "2016-03-03")
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `an email change waits for the club, which applies it`() {
        val parent = parent()
        val newEmail = "new-${System.nanoTime()}@test.com"
        val token = tokenService.issue(parent.email)

        mockMvc.post("/api/v1/parent/me/email-change-request") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":"$newEmail","note":"mudei de email"}"""
        }.andExpect { status { isNoContent() } }
        mockMvc.post("/api/v1/parent/me/email-change-request") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":"$newEmail"}"""
        }.andExpect { status { isConflict() } }
        mockMvc.get("/api/v1/parent/me") { header(HEADER, token) }.andExpect {
            jsonPath("$.email") { value(parent.email) }
            jsonPath("$.pendingEmailChange") { value(newEmail) }
        }

        val request = changeLogRepository.findByParentIdOrderByCreatedAtDesc(parent.id!!).single()
        mockMvc.get("/api/v1/admin/notifications") { with(adminJwt) }.andExpect {
            jsonPath("$.emailChangeRequests.items[0].requestedEmail") { value(newEmail) }
        }
        mockMvc.post("/api/v1/admin/parent-changes/${request.id}/apply") { with(adminJwt) }
            .andExpect { status { isNoContent() } }

        assertThat(parentRepository.findById(parent.id!!).get().email).isEqualTo(newEmail)
        mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(newEmail)) }
            .andExpect { status { isOk() } }
    }

    @Test
    fun `an email another family uses cannot be applied, and a rejection keeps the old one`() {
        val parent = parent()
        val other = parent()
        val token = tokenService.issue(parent.email)
        mockMvc.post("/api/v1/parent/me/email-change-request") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"email":"${other.email}"}"""
        }.andExpect { status { isNoContent() } }
        val request = changeLogRepository.findByParentIdOrderByCreatedAtDesc(parent.id!!).single()

        mockMvc.post("/api/v1/admin/parent-changes/${request.id}/apply") { with(adminJwt) }
            .andExpect { status { isBadRequest() } }
        mockMvc.post("/api/v1/admin/parent-changes/${request.id}/reject") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"reason":"o email já é de outro encarregado"}"""
        }.andExpect { status { isNoContent() } }

        assertThat(parentRepository.findById(parent.id!!).get().email).isEqualTo(parent.email)
        val rejected = changeLogRepository.findById(request.id!!).get()
        assertThat(rejected.status?.name).isEqualTo("REJECTED")
        assertThat(rejected.resolutionNote).isEqualTo("o email já é de outro encarregado")
    }

    @Test
    fun `the club's own edit is logged, already seen`() {
        val parent = parent()

        mockMvc.put("/api/v1/admin/parents/${parent.id}") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"${parent.name}","email":"${parent.email}","phone":"914000000","relation":"MAE","whatsAppConsent":false}"""
        }.andExpect { status { isOk() } }

        val entry = changeLogRepository.findByParentIdOrderByCreatedAtDesc(parent.id!!).single()
        assertThat(entry.actor).isEqualTo(ParentChangeActor.ADMIN)
        assertThat(entry.seenAt).isNotNull()
        assertThat(entry.changes.single().field).isEqualTo("phone")
        assertThat(entry.changes.single().to).isEqualTo("914000000")
    }

    @Test
    fun `a parent withdraws and gives consents, each answer kept`() {
        val parent = parent()
        val child = athlete(parent)
        enroll(parent, child, activity(birthYears = emptyList()))
        val token = tokenService.issue(parent.email)

        mockMvc.put("/api/v1/parent/athletes/${child.id}/consents") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"image":true}"""
        }.andExpect { status { isNoContent() } }
        mockMvc.put("/api/v1/parent/athletes/${child.id}/consents") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"image":false}"""
        }.andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, token) }.andExpect {
            jsonPath("$.consents.image") { value(false) }
        }
        val kinds = changeLogRepository.findByParentIdOrderByCreatedAtDesc(parent.id!!).map { it.kind.name }
        assertThat(kinds).containsExactly("CONSENT", "CONSENT")
    }

    @Test
    fun `consents the club never asked are pending until the parent accepts them`() {
        val parent = parent()
        val child = athlete(parent)
        enroll(parent, child, activity(birthYears = emptyList()))
        submissionRepository.findByAthleteId(child.id!!).forEach {
            it.consentCancel = null
            it.consentData = null
            submissionRepository.saveAndFlush(it)
        }
        val token = tokenService.issue(parent.email)

        mockMvc.get("/api/v1/parent/me") { header(HEADER, token) }.andExpect {
            jsonPath("$.children[0].consentsPending") { value(true) }
        }
        mockMvc.put("/api/v1/parent/athletes/${child.id}/consents") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"cancel":true,"data":false}"""
        }.andExpect { status { isBadRequest() } }
        mockMvc.put("/api/v1/parent/athletes/${child.id}/consents") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"cancel":true,"data":true,"image":false}"""
        }.andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, token) }.andExpect {
            jsonPath("$.consents.pending") { value(false) }
        }
        val latest = submissionRepository.findByAthleteId(child.id!!).single()
        assertThat(latest.consentSource).isEqualTo(pt.adcca.model.ConsentSource.PORTAL)
    }

    @Test
    fun `a new citizen card needs its expiry date`() {
        val parent = parent()
        val child = athlete(parent)
        val document = documentRepository.saveAndFlush(
            pt.adcca.model.Document(
                entityType = pt.adcca.model.enums.EntityType.ATHLETE,
                entityId = child.id!!,
                docType = pt.adcca.model.enums.DocumentType.CITIZEN_CARD,
                fileName = "cc.jpg",
                contentType = "image/jpeg",
                s3Key = "documents/ATHLETE/${child.id}/CITIZEN_CARD/x.jpg",
            ),
        )

        mockMvc.post("/api/v1/parent/athletes/${child.id}/documents/${document.id}/confirm") {
            header(HEADER, tokenService.issue(parent.email))
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value("Indique a validade do novo Cartão de Cidadão.") }
        }
    }

    @Test
    fun `a guardian sends their own new citizen card with its expiry date`() {
        val parent = parent()
        val token = tokenService.issue(parent.email)

        mockMvc.post("/api/v1/parent/me/documents/upload-url") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fileName":"cc.jpg","contentType":"image/jpeg","fileSize":1000}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.documentId") { exists() }
        }
        val document = documentRepository.findByEntityTypeAndEntityIdAndDocType(
            pt.adcca.model.enums.EntityType.PARENT,
            parent.id!!,
            pt.adcca.model.enums.DocumentType.CITIZEN_CARD,
        )!!
        // The browser puts the file in storage between the two calls; here it is marked as arrived.
        documentRepository.saveAndFlush(document.apply { status = pt.adcca.model.enums.DocumentStatus.ACTIVE })

        mockMvc.post("/api/v1/parent/me/documents/${document.id}/confirm") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect { status { isBadRequest() } }

        val validity = java.time.LocalDate.now().plusYears(5)
        mockMvc.post("/api/v1/parent/me/documents/${document.id}/confirm") {
            header(HEADER, token)
            contentType = MediaType.APPLICATION_JSON
            content = """{"ccValidity":"$validity"}"""
        }.andExpect { status { isNoContent() } }

        assertThat(parentRepository.findById(parent.id!!).get().ccValidity).isEqualTo(validity)
        mockMvc.get("/api/v1/parent/me") { header(HEADER, token) }.andExpect {
            jsonPath("$.ccDocument.fileName") { value("cc.jpg") }
        }
    }

    @Test
    fun `a guardian cannot confirm another family's card`() {
        val owner = parent()
        val card = documentRepository.saveAndFlush(
            pt.adcca.model.Document(
                entityType = pt.adcca.model.enums.EntityType.PARENT,
                entityId = owner.id!!,
                docType = pt.adcca.model.enums.DocumentType.CITIZEN_CARD,
                fileName = "cc.jpg",
                contentType = "image/jpeg",
                s3Key = "documents/PARENT/${owner.id}/CITIZEN_CARD/x.jpg",
            ),
        )
        mockMvc.post("/api/v1/parent/me/documents/${card.id}/confirm") {
            header(HEADER, tokenService.issue(parent().email))
            contentType = MediaType.APPLICATION_JSON
            content = """{"ccValidity":"${java.time.LocalDate.now().plusYears(1)}"}"""
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `the original submission is served to its family only`() {
        val parent = parent()
        val child = athlete(parent)
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = child, parent = parent, season = season, consentCancel = true, consentData = true)
                .apply { snapshot = mapOf("format" to 1, "athlete" to mapOf("name" to "Tomás")) },
        )

        mockMvc.get("/api/v1/parent/submissions/${submission.id}/original") {
            header(HEADER, tokenService.issue(parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.athlete.name") { value("Tomás") }
        }
        mockMvc.get("/api/v1/parent/submissions/${submission.id}/original") {
            header(HEADER, tokenService.issue(parent().email))
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `a new guardian sees an older submission without the former guardian's ids and contacts`() {
        val former = parent()
        val current = parent()
        val child = athlete(current)
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = child, parent = former, season = season, consentCancel = true, consentData = true)
                .apply {
                    snapshot = mapOf(
                        "format" to 1,
                        "parent" to mapOf("name" to "Ana", "relation" to "MAE", "nif" to "123456789", "phone" to "912345678"),
                    )
                },
        )

        mockMvc.get("/api/v1/parent/submissions/${submission.id}/original") {
            header(HEADER, tokenService.issue(current.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.parent.name") { value("Ana") }
            jsonPath("$.parent.nif") { doesNotExist() }
            jsonPath("$.parent.phone") { doesNotExist() }
        }
    }

    private fun parent(): Parent = parentRepository.saveAndFlush(
        Parent(name = "Ana Ferreira", email = "w-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun athlete(parent: Parent): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = "Tomás", birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent),
    )

    private fun activity(birthYears: List<Int>): Activity = activityRepository.saveAndFlush(
        Activity(
            sport = "Futsal",
            level = "Sub-11",
            season = season,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            birthYears = birthYears,
        ),
    )

    private fun enroll(parent: Parent, athlete: Athlete, activity: Activity) {
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = season, consentCancel = true, consentData = true),
        )
        enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
    }

    private fun parentJson(
        parent: Parent,
        phone: String? = parent.phone,
        name: String = parent.name,
        version: Long = parent.version,
    ) = """{"version":$version,"name":"$name","phone":${phone?.let { "\"$it\"" } ?: "null"},"relation":"MAE","whatsAppConsent":false}"""

    private fun athleteJson(athlete: Athlete, birthDate: String) =
        """{"version":${athlete.version},"name":"${athlete.name}","birthDate":"$birthDate","gender":"M"}"""

    private companion object {
        const val HEADER = ParentVerificationTokenService.HEADER
    }
}
