package pt.adcca.controller

import java.math.BigDecimal
import java.net.URI
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.atLeastOnce
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.gallery.GalleryAlbum
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.GalleryAlbumRepository
import pt.adcca.repository.GalleryItemRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.FileSamples
import pt.adcca.service.StorageService

/** The team gallery: who may open and change it, uploads, and what parents see. */
class GalleryIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var tokenService: ParentVerificationTokenService
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var albumRepository: GalleryAlbumRepository
    @Autowired private lateinit var itemRepository: GalleryItemRepository
    @Autowired private lateinit var documentRepository: DocumentRepository
    @MockitoBean private lateinit var storageService: StorageService

    private lateinit var mvc: MockMvc
    private lateinit var me: Coach
    private lateinit var activity: Activity
    private lateinit var teamA: Team
    private lateinit var teamB: Team

    private val season = "2026/2027"

    // Without Cognito every request is the coach holding a sub: "me" below.
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = season, isActive = true))
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        me = coachRepository.save(Coach(name = "Marta Lopes").apply { cognitoSub = "gallery-sub" })
        activity = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "Sub-11", season = season, price = BigDecimal("30.00"), location = "Pavilhão"),
        )
        teamA = team("Sub-11 A", staff = me)
        teamB = team("Sub-11 B", staff = coachRepository.save(Coach(name = "Rui Silva")))

        val signed = URI("https://s3.test/signed").toURL()
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any())).thenReturn(signed)
        whenever(storageService.generatePresignedTaggedUploadUrl(any(), any(), any(), any(), any())).thenReturn(signed)
        whenever(storageService.generatePresignedDownloadUrl(any(), any())).thenReturn(signed)
        whenever(storageService.readStart(any(), any())).thenAnswer { FileSamples.headOf(it.getArgument(0)) }
    }

    private fun team(name: String, staff: Coach): Team =
        teamRepository.saveAndFlush(Team(name = name, activity = activity).apply { coaches.add(staff) })

    private fun album(vararg teams: Team, title: String = "Torneio de Natal"): GalleryAlbum =
        albumRepository.saveAndFlush(
            GalleryAlbum(title = title, takenOn = LocalDate.of(2026, 12, 14), teams = teams.toMutableSet()),
        )

    private fun base(team: Team) = "/api/v1/coach/teams/${team.id}/gallery"

    private fun createAlbum(team: Team, teamIds: List<UUID>, auth: Any = coachJwt): ResultActionsDsl =
        mvc.post("${base(team)}/albums") {
            with(if (auth == adminJwt) adminJwt else coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"title":" Torneio ","takenOn":"2026-12-14","teamIds":[${teamIds.joinToString { "\"$it\"" }}]}"""
        }

    private fun upload(team: Team, albumId: UUID, body: String): ResultActionsDsl =
        mvc.post("${base(team)}/albums/$albumId/items") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private val photo = """{"kind":"PHOTO","fileName":"IMG_1.jpg","contentType":"image/jpeg","fileSize":900000,
        "thumbSize":40000,"width":2048,"height":1536}"""

    private fun uploadedItem(team: Team, albumId: UUID, body: String = photo): UUID {
        val response = upload(team, albumId, body).andExpect { status { isOk() } }.andReturn().response.contentAsString
        val itemId = Regex("\"itemId\":\"([^\"]+)\"").find(response)!!.groupValues[1]
        mvc.post("${base(team)}/albums/$albumId/items/$itemId/confirm") { with(coachJwt) }
            .andExpect { status { isOk() } }
        return UUID.fromString(itemId)
    }

    // ---- Staff access ----

    @Test
    fun `a coach of the team creates an album shared with a sibling team they head`() {
        activity.coach = me
        activityRepository.saveAndFlush(activity)

        createAlbum(teamA, listOf(teamA.id!!, teamB.id!!)).andExpect {
            status { isCreated() }
            jsonPath("$.title") { value("Torneio") }
            jsonPath("$.teams.length()") { value(2) }
            jsonPath("$.createdByName") { value("Marta Lopes") }
        }
        mvc.get("${base(teamB)}/albums") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
        }
    }

    @Test
    fun `a coach sees a sibling team's gallery, but neither changes it nor shares with it`() {
        createAlbum(teamA, listOf(teamA.id!!)).andExpect { status { isCreated() } }
        mvc.get("${base(teamB)}/albums") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("${base(teamA)}/albums") { with(coachJwt) }.andExpect {
            jsonPath("$[0].canManage") { value(true) }
        }
        createAlbum(teamB, listOf(teamB.id!!)).andExpect { status { isForbidden() } }
        createAlbum(teamA, listOf(teamA.id!!, teamB.id!!)).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an admin opens and changes any team's gallery`() {
        createAlbum(teamB, listOf(teamB.id!!), auth = adminJwt).andExpect { status { isCreated() } }
        mvc.get("${base(teamB)}/albums") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
        }
    }

    @Test
    fun `an album of another team answers 404 through this team`() {
        val theirs = album(teamB)
        mvc.get("${base(teamA)}/albums/${theirs.id}") { with(coachJwt) }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `editing keeps the teams the coach cannot reach`() {
        val shared = album(teamA, teamB)
        mvc.put("${base(teamA)}/albums/${shared.id}") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"title":"Natal","takenOn":"2026-12-15","teamIds":["${teamA.id}"]}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.title") { value("Natal") }
            jsonPath("$.teams.length()") { value(2) }
        }
    }

    // ---- Uploads ----

    @Test
    fun `a photo goes up tagged pending, shows once confirmed and becomes the cover`() {
        val album = album(teamA)
        upload(teamA, album.id!!, photo).andExpect {
            status { isOk() }
            jsonPath("$.media.headers.x-amz-tagging") { value("status=PENDING") }
            jsonPath("$.thumb.uploadUrl") { value("https://s3.test/signed") }
        }
        mvc.get("${base(teamA)}/albums/${album.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.items.length()") { value(0) }
        }

        uploadedItem(teamA, album.id!!)
        verify(storageService, atLeastOnce()).removeTags(any())
        val key = documentRepository.findAll().first().s3Key
        assertTrue(key.startsWith("galeria-media/${album.id}/"), key)

        mvc.get("${base(teamA)}/albums/${album.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.items.length()") { value(1) }
            jsonPath("$.items[0].mediaUrl") { value("https://s3.test/signed") }
            jsonPath("$.album.photoCount") { value(1) }
            jsonPath("$.album.coverUrl") { value("https://s3.test/signed") }
        }
    }

    @Test
    fun `photos must arrive as resized JPEGs and videos within five minutes`() {
        val album = album(teamA)
        upload(teamA, album.id!!, photo.replace("image/jpeg", "image/heic")).andExpect { status { isBadRequest() } }
        upload(teamA, album.id!!, photo.replace("900000", "9000000")).andExpect { status { isBadRequest() } }
        val video = """{"kind":"VIDEO","fileName":"IMG_2.MOV","contentType":"video/quicktime","fileSize":300000000,
            "thumbSize":40000,"durationSeconds":%d}"""
        upload(teamA, album.id!!, video.format(301)).andExpect { status { isBadRequest() } }
        upload(teamA, album.id!!, video.format(42)).andExpect {
            status { isOk() }
        }
        upload(teamA, album.id!!, video.format(42).replace("300000000", "600000000")).andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `deleting an album removes its items and files`() {
        val album = album(teamA)
        uploadedItem(teamA, album.id!!)

        mvc.delete("${base(teamA)}/albums/${album.id}") { with(coachJwt) }.andExpect { status { isNoContent() } }

        assertEquals(0, albumRepository.count())
        assertEquals(0, itemRepository.count())
        assertEquals(0, documentRepository.count())
        verify(storageService, atLeastOnce()).deleteObject(any())
    }

    @Test
    fun `only a photo of the album can be its cover`() {
        val album = album(teamA)
        val video = uploadedItem(
            teamA,
            album.id!!,
            """{"kind":"VIDEO","fileName":"v.mp4","contentType":"video/mp4","fileSize":1000,"thumbSize":100,
                "durationSeconds":10}""",
        )
        val picture = uploadedItem(teamA, album.id!!)
        val cover = { id: UUID ->
            mvc.put("${base(teamA)}/albums/${album.id}/cover") {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = """{"itemId":"$id"}"""
            }
        }
        cover(video).andExpect { status { isBadRequest() } }
        cover(picture).andExpect { status { isOk() } }
        mvc.get("${base(teamA)}/albums/${album.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.items[1].cover") { value(true) }
        }
    }

    // ---- Parents ----

    private fun parent(): Parent = parentRepository.saveAndFlush(
        Parent(name = "Ana Ferreira", email = "gallery-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun child(parent: Parent, name: String, team: Team, status: EnrollmentStatus = EnrollmentStatus.ACTIVE) {
        val athlete = athleteRepository.saveAndFlush(
            Athlete(name = name, birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = season, consentCancel = true, consentData = true),
        )
        enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = status),
        )
        val seated = teamRepository.findByIdWithDetails(team.id!!)!!
        seated.teamAthletes.add(TeamAthlete(TeamAthleteId(seated.id!!, athlete.id!!), seated, athlete))
        teamRepository.saveAndFlush(seated)
    }

    @Test
    fun `a parent sees the gallery of their child's team, new albums until they open it`() {
        val parent = parent()
        child(parent, "Tomás", teamA)
        val album = album(teamA)
        album(teamB, title = "Só da B")
        uploadedItem(teamA, album.id!!)
        val token = tokenService.issue(parent.email)

        mvc.get("/api/v1/parent/gallery") { header(HEADER, token) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].teamName") { value("Sub-11 A") }
            jsonPath("$[0].athleteNames[0]") { value("Tomás") }
            jsonPath("$[0].newCount") { value(1) }
            jsonPath("$[0].previewUrls[0]") { value("https://s3.test/signed") }
        }
        repeat(2) {
            mvc.get("/api/v1/parent/gallery/teams/${teamA.id}") { header(HEADER, token) }.andExpect {
                status { isOk() }
                jsonPath("$.albums[0].unseen") { value(true) }
                jsonPath("$.albums[0].photoCount") { value(1) }
            }
        }
        mvc.post("/api/v1/parent/gallery/teams/${teamA.id}/seen") { header(HEADER, token) }
            .andExpect { status { isNoContent() } }
        mvc.post("/api/v1/parent/gallery/teams/${teamB.id}/seen") { header(HEADER, token) }
            .andExpect { status { isNotFound() } }
        mvc.get("/api/v1/parent/gallery") { header(HEADER, token) }.andExpect {
            jsonPath("$[0].newCount") { value(0) }
        }
        mvc.get("/api/v1/parent/gallery/teams/${teamA.id}/albums/${album.id}") { header(HEADER, token) }.andExpect {
            status { isOk() }
            jsonPath("$.items.length()") { value(1) }
            jsonPath("$.album.canManage") { value(false) }
        }
    }

    @Test
    fun `a waitlisted child, a child off the roster or another team answers 404`() {
        val waiting = parent()
        child(waiting, "Inês", teamA, status = EnrollmentStatus.WAITLISTED)
        val waitingToken = tokenService.issue(waiting.email)
        mvc.get("/api/v1/parent/gallery") { header(HEADER, waitingToken) }.andExpect {
            jsonPath("$.length()") { value(0) }
        }
        mvc.get("/api/v1/parent/gallery/teams/${teamA.id}") { header(HEADER, waitingToken) }
            .andExpect { status { isNotFound() } }

        val parent = parent()
        child(parent, "Tomás", teamA)
        val token = tokenService.issue(parent.email)
        val theirs = album(teamB)
        mvc.get("/api/v1/parent/gallery/teams/${teamB.id}") { header(HEADER, token) }
            .andExpect { status { isNotFound() } }
        mvc.get("/api/v1/parent/gallery/teams/${teamA.id}/albums/${theirs.id}") { header(HEADER, token) }
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `deleting a team deletes the albums only it had`() {
        val own = album(teamB)
        val shared = album(teamA, teamB)
        mvc.delete("/api/v1/admin/teams/${teamB.id}") { with(adminJwt) }.andExpect { status { is2xxSuccessful() } }

        assertEquals(listOf(shared.id), albumRepository.findAll().map { it.id })
        assertTrue(albumRepository.findById(own.id!!).isEmpty)
        assertTrue(Instant.now().isAfter(shared.createdAt))
    }

    private companion object {
        const val HEADER = ParentVerificationTokenService.HEADER
    }
}
