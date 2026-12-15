package pt.adcca.service.identity

import java.time.Instant
import java.util.UUID
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.MergeAthleteView
import pt.adcca.controller.dto.MergeAthletesRequest
import pt.adcca.controller.dto.MergeChoice
import pt.adcca.controller.dto.MergeParentView
import pt.adcca.controller.dto.MergePreviewResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateReview
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.DuplicateReviewRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.AthleteArchivingService
import pt.adcca.service.DocumentService

/**
 * Merges the two athletes of a suspected-duplicate pair into one, in a single transaction: the
 * admin picks the record to keep, the value of each conflicting field and the parent; everything
 * that pointed at the other record is moved onto the kept one and the other is deleted.
 *
 * Where both records already hold the same slot (the same team, the same session, the same
 * document type), the kept record's row stays and the other's goes with the deleted athlete.
 */
@Service
@Suppress("LongParameterList")
class AthleteMergeService(
    private val athleteRepository: AthleteRepository,
    private val duplicateReviewRepository: DuplicateReviewRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val documentRepository: DocumentRepository,
    private val documentService: DocumentService,
    private val seasonRepository: SeasonRepository,
    private val athleteArchivingService: AthleteArchivingService,
    private val jdbc: JdbcTemplate,
) {

    @Transactional(readOnly = true)
    fun preview(reviewId: UUID): MergePreviewResponse {
        val review = findReview(reviewId)
        val first = findAthlete(review.newAthleteId)
        val second = findAthlete(review.matchedAthleteId)
        return MergePreviewResponse(
            first = first.toView(),
            second = second.toView(),
            conflicts = FIELDS.filter { it.conflicts(first, second) }.map { it.key },
        )
    }

    @Transactional
    fun merge(reviewId: UUID, request: MergeAthletesRequest) {
        val review = findReview(reviewId)
        val pair = listOf(review.newAthleteId, review.matchedAthleteId)
        if (request.keepAthleteId !in pair) throw BadRequestException(Messages.MERGE_KEEP_NOT_OF_PAIR)
        val keep = findAthlete(request.keepAthleteId)
        val other = findAthlete(pair.first { it != keep.id })
        if (request.parentId !in listOf(keep.parent.id, other.parent.id)) {
            throw BadRequestException(Messages.MERGE_PARENT_NOT_OF_PAIR)
        }
        refuseSharedActivity(keep, other)

        applyFields(keep, other, request.fieldChoices)
        keep.parent = if (request.parentId == keep.parent.id) keep.parent else other.parent
        athleteRepository.saveAndFlush(keep)

        val keepId = keep.id!!
        val otherId = other.id!!
        dropClashingDocuments(keepId, otherId)
        repoint(keepId, otherId)
        closeReviews(otherId)
        jdbc.update("DELETE FROM athletes WHERE id = ?", otherId)
        seasonRepository.findByIsActiveTrue().ifPresent { athleteArchivingService.syncArchiveState(keepId, it.name) }
    }

    private fun findReview(id: UUID): DuplicateReview = duplicateReviewRepository.findById(id)
        .orElseThrow { NotFoundException(Messages.DUPLICATE_REVIEW_NOT_FOUND.format(id)) }

    private fun findAthlete(id: UUID): Athlete = athleteRepository.findById(id)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }

    /** Two live places in the same activity cannot become one: the admin cancels one first. */
    private fun refuseSharedActivity(keep: Athlete, other: Athlete) {
        val live = setOf(EnrollmentStatus.ACTIVE, EnrollmentStatus.WAITLISTED)
        val keepActivities = enrollmentRepository.findByAthleteId(keep.id!!)
            .filter { it.status in live }.associateBy { it.activity.id }
        val shared = enrollmentRepository.findByAthleteId(other.id!!)
            .firstOrNull { it.status in live && it.activity.id in keepActivities }
        if (shared != null) {
            throw ConflictException(
                Messages.MERGE_SAME_ACTIVITY.format("${shared.activity.sport} ${shared.activity.level}"),
            )
        }
    }

    /** The admin's choice wins where both records differ; blanks of the kept record are filled from the other. */
    private fun applyFields(keep: Athlete, other: Athlete, choices: Map<String, MergeChoice>) {
        FIELDS.forEach { field ->
            when {
                field.conflicts(keep, other) ->
                    if (choices[field.key] == MergeChoice.OTHER) field.copy(from = other, to = keep)
                field.isBlank(keep) -> field.copy(from = other, to = keep)
            }
        }
    }

    private fun dropClashingDocuments(keepId: UUID, otherId: UUID) {
        val keptTypes = documentRepository.findByEntityTypeAndEntityId(EntityType.ATHLETE, keepId)
            .map { it.docType }.toSet()
        documentRepository.findByEntityTypeAndEntityId(EntityType.ATHLETE, otherId)
            .filter { it.docType in keptTypes }
            .forEach { documentService.deleteDocument(it.id!!) }
        documentRepository.flush()
    }

    private fun repoint(keepId: UUID, otherId: UUID) {
        // One row per athlete: the kept athlete's stays on a clash.
        ONE_ROW_TABLES.forEach { table ->
            jdbc.update(
                "DELETE FROM $table WHERE athlete_id = ? " +
                    "AND EXISTS (SELECT 1 FROM $table x WHERE x.athlete_id = ?)",
                otherId,
                keepId,
            )
        }
        PLAIN_TABLES.forEach { move("UPDATE $it SET athlete_id = ? WHERE athlete_id = ?", keepId, otherId) }
        move("UPDATE game_events SET athlete_id = ? WHERE athlete_id = ?", keepId, otherId)
        move("UPDATE game_events SET athlete_in_id = ? WHERE athlete_in_id = ?", keepId, otherId)
        SLOT_TABLES.forEach { (table, scope) ->
            val sameSlot = scope.joinToString(" AND ") { "x.$it = t.$it" }
            jdbc.update(
                "UPDATE $table t SET athlete_id = ? WHERE athlete_id = ? AND NOT EXISTS " +
                    "(SELECT 1 FROM $table x WHERE x.athlete_id = ? AND $sameSlot)",
                keepId,
                otherId,
                keepId,
            )
        }
        repointSiblings(keepId, otherId)
        // The guardian chosen for the kept record cannot also be one of its co-guardians.
        jdbc.update(
            "DELETE FROM athlete_co_guardians WHERE athlete_id = ? " +
                "AND parent_id = (SELECT parent_id FROM athletes WHERE id = ?)",
            keepId,
            keepId,
        )
        move("UPDATE documents SET entity_id = ? WHERE entity_type = 'ATHLETE' AND entity_id = ?", keepId, otherId)
        // No FK (the history outlives a deleted athlete), so not in HANDLED_TABLES; the kept athlete
        // inherits the merged one's history.
        move("UPDATE athlete_events SET athlete_id = ? WHERE athlete_id = ?", keepId, otherId)
    }

    private fun move(sql: String, keepId: UUID, otherId: UUID) {
        jdbc.update(sql, keepId, otherId)
    }

    private fun repointSiblings(keepId: UUID, otherId: UUID) {
        jdbc.update(
            "DELETE FROM athlete_siblings WHERE (athlete_id = ? AND sibling_id = ?) " +
                "OR (athlete_id = ? AND sibling_id = ?)",
            keepId,
            otherId,
            otherId,
            keepId,
        )
        jdbc.update(
            "UPDATE athlete_siblings t SET athlete_id = ? WHERE athlete_id = ? AND NOT EXISTS " +
                "(SELECT 1 FROM athlete_siblings x WHERE x.athlete_id = ? AND x.sibling_id = t.sibling_id)",
            keepId,
            otherId,
            keepId,
        )
        jdbc.update(
            "UPDATE athlete_siblings t SET sibling_id = ? WHERE sibling_id = ? AND NOT EXISTS " +
                "(SELECT 1 FROM athlete_siblings x WHERE x.sibling_id = ? AND x.athlete_id = t.athlete_id)",
            keepId,
            otherId,
            keepId,
        )
    }

    /** Resolves the pair's reviews, then drops every review row that would block the deletion. */
    private fun closeReviews(otherId: UUID) {
        val now = Instant.now()
        duplicateReviewRepository.resolvePendingForAthlete(otherId, now)
        duplicateReviewRepository.flush()
        jdbc.update(
            "DELETE FROM duplicate_review WHERE new_athlete_id = ? OR matched_athlete_id = ?",
            otherId,
            otherId,
        )
    }

    private fun Athlete.toView() = MergeAthleteView(
        id = id.toString(),
        name = name,
        birthDate = birthDate.toString(),
        schoolYear = schoolYear,
        cc = cc,
        idDocumentType = idDocumentType,
        ccValidity = ccValidity?.toString(),
        nif = nif,
        address = address,
        zipCode = zipCode,
        city = city,
        phone = phone,
        height = height,
        weight = weight,
        feeOverride = feeOverrideAmount?.toPlainString(),
        parent = MergeParentView(parent.id.toString(), parent.name, parent.email),
        enrollmentCount = enrollmentRepository.findByAthleteId(id!!).count { it.status != EnrollmentStatus.CANCELLED },
    )

    /** A field the merge reconciles, with how to read and copy it. */
    private class Field(
        val key: String,
        val read: (Athlete) -> Any?,
        val write: (from: Athlete, to: Athlete) -> Unit,
    ) {
        fun conflicts(a: Athlete, b: Athlete): Boolean {
            val x = normalised(read(a))
            val y = normalised(read(b))
            return x != null && y != null && x != y
        }

        fun isBlank(a: Athlete): Boolean = normalised(read(a)) == null

        fun copy(from: Athlete, to: Athlete) {
            if (normalised(read(from)) != null) write(from, to)
        }

        private fun normalised(value: Any?): Any? = (value as? String)?.trim()?.ifBlank {
            null
        } ?: value.takeIf { it !is String }
    }

    internal companion object {
        /** Every table with a column pointing at an athlete that the merge deals with. */
        val HANDLED_TABLES: Set<String> get() =
            (PLAIN_TABLES + SLOT_TABLES.keys + listOf("game_events", "athlete_siblings", "duplicate_review")).toSet()

        private val FIELDS = listOf(
            Field("name", { it.name }) { f, t -> t.name = f.name },
            Field("birthDate", { it.birthDate }) { f, t -> t.birthDate = f.birthDate },
            Field("schoolYear", { it.schoolYear }) { f, t -> t.schoolYear = f.schoolYear },
            Field("cc", { it.cc }) { f, t ->
                t.cc = f.cc
                t.idDocumentType = f.idDocumentType
            },
            Field("ccValidity", { it.ccValidity }) { f, t -> t.ccValidity = f.ccValidity },
            Field("nif", { it.nif }) { f, t -> t.nif = f.nif },
            Field("address", { it.address }) { f, t -> t.address = f.address },
            Field("zipCode", { it.zipCode }) { f, t -> t.zipCode = f.zipCode },
            Field("city", { it.city }) { f, t -> t.city = f.city },
            Field("phone", { it.phone }) { f, t -> t.phone = f.phone },
            Field("height", { it.height }) { f, t -> t.height = f.height },
            Field("weight", { it.weight }) { f, t -> t.weight = f.weight },
            Field("feeOverride", { it.feeOverrideAmount }) { f, t ->
                t.feeOverrideAmount = f.feeOverrideAmount
                t.feeOverrideNote = f.feeOverrideNote
            },
        )

        /** Tables whose rows simply move to the kept athlete. */
        private val PLAIN_TABLES = listOf(
            "enrollment_submissions",
            "enrollments",
            "fee_suspensions",
            "ferias_desportivas_enrollments",
            "colonias_enrollments",
            "equipment_orders",
            "athlete_measurements",
            "athlete_injuries",
            "athlete_parent_heights",
            "athlete_emd",
            "parent_change_log",
            // Season charges (insurance, enrolment fee) stay counted for the kept athlete.
            "invoice_line_items",
        )

        private val ONE_ROW_TABLES = listOf("athlete_parent_heights", "athlete_emd")

        /** Tables with one row per athlete and slot: the kept athlete's row stays on a clash. */
        private val SLOT_TABLES = mapOf(
            "team_athletes" to listOf("team_id"),
            "coach_children" to listOf("coach_id"),
            "athlete_co_guardians" to listOf("parent_id"),
            "session_attendance" to listOf("event_id"),
            "call_up_players" to listOf("call_up_id"),
            "game_efforts" to listOf("event_id"),
            "assessment_values" to listOf("assessment_id", "metric_id"),
            "player_principle_ratings" to listOf("team_id", "round", "principle_code"),
        )
    }
}
