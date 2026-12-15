package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.PeriodNote
import pt.adcca.model.TeamEvent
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

    fun findBySeriesIdAndStartsAtGreaterThanEqualOrderByStartsAt(seriesId: UUID, from: Instant): List<TeamEvent>

    fun existsByTeamIdAndTypeAndStartsAt(teamId: UUID, type: TeamEventType, startsAt: Instant): Boolean
}

interface PeriodNoteRepository : JpaRepository<PeriodNote, UUID> {
    fun findByTeamId(teamId: UUID): List<PeriodNote>
    fun findByTeamIdAndKindAndPeriodKey(teamId: UUID, kind: PeriodNoteKind, periodKey: String): PeriodNote?
}
