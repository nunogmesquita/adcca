package pt.adcca.service.familychanges

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FieldChange
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.ParentChangeKind
import pt.adcca.model.ParentChangeLog
import pt.adcca.repository.ParentChangeLogRepository
import pt.adcca.service.AthleteEventService

/**
 * Records who changed what in a family's data. A parent's own changes wait in the admin bell until an
 * admin marks them seen; the club's own edits are recorded already seen, for the family's history.
 */
@Service
class FamilyChangeLogService(private val repository: ParentChangeLogRepository) {

    /** Records the fields that differ between [before] and [after]; a save that changed nothing records nothing. */
    @Transactional(propagation = Propagation.MANDATORY)
    fun recordEdit(
        parentId: UUID,
        athleteId: UUID?,
        actor: ParentChangeActor,
        before: Map<String, String?>,
        after: Map<String, String?>,
        outOfAgeGroup: Boolean = false,
    ): ParentChangeLog? = record(
        parentId,
        athleteId,
        ParentChangeKind.EDIT,
        actor,
        FamilyFields.diff(before, after),
        outOfAgeGroup,
    )

    @Transactional(propagation = Propagation.MANDATORY)
    fun record(
        parentId: UUID,
        athleteId: UUID?,
        kind: ParentChangeKind,
        actor: ParentChangeActor,
        changes: List<FieldChange>,
        outOfAgeGroup: Boolean = false,
    ): ParentChangeLog? {
        if (changes.isEmpty()) return null
        val entry = ParentChangeLog(
            parentId = parentId,
            athleteId = athleteId,
            kind = kind,
            actor = actor,
            changes = changes,
            outOfAgeGroup = outOfAgeGroup,
        )
        if (actor == ParentChangeActor.ADMIN) {
            entry.seenAt = Instant.now()
            entry.seenBy = AthleteEventService.currentActor()
        }
        return repository.save(entry)
    }

    @Transactional(readOnly = true)
    fun ofFamily(parentId: UUID): List<ParentChangeLog> = repository.findByParentIdOrderByCreatedAtDesc(parentId)

    /** The parent's changes no admin has looked at yet, newest first. */
    @Transactional(readOnly = true)
    fun unseen(): List<ParentChangeLog> =
        repository.findByActorAndSeenAtIsNullOrderByCreatedAtDesc(ParentChangeActor.PARENT)

    @Transactional
    fun markSeen(id: UUID) {
        val entry = repository.findById(id).orElseThrow { NotFoundException(Messages.PARENT_CHANGE_NOT_FOUND) }
        if (entry.seenAt != null) return
        entry.seenAt = Instant.now()
        entry.seenBy = AthleteEventService.currentActor()
    }
}
