package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.PeriodNote
import pt.adcca.model.TeamEvent
import pt.adcca.model.SkippedTraining
import pt.adcca.model.TeamSeason
import pt.adcca.model.enums.PeriodNoteKind
import pt.adcca.model.enums.TeamEventType

interface TeamSeasonRepository : JpaRepository<TeamSeason, UUID> {
    fun findByTeamId(teamId: UUID): TeamSeason?
}

interface TeamEventRepository : JpaRepository<TeamEvent, UUID> {

    fun findByTeamIdOrderByStartsAt(teamId: UUID): List<TeamEvent>

    fun findByTeamIdAndTypeOrderByStartsAt(teamId: UUID, type: TeamEventType): List<TeamEvent>

    fun findByTeamIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
        teamId: UUID,
        from: Instant,
        to: Instant,
    ): List<TeamEvent>

    fun findByTypeAndTeamIdInAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
        type: TeamEventType,
        teamIds: Collection<UUID>,
        from: Instant,
        to: Instant,
    ): List<TeamEvent>

    /**
     * The trainings of [teamIds] before [before] with no attendance saved, latest first. A team with
     * no athletes has nobody to mark, so its trainings are left out.
     */
    @Query(
        """
        SELECT e FROM TeamEvent e
        WHERE e.type = pt.adcca.model.enums.TeamEventType.TRAINING
          AND e.teamId IN :teamIds AND e.startsAt < :before
          AND NOT EXISTS (SELECT 1 FROM SessionAttendance s WHERE s.eventId = e.id)
          AND EXISTS (SELECT 1 FROM TeamAthlete ta WHERE ta.team.id = e.teamId)
        ORDER BY e.startsAt DESC
        """,
    )
    fun findTrainingsWithoutAttendance(teamIds: Collection<UUID>, before: Instant): List<TeamEvent>

    fun findBySeriesIdAndStartsAtGreaterThanEqualOrderByStartsAt(seriesId: UUID, from: Instant): List<TeamEvent>

    /**
     * The team's trainings after [now] that nobody touched: created from the schedule, never edited,
     * and with no plan, attendance, document or video.
     */
    @Query(
        value = """
            SELECT e.* FROM team_events e
            WHERE e.team_id = :teamId AND e.type = 'TRAINING' AND e.automatic AND e.starts_at > :now
              AND NOT EXISTS (SELECT 1 FROM ut_plans p WHERE p.event_id = e.id)
              AND NOT EXISTS (SELECT 1 FROM session_attendance s WHERE s.event_id = e.id)
              AND NOT EXISTS (SELECT 1 FROM function_docs d WHERE d.event_id = e.id)
              AND NOT EXISTS (SELECT 1 FROM media_links m WHERE m.event_id = e.id)
            ORDER BY e.starts_at
        """,
        nativeQuery = true,
    )
    fun findUntouchedTrainings(teamId: UUID, now: Instant): List<TeamEvent>
}

/** The event [id] of the team [teamId], or a 404, also when it is another team's. */
fun TeamEventRepository.requireOfTeam(teamId: UUID, id: UUID): TeamEvent =
    findById(id).orElse(null)?.takeIf { it.teamId == teamId } ?: throw NotFoundException(Messages.EVENT_NOT_FOUND)

interface SkippedTrainingRepository : JpaRepository<SkippedTraining, UUID> {
    fun findByTeamId(teamId: UUID): List<SkippedTraining>
    fun existsByTeamIdAndScheduledStart(teamId: UUID, scheduledStart: Instant): Boolean
}

interface PeriodNoteRepository : JpaRepository<PeriodNote, UUID> {
    fun findByTeamId(teamId: UUID): List<PeriodNote>
    fun findByTeamIdAndKindAndPeriodKey(teamId: UUID, kind: PeriodNoteKind, periodKey: String): PeriodNote?
}
