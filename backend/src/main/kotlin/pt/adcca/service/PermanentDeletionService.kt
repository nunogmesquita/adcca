package pt.adcca.service

import jakarta.persistence.EntityManager
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteEventType
import pt.adcca.model.Parent
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.IdDocumentType
import pt.adcca.repository.AthleteEventRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.OtpChallengeRepository
import pt.adcca.repository.ParentRepository

/** What a permanent delete ended up doing to the record. */
enum class ErasureOutcome {
    /** Nothing referenced it: the row is gone. */
    HARD_DELETED,

    /** Enrollments, invoices or similar still need the row: it stays, stripped of personal data. */
    ANONYMIZED,
}

/**
 * Permanent delete of an archived athlete or parent. A record nothing else needs is removed; one that
 * enrollments, invoices, credits or purchases still point at is anonymized instead, since those are
 * the club's records (issued invoices keep their text, as tax documents must). Either way the
 * documents are deleted from storage, the change is irreversible, and the history keeps only that it
 * happened. Deleting a parent erases its athletes first.
 *
 * A database restored from a copy brings back whoever was erased after it was made, so each erasure is
 * also logged by id, to be repeated there (runbook in docs/production.md).
 */
@Service
class PermanentDeletionService(
    private val jdbc: JdbcTemplate,
    private val entityManager: EntityManager,
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val documentRepository: DocumentRepository,
    private val storageService: StorageService,
    private val otpChallengeRepository: OtpChallengeRepository,
    private val athleteEventRepository: AthleteEventRepository,
    private val athleteEventService: AthleteEventService,
    private val pendingPurchases: PendingPurchases,
    private val whatsNewReads: WhatsNewReadService,
    private val certificationFiles: CertificationFileService,
) {

    private val log = LoggerFactory.getLogger(PermanentDeletionService::class.java)

    @Transactional
    fun deleteAthlete(athleteId: UUID): ErasureOutcome {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        if (athlete.anonymizedAt != null) throw BadRequestException(Messages.ATHLETE_ERASED)
        if (athlete.deletedAt == null) throw BadRequestException(Messages.ATHLETE_DELETE_NOT_ARCHIVED)
        val pending = pendingPurchases.ofAthlete(athleteId)
        if (pending.isNotEmpty()) {
            throw ConflictException(Messages.ATHLETE_HAS_PENDING_PURCHASES.format(pending.joinToString()))
        }
        return erase(athlete)
    }

    @Transactional
    fun deleteParent(parentId: UUID): ErasureOutcome {
        val parent = parentRepository.findByIdIncludingDeleted(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }
        if (parent.anonymizedAt != null) throw BadRequestException(Messages.PARENT_ERASED)
        if (parent.deletedAt == null) throw BadRequestException(Messages.PARENT_DELETE_NOT_ARCHIVED)
        val pending = pendingPurchases.ofParent(parentId)
        if (pending.isNotEmpty()) {
            throw ConflictException(Messages.PARENT_HAS_PENDING_PURCHASES.format(pending.joinToString()))
        }
        val athletes = athleteRepository.findByParentId(parentId)
        val active = athletes.filter { it.deletedAt == null }
        if (active.isNotEmpty()) {
            throw ConflictException(Messages.PARENT_HAS_ACTIVE_ATHLETES.format(active.joinToString { it.name }))
        }
        athletes.filter { it.anonymizedAt == null }.forEach { erase(it) }

        runAfterCommit { log.info("PERSON_ERASED parent {}", parentId) }
        deleteDocuments(EntityType.PARENT, parentId)
        otpChallengeRepository.deleteByEmail(parent.email)
        jdbc.update("DELETE FROM parent_change_log WHERE parent_id = ?", parentId)
        whatsNewReads.forgetParent(parentId)
        // An erased person follows no child any more; the children stay with their main guardian.
        jdbc.update("DELETE FROM athlete_co_guardians WHERE parent_id = ?", parentId)
        jdbc.update("UPDATE enrollment_submissions SET snapshot = NULL WHERE parent_id = ?", parentId)
        scrubGuardianNames(parentId)
        return if (parentHasHistory(parentId)) {
            anonymize(parent)
            ErasureOutcome.ANONYMIZED
        } else {
            entityManager.flush()
            entityManager.detach(parent)
            jdbc.update("DELETE FROM parents WHERE id = ?", parentId)
            ErasureOutcome.HARD_DELETED
        }
    }

    private fun erase(athlete: Athlete): ErasureOutcome {
        val athleteId = athlete.id!!
        runAfterCommit { log.info("PERSON_ERASED athlete {}", athleteId) }
        deleteDocuments(EntityType.ATHLETE, athleteId)
        jdbc.queryForList("SELECT id FROM athlete_injuries WHERE athlete_id = ?", UUID::class.java, athleteId)
            .forEach { deleteDocuments(EntityType.INJURY, it!!) }
        certificationFiles.forgetAthlete(athleteId)
        jdbc.update("DELETE FROM coach_children WHERE athlete_id = ?", athleteId)
        jdbc.update("DELETE FROM athlete_co_guardians WHERE athlete_id = ?", athleteId)
        // The change log and the submissions hold the child's data, and words about them, as typed.
        jdbc.update("DELETE FROM parent_change_log WHERE athlete_id = ?", athleteId)
        jdbc.update(
            "UPDATE enrollment_submissions SET snapshot = NULL, observations = NULL WHERE athlete_id = ?",
            athleteId,
        )
        jdbc.update(
            "DELETE FROM duplicate_review WHERE new_athlete_id = ? OR matched_athlete_id = ?",
            athleteId,
            athleteId,
        )
        athleteEventRepository.findByAthleteIdOrderByCreatedAtDesc(athleteId).forEach { it.details = null }

        if (athleteHasHistory(athleteId)) {
            anonymize(athlete)
            athleteEventService.record(athleteId, AthleteEventType.ANONYMIZED)
            return ErasureOutcome.ANONYMIZED
        }
        entityManager.flush()
        entityManager.detach(athlete)
        // Teams, attendance, call-ups, physical data and sibling links cascade; game events go NULL.
        jdbc.update("DELETE FROM athletes WHERE id = ?", athleteId)
        athleteEventService.record(athleteId, AthleteEventType.HARD_DELETED)
        return ErasureOutcome.HARD_DELETED
    }

    private fun anonymize(athlete: Athlete) {
        val athleteId = athlete.id!!
        athlete.name = ERASED_ATHLETE_NAME
        // Keeps the birth year only (age-group statistics), not the date.
        athlete.birthDate = LocalDate.of(athlete.birthDate.year, 1, 1)
        athlete.schoolYear = null
        athlete.nif = null
        athlete.cc = null
        athlete.idDocumentType = IdDocumentType.CITIZEN_CARD
        athlete.ccValidity = null
        athlete.address = null
        athlete.zipCode = null
        athlete.city = null
        athlete.phone = null
        athlete.height = null
        athlete.weight = null
        athlete.feeOverrideNote = null
        athlete.notes = null
        athlete.imageConsent = null
        athlete.ccRenewalRequestedAt = null
        athlete.siblings.clear()
        athlete.anonymizedAt = Instant.now()
        athleteRepository.saveAndFlush(athlete)

        // Health data has no reason to outlive the athlete.
        HEALTH_TABLES.forEach { jdbc.update("DELETE FROM $it WHERE athlete_id = ?", athleteId) }
        // Trainings stay in the team's figures; what says why one was missed, or how the child felt, goes.
        jdbc.update(
            "UPDATE session_attendance SET note = NULL, absence_reason = NULL, sleep = NULL, fatigue = NULL, " +
                "stress = NULL, soreness = NULL WHERE athlete_id = ?",
            athleteId,
        )
        jdbc.update("DELETE FROM athlete_siblings WHERE sibling_id = ?", athleteId)
        eraseCampSignUps("athlete_id = ?", athleteId)
        eraseMoneyReasons("athlete_id", athleteId)
        // A suspension of one activity's fee names only the enrolment.
        jdbc.update(
            "UPDATE fee_suspensions SET reason = ? WHERE enrollment_id IN " +
                "(SELECT id FROM enrollments WHERE athlete_id = ?)",
            ERASED_REASON,
            athleteId,
        )
        jdbc.update("UPDATE enrollments SET fee_override_note = NULL WHERE athlete_id = ?", athleteId)
        // A copy of the name on purchases that were never invoiced; invoiced ones are records.
        jdbc.update(
            "UPDATE equipment_orders SET recipient_name = ? WHERE athlete_id = ? AND payment_status = 'NOT_INVOICED'",
            ERASED_ATHLETE_NAME,
            athleteId,
        )
    }

    private fun anonymize(parent: Parent) {
        val parentId = parent.id!!
        parent.name = ERASED_PARENT_NAME
        // The email is unique and required: a placeholder no one can receive or reuse.
        parent.email = "removido-$parentId@anonimizado.invalid"
        parent.phone = null
        parent.nif = null
        parent.cc = null
        parent.idDocumentType = IdDocumentType.CITIZEN_CARD
        parent.ccValidity = null
        parent.whatsAppConsent = false
        parent.anonymizedAt = Instant.now()
        parentRepository.saveAndFlush(parent)
        // Camp children who were never athletes only exist in their sign-ups.
        eraseCampSignUps("athlete_id IS NULL AND parent_id = ?", parentId)
        eraseMoneyReasons("parent_id", parentId)
        jdbc.update("UPDATE parent_credits SET reason = ? WHERE parent_id = ?", ERASED_REASON, parentId)
        jdbc.update(
            "UPDATE equipment_orders SET recipient_name = ? WHERE parent_id = ? AND athlete_id IS NULL " +
                "AND payment_status = 'NOT_INVOICED'",
            ERASED_PARENT_NAME,
            parentId,
        )
    }

    /**
     * What was typed to justify a suspension or a changed price can tell of health or of family trouble.
     * Amounts, dates and invoices are the club's records and stay.
     */
    private fun eraseMoneyReasons(column: String, id: UUID) {
        jdbc.update("UPDATE fee_suspensions SET reason = ? WHERE $column = ?", ERASED_REASON, id)
        jdbc.update("UPDATE equipment_orders SET override_reason = NULL WHERE $column = ?", id)
    }

    /**
     * The camp sign-ups [whose] picks with [id] hold a copy of the child's data. Of it only the birth year
     * stays, and the name on the ones already invoiced, which are records.
     */
    private fun eraseCampSignUps(whose: String, id: UUID) {
        CAMP_SIGN_UPS.forEach { (table, ownColumn) ->
            jdbc.update(
                "UPDATE $table SET observations = NULL, $ownColumn = NULL, " +
                    "child_birth_date = make_date(EXTRACT(YEAR FROM child_birth_date)::int, 1, 1), " +
                    "child_name = CASE WHEN status = 'INVOICED' THEN child_name ELSE ? END WHERE $whose",
                ERASED_ATHLETE_NAME,
                id,
            )
        }
    }

    /** Other athletes' guardian-change entries name this parent; keep the entry, drop the name. */
    private fun scrubGuardianNames(parentId: UUID) {
        listOf("from", "to").forEach { side ->
            jdbc.update(
                "UPDATE athlete_events SET details = jsonb_set(details, '{${side}ParentName}', to_jsonb(?::text)) " +
                    "WHERE details ->> '${side}ParentId' = ?",
                ERASED_PARENT_NAME,
                parentId.toString(),
            )
        }
    }

    private fun deleteDocuments(entityType: EntityType, entityId: UUID) {
        documentRepository.findByEntityTypeAndEntityId(entityType, entityId).forEach { document ->
            storageService.deleteObject(document.s3Key)
            documentRepository.delete(document)
        }
    }

    private fun athleteHasHistory(athleteId: UUID): Boolean =
        ATHLETE_HISTORY_TABLES.any { referenced(it, "athlete_id", athleteId) }

    private fun parentHasHistory(parentId: UUID): Boolean =
        PARENT_HISTORY_TABLES.any { referenced(it, "parent_id", parentId) }

    private fun referenced(table: String, column: String, id: UUID): Boolean =
        jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM $table WHERE $column = ?)", Boolean::class.java, id) == true

    companion object {
        const val ERASED_ATHLETE_NAME = "Atleta removido"
        const val ERASED_PARENT_NAME = "EE removido"

        /** Stands in for a typed reason where the column requires one. */
        const val ERASED_REASON = "Removido"

        /** Records an athlete leaves behind that keep the row (anonymized) instead of deleting it. */
        val ATHLETE_HISTORY_TABLES = listOf(
            "enrollment_submissions",
            "enrollments",
            "fee_suspensions",
            "ferias_desportivas_enrollments",
            "colonias_enrollments",
            "equipment_orders",
        )

        /** The same for a parent; athletes is first so an anonymized athlete keeps its parent row. */
        val PARENT_HISTORY_TABLES = listOf(
            "athletes",
            "enrollment_submissions",
            "invoices",
            "parent_credits",
            "fee_suspensions",
            "ferias_desportivas_enrollments",
            "colonias_enrollments",
            "equipment_orders",
        )

        /** The camps' sign-ups, each with the column about the child that only it has. */
        private val CAMP_SIGN_UPS = mapOf(
            "colonias_enrollments" to "school_year",
            "ferias_desportivas_enrollments" to "child_nif",
        )

        private val HEALTH_TABLES = listOf(
            "athlete_measurements",
            "athlete_emd",
            "athlete_modelo2",
            "assessment_values",
            "assessment_exemptions",
            "athlete_injuries",
            // Not health, but as personal: how the club rated the child's behaviour.
            "player_evaluations",
        )
    }
}
