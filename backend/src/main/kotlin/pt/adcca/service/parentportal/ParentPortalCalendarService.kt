package pt.adcca.service.parentportal

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.BlackoutResponse
import pt.adcca.controller.dto.PortalBlackout
import pt.adcca.controller.dto.PortalCalendarAthlete
import pt.adcca.controller.dto.PortalCalendarEntry
import pt.adcca.controller.dto.PortalCalendarResponse
import pt.adcca.controller.dto.PortalGame
import pt.adcca.controller.dto.toResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.Team
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonBlackoutRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.service.CalendarRules
import pt.adcca.service.DocumentService
import pt.adcca.service.GameDetailsService
import pt.adcca.service.SeasonHolidays

/**
 * The family agenda: each child's trainings, games and meetings in the active season, for the
 * activities they are enrolled in now (a cancelled enrollment shows nothing, even with a team seat
 * left), minus holidays and the days a team does not train.
 *
 * A team whose coach planned its trainings shows those events. A team without planned trainings,
 * or an activity the child has no team in yet (Xadrez, for one), shows its weekly timetable
 * instead, so the agenda is never empty just because nobody generated the season. An activity
 * that trains in teams shows nothing until the child is put in one: its timetable is every team's
 * slots, not the child's. Coach notes on
 * events stay out.
 */
