package pt.adcca.service.identity

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateMatchType
import pt.adcca.model.DuplicateReview
import pt.adcca.model.DuplicateReviewStatus
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DuplicateReviewRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.controller.dto.UpdateAthleteRequest
import pt.adcca.service.AthleteArchivingService
import pt.adcca.service.AthleteService
import pt.adcca.service.EnrollmentService
import pt.adcca.service.SettingsService

class DuplicateReviewRecordingIT : IntegrationTestBase() {

    @Autowired private lateinit var enrollmentService: EnrollmentService
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var duplicateReviewRepository: DuplicateReviewRepository
    @Autowired private lateinit var athleteService: AthleteService
    @Autowired private lateinit var athleteArchivingService: AthleteArchivingService

    // Pin the payment day to 31 so the AFTER_COMMIT catch-up billing listener always short-circuits
    // (today.dayOfMonth <= paymentDay), keeping this IT from generating invoices/ifthenpay rows that
    // would pollute the shared container and break other ITs' deleteAll cleanup.
    @MockitoBean private lateinit var settingsService: SettingsService

    private val birthDate = LocalDate.of(2016, 5, 20)

    @BeforeEach
    fun setup() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(paymentDayOfMonth = 31))
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
        if (activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES").isEmpty()) {
            activityRepository.save(
                Activity(
                    sport = "Futsal",
                    level = "PETIZES",
                    season = "2026/2027",
                    price = BigDecimal("30.00"),
                    location = "Pavilhão",
                    program = "Regular",
                    birthYears = listOf(2016, 2017),
                    schoolYears = listOf("ANO_4", "ANO_5"),
                ),
            )
        }
    }

    private fun seedExistingAthlete(name: String, cc: String? = null): Athlete {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "Existing", email = "dup-existing-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        return athleteRepository.saveAndFlush(
            Athlete(name = name, birthDate = birthDate, gender = Gender.M, parent = parent, cc = cc),
        )
    }

    /** A valid CC (check digit included) that no other test athlete shares. */
    private fun uniqueCc(): String {
        val base = "%08d".format(System.nanoTime() % 100_000_000) + "9ZZ"
        return (0..9).map { "$base$it" }.first { IdDocuments.hasValidCheckDigit(it) }
    }

    private fun enroll(name: String, email: String, cc: String? = null) = enrollmentService.createEnrollment(
        CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = name,
                birthDate = birthDate,
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = false,
                cc = cc,
            ),
            parent = ParentRequest(
                name = "New Parent",
                email = email,
                phone = "913456789",
                relation = "PAI",
                whatsAppConsent = false,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        ),
        verifiedEmail = email,
    )

    @Test
    fun `records a pending review for a name-plus-dob near miss`() {
        val name = "Duplicado Silva${System.nanoTime()}"
        val existing = seedExistingAthlete(name)

        val response = enroll(name, "dup-new-${System.nanoTime()}@test.com")

        val pairKey = DuplicateReview.pairKeyOf(existing.id!!, java.util.UUID.fromString(response.athleteId))
        val review = duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING)
        assertEquals(existing.id, review?.matchedAthleteId)
        assertEquals(java.util.UUID.fromString(response.athleteId), review?.newAthleteId)
    }

    @Test
    fun `records a confident review when a strong ID matches`() {
        val cc = uniqueCc()
        val existing = seedExistingAthlete("Original Nome${System.nanoTime()}", cc = cc)

        val response = enroll("Outro Nome${System.nanoTime()}", "dup-cc-${System.nanoTime()}@test.com", cc = cc)

        val pairKey = DuplicateReview.pairKeyOf(existing.id!!, java.util.UUID.fromString(response.athleteId))
        val review = duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING)
        assertEquals(DuplicateMatchType.CONFIDENT, review?.matchType)
    }

    @Test
    fun `name-plus-dob near miss is recorded as NEAR_MISS`() {
        val name = "Quase Igual${System.nanoTime()}"
        val existing = seedExistingAthlete(name)

        val response = enroll(name, "dup-near-${System.nanoTime()}@test.com")

        val pairKey = DuplicateReview.pairKeyOf(existing.id!!, java.util.UUID.fromString(response.athleteId))
        assertEquals(
            DuplicateMatchType.NEAR_MISS,
            duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING)?.matchType,
        )
    }

    @Test
    fun `records a pending review when only a middle name differs`() {
        val suffix = System.nanoTime()
        val existing = seedExistingAthlete("Joao Silva$suffix")

        val response = enroll("João Pedro Silva$suffix", "dup-middle-${System.nanoTime()}@test.com")

        val pairKey = DuplicateReview.pairKeyOf(existing.id!!, java.util.UUID.fromString(response.athleteId))
        assertEquals(
            existing.id,
            duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING)?.matchedAthleteId,
        )
    }

    @Test
    fun `does not record a review for an unrelated athlete`() {
        val response = enroll("Sozinho Unico${System.nanoTime()}", "dup-solo-${System.nanoTime()}@test.com")

        val reviews = duplicateReviewRepository.findAll()
            .filter { it.newAthleteId == java.util.UUID.fromString(response.athleteId) }
        assertEquals(0, reviews.size)
    }

    @Test
    fun `does not re-flag a dismissed pair`() {
        val name = "Dispensado Costa${System.nanoTime()}"
        val existing = seedExistingAthlete(name)

        val first = enroll(name, "dup-dismiss1-${System.nanoTime()}@test.com")

        // Dismiss the pair.
        val pairKey = DuplicateReview.pairKeyOf(existing.id!!, java.util.UUID.fromString(first.athleteId))
        val review = duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING)!!
        review.status = DuplicateReviewStatus.DISMISSED
        duplicateReviewRepository.saveAndFlush(review)

        // A new enrollment matching the SAME existing athlete must not create a fresh flag for that pair.
        val second = enroll(name, "dup-dismiss2-${System.nanoTime()}@test.com")
        val secondPairKey = DuplicateReview.pairKeyOf(existing.id!!, java.util.UUID.fromString(second.athleteId))

        // second is a different new athlete, so it may flag against existing anew — but the FIRST
        // dismissed pair stays dismissed and is not resurrected.
        assertEquals(
            DuplicateReviewStatus.DISMISSED,
            duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.DISMISSED)?.status,
        )
        // sanity: the dismissed original pair has no PENDING row
        assertEquals(null, duplicateReviewRepository.findByPairKeyAndStatus(pairKey, DuplicateReviewStatus.PENDING))
        // and the second, distinct pair did get flagged
        assertEquals(
            second.athleteId,
            duplicateReviewRepository.findByPairKeyAndStatus(secondPairKey, DuplicateReviewStatus.PENDING)?.newAthleteId?.toString(),
        )
    }

    private fun adminRequest(name: String, parentId: java.util.UUID, birth: LocalDate = birthDate) =
        UpdateAthleteRequest(name = name, birthDate = birth, gender = "M", parentId = parentId)

    private fun pendingFor(a: java.util.UUID, b: java.util.UUID) =
        duplicateReviewRepository.findByPairKeyAndStatus(DuplicateReview.pairKeyOf(a, b), DuplicateReviewStatus.PENDING)

    @Test
    fun `records a review when an admin creates a matching athlete`() {
        val name = "Admin Criado${System.nanoTime()}"
        val existing = seedExistingAthlete(name)

        val created = athleteService.createAthlete(adminRequest(name, existing.parent.id!!))

        assertEquals(existing.id, pendingFor(existing.id!!, java.util.UUID.fromString(created.id))?.matchedAthleteId)
    }

    @Test
    fun `records a review when an admin edit makes an athlete match`() {
        val name = "Editado Ferreira${System.nanoTime()}"
        val existing = seedExistingAthlete(name)
        val other = seedExistingAthlete("Outra Pessoa${System.nanoTime()}")
        assertEquals(null, pendingFor(existing.id!!, other.id!!))

        athleteService.updateAthlete(other.id!!, adminRequest(name, other.parent.id!!))

        assertEquals(other.id, pendingFor(existing.id!!, other.id!!)?.newAthleteId)
    }

    @Test
    fun `restoring an archived athlete re-runs the duplicate check`() {
        val name = "Restaurado Lopes${System.nanoTime()}"
        val existing = seedExistingAthlete(name)
        val archived = seedExistingAthlete(name).also {
            it.deletedAt = java.time.Instant.now()
            athleteRepository.saveAndFlush(it)
        }
        assertEquals(null, pendingFor(existing.id!!, archived.id!!))

        athleteArchivingService.restore(archived.id!!)

        assertEquals(archived.id, pendingFor(existing.id!!, archived.id!!)?.newAthleteId)
    }

    @Test
    fun `fixing the mistyped CC that caused a flag clears the pending review`() {
        val cc = uniqueCc()
        val existing = seedExistingAthlete("Ana Costa${System.nanoTime()}", cc = cc)
        val other = seedExistingAthlete("Rui Pereira${System.nanoTime()}", cc = uniqueCc())
        athleteService.updateAthlete(other.id!!, adminRequest(other.name, other.parent.id!!).copy(cc = cc))
        assertEquals(DuplicateMatchType.CONFIDENT, pendingFor(existing.id!!, other.id!!)?.matchType)

        athleteService.updateAthlete(other.id!!, adminRequest(other.name, other.parent.id!!).copy(cc = uniqueCc()))

        assertEquals(null, pendingFor(existing.id!!, other.id!!))
        assertEquals(
            DuplicateReviewStatus.RESOLVED,
            duplicateReviewRepository.findAll().single { it.pairKey == DuplicateReview.pairKeyOf(existing.id!!, other.id!!) }.status,
        )
    }

    @Test
    fun `a flag that still matches by name and birth date drops to a near miss when the CC is fixed`() {
        val cc = uniqueCc()
        val name = "Mesmo Nome${System.nanoTime()}"
        val existing = seedExistingAthlete(name, cc = cc)
        val other = seedExistingAthlete(name, cc = uniqueCc())
        athleteService.updateAthlete(other.id!!, adminRequest(name, other.parent.id!!).copy(cc = cc))
        assertEquals(DuplicateMatchType.CONFIDENT, pendingFor(existing.id!!, other.id!!)?.matchType)

        athleteService.updateAthlete(other.id!!, adminRequest(name, other.parent.id!!).copy(cc = uniqueCc()))

        assertEquals(DuplicateMatchType.NEAR_MISS, pendingFor(existing.id!!, other.id!!)?.matchType)
    }
}
