package pt.adcca.service

import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.SkippedTraining
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.TeamSeason
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.SeasonBlackoutRepository
import pt.adcca.repository.SkippedTrainingRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamSeasonRepository

/**
 * Every team's trainings, created from its schedule without anyone asking: when the team is, and
 * again when its days, times, place or start date change.
 *
 * Only trainings still to come and that nobody touched follow the schedule. One a coach edited,
 * planned or took attendance for stays as it is, one a coach deleted never comes back, and national
 * holidays and the team's own pauses get none.
 */
@Service
class AutomaticTrainingsService(
    private val teamRepository: TeamRepository,
    private val seasonRepository: TeamSeasonRepository,
    private val eventRepository: TeamEventRepository,
    private val skippedRepository: SkippedTrainingRepository,
    private val blackoutRepository: SeasonBlackoutRepository,
    private val clock: Clock,
) {

    /** After the activity's schedule, place or start date changed: all its teams follow. */
    @Transactional
    fun syncActivity(activityId: UUID) = teamRepository.findByActivityIdWithDetails(activityId).forEach { sync(it) }

    /** Makes the trainings still to come what the team's schedule says. Safe to run again. */
    @Transactional
    fun sync(team: Team) {
        val now = clock.instant()
        val teamId = team.id!!
        val period = periodOf(team, now)
        val today = LocalDate.ofInstant(now, CalendarRules.LISBON)
        if (period.trainingEnd.isBefore(today)) return

        val untouched = eventRepository.findUntouchedTrainings(teamId, now)
        val untouchedIds = untouched.map { it.id }.toSet()
        val kept = eventRepository.findByTeamIdOrderByStartsAt(teamId).filter { it.id !in untouchedIds }
        val taken = kept.mapNotNull { it.scheduledStart } +
            skippedRepository.findByTeamId(teamId).map { it.scheduledStart }
        val off = daysOff(team)
        val planned = CalendarRules.plannedTrainings(
            maxOf(period.trainingStart, today),
            period.trainingEnd,
            team.schedule ?: team.activity.schedule,
        ) { day -> off.any { !day.isBefore(it.first) && !day.isAfter(it.second) } }
            .filter { it.startsAt.isAfter(now) }
        val trainings = kept.filter { it.type == TeamEventType.TRAINING }
        val wanted = CalendarRules.withoutTaken(planned, taken)
            .filter { p -> trainings.none { it.startsAt.isBefore(p.endsAt) && p.startsAt.isBefore(it.endsAt) } }
            .associateBy { it.startsAt }

        val (same, gone) = untouched.partition { it.startsAt in wanted }
        same.forEach {
            it.endsAt = wanted.getValue(it.startsAt).endsAt
            it.location = team.activity.location
        }
        eventRepository.deleteAll(gone)
        val there = same.map { it.startsAt }.toSet()
        eventRepository.saveAll(
            wanted.values.filter { it.startsAt !in there }.map {
                TeamEvent(
                    teamId = teamId,
                    type = TeamEventType.TRAINING,
                    startsAt = it.startsAt,
                    endsAt = it.endsAt,
                    location = team.activity.location,
                    scheduledStart = it.startsAt,
                    automatic = true,
                )
            },
        )
    }

    /** Remembers the deleted [events] that came from the schedule, so they never come back. */
    @Transactional
    fun remember(events: Collection<TeamEvent>) = events.forEach { event ->
        val start = event.scheduledStart ?: return@forEach
        if (!skippedRepository.existsByTeamIdAndScheduledStart(event.teamId, start)) {
            skippedRepository.save(SkippedTraining(event.teamId, start))
        }
    }

    /** The team's training period, from the activity's start date as it is now. */
    private fun periodOf(team: Team, now: Instant): TeamSeason {
        val (start, end) = CalendarRules.trainingPeriodOf(team.activity.season, team.activity.startDate)
        val period = seasonRepository.findByTeamId(team.id!!) ?: seasonRepository.save(
            TeamSeason(team.id!!, start, end),
        )
        period.trainingStart = start
        if (period.generatedAt == null) period.generatedAt = now
        return period
    }

    /** National holidays and the days the team itself skips, as first and last day. */
    private fun daysOff(team: Team): List<Pair<LocalDate, LocalDate>> =
        SeasonHolidays.of(team.activity.season).map { it.startDate to it.endDate } +
            blackoutRepository.findByTeamIdOrderByStartDate(team.id!!).map { it.startDate to it.endDate }
}
