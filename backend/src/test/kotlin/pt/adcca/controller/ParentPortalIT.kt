package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.Enrollment
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.TeamCompetition
import pt.adcca.model.GameDetails
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.TeamEventType
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.ParentVerificationTokenService

/** The parent portal reads only the signed-in family's rows, through the emailed-code token. */
class ParentPortalIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var tokenService: ParentVerificationTokenService
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var competitionRepository: pt.adcca.repository.TeamCompetitionRepository
    @Autowired private lateinit var gameRepository: pt.adcca.repository.GameDetailsRepository
    @Autowired private lateinit var attendanceRepository: SessionAttendanceRepository
    @Autowired private lateinit var documentRepository: pt.adcca.repository.DocumentRepository
    @Autowired private lateinit var feriasEditionRepository: pt.adcca.repository.FeriasDesportivasEditionRepository
    @Autowired private lateinit var coloniasEditionRepository: pt.adcca.repository.ColoniasEditionRepository

    private val season = "2026/2027"

    @BeforeEach
    fun activeSeason() {
        seasonRepository.saveAndFlush(Season(name = season, isActive = true))
    }

    @Test
    fun `a request without a token is refused with the session-expired code`() {
        mockMvc.get("/api/v1/parent/me").andExpect {
            status { isForbidden() }
            jsonPath("$.code") { value("PORTAL_SESSION_EXPIRED") }
        }
    }

    @Test
    fun `a verified email with no enrolment is told it is not a parent`() {
        mockMvc.get("/api/v1/parent/me") {
            header(HEADER, tokenService.issue("nobody-${System.nanoTime()}@test.com"))
        }.andExpect {
            status { isForbidden() }
            jsonPath("$.code") { value("NOT_A_PARENT") }
        }
    }

    @Test
    fun `me lists the children, marks those with nothing this season as renewable`() {
        val parent = parent()
        val enrolled = athlete(parent, "Tomás")
        athlete(parent, "Inês")
        enroll(parent, enrolled, activity())

        mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(parent.email)) }.andExpect {
            status { isOk() }
            jsonPath("$.activeSeason") { value(season) }
            jsonPath("$.children.length()") { value(2) }
            jsonPath("$.children[0].name") { value("Inês") }
            jsonPath("$.children[0].renewable") { value(true) }
            jsonPath("$.children[1].name") { value("Tomás") }
            jsonPath("$.children[1].renewable") { value(false) }
            jsonPath("$.children[1].activities[0].name") { value("Futsal Sub-11") }
        }
    }

    @Test
    fun `an archived parent still signs in, an anonymized one does not`() {
        val archived = parent().apply { deletedAt = Instant.now() }.let(parentRepository::saveAndFlush)
        mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(archived.email)) }.andExpect {
            status { isOk() }
            jsonPath("$.archived") { value(true) }
        }

        val email = "gone-${System.nanoTime()}@test.com"
        parentRepository.saveAndFlush(
            Parent(name = "X", email = email, relation = ParentRelation.PAI).apply { anonymizedAt = Instant.now() },
        )
        mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(email)) }.andExpect {
            status { isForbidden() }
        }
    }

    @Test
    fun `another family's child and invoice answer 404`() {
        val mine = parent()
        val other = parent()
        val theirChild = athlete(other, "Rui")
        val theirInvoice = invoice(other, "2026-10", InvoiceStatus.SENT)
        val token = tokenService.issue(mine.email)

        mockMvc.get("/api/v1/parent/athletes/${theirChild.id}") { header(HEADER, token) }
            .andExpect { status { isNotFound() } }
        mockMvc.get("/api/v1/parent/athletes/${theirChild.id}/attendance") { header(HEADER, token) }
            .andExpect { status { isNotFound() } }
        mockMvc.get("/api/v1/parent/invoices/${theirInvoice.id}") { header(HEADER, token) }
            .andExpect { status { isNotFound() } }
        mockMvc.get("/api/v1/parent/invoices/${theirInvoice.id}/receipt.pdf") { header(HEADER, token) }
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `invoices hide drafts and filter by season`() {
        val parent = parent()
        invoice(parent, "2026-11", InvoiceStatus.SENT)
        invoice(parent, "2026-12", InvoiceStatus.DRAFT)
        invoice(parent, "2026-07", InvoiceStatus.PAID)
        val token = tokenService.issue(parent.email)

        mockMvc.get("/api/v1/parent/invoices") { header(HEADER, token) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].referenceMonth") { value("2026-11") }
            jsonPath("$[0].season") { value("2026/2027") }
            jsonPath("$[1].season") { value("2025/2026") }
        }
        mockMvc.get("/api/v1/parent/invoices?season=2026/2027") { header(HEADER, token) }.andExpect {
            jsonPath("$.length()") { value(1) }
        }
    }

    @Test
    fun `an unpaid invoice shows its lines and has no receipt yet`() {
        val parent = parent()
        val invoice = invoice(parent, "2026-11", InvoiceStatus.SENT)
        val token = tokenService.issue(parent.email)

        mockMvc.get("/api/v1/parent/invoices/${invoice.id}") { header(HEADER, token) }.andExpect {
            status { isOk() }
            jsonPath("$.summary.netAmount") { value(30.0) }
            jsonPath("$.lineItems[0].description") { value("Futsal (Tomás)") }
            jsonPath("$.summary.hasReceipt") { value(false) }
        }
        mockMvc.get("/api/v1/parent/invoices/${invoice.id}/receipt.pdf") { header(HEADER, token) }
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the agenda expands the weekly timetable and skips national holidays`() {
        val parent = parent()
        val child = athlete(parent, "Tomás")
        // 1 December is Restauração da Independência, a Tuesday in 2026.
        val activity = activity(listOf(ScheduleSlot(Weekday.TUESDAY, "18:30", "19:45"), ScheduleSlot(Weekday.THURSDAY, "18:30", "19:45")))
        enroll(parent, child, activity, start = LocalDate.of(2026, 9, 1))

        mockMvc.get("/api/v1/parent/calendar?from=2026-11-30&to=2026-12-06") {
            header(HEADER, tokenService.issue(parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.entries.length()") { value(1) }
            jsonPath("$.entries[0].title") { value("Treino Futsal Sub-11") }
            jsonPath("$.entries[0].athletes[0].name") { value("Tomás") }
            jsonPath("$.blackouts[0].startDate") { value("2026-12-01") }
        }
    }

    @Test
    fun `the agenda carries each child's photo, and none for a child without one`() {
        val parent = parent()
        val withPhoto = athlete(parent, "Tomás")
        val without = athlete(parent, "Rita")
        val activity = activity(listOf(ScheduleSlot(Weekday.THURSDAY, "18:30", "19:45")))
        enroll(parent, withPhoto, activity, start = LocalDate.of(2026, 9, 1))
        enroll(parent, without, activity, start = LocalDate.of(2026, 9, 1))
        val photo = documentRepository.save(
            pt.adcca.model.Document(
                entityType = pt.adcca.model.enums.EntityType.ATHLETE,
                entityId = withPhoto.id!!,
                docType = pt.adcca.model.enums.DocumentType.PHOTO,
                fileName = "tomas.jpg",
                contentType = "image/jpeg",
                s3Key = "documents/ATHLETE/${withPhoto.id}/PHOTO/tomas.jpg",
                status = pt.adcca.model.enums.DocumentStatus.ACTIVE,
            ),
        )

        try {
            mockMvc.get("/api/v1/parent/calendar?from=2026-11-30&to=2026-12-06") {
                header(HEADER, tokenService.issue(parent.email))
            }.andExpect {
                status { isOk() }
                jsonPath("$.entries[0].athletes[?(@.name == 'Tomás')].photoUrl") {
                    value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.containsString("PHOTO/tomas.jpg")))
                }
                jsonPath("$.entries[0].athletes[?(@.name == 'Rita')].photoUrl") {
                    value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.nullValue()))
                }
            }
            mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(parent.email)) }.andExpect {
                jsonPath("$.children[?(@.name == 'Tomás')].photoUrl") {
                    value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.containsString("PHOTO/tomas.jpg")))
                }
                jsonPath("$.children[?(@.name == 'Rita')].photoUrl") {
                    value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.nullValue()))
                }
            }
            mockMvc.get("/api/v1/parent/athletes/${withPhoto.id}") { header(HEADER, tokenService.issue(parent.email)) }
                .andExpect { jsonPath("$.photoUrl") { value(org.hamcrest.Matchers.containsString("PHOTO/tomas.jpg")) } }
        } finally {
            documentRepository.delete(photo)
        }
    }

    @Test
    fun `a child's page lists the brothers and sisters the guardian follows, never another family's`() {
        val parent = parent()
        val tomas = athlete(parent, "Tomás")
        val rita = athlete(parent, "Rita")
        val otherFamilyChild = athlete(parent(), "Outro")
        tomas.siblings.add(otherFamilyChild)
        athleteRepository.saveAndFlush(tomas)
        enroll(parent, tomas, activity())
        val token = tokenService.issue(parent.email)

        mockMvc.get("/api/v1/parent/athletes/${tomas.id}") { header(HEADER, token) }.andExpect {
            status { isOk() }
            jsonPath("$.siblings.length()") { value(1) }
            jsonPath("$.siblings[0].id") { value(rita.id.toString()) }
            jsonPath("$.siblings[0].name") { value("Rita") }
        }
    }

    @Test
    fun `a parent sees the photo handed in, and another family cannot remove it`() {
        val parent = parent()
        val child = athlete(parent, "Tomás")
        enroll(parent, child, activity())
        val photo = documentRepository.save(
            pt.adcca.model.Document(
                entityType = pt.adcca.model.enums.EntityType.ATHLETE,
                entityId = child.id!!,
                docType = pt.adcca.model.enums.DocumentType.PHOTO,
                fileName = "tomas.jpg",
                contentType = "image/jpeg",
                s3Key = "documents/ATHLETE/${child.id}/PHOTO/tomas.jpg",
                status = pt.adcca.model.enums.DocumentStatus.ACTIVE,
            ),
        )
        val token = tokenService.issue(parent.email)

        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, token) }.andExpect {
            jsonPath("$.documents[0].docType") { value("PHOTO") }
            jsonPath("$.documents[0].downloadUrl") { value(org.hamcrest.Matchers.containsString("PHOTO/tomas.jpg")) }
            jsonPath("$.documents[0].fileName") { value("tomas.jpg") }
            jsonPath("$.documents[0].contentType") { value("image/jpeg") }
        }

        val other = parent()
        mockMvc.delete("/api/v1/parent/athletes/${child.id}/documents/${photo.id}") {
            header(HEADER, tokenService.issue(other.email))
        }.andExpect { status { isNotFound() } }
        // Still there: another family's attempt changed nothing.
        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, token) }
            .andExpect { jsonPath("$.documents.length()") { value(1) } }
        documentRepository.delete(photo)
    }

    @Test
    fun `the camps are offered only for an open edition the children are of age for`() {
        val parent = parent()
        val child = athlete(parent, "Tomás") // born 2016-03-03: 10 in December 2026
        val ferias = feriasEditionRepository.saveAndFlush(
            FeriasDesportivasEdition(
                name = "Férias Natal IT",
                type = FeriasDesportivasType.CHRISTMAS,
                startDate = LocalDate.of(2026, 12, 21),
                endDate = LocalDate.of(2026, 12, 31),
                season = season,
                isOpen = true,
            ),
        )
        val colonias = coloniasEditionRepository.saveAndFlush(
            ColoniasEdition(
                name = "Colónias IT",
                startDate = LocalDate.of(2027, 7, 5),
                endDate = LocalDate.of(2027, 7, 9),
                season = season,
                price = BigDecimal("130.00"),
                isOpen = true,
            ),
        )
        try {
            // Of age for the Férias; no school year on record, so not for the Colónias.
            campOptions(parent).andExpect {
                jsonPath("$.feriasDesportivas") { value(true) }
                jsonPath("$.colonias") { value(false) }
                jsonPath("$.hasBookings") { value(false) }
            }

            athleteRepository.saveAndFlush(child.also { it.schoolYear = "ANO_3" })
            campOptions(parent).andExpect { jsonPath("$.colonias") { value(true) } }

            // Too old for the Férias.
            val teenager = parent()
            athleteRepository.saveAndFlush(
                Athlete(name = "Rui", birthDate = LocalDate.of(2006, 5, 5), gender = Gender.M, parent = teenager),
            )
            campOptions(teenager).andExpect {
                jsonPath("$.feriasDesportivas") { value(false) }
                jsonPath("$.colonias") { value(false) }
            }
        } finally {
            feriasEditionRepository.delete(ferias)
            coloniasEditionRepository.delete(colonias)
        }
    }

    private fun campOptions(parent: Parent) =
        mockMvc.get("/api/v1/parent/camps/options") { header(HEADER, tokenService.issue(parent.email)) }
            .andExpect { status { isOk() } }

    @Test
    fun `the exame medico is asked only for a child in futsal or voleibol`() {
        val parent = parent()
        val futsal = athlete(parent, "Tomás")
        val chess = athlete(parent, "Inês")
        enroll(parent, futsal, activity())
        enroll(
            parent,
            chess,
            activityRepository.saveAndFlush(
                Activity(sport = "Xadrez", level = "Iniciação", season = season, price = BigDecimal("20.00"), location = "Sala"),
            ),
        )

        mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(parent.email)) }.andExpect {
            status { isOk() }
            jsonPath("$.alerts[?(@.athleteName == 'Tomás' && @.kind == 'EMD_MISSING')].kind") { isNotEmpty() }
            jsonPath("$.alerts[?(@.athleteName == 'Inês' && @.kind == 'EMD_MISSING')]") { isEmpty() }
        }
        mockMvc.get("/api/v1/parent/athletes/${futsal.id}") { header(HEADER, tokenService.issue(parent.email)) }
            .andExpect { jsonPath("$.emd.applies") { value(true) } }
        mockMvc.get("/api/v1/parent/athletes/${chess.id}") { header(HEADER, tokenService.issue(parent.email)) }
            .andExpect { jsonPath("$.emd.applies") { value(false) } }
    }

    @Test
    fun `the agenda gives an official game its competition and results link, and a friendly neither`() {
        val parent = parent()
        val child = athlete(parent, "Tomás")
        val activity = activity()
        enroll(parent, child, activity)
        val team = teamRepository.saveAndFlush(Team(name = "Sub-11 A", activity = activity))
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, child.id!!), team, child))
        teamRepository.saveAndFlush(team)
        competitionRepository.saveAndFlush(
            TeamCompetition(
                team = team,
                season = season,
                competitionName = "Campeonato Distrital",
                resultsUrl = "https://resultados.fpf.pt/distrital",
            ),
        )
        fun game(startsAt: String, opponent: String, official: Boolean) {
            val event = eventRepository.saveAndFlush(
                TeamEvent(
                    teamId = team.id!!,
                    type = TeamEventType.GAME,
                    startsAt = Instant.parse(startsAt),
                    endsAt = Instant.parse(startsAt).plusSeconds(5400),
                ),
            )
            gameRepository.saveAndFlush(
                GameDetails(event.id!!, HomeAway.HOME, opponent).apply {
                    this.official = official
                    this.competition = if (official) "Campeonato Distrital" else null
                },
            )
        }
        game("2026-12-02T10:00:00Z", "GD Vilar", official = true)
        game("2026-12-03T10:00:00Z", "Braga", official = false)

        mockMvc.get("/api/v1/parent/calendar?from=2026-11-30&to=2026-12-06") {
            header(HEADER, tokenService.issue(parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.entries[?(@.game.opponent == 'GD Vilar')].game.competition") {
                value(org.hamcrest.Matchers.hasItem("Campeonato Distrital"))
            }
            jsonPath("$.entries[?(@.game.opponent == 'GD Vilar')].game.resultsUrl") {
                value(org.hamcrest.Matchers.hasItem("https://resultados.fpf.pt/distrital"))
            }
            jsonPath("$.entries[?(@.game.opponent == 'Braga')].game.competition") {
                value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.nullValue()))
            }
            jsonPath("$.entries[?(@.game.opponent == 'Braga')].game.resultsUrl") {
                value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.nullValue()))
            }
        }
    }

    @Test
    fun `attendance reports an injured session as excused and keeps notes out`() {
        val parent = parent()
        val child = athlete(parent, "Tomás")
        val activity = activity()
        enroll(parent, child, activity)
        val team = teamRepository.saveAndFlush(Team(name = "Sub-11 A", activity = activity))
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, child.id!!), team, child, jerseyNumber = 7))
        teamRepository.saveAndFlush(team)
        val event = eventRepository.saveAndFlush(
            TeamEvent(
                teamId = team.id!!,
                type = TeamEventType.TRAINING,
                startsAt = Instant.parse("2026-10-06T17:30:00Z"),
                endsAt = Instant.parse("2026-10-06T18:45:00Z"),
            ),
        )
        attendanceRepository.saveAndFlush(
            SessionAttendance(eventId = event.id!!, athleteId = child.id, status = AttendanceStatus.INJURED, note = "joelho"),
        )

        mockMvc.get("/api/v1/parent/athletes/${child.id}/attendance") {
            header(HEADER, tokenService.issue(parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.months[0].month") { value("2026-10") }
            jsonPath("$.months[0].excused") { value(1) }
            jsonPath("$.sessions[0].status") { value("EXCUSED") }
            jsonPath("$.sessions[0].note") { doesNotExist() }
        }
    }

    @Test
    fun `a child's activity shows the team's own training days`() {
        val parent = parent()
        val child = athlete(parent, "Tomás")
        val activity = activity(
            listOf(ScheduleSlot(Weekday.MONDAY, "17:15", "18:15"), ScheduleSlot(Weekday.FRIDAY, "19:15", "20:15")),
        )
        enroll(parent, child, activity)
        val team = teamRepository.saveAndFlush(
            Team(name = "Sub-11 A", activity = activity, schedule = listOf(ScheduleSlot(Weekday.FRIDAY, "19:15", "20:15"))),
        )
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, child.id!!), team, child))
        teamRepository.saveAndFlush(team)

        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, tokenService.issue(parent.email)) }
            .andExpect {
                status { isOk() }
                jsonPath("$.enrollments[0].schedule.length()") { value(1) }
                jsonPath("$.enrollments[0].schedule[0].weekday") { value("FRIDAY") }
                jsonPath("$.teams[0].name") { value("Sub-11 A") }
            }
    }

    @Test
    fun `a child not yet in one of the activity's teams shows no timetable and no agenda trainings`() {
        val parent = parent()
        val child = athlete(parent, "Sem Equipa")
        val activity = activity(
            listOf(ScheduleSlot(Weekday.MONDAY, "18:15", "19:15"), ScheduleSlot(Weekday.MONDAY, "19:15", "20:15")),
        )
        enroll(parent, child, activity, start = LocalDate.of(2026, 9, 1))
        teamRepository.saveAndFlush(
            Team(name = "A", activity = activity, schedule = listOf(ScheduleSlot(Weekday.MONDAY, "18:15", "19:15"))),
        )
        teamRepository.saveAndFlush(
            Team(name = "B", activity = activity, schedule = listOf(ScheduleSlot(Weekday.MONDAY, "19:15", "20:15"))),
        )

        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, tokenService.issue(parent.email)) }
            .andExpect {
                status { isOk() }
                jsonPath("$.enrollments[0].teamPending") { value(true) }
                jsonPath("$.enrollments[0].schedule.length()") { value(0) }
            }
        mockMvc.get("/api/v1/parent/calendar?from=2026-11-30&to=2026-12-06") {
            header(HEADER, tokenService.issue(parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.entries.length()") { value(0) }
        }
    }

    @Test
    fun `the agenda leaves out an activity whose enrollment was cancelled, even with a team seat left`() {
        val parent = parent()
        val child = athlete(parent, "Saiu")
        val activity = activity(listOf(ScheduleSlot(Weekday.TUESDAY, "18:30", "19:45")))
        enroll(parent, child, activity, start = LocalDate.of(2026, 9, 1))
        val team = teamRepository.saveAndFlush(Team(name = "Sub-11 A", activity = activity))
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, child.id!!), team, child))
        teamRepository.saveAndFlush(team)
        val enrollment = enrollmentRepository.findByAthleteId(child.id!!).single()
        enrollment.status = EnrollmentStatus.CANCELLED
        enrollmentRepository.saveAndFlush(enrollment)

        mockMvc.get("/api/v1/parent/calendar?from=2026-11-30&to=2026-12-06") {
            header(HEADER, tokenService.issue(parent.email))
        }.andExpect {
            status { isOk() }
            jsonPath("$.entries.length()") { value(0) }
        }
    }

    @Test
    fun `a child's monthly fee is what is billed, with an override, not the list price`() {
        val parent = parent()
        val child = athlete(parent, "Com Desconto")
        enroll(parent, child, activity())
        val enrollment = enrollmentRepository.findByAthleteId(child.id!!).single()
        enrollment.feeOverrideAmount = BigDecimal("21.50")
        enrollmentRepository.saveAndFlush(enrollment)

        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, tokenService.issue(parent.email)) }
            .andExpect {
                status { isOk() }
                jsonPath("$.enrollments[0].monthlyFee") { value(21.5) }
                jsonPath("$.monthlyTotal") { value(21.5) }
            }
    }

    @Test
    fun `refresh swaps a valid token for a new one`() {
        val parent = parent()
        mockMvc.post("/api/v1/parent/session/refresh") { header(HEADER, tokenService.issue(parent.email)) }
            .andExpect {
                status { isOk() }
                jsonPath("$.token") { isNotEmpty() }
                jsonPath("$.expiresInMinutes") { value(60) }
            }
        mockMvc.post("/api/v1/parent/session/refresh") { header(HEADER, "not-a-token") }
            .andExpect { status { isForbidden() } }
    }

    private fun parent(): Parent = parentRepository.saveAndFlush(
        Parent(name = "Ana Ferreira", email = "portal-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun athlete(parent: Parent, name: String): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = name, birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent),
    )

    private fun activity(schedule: List<ScheduleSlot> = emptyList()): Activity = activityRepository.saveAndFlush(
        Activity(
            sport = "Futsal",
            level = "Sub-11",
            season = season,
            price = BigDecimal("30.00"),
            location = "Pavilhão Caldinhas",
            schedule = schedule,
        ),
    )

    private fun enroll(parent: Parent, athlete: Athlete, activity: Activity, start: LocalDate = LocalDate.of(2026, 9, 15)) {
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = season, consentCancel = true, consentData = true),
        )
        enrollmentRepository.saveAndFlush(
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                effectiveStartDate = start,
                status = EnrollmentStatus.ACTIVE,
            ),
        )
    }

    private fun invoice(parent: Parent, month: String, status: InvoiceStatus): Invoice {
        val invoice = Invoice(
            parent = parent,
            referenceMonth = month,
            grossAmount = BigDecimal("30.00"),
            netAmount = BigDecimal("30.00"),
            status = status,
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                description = "Futsal (Tomás)",
                amount = BigDecimal("30.00"),
                type = LineItemType.MONTHLY_FEE,
            ),
        )
        return invoiceRepository.saveAndFlush(invoice)
    }

    private companion object {
        const val HEADER = ParentVerificationTokenService.HEADER
    }
}
