package pt.adcca.service

import java.time.Instant
import java.util.UUID
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener
import pt.adcca.config.BusinessTime
import pt.adcca.model.Coach
import pt.adcca.model.Document
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.ParentRepository

/** A coach's Cartão de Cidadão was confirmed; their parent records may want a copy. */
data class CoachCardConfirmedEvent(val coachId: UUID)

/**
 * When a parent is also a coach (same email or NIF), the parent record gets a copy of the
 * coach's Cartão de Cidadão if it has none, and the card's number and validity where those are
 * empty. A copy, not a link: each record keeps its own file afterwards. Runs when a coach's card
 * is confirmed, and as a sweep at start-up and every night, which also covers parent records
 * created after the coach's card and coaches whose email or NIF changed.
 */
@Service
class CoachParentCardSync(
    private val coachRepository: CoachRepository,
    private val parentRepository: ParentRepository,
    private val documentRepository: DocumentRepository,
    private val storageService: StorageService,
    private val coachFamilyService: CoachFamilyService,
) {

    private val log = LoggerFactory.getLogger(CoachParentCardSync::class.java)

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun onCoachCardConfirmed(event: CoachCardConfirmedEvent) {
        val coach = coachRepository.findById(event.coachId).orElse(null) ?: return
        val card = latestCards(listOf(event.coachId))[event.coachId] ?: return
        safely { copyToParents(coach, card) }
    }

    @EventListener(ApplicationReadyEvent::class)
    fun onStartup() = safely { sweep() }

    @Scheduled(cron = "0 30 3 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "coachParentCardSync", lockAtLeastFor = "1m", lockAtMostFor = "15m")
    fun nightly() = safely { sweep() }

    /** Every coach with a card, every parent record of theirs without one. Returns the copies made. */
    @Transactional
    fun sweep(): Int {
        val coaches = coachRepository.findAll().associateBy { it.id!! }
        val cards = latestCards(coaches.keys)
        val copied = cards.entries.sumOf { (coachId, card) -> copyToParents(coaches.getValue(coachId), card) }
        if (copied > 0) log.info("Copied {} coach citizen card(s) to parent records", copied)
        return copied
    }

    private fun copyToParents(coach: Coach, card: Document): Int =
        coachFamilyService.guardianRecordsOf(coach).count { copyInto(it, coach, card) }

    /** True when a file was copied; the number and validity are filled in either way. */
    private fun copyInto(parent: Parent, coach: Coach, card: Document): Boolean {
        val parentId = parent.id!!
        val hasOwn = documentRepository
            .findByEntityTypeAndEntityIdInAndDocType(EntityType.PARENT, listOf(parentId), DocumentType.CITIZEN_CARD)
            .any { it.status == DocumentStatus.ACTIVE }
        if (!hasOwn) {
            val extension = card.s3Key.substringAfterLast('.', "bin")
            val folder = "documents/${EntityType.PARENT.name}/$parentId/${DocumentType.CITIZEN_CARD.name}"
            val key = "$folder/${UUID.randomUUID()}.$extension"
            storageService.copyObject(card.s3Key, key)
            documentRepository.save(
                Document(
                    entityType = EntityType.PARENT,
                    entityId = parentId,
                    docType = DocumentType.CITIZEN_CARD,
                    fileName = card.fileName,
                    contentType = card.contentType,
                    fileSize = card.fileSize,
                    s3Key = key,
                    status = DocumentStatus.ACTIVE,
                    uploadedAt = Instant.now(),
                ),
            )
        }
        var changed = false
        if (parent.cc.isNullOrBlank() && !coach.cc.isNullOrBlank()) {
            parent.cc = coach.cc
            changed = true
        }
        if (parent.ccValidity == null && coach.ccValidity != null) {
            parent.ccValidity = coach.ccValidity
            changed = true
        }
        if (changed) parentRepository.save(parent)
        return !hasOwn
    }

    /** Each coach's most recent active card. */
    private fun latestCards(coachIds: Collection<UUID>): Map<UUID, Document> =
        if (coachIds.isEmpty()) {
            emptyMap()
        } else {
            documentRepository
                .findByEntityTypeAndEntityIdInAndDocType(EntityType.COACH, coachIds, DocumentType.CITIZEN_CARD)
                .filter { it.status == DocumentStatus.ACTIVE }
                .groupBy { it.entityId }
                .mapValues { (_, cards) -> cards.maxBy { it.uploadedAt ?: Instant.EPOCH } }
        }

    /** A failed copy never breaks the upload or the start-up; the nightly sweep tries again. */
    private fun safely(action: () -> Unit) {
        try {
            action()
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.warn("Copying coach citizen cards to parent records failed: {}", e.message)
        }
    }
}
