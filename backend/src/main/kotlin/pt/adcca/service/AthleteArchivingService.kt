package pt.adcca.service

import java.time.Clock
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteEventType
import pt.adcca.model.Parent
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.findActiveName
import pt.adcca.service.identity.DuplicateCheck
import pt.adcca.service.identity.DuplicateReviewService

/**
 * Archive/restore lifecycle of an athlete, the single path every flow goes through (admin archive,
 * parent removing the last activity, admin cancel, renewal, merge). The athlete is the source of
 * truth and its parent follows it:
 *
 * - archiving takes the athlete off its active-season teams, records why, and archives the parent
 *   once none of its athletes is left active;
 * - restoring brings the athlete (and an archived parent) back, without touching enrollments or
 *   teams: those stay as the log of what happened.
 *
 * Cancelling live enrollments is the caller's job (see [AthleteLifecycleService]); this service only
 * reconciles the athlete's own state.
 */
@Service
class AthleteArchivingService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val parentRepository: ParentRepository,
    private val seasonRepository: SeasonRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
    private val athleteEventService: AthleteEventService,
    private val duplicateCheck: DuplicateCheck,
    private val coGuardianRepository: pt.adcca.repository.AthleteCoGuardianRepository,
    private val duplicateReviewService: DuplicateReviewService,
    private val clock: Clock,
) {

    /** True when the athlete has at least one ACTIVE or WAITLISTED enrollment in [season]. */
    @Transactional(readOnly = true)
    fun hasLiveEnrollment(athleteId: UUID, season: String): Boolean =
        enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athleteId, season).isNotEmpty()

    /**
     * Archives the athlete if not already archived: records [reason], leaves the active season's teams,
     * closes duplicate reviews, logs the event and archives the parent if it has no active athlete left.
     * [actor] defaults to the signed-in admin, or "system".
     */
    @Transactional
    fun archive(athleteId: UUID, reason: ArchivedReason = ArchivedReason.NO_LIVE_ENROLLMENTS, actor: String? = null) {
        val athlete = athleteRepository.findById(athleteId).orElse(null) ?: return
        if (athlete.deletedAt != null) return

        athlete.deletedAt = clock.instant()
        athlete.archivedReason = reason
        athleteRepository.save(athlete)
        leaveActiveSeasonTeams(athleteId)
        duplicateReviewService.closeForAthlete(athleteId)
        athleteEventService.record(athleteId, AthleteEventType.ARCHIVED, reason = reason, actor = actor)
        archiveParentIfNoActiveAthletes(athlete)
    }

    /**
     * Restores the athlete (and its parent) if currently archived. Re-runs the duplicate check:
     * reviews are closed when an athlete is archived, so a returning duplicate must surface again.
     */
    @Transactional
    fun restore(athleteId: UUID, actor: String? = null) {
        val athlete = athleteRepository.findById(athleteId).orElse(null) ?: return
        // An erased athlete is terminal: nothing brings it back.
        if (athlete.deletedAt == null || athlete.anonymizedAt != null) return

        athlete.deletedAt = null
        athlete.archivedReason = null
        athleteRepository.save(athlete)
        restoreParent(athlete)
        coGuardianRepository.findByAthleteId(athleteId).forEach { syncParent(it.parent) }
        athleteEventService.record(athleteId, AthleteEventType.RESTORED, actor = actor)
        duplicateCheck.afterCommit(athleteId)
    }

    /**
     * Reconciles archive state against the athlete's current enrollments in [season]: archives when
     * no live enrollment remains, restores when at least one does. Call once after a batch of
     * add/remove operations. [archiveReason] is recorded if this archives the athlete.
     */
    @Transactional
    fun syncArchiveState(
        athleteId: UUID,
        season: String,
        archiveReason: ArchivedReason = ArchivedReason.NO_LIVE_ENROLLMENTS,
        actor: String? = null,
    ) {
        if (hasLiveEnrollment(athleteId, season)) {
            restore(athleteId, actor)
        } else {
            archive(athleteId, archiveReason, actor)
        }
    }

    /** Whether archiving [athlete] leaves their guardian with no active child, so archives them too. */
    @Transactional(readOnly = true)
    fun archivesParent(athlete: Athlete): Boolean {
        val parentId = athlete.parent.id!!
        val otherChild = athleteRepository.findByParentIdAndDeletedAtIsNull(parentId).any { it.id != athlete.id }
        return !otherChild && !coGuardianRepository.existsByParentIdAndAthleteDeletedAtIsNull(parentId)
    }

    /** Current rosters only: past seasons' teams keep the athlete as history. */
    private fun leaveActiveSeasonTeams(athleteId: UUID) {
        val season = seasonRepository.findActiveName() ?: return
        val seats = teamAthleteRepository.findByAthleteIdAndSeason(athleteId, season)
        seats.forEach { it.team.teamAthletes.remove(it) }
        teamAthleteRepository.deleteAll(seats)
    }

    /** The main guardian and every co-guardian follow the child: each is archived once nothing active is left. */
    private fun archiveParentIfNoActiveAthletes(athlete: Athlete) {
        syncParent(athlete.parent)
        coGuardianRepository.findByAthleteId(athlete.id!!).forEach { syncParent(it.parent) }
    }

    /**
     * Puts [parent] in line with its athletes after an athlete event: archived when none is active
     * (including when its last athlete moved to another guardian), restored when one is. A child they
     * only co-guard counts too, so a co-guardian is archived and restored with that child.
     */
    @Transactional
    fun syncParent(parent: Parent) {
        val hasActive = athleteRepository.existsByParentIdAndDeletedAtIsNull(parent.id!!) ||
            coGuardianRepository.existsByParentIdAndAthleteDeletedAtIsNull(parent.id!!)
        if (parent.deletedAt == null && !hasActive) {
            parent.deletedAt = clock.instant()
            parentRepository.save(parent)
        } else if (parent.deletedAt != null && parent.anonymizedAt == null && hasActive) {
            parent.deletedAt = null
            parentRepository.save(parent)
        }
    }

    private fun restoreParent(athlete: Athlete) {
        val parent = athlete.parent
        if (parent.deletedAt != null) {
            parent.deletedAt = null
            parentRepository.save(parent)
        }
    }
}
