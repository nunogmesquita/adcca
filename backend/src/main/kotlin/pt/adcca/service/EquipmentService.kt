package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EquipmentItem
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentItemRepository

@Service
class EquipmentService(
    private val equipmentItemRepository: EquipmentItemRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val athleteRepository: AthleteRepository,
    private val kitGroupRepository: pt.adcca.repository.EquipmentKitGroupRepository,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun listAll(): List<EquipmentItem> = equipmentItemRepository.findAllByOrderBySortOrderAsc()

    /** Fresh presigned URL for the item's image, or the legacy static path until the backfill has run. */
    fun imageUrlOf(item: EquipmentItem): String? =
        item.imageDocumentId?.let(documentService::getDownloadUrl) ?: item.imageUrl

    @Transactional(readOnly = true)
    fun findByIds(ids: List<UUID>): List<EquipmentItem> = equipmentItemRepository.findAllById(ids)

    @Transactional(readOnly = true)
    fun findBySportAndLevel(sport: String, level: String): List<EquipmentItem> =
        equipmentItemRepository.findBySportAndLevel(sport, level)

    @Transactional(readOnly = true)
    fun findByKitGroup(kitGroup: String): List<EquipmentItem> =
        equipmentItemRepository.findByKitGroup(kitGroup)

    /**
     * Returns kit items grouped by sport (only sports the athlete is enrolled in)
     * plus all extra (non-kit) items. Only active items are returned.
     */
    @Transactional(readOnly = true)
    fun findItemsForAthlete(athleteId: UUID): ItemsForAthlete {
        athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

        val activeEnrollments = enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE }
        if (activeEnrollments.isEmpty()) {
            throw BadRequestException(Messages.ACTIVE_ENROLLMENTS_NOT_FOUND)
        }

        val sports = activeEnrollments.map { it.activity.sport }.distinct()
        val kitItems = equipmentItemRepository.findByActiveTrueAndSportInAndIsKitItemTrueOrderBySortOrderAsc(sports)
        val extras = equipmentItemRepository.findByActiveTrueAndIsKitItemFalseOrderBySortOrderAsc()

        return ItemsForAthlete(
            kits = kitItems.groupBy { it.sport ?: "Outro" },
            extras = extras,
        )
    }

    @Transactional
    fun updatePrice(itemId: UUID, price: BigDecimal): EquipmentItem {
        val item = equipmentItemRepository.findById(itemId)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(itemId)) }
        item.price = price
        return equipmentItemRepository.save(item)
    }

    @Transactional(readOnly = true)
    fun listKitGroups(): List<pt.adcca.model.EquipmentKitGroup> = kitGroupRepository.findAll()

    @Transactional
    fun updateKitGroupPrice(name: String, price: BigDecimal): pt.adcca.model.EquipmentKitGroup {
        val group = kitGroupRepository.findById(name)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_KIT_NOT_FOUND.format(name)) }
        group.price = price
        return kitGroupRepository.save(group)
    }

    @Transactional(readOnly = true)
    fun getKitGroupPrices(): Map<String, BigDecimal> {
        return kitGroupRepository.findAll().associate { it.name to it.price }
    }

    // --- Item CRUD ---

    companion object {
        val AVAILABLE_SIZES = listOf(
            "4", "6", "8", "10", "12", "14", "16",
            "XS", "S", "M", "L", "XL", "XXL",
            "4-6 (23-26)", "8-10 (27-30)", "10-12 (31-34)",
            "12-14 (35-38)", "14-S (39-42)", "Adulto (43-46)",
        )
    }

    @Transactional
    fun createItem(
        name: String,
        category: String,
        sport: String?,
        level: String?,
        price: BigDecimal,
        availableSizes: List<String>?,
        sortOrder: Int?,
    ): EquipmentItem {
        val maxOrder = sortOrder
            ?: (
                equipmentItemRepository.findAllByOrderBySortOrderAsc()
                    .maxOfOrNull { it.sortOrder }?.plus(1) ?: 0
                )
        val item = EquipmentItem(
            name = name,
            category = category,
            sport = sport,
            level = level,
            price = price,
            availableSizes = availableSizes,
            sortOrder = maxOrder,
        )
        return equipmentItemRepository.save(item)
    }

    @Transactional
    fun updateItem(
        itemId: UUID,
        name: String?,
        category: String?,
        sport: String?,
        level: String?,
        price: BigDecimal?,
        availableSizes: List<String>?,
        sortOrder: Int?,
        imageDocumentId: UUID? = null,
        removeImage: Boolean = false,
    ): EquipmentItem {
        val item = equipmentItemRepository.findById(itemId)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(itemId)) }

        name?.let { item.name = it }
        category?.let { item.category = it }
        sport?.let { item.sport = it }
        level?.let { item.level = it }
        price?.let { item.price = it }
        availableSizes?.let { item.availableSizes = it }
        sortOrder?.let { item.sortOrder = it }
        updateImage(item, imageDocumentId, removeImage)

        return equipmentItemRepository.save(item)
    }

    /**
     * Uploading a replacement already deletes the previous document for the slot, so only an explicit
     * removal has a document left to delete here.
     */
    private fun updateImage(item: EquipmentItem, imageDocumentId: UUID?, removeImage: Boolean) {
        if (removeImage) {
            item.imageDocumentId?.let(::deleteDocumentAfterCommit)
            item.imageDocumentId = null
            item.imageUrl = null
            return
        }
        imageDocumentId ?: return
        documentService.validateEquipmentImage(imageDocumentId, item.id!!)
        item.imageDocumentId = imageDocumentId
        item.imageUrl = null
    }

    private fun deleteDocumentAfterCommit(documentId: UUID) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            documentService.deleteDocumentAfterOwnerCommit(documentId)
            return
        }

        TransactionSynchronizationManager.registerSynchronization(
            object : TransactionSynchronization {
                override fun afterCommit() {
                    documentService.deleteDocumentAfterOwnerCommit(documentId)
                }
            },
        )
    }

    @Transactional
    fun deactivateItem(itemId: UUID): EquipmentItem {
        val item = equipmentItemRepository.findById(itemId)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(itemId)) }
        item.active = false
        return equipmentItemRepository.save(item)
    }

    // --- Kit Group CRUD ---

    @Transactional
    fun createKitGroup(
        name: String,
        price: BigDecimal,
        sport: String,
        itemIds: List<UUID>,
    ): pt.adcca.model.EquipmentKitGroup {
        val group = pt.adcca.model.EquipmentKitGroup(
            name = name,
            price = price,
            sport = sport,
        )
        kitGroupRepository.save(group)

        // Associate items with the new kit group
        val items = equipmentItemRepository.findAllById(itemIds)
        items.forEach { item ->
            item.isKitItem = true
            item.kitGroup = name
            item.sport = sport
        }
        equipmentItemRepository.saveAll(items)

        return group
    }

    @Transactional
    fun updateKitGroup(
        name: String,
        price: BigDecimal?,
        sport: String?,
        itemIds: List<UUID>?,
    ): pt.adcca.model.EquipmentKitGroup {
        val group = kitGroupRepository.findById(name)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_KIT_NOT_FOUND.format(name)) }

        price?.let { group.price = it }
        sport?.let { group.sport = it }
        kitGroupRepository.save(group)

        // Re-associate items if provided
        if (itemIds != null) {
            // Clear current items from this kit group
            val currentItems = equipmentItemRepository.findByKitGroup(name)
            currentItems.forEach { item ->
                item.isKitItem = false
                item.kitGroup = null
            }
            equipmentItemRepository.saveAll(currentItems)

            // Assign new items to this kit group
            val newItems = equipmentItemRepository.findAllById(itemIds)
            val resolvedSport = sport ?: group.sport
            newItems.forEach { item ->
                item.isKitItem = true
                item.kitGroup = name
                if (resolvedSport != null) item.sport = resolvedSport
            }
            equipmentItemRepository.saveAll(newItems)
        }

        return group
    }

    @Transactional
    fun deleteKitGroup(name: String) {
        val group = kitGroupRepository.findById(name)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_KIT_NOT_FOUND.format(name)) }

        // Unlink items from this kit group
        val items = equipmentItemRepository.findByKitGroup(name)
        items.forEach { item ->
            item.isKitItem = false
            item.kitGroup = null
        }
        equipmentItemRepository.saveAll(items)

        kitGroupRepository.delete(group)
    }
}

data class ItemsForAthlete(
    val kits: Map<String, List<EquipmentItem>>,
    val extras: List<EquipmentItem>,
)
