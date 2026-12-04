package pt.adcca.service

import jakarta.persistence.criteria.CriteriaBuilder
import jakarta.persistence.criteria.CriteriaQuery
import jakarta.persistence.criteria.Predicate
import jakarta.persistence.criteria.Root
import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.util.UUID
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Document
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

@Service
class FinancialEntryService(
    private val entryRepository: FinancialEntryRepository,
    private val categoryRepository: FinancialCategoryRepository,
    private val attachments: PaymentAttachmentService,
    private val clock: Clock,
) {

    @Transactional(readOnly = true)
    fun findAll(
        categoryId: UUID? = null,
        type: FinancialCategoryType? = null,
        dateFrom: LocalDate? = null,
        dateTo: LocalDate? = null,
        recurring: Boolean? = null,
        withoutAttachment: Boolean? = null,
    ): List<FinancialEntry> {
        val spec = buildSpecification(categoryId, type, dateFrom, dateTo, recurring, withoutAttachment)
        return entryRepository.findAll(spec)
    }

    @Transactional(readOnly = true)
    fun findById(id: UUID): FinancialEntry =
        entryRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.FINANCIAL_ENTRY_NOT_FOUND.format(id)) }

    @Transactional
    fun create(
        categoryId: UUID,
        description: String,
        amount: BigDecimal,
        date: LocalDate,
        isRecurring: Boolean,
        recurrenceEnd: LocalDate?,
    ): FinancialEntry {
        val category = categoryRepository.findById(categoryId)
            .orElseThrow { NotFoundException(Messages.FINANCIAL_CATEGORY_NOT_FOUND.format(categoryId)) }
        requireManualEntries(category)

        val entry = FinancialEntry(
            category = category,
            description = description.trim(),
            amount = amount,
            date = date,
            isRecurring = isRecurring,
            recurrenceEnd = recurrenceEnd,
        )
        return entryRepository.save(entry)
    }

    @Transactional
    fun update(
        id: UUID,
        categoryId: UUID?,
        description: String,
        amount: BigDecimal,
        date: LocalDate,
        recurrenceEnd: LocalDate?,
    ): FinancialEntry {
        val entry = findById(id)
        if (categoryId != null && categoryId != entry.category.id) {
            val category = categoryRepository.findById(categoryId)
                .orElseThrow { NotFoundException(Messages.FINANCIAL_CATEGORY_NOT_FOUND.format(categoryId)) }
            requireManualEntries(category)
            entry.category = category
        }
        entry.description = description.trim()
        entry.amount = amount
        entry.date = date
        entry.recurrenceEnd = recurrenceEnd
        return entryRepository.save(entry)
    }

    private fun requireManualEntries(category: FinancialCategory) {
        if (!category.allowsManualEntries) {
            throw ConflictException(Messages.FINANCIAL_CATEGORY_NO_MANUAL_ENTRIES.format(category.name))
        }
    }

    @Transactional
    fun delete(id: UUID) {
        val entry = findById(id)
        if (entry.isRecurring && entry.parentEntry == null) {
            // This is a recurring template — delete future generated children
            entryRepository.deleteByParentEntryIdAndDateAfter(id, LocalDate.now(clock))
        }
        attachments.deleteAllFor(EntityType.FINANCIAL_ENTRY, id)
        entryRepository.delete(entry)
    }

    @Suppress("SpreadOperator")
    private fun buildSpecification(
        categoryId: UUID?,
        type: FinancialCategoryType?,
        dateFrom: LocalDate?,
        dateTo: LocalDate?,
        recurring: Boolean?,
        withoutAttachment: Boolean?,
    ): Specification<FinancialEntry> {
        return Specification { root: Root<FinancialEntry>, query: CriteriaQuery<*>?, cb: CriteriaBuilder ->
            val predicates = mutableListOf<Predicate>()

            categoryId?.let {
                predicates.add(cb.equal(root.get<Any>("category").get<UUID>("id"), it))
            }

            type?.let {
                predicates.add(cb.equal(root.get<Any>("category").get<String>("type"), it))
            }

            dateFrom?.let {
                predicates.add(cb.greaterThanOrEqualTo(root.get("date"), it))
            }

            dateTo?.let {
                predicates.add(cb.lessThanOrEqualTo(root.get("date"), it))
            }

            recurring?.let {
                predicates.add(cb.equal(root.get<Boolean>("isRecurring"), it))
            }

            if (withoutAttachment == true && query != null) {
                predicates.add(cb.not(cb.exists(hasAttachment(query, root, cb))))
            }

            if (predicates.isEmpty()) null else cb.and(*predicates.toTypedArray())
        }
    }

    /** Whether the entry has a confirmed invoice file; negate it to find the entries still without one. */
    private fun hasAttachment(query: CriteriaQuery<*>, entry: Root<FinancialEntry>, cb: CriteriaBuilder) =
        query.subquery(Long::class.java).also { sub ->
            val document = sub.from(Document::class.java)
            sub.select(cb.literal(1L)).where(
                cb.equal(document.get<EntityType>("entityType"), EntityType.FINANCIAL_ENTRY),
                cb.equal(document.get<UUID>("entityId"), entry.get<UUID>("id")),
                cb.equal(document.get<DocumentType>("docType"), DocumentType.INVOICE_DOCUMENT),
                cb.equal(document.get<DocumentStatus>("status"), DocumentStatus.ACTIVE),
            )
        }
}
