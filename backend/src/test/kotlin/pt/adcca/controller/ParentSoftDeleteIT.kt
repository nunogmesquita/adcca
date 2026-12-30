package pt.adcca.controller

import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.junit.jupiter.api.BeforeEach
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.ParentDetails
import pt.adcca.service.ParentService

class ParentSoftDeleteIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var parentService: ParentService

    @Autowired
    private lateinit var equipmentOrderRepository: pt.adcca.repository.EquipmentOrderRepository

    private lateinit var activeSeason: Season

    @BeforeEach
    fun setupActiveSeason() {
        // The admin parents list is scoped to the active season, so every test needs one.
        activeSeason = seasonRepository.save(Season(name = "2026/2027", isActive = true))
    }

    // --- Soft Delete ---

    @Test
    fun `should soft-delete a parent successfully`() {
        val parent = createParent()

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        // Should not appear in normal GET
        mockMvc.get("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `should return 404 when soft-deleting non-existent parent`() {
        mockMvc.delete("/api/v1/admin/parents/${UUID.randomUUID()}")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `archiving an already archived parent says so instead of not found`() {
        val parent = createParent()

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect {
                status { isBadRequest() }
                jsonPath("$.detail") { value("O encarregado de educação já está arquivado") }
            }
    }

    @Test
    fun `should exclude soft-deleted parents from list`() {
        val parent = createParent()
        enrollInActiveSeason(parent)

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/parents")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${parent.id}')]") { isEmpty() }
            }
    }

    @Test
    fun `should exclude soft-deleted parents from search`() {
        val parent = createParent(name = "UniqueSearchName${System.nanoTime()}")

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/parents/search?query=${parent.name}")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${parent.id}')]") { isEmpty() }
            }
    }

    // --- Restore ---

    @Test
    fun `should restore a soft-deleted parent`() {
        val parent = createParent()

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.put("/api/v1/admin/parents/${parent.id}/restore")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(parent.id.toString()) }
                jsonPath("$.name") { value(parent.name) }
                jsonPath("$.deletedAt") { doesNotExist() }
            }

        // Should be accessible again via normal GET
        mockMvc.get("/api/v1/admin/parents/${parent.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(parent.id.toString()) }
            }
    }

    @Test
    fun `should return 404 when restoring non-existent parent`() {
        mockMvc.put("/api/v1/admin/parents/${UUID.randomUUID()}/restore")
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `should return 400 when restoring a non-deleted parent`() {
        val parent = createParent()

        mockMvc.put("/api/v1/admin/parents/${parent.id}/restore")
            .andExpect { status { isBadRequest() } }
    }

    // --- The parent follows its athletes ---

    @Test
    fun `a parent with an active athlete can't be archived`() {
        val parent = createParent()
        athleteRepository.save(
            Athlete(
                name = "Still Training",
                birthDate = LocalDate.of(2015, 5, 10),
                gender = Gender.M,
                isCaldinhasStudent = false,
                parent = parent,
            ),
        )

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect {
                status { isConflict() }
                jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Still Training")) }
            }
        assert(parentRepository.findById(parent.id!!).get().deletedAt == null)
    }

    @Test
    fun `a parent with a pending equipment order can't be archived`() {
        val parent = createParent()
        equipmentOrderRepository.save(
            pt.adcca.model.EquipmentOrder(parent = parent, recipientName = "Kit", totalAmount = java.math.BigDecimal.TEN, billingMonth = "2026-10"),
        )

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isConflict() } }
    }

    // --- List includes deleted when requested ---

    @Test
    fun `should include soft-deleted parents in list when includeDeleted is true`() {
        val parent = createParent()
        enrollInActiveSeason(parent)

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/parents?includeDeleted=true")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${parent.id}')]") { isNotEmpty() }
                jsonPath("$[?(@.id == '${parent.id}')].deletedAt") { isNotEmpty() }
            }
    }

    @Test
    fun `an archived parent is listed with no sign-up this season, and an erased one is not`() {
        val archived = createParent()
        val erased = createParent()
        mockMvc.delete("/api/v1/admin/parents/${archived.id}").andExpect { status { isNoContent() } }
        mockMvc.delete("/api/v1/admin/parents/${erased.id}").andExpect { status { isNoContent() } }
        parentRepository.save(
            parentRepository.findById(erased.id!!).get().apply { anonymizedAt = java.time.Instant.now() },
        )

        mockMvc.get("/api/v1/admin/parents?includeDeleted=true")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${archived.id}')].deletedAt") { isNotEmpty() }
                jsonPath("$[?(@.id == '${erased.id}')]") { isEmpty() }
            }
    }

    @Test
    fun `should include soft-deleted parents in search when includeDeleted is true`() {
        val parent = createParent(name = "SearchDeleted${System.nanoTime()}")

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/parents/search?query=${parent.name}&includeDeleted=true")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${parent.id}')]") { isNotEmpty() }
            }
    }

    // --- Detail of deleted parent accessible by ID (for restore UI) ---

    @Test
    fun `should return deleted parent detail when accessed with includeDeleted`() {
        val parent = createParent()

        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/parents/${parent.id}?includeDeleted=true")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(parent.id.toString()) }
                jsonPath("$.deletedAt") { isNotEmpty() }
            }
    }

    // --- findOrCreate restores soft-deleted parent ---

    @Test
    fun `should restore soft-deleted parent when findOrCreate is called with same email`() {
        val email = "findorcreate-${System.nanoTime()}@test.com"
        val parent = createParent(name = "Original Name", email = email)

        // Soft-delete
        mockMvc.delete("/api/v1/admin/parents/${parent.id}")
            .andExpect { status { isNoContent() } }

        // findOrCreate with the same email should restore the parent
        val restored = parentService.findOrCreate(
            email,
            ParentDetails("Updated Name", phone = "912345678", relation = ParentRelation.MAE, whatsAppConsent = true),
        )

        // Should be the same parent (same ID), restored and updated
        assert(restored.id == parent.id) { "Expected same parent ID after restore" }
        assert(restored.deletedAt == null) { "Expected deletedAt to be null after restore" }
        assert(restored.name == "Updated Name") { "Expected name to be updated" }
        assert(restored.relation == ParentRelation.MAE) { "Expected relation to be updated" }

        // Should be accessible again via normal GET
        mockMvc.get("/api/v1/admin/parents/${parent.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.name") { value("Updated Name") }
            }
    }

    // --- Helpers ---

    private fun createParent(
        name: String = "Test Parent ${System.nanoTime()}",
        email: String = "parent-${System.nanoTime()}@test.com",
    ): Parent = parentRepository.save(
        Parent(
            name = name,
            email = email,
            relation = ParentRelation.PAI,
        ),
    )

    /**
     * Gives the parent an enrollment submission in the active season so it falls within the
     * season-scoped admin parents list.
     */
    private fun enrollInActiveSeason(parent: Parent) {
        val athlete = athleteRepository.save(
            Athlete(
                name = "Child of ${parent.name}",
                birthDate = LocalDate.of(2015, 5, 10),
                gender = Gender.M,
                isCaldinhasStudent = false,
                parent = parent,
            ).apply { deletedAt = java.time.Instant.now() },
        )
        enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = activeSeason.name,
                consentCancel = true,
                consentData = true,
            ),
        )
    }
}
