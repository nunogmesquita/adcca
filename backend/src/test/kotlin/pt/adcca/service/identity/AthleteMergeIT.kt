package pt.adcca.service.identity

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.MergeAthletesRequest
import pt.adcca.controller.dto.MergeChoice
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.CoachChild
import pt.adcca.model.Document
import pt.adcca.model.DuplicateReview
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.DuplicateReviewRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.StorageService

class AthleteMergeIT : IntegrationTestBase() {

    @Autowired private lateinit var service: AthleteMergeService
    @Autowired private lateinit var jdbc: JdbcTemplate
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var teamAthleteRepository: TeamAthleteRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var coachChildRepository: CoachChildRepository
    @Autowired private lateinit var documentRepository: DocumentRepository
    @Autowired private lateinit var reviewRepository: DuplicateReviewRepository

    @MockitoBean private lateinit var storageService: StorageService

    private fun parent(tag: String) = parentRepository.saveAndFlush(
        Parent(name = "Parent $tag", email = "merge-$tag-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
    )

    private fun athlete(parent: Parent, name: String = "Ana Silva", block: Athlete.() -> Unit = {}) =
        athleteRepository.saveAndFlush(
            Athlete(name = name, birthDate = LocalDate.of(2014, 3, 4), gender = Gender.F, parent = parent).apply(block),
        )

    private fun activity(level: String) = activityRepository.saveAndFlush(
        Activity(
            sport = "Futsal", level = level, season = "2026/2027", price = BigDecimal("30.00"),
            location = "Pavilhão", birthYears = listOf(2014),
        ),
    )

    private fun enrol(a: Athlete, activity: Activity, status: EnrollmentStatus = EnrollmentStatus.ACTIVE): Enrollment {
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = a, parent = a.parent, season = "2026/2027", consentCancel = true, consentData = true),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = a, activity = activity, status = status),
        )
    }

    private fun review(a: Athlete, b: Athlete) = reviewRepository.saveAndFlush(
        DuplicateReview(newAthleteId = a.id!!, matchedAthleteId = b.id!!, pairKey = DuplicateReview.pairKeyOf(a.id!!, b.id!!)),
    )

    private fun request(keep: Athlete, parent: Parent, choices: Map<String, MergeChoice> = emptyMap()) =
        MergeAthletesRequest(keepAthleteId = keep.id!!, fieldChoices = choices, parentId = parent.id!!)

    private fun exists(a: Athlete) = athleteRepository.findById(a.id!!).isPresent

    @Test
    fun `moves enrollments and submissions onto the kept athlete and deletes the other`() {
        val p = parent("a")
        val keep = athlete(p)
        val other = athlete(p)
        val enrollment = enrol(other, activity("Infantil"))

        service.merge(review(keep, other).id!!, request(keep, p))

        assertFalse(exists(other))
        assertEquals(keep.id, enrollmentRepository.findById(enrollment.id!!).get().athlete.id)
        assertEquals(keep.id, submissionRepository.findById(enrollment.submission.id!!).get().athlete.id)
    }

    @Test
    fun `applies the admin's choice for a conflicting field and fills blanks from the other record`() {
        val p = parent("b")
        val keep = athlete(p) { phone = "911111111"; nif = null }
        val other = athlete(p) { phone = "922222222"; nif = "123456789"; city = "Porto" }

        service.merge(review(keep, other).id!!, request(keep, p, mapOf("phone" to MergeChoice.OTHER)))

        val merged = athleteRepository.findById(keep.id!!).get()
        assertEquals("922222222", merged.phone)
        assertEquals("123456789", merged.nif)
        assertEquals("Porto", merged.city)
    }

    @Test
    fun `keeps what the club wrote about either of them`() {
        val p = parent("n")
        val keep = athlete(p) { notes = "Alergia ao látex" }
        val other = athlete(p) { notes = "Boleia com o avô" }

        service.merge(review(keep, other).id!!, request(keep, p))

        assertEquals("Alergia ao látex\n\nBoleia com o avô", athleteRepository.findById(keep.id!!).get().notes)
    }

    @Test
    fun `keeps the kept record's value when no choice is given`() {
        val p = parent("c")
        val keep = athlete(p) { city = "Lisboa" }
        val other = athlete(p) { city = "Porto" }

        service.merge(review(keep, other).id!!, request(keep, p))

        assertEquals("Lisboa", athleteRepository.findById(keep.id!!).get().city)
    }

    @Test
    fun `the admin chooses the parent and the other parent is left untouched`() {
        val keptParent = parent("k")
        val otherParent = parent("o")
        val keep = athlete(keptParent)
        val other = athlete(otherParent)

        service.merge(review(keep, other).id!!, request(keep, otherParent))

        assertEquals(otherParent.id, athleteRepository.findById(keep.id!!).get().parent.id)
        assertTrue(parentRepository.findById(keptParent.id!!).isPresent)
        assertTrue(parentRepository.findById(otherParent.id!!).isPresent)
    }

    @Test
    fun `refuses a parent that belongs to neither athlete`() {
        val p = parent("d")
        val keep = athlete(p)
        val other = athlete(p)

        assertThrows(BadRequestException::class.java) {
            service.merge(review(keep, other).id!!, request(keep, parent("stranger")))
        }
        assertTrue(exists(other))
    }

    @Test
    fun `refuses when both are live in the same activity and changes nothing`() {
        val p = parent("e")
        val keep = athlete(p)
        val other = athlete(p)
        val shared = activity("Infantil")
        enrol(keep, shared)
        enrol(other, shared, EnrollmentStatus.WAITLISTED)

        assertThrows(ConflictException::class.java) { service.merge(review(keep, other).id!!, request(keep, p)) }

        assertTrue(exists(other))
    }

    @Test
    fun `a cancelled place in the same activity does not block the merge`() {
        val p = parent("f")
        val keep = athlete(p)
        val other = athlete(p)
        val shared = activity("Infantil")
        enrol(keep, shared)
        enrol(other, shared, EnrollmentStatus.CANCELLED)

        service.merge(review(keep, other).id!!, request(keep, p))

        assertFalse(exists(other))
    }

    @Test
    fun `on a team clash the kept seat stays and other seats move`() {
        val p = parent("g")
        val keep = athlete(p)
        val other = athlete(p)
        val a1 = activity("Infantil")
        val a2 = activity("Iniciado")
        val shared = teamRepository.saveAndFlush(Team(name = "Shared", activity = a1))
        val onlyOther = teamRepository.saveAndFlush(Team(name = "OnlyOther", activity = a2))
        listOf(keep to shared, other to shared, other to onlyOther).forEach { (a, t) ->
            teamAthleteRepository.saveAndFlush(TeamAthlete(id = TeamAthleteId(t.id!!, a.id!!), team = t, athlete = a))
        }

        service.merge(review(keep, other).id!!, request(keep, p))

        val seats = teamAthleteRepository.findByIdAthleteId(keep.id!!).map { it.team.id }.toSet()
        assertEquals(setOf(shared.id, onlyOther.id), seats)
    }

    @Test
    fun `coach family links move to the kept athlete without duplicates`() {
        val p = parent("k")
        val keep = athlete(p)
        val other = athlete(p)
        val shared = coachRepository.saveAndFlush(Coach(name = "Shared"))
        val onlyOther = coachRepository.saveAndFlush(Coach(name = "Only Other"))
        listOf(keep to shared, other to shared, other to onlyOther).forEach { (a, c) ->
            coachChildRepository.saveAndFlush(CoachChild(coach = c, athlete = a))
        }

        service.merge(review(keep, other).id!!, request(keep, p))

        val coaches = coachChildRepository.findByAthleteId(keep.id!!).map { it.coach.id }
        assertEquals(setOf(shared.id, onlyOther.id), coaches.toSet())
        assertEquals(2, coaches.size)
    }

    @Test
    fun `siblings are carried over without self links or duplicates`() {
        val p = parent("h")
        val keep = athlete(p)
        val other = athlete(p)
        val sib = athlete(p, "Brother")
        jdbc.update("INSERT INTO athlete_siblings (athlete_id, sibling_id) VALUES (?, ?), (?, ?), (?, ?), (?, ?)",
            keep.id, other.id, other.id, keep.id, other.id, sib.id, sib.id, other.id)

        service.merge(review(keep, other).id!!, request(keep, p))

        val pairs = jdbc.queryForList("SELECT athlete_id, sibling_id FROM athlete_siblings")
        assertTrue(pairs.any { it["athlete_id"] == keep.id && it["sibling_id"] == sib.id })
        assertTrue(pairs.any { it["athlete_id"] == sib.id && it["sibling_id"] == keep.id })
        assertTrue(pairs.none { it["athlete_id"] == it["sibling_id"] })
    }

    @Test
    fun `documents move unless the kept athlete already has that type`() {
        val p = parent("i")
        val keep = athlete(p)
        val other = athlete(p)
        fun doc(a: Athlete, type: DocumentType) = documentRepository.saveAndFlush(
            Document(
                entityType = EntityType.ATHLETE, entityId = a.id!!, docType = type, fileName = "f",
                contentType = "image/png", s3Key = "k-${System.nanoTime()}", status = DocumentStatus.ACTIVE,
            ),
        )
        val keptPhoto = doc(keep, DocumentType.PHOTO)
        doc(other, DocumentType.PHOTO)
        val otherCc = doc(other, DocumentType.CITIZEN_CARD)

        service.merge(review(keep, other).id!!, request(keep, p))

        val docs = documentRepository.findByEntityTypeAndEntityId(EntityType.ATHLETE, keep.id!!)
        assertEquals(setOf(DocumentType.PHOTO, DocumentType.CITIZEN_CARD), docs.map { it.docType }.toSet())
        assertEquals(keptPhoto.id, docs.first { it.docType == DocumentType.PHOTO }.id)
        assertEquals(otherCc.id, docs.first { it.docType == DocumentType.CITIZEN_CARD }.id)
    }

    @Test
    fun `the preview lists only the fields both records fill differently`() {
        val p = parent("j")
        val keep = athlete(p) { phone = "911111111"; city = "Lisboa" }
        val other = athlete(p) { phone = "922222222"; city = "Lisboa"; nif = "123456789" }

        val preview = service.preview(review(keep, other).id!!)

        assertEquals(listOf("phone"), preview.conflicts)
    }

    @Test
    fun `the merge handles every table that references an athlete`() {
        val referencing = jdbc.queryForList(
            "SELECT DISTINCT conrelid::regclass::text AS tbl FROM pg_constraint " +
                "WHERE contype = 'f' AND confrelid = 'athletes'::regclass",
            String::class.java,
        ).toSet()

        assertEquals(referencing, AthleteMergeService.HANDLED_TABLES)
    }
}
