package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.EquipmentOrderRepository

/** Most units of one item a single kit can hold. */
const val MAX_KIT_ITEM_QUANTITY = 10

@Service
class EquipmentService(
    private val equipmentItemRepository: EquipmentItemRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val athleteRepository: AthleteRepository,
    private val kitGroupRepository: EquipmentKitGroupRepository,
    private val activityRepository: ActivityRepository,
    private val documentService: DocumentService,
    private val equipmentOrderRepository: EquipmentOrderRepository,
) {

    @Transactional(readOnly = true)
    fun listAll(): List<EquipmentItem> = equipmentItemRepository.findAllByOrderBySortOrderAsc()

    /** Fresh presigned URL for the item's image. */
    fun imageUrlOf(item: EquipmentItem): String? =
        item.imageDocumentId?.let(documentService::getDownloadUrl)

    @Transactional(readOnly = true)
    fun findByIds(ids: List<UUID>): List<EquipmentItem> = equipmentItemRepository.findAllById(ids)

    @Transactional(readOnly = true)
    fun findBySportAndLevel(sport: String, level: String): List<EquipmentItem> =
        equipmentItemRepository.findBySportAndLevel(sport, level)

    /**
     * The kits of the athlete's active enrollments (one per distinct activity kit, with its active
     * items) plus every active item that belongs to no kit.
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

        val kits = activeEnrollments.mapNotNull { it.activity.kit?.name }.distinct()
            .let { names -> if (names.isEmpty()) emptyList() else kitGroupRepository.findAllWithItemsByName(names) }
            .sortedBy { it.name }
            .map { group ->
                AthleteKit(
                    group.name,
                    group.price,
                    group.items.filter { it.active }.sortedBy { it.sortOrder },
                    group.itemQuantities.toMap(),
                )
            }
            .filter { it.items.isNotEmpty() }

        return ItemsForAthlete(kits = kits, extras = equipmentItemRepository.findByActiveTrueOrderBySortOrderAsc())
    }

    @Transactional
    fun updatePrice(itemId: UUID, price: BigDecimal): EquipmentItem {
        val item = equipmentItemRepository.findById(itemId)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(itemId)) }
        item.price = price
        return equipmentItemRepository.save(item)
    }

    /** Every kit with its items loaded. */
    @Transactional(readOnly = true)
    fun listKitGroups(): List<EquipmentKitGroup> = kitGroupRepository.findAllWithItems()

    @Transactional
    fun updateKitGroupPrice(name: String, price: BigDecimal): EquipmentKitGroup {
        val group = findKitGroup(name)
        group.price = price
        return kitGroupRepository.save(group)
    }

    private fun findKitGroup(name: String): EquipmentKitGroup =
        kitGroupRepository.findAllWithItemsByName(listOf(name)).firstOrNull()
            ?: throw NotFoundException(Messages.EQUIPMENT_KIT_NOT_FOUND.format(name))

    /** The active season's activities that sell each of [kitNames], by kit name. */
    @Transactional(readOnly = true)
    fun activitiesByKit(kitNames: Collection<String>, season: String?): Map<String, List<Activity>> =
        if (kitNames.isEmpty() || season == null) {
            emptyMap()
        } else {
            activityRepository.findByKitNamesAndSeason(kitNames, season).groupBy { it.kit!!.name }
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
            return
        }
        imageDocumentId ?: return
        documentService.validateEquipmentImage(imageDocumentId, item.id!!)
        item.imageDocumentId = imageDocumentId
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

    /**
     * Deletes the item for good. Stored orders keep their own copy of its name and price, so they are
     * unaffected; the kits that held it lose it, and its image goes with it.
     */
    @Transactional
    fun deleteItem(itemId: UUID) {
        val item = equipmentItemRepository.findById(itemId)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(itemId)) }
        kitGroupRepository.findAllWithItems().forEach { group ->
            group.items.removeIf { it.id == itemId }
            group.itemQuantities.remove(itemId)
        }
        item.imageDocumentId?.let(::deleteDocumentAfterCommit)
        equipmentItemRepository.delete(item)
    }

    // --- Kit Group CRUD ---

    @Transactional
    fun createKitGroup(
        name: String,
        price: BigDecimal,
        itemIds: List<UUID>,
        itemQuantities: Map<UUID, Int> = emptyMap(),
    ): EquipmentKitGroup {
        if (kitGroupRepository.existsById(name)) {
            throw ConflictException(Messages.EQUIPMENT_KIT_EXISTS.format(name))
        }
        val items = equipmentItemRepository.findAllById(itemIds).toMutableSet()
        return kitGroupRepository.save(
            EquipmentKitGroup(
                name = name,
                price = price,
                items = items,
                itemQuantities = keptQuantities(items, itemQuantities),
            ),
        )
    }

    /**
     * Updates the kit. A [newName] renames it everywhere: its items, the activities selling it and the
     * kit name stored on past orders, so they still match the kit.
     */
    @Transactional
    fun updateKitGroup(
        name: String,
        price: BigDecimal?,
        itemIds: List<UUID>?,
        newName: String? = null,
        itemQuantities: Map<UUID, Int>? = null,
    ): EquipmentKitGroup {
        val current = newName?.trim()?.takeIf { it != name }?.let { renameKitGroup(name, it) } ?: name
        val group = findKitGroup(current)
        price?.let { group.price = it }
        if (itemIds != null) {
            group.items.clear()
            group.items.addAll(equipmentItemRepository.findAllById(itemIds))
        }
        if (itemIds != null || itemQuantities != null) {
            val counts = keptQuantities(group.items, itemQuantities ?: group.itemQuantities)
            group.itemQuantities.clear()
            group.itemQuantities.putAll(counts)
        }
        return kitGroupRepository.save(group)
    }

    private fun renameKitGroup(name: String, newName: String): String {
        if (newName.isEmpty()) throw BadRequestException(Messages.EQUIPMENT_KIT_NAME_REQUIRED)
        findKitGroup(name)
        if (kitGroupRepository.existsById(newName)) {
            throw ConflictException(Messages.EQUIPMENT_KIT_EXISTS.format(newName))
        }
        kitGroupRepository.rename(name, newName)
        equipmentOrderRepository.renameKit(name, newName)
        return newName
    }

    /** Activities that sold the kit are left without one; stored orders keep the kit's name. */
    @Transactional
    fun deleteKitGroup(name: String) {
        kitGroupRepository.delete(findKitGroup(name))
    }
}

/** The counts above one for the items in the kit; a count outside 1..[MAX_KIT_ITEM_QUANTITY] is refused. */
private fun keptQuantities(items: Collection<EquipmentItem>, quantities: Map<UUID, Int>): MutableMap<UUID, Int> {
    if (quantities.values.any { it !in 1..MAX_KIT_ITEM_QUANTITY }) {
        throw BadRequestException(Messages.EQUIPMENT_KIT_ITEM_QUANTITY)
    }
    val ids = items.mapNotNull { it.id }.toSet()
    return quantities.filter { (id, quantity) -> id in ids && quantity > 1 }.toMutableMap()
}

/** A kit on offer to an athlete, with the active items it holds and how many of each. */
data class AthleteKit(
    val name: String,
    val price: BigDecimal,
    val items: List<EquipmentItem>,
    val itemQuantities: Map<UUID, Int> = emptyMap(),
)

data class ItemsForAthlete(
    val kits: List<AthleteKit>,
    val extras: List<EquipmentItem>,
)