@Service
class ParentPortalCalendarService(
    private val portalService: ParentPortalService,
    private val enrollmentRepository: EnrollmentRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
    private val eventRepository: TeamEventRepository,
    private val blackoutRepository: SeasonBlackoutRepository,
    private val gameDetailsService: GameDetailsService,
    private val teamRepository: pt.adcca.repository.TeamRepository,
    private val documentService: DocumentService,
    private val competitionRepository: TeamCompetitionRepository,
) {

    @Transactional(readOnly = true)
    fun calendar(parent: Parent, from: LocalDate, to: LocalDate): PortalCalendarResponse {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS) {
            throw BadRequestException(Messages.CALENDAR_RANGE.format(MAX_RANGE_DAYS))
        }
        val season = portalService.activeSeason()
            ?: return PortalCalendarResponse(from, to, emptyList(), emptyList())
        val children = portalService.children(parent).filter { it.deletedAt == null }

        val entries = mutableListOf<Draft>()
        val blackouts = mutableListOf<Pair<BlackoutResponse, String>>()
        children.forEach { child ->
            val enrollments = enrollmentRepository.findActiveByAthleteIdAndSeason(child.id!!, season)
                .filter { it.status == EnrollmentStatus.ACTIVE }
            // A seat in a team only counts while the child's enrollment in its activity is active.
            val teams = teamAthleteRepository.findByAthleteIdAndSeason(child.id!!, season).map { it.team }
                .filter { team -> enrollments.any { it.activity.id == team.activity.id } }
            teams.forEach { team ->
                val off = SeasonHolidays.of(season) +
                    blackoutRepository.findByTeamIdOrderByStartDate(team.id!!).map { it.toResponse() }
                blackouts += off.map { it to team.activity.label() }
                val start = enrollments.firstOrNull { it.activity.id == team.activity.id }?.effectiveStartDate
                entries += teamEntries(team, child, maxOf(from, start ?: from), to, off)
            }
            val unplaced = enrollments.filter { e -> teams.none { it.activity.id == e.activity.id } }
            // An activity with teams lists every team's slots; the child has none of them until placed.
            val withTeams = teamRepository.findByActivityIdIn(unplaced.map { it.activity.id!! }.toSet())
                .map { it.activity.id }.toSet()
            unplaced.filter { it.activity.id !in withTeams }.forEach { enrollment ->
                val off = SeasonHolidays.of(season)
                blackouts += off.map { it to enrollment.activity.label() }
                val start = maxOf(from, enrollment.effectiveStartDate, enrollment.activity.startDate ?: from)
                entries += timetable(enrollment.activity, enrollment.activity.schedule, child, start, to, off)
            }
        }
        return PortalCalendarResponse(
            from = from,
            to = to,
            entries = merge(entries, documentService.getPhotoUrls(EntityType.ATHLETE, children.mapNotNull { it.id })),
            blackouts = blackouts
                .filter { (b, _) -> !b.startDate.isAfter(to) && !b.endDate.isBefore(from) }
                .groupBy { (b, _) -> Triple(b.name, b.startDate, b.endDate) }
                .map { (key, list) ->
                    PortalBlackout(
                        key.first,
                        key.second,
                        key.third,
                        list.map { it.second }.distinct(),
                    )
                }
                .sortedBy { it.startDate },
        )
    }

    private fun teamEntries(
        team: Team,
        child: Athlete,
        from: LocalDate,
        to: LocalDate,
        off: List<BlackoutResponse>,
    ): List<Draft> {
        if (from.isAfter(to)) return emptyList()
        val planned = eventRepository.findByTeamIdAndTypeOrderByStartsAt(team.id!!, TeamEventType.TRAINING).isNotEmpty()
        val events = eventRepository.findByTeamIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
            team.id!!,
            from.atStartOfDay(CalendarRules.LISBON).toInstant(),
            to.plusDays(1).atStartOfDay(CalendarRules.LISBON).toInstant(),
        ).filter { it.type !in COACH_ONLY && (planned || it.type != TeamEventType.TRAINING) }
        val games = gameDetailsService.responses(events.mapNotNull { it.id })
        // A game links to its own competition's results, else to the latest one that has a link.
        val entries = competitionRepository.findByTeamIdAndSeasonOrderByCreatedAtAsc(team.id!!, team.activity.season)
        val linkOf = entries.associate { it.id to it.resultsUrl }
        val latestLink = entries.lastOrNull { it.resultsUrl != null }?.resultsUrl
        val fromEvents = events.map { event ->
            val game = games[event.id]
            Draft(
                type = event.type,
                title = event.title?.takeIf { it.isNotBlank() } ?: defaultTitle(event.type, team.activity),
                startsAt = event.startsAt,
                endsAt = event.endsAt,
                location = game?.venue ?: event.location ?: team.activity.location,
                child = child,
                game = game?.let {
                    PortalGame(
                        it.opponent,
                        it.homeAway,
                        it.venue,
                        // The phase too: "Distrital · Fase de Campeão".
                        it.competition?.let { name -> listOfNotNull(name, it.serie).joinToString(" · ") },
                        (linkOf[it.competitionId] ?: latestLink).takeIf { _ -> it.official },
                    )
                },
            )
        }
        val fromTimetable = if (planned) {
            emptyList()
        } else {
            timetable(team.activity, team.schedule ?: team.activity.schedule, child, from, to, off)
        }
        return fromEvents + fromTimetable
    }

    private fun timetable(
        activity: Activity,
        schedule: List<pt.adcca.model.ScheduleSlot>,
        child: Athlete,
        from: LocalDate,
        to: LocalDate,
        off: List<BlackoutResponse>,
    ): List<Draft> {
        if (from.isAfter(to)) return emptyList()
        return CalendarRules.plannedTrainings(from, to, schedule) { day ->
            off.any { !day.isBefore(it.startDate) && !day.isAfter(it.endDate) }
        }.map {
            Draft(
                type = TeamEventType.TRAINING,
                title = defaultTitle(TeamEventType.TRAINING, activity),
                startsAt = it.startsAt,
                endsAt = it.endsAt,
                location = activity.location,
                child = child,
                game = null,
            )
        }
    }

    /** Siblings in the same session share one entry. */
    private fun merge(drafts: List<Draft>, photos: Map<UUID, String>): List<PortalCalendarEntry> =
        drafts.groupBy { Triple(it.title, it.startsAt, it.location) }
            .map { (_, same) ->
                val first = same.first()
                PortalCalendarEntry(
                    type = first.type,
                    title = first.title,
                    startsAt = first.startsAt,
                    endsAt = first.endsAt,
                    location = first.location,
                    athletes = same
                        .map { PortalCalendarAthlete(it.child.id!!, it.child.name, photos[it.child.id]) }
                        .distinctBy { it.id },
                    game = first.game,
                )
            }
            .sortedBy { it.startsAt }

    private fun defaultTitle(type: TeamEventType, activity: Activity): String = when (type) {
        TeamEventType.TRAINING -> "Treino ${activity.label()}"
        TeamEventType.GAME -> "Jogo ${activity.label()}"
        TeamEventType.TOURNAMENT -> "Torneio ${activity.label()}"
        TeamEventType.MEETING_PARENTS -> "Reunião de pais, ${activity.label()}"
        TeamEventType.MEETING_ATHLETES -> "Reunião de atletas, ${activity.label()}"
        TeamEventType.PHYSICAL_TEST -> "Avaliação física, ${activity.label()}"
        else -> activity.label()
    }

    private fun Activity.label() = "$sport $level"

    private data class Draft(
        val type: TeamEventType,
        val title: String,
        val startsAt: java.time.Instant,
        val endsAt: java.time.Instant,
        val location: String?,
        val child: Athlete,
        val game: PortalGame?,
    )

    private companion object {
        const val MAX_RANGE_DAYS = 62L

        /** Sessions only the staff attend. */
        val COACH_ONLY = setOf(TeamEventType.GAME_ANALYSIS)
    }
}
