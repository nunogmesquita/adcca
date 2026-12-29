package pt.adcca.controller

import java.time.LocalDate
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.TeamTestSupport
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.TeamSeasonRepository

/** A game's call-up over HTTP, as a coach of the team. */
class CallUpIT : TeamTestSupport() {

    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository
    @Autowired private lateinit var teamSeasonRepository: TeamSeasonRepository

    private lateinit var team: Team
    private lateinit var foreign: Team
    private lateinit var ana: Athlete
    private lateinit var rui: Athlete
    private lateinit var visitor: Athlete
    private lateinit var game: TeamEvent
    private lateinit var training: TeamEvent

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        val me = coachRepository.save(Coach(name = "Call Me").apply { cognitoSub = "call-up-sub" })
        val activity = activity("INICIADOS")
        ana = enrol("Ana", activity)
        rui = enrol("Rui", activity)
        visitor = enrol("Visitante", activity("INFANTIS"))
        team = teamOf("Iniciados A", activity, me, ana, rui, numbered = true)
        foreign = teamOf("Juvenis", activity("JUVENIS"), coachRepository.save(Coach(name = "Call Other")))
        training = event(team, TeamEventType.TRAINING, "2026-10-13T17:00:00Z", "2026-10-13T18:30:00Z")
        game = event(team, TeamEventType.GAME, "2026-10-17T09:00:00Z", "2026-10-17T10:30:00Z")
    }

    @Test
    fun `an unsaved call-up lists the squad as not called, with the usual maximum of 14`() {
        mvc.get(url(game)) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.version") { doesNotExist() }
            jsonPath("$.maxPlayers") { value(14) }
            jsonPath("$.players.length()") { value(2) }
            jsonPath("$.players[0].name") { value("Ana") }
            jsonPath("$.players[0].called") { value(false) }
        }
    }

    @Test
    fun `saving calls up players and keeps the meeting details`() {
        save(
            game,
            """{"maxPlayers":12,"meetingTime":"2026-10-17T08:00:00Z","meetingPlace":"Pavilhão","kit":"Camisola vermelha",
               "notes":"Levar água","players":[{"athleteId":"${ana.id}"},{"athleteId":"${rui.id}"}]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.version") { value(0) }
            jsonPath("$.maxPlayers") { value(12) }
            jsonPath("$.meetingPlace") { value("Pavilhão") }
            jsonPath("$.kit") { value("Camisola vermelha") }
            jsonPath("$.players[?(@.called==true)].name") { value(org.hamcrest.Matchers.containsInAnyOrder("Ana", "Rui")) }
        }
    }

    @Test
    fun `an injured athlete, squad or guest, can be called up and stays flagged`() {
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = rui.id!!, startedOn = LocalDate.now()))
        mvc.get(url(game)) { with(coachJwt) }.andExpect { jsonPath("$.players[?(@.name=='Rui')].injured") { value(true) } }
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = visitor.id!!, startedOn = LocalDate.now()))
        save(game, """{"players":[{"athleteId":"${rui.id}"},{"athleteId":"${visitor.id}","guest":true}]}""").andExpect {
            status { isOk() }
            jsonPath("$.players[?(@.called==true && @.injured==true)].name") {
                value(org.hamcrest.Matchers.containsInAnyOrder("Rui", "Visitante"))
            }
        }
    }

    @Test
    fun `a guest from another team can be called up, a stranger to the squad cannot without being a guest`() {
        save(game, """{"players":[{"athleteId":"${visitor.id}"}]}""").andExpect { status { isBadRequest() } }
        save(game, """{"players":[{"athleteId":"${ana.id}"},{"athleteId":"${visitor.id}","guest":true}]}""").andExpect {
            status { isOk() }
            jsonPath("$.players[?(@.guest==true)].name") { value("Visitante") }
        }
    }

    @Test
    fun `going over the maximum is allowed, only the range of the maximum itself is checked`() {
        save(game, """{"maxPlayers":1,"players":[{"athleteId":"${ana.id}"},{"athleteId":"${rui.id}"}]}""")
            .andExpect { status { isOk() } }
        save(game, """{"maxPlayers":0,"players":[]}""").andExpect { status { isBadRequest() } }
        save(game, """{"maxPlayers":31,"players":[]}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the WhatsApp group is the team's own, else its activity's`() {
        mvc.get(url(game)) { with(coachJwt) }.andExpect { jsonPath("$.whatsappGroupLink") { value(null) } }
        val activity = activityRepository.findById(team.activity.id!!).orElseThrow()
        activity.whatsappGroupLink = "https://chat.whatsapp.com/activity"
        activityRepository.saveAndFlush(activity)
        mvc.get(url(game)) { with(coachJwt) }
            .andExpect { jsonPath("$.whatsappGroupLink") { value("https://chat.whatsapp.com/activity") } }
        team.whatsappGroupLink = "https://chat.whatsapp.com/team"
        teamRepository.saveAndFlush(team)
        mvc.get(url(game)) { with(coachJwt) }
            .andExpect { jsonPath("$.whatsappGroupLink") { value("https://chat.whatsapp.com/team") } }
    }

    @Test
    fun `a coach who only reads the team does not get its WhatsApp group`() {
        foreign.whatsappGroupLink = "https://chat.whatsapp.com/foreign"
        teamRepository.saveAndFlush(foreign)
        val theirs = event(foreign, TeamEventType.GAME, "2026-10-21T09:00:00Z", "2026-10-21T10:30:00Z")
        mvc.get("/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${theirs.id}/call-up") { with(coachJwt) }
            .andExpect {
                status { isOk() }
                jsonPath("$.whatsappGroupLink") { value(null) }
            }
    }

    @Test
    fun `duplicates are refused`() {
        save(game, """{"players":[{"athleteId":"${ana.id}"},{"athleteId":"${ana.id}"}]}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a stale save is refused naming who changed it`() {
        save(game, """{"players":[]}""").andExpect { status { isOk() } }
        save(game, """{"players":[]}""").andExpect {
            status { isConflict() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Call Me")) }
        }
        save(game, """{"version":0,"players":[]}""").andExpect { status { isOk() } }
    }

    @Test
    fun `only games have a call-up, and only for the team's own events`() {
        mvc.get(url(training)) { with(coachJwt) }.andExpect { status { isBadRequest() } }
        // Another coach's team is read, but this game is not one of its games.
        mvc.get("/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${game.id}/call-up") { with(coachJwt) }
            .andExpect { status { isNotFound() } }
        val theirs = event(foreign, TeamEventType.GAME, "2026-10-21T09:00:00Z", "2026-10-21T10:30:00Z")
        val theirUrl = "/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${theirs.id}/call-up"
        mvc.get(theirUrl) { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.put(theirUrl) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"players":[]}"""
        }.andExpect { status { isForbidden() } }
    }

    private fun url(of: TeamEvent) = "/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${of.id}/call-up"

    private fun save(of: TeamEvent, body: String): ResultActionsDsl = mvc.put(url(of)) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }
}
