package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.core.io.ClassPathResource
import org.springframework.stereotype.Component
import org.springframework.transaction.support.TransactionOperations
import pt.adcca.model.Document
import pt.adcca.model.EquipmentItem
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EquipmentItemRepository

/**
 * One-off move of the Flyway-seeded equipment images (static `/images/equipments/` paths) into S3 as
 * EQUIPMENT_IMAGE documents. Idempotent: a migrated item has its image_url cleared, so a restart finds
 * nothing to do. Remove once every environment has run it.
 */
@Component
@ConditionalOnProperty(name = ["app.equipment.image-backfill.enabled"], havingValue = "true", matchIfMissing = true)
class EquipmentImageBackfill(
    private val equipmentItemRepository: EquipmentItemRepository,
    private val documentRepository: DocumentRepository,
    private val storageService: StorageService,
    private val transactionOperations: TransactionOperations,
) {

    private val log = LoggerFactory.getLogger(javaClass)

    // After StorageInitializer has created the local bucket.
    @Order(Ordered.LOWEST_PRECEDENCE)
    @EventListener(ApplicationReadyEvent::class)
    fun run() {
        val pending = equipmentItemRepository.findAll()
            .filter { it.imageUrl != null && it.imageDocumentId == null }
        if (pending.isEmpty()) return

        log.info("Moving {} equipment images to S3", pending.size)
        pending.forEach { item ->
            // One failing item must neither block startup nor the other items.
            runCatching { migrate(item) }
                .onFailure { log.warn("Equipment image backfill failed for item {}", item.id, it) }
        }
    }

    private fun migrate(item: EquipmentItem) {
        val itemId = item.id!!
        val imageUrl = item.imageUrl!!
        if (!imageUrl.startsWith(SEED_PATH_PREFIX)) {
            log.warn("Clearing unexpected image_url of equipment item {}: {}", itemId, imageUrl)
            transactionOperations.executeWithoutResult { clearImageUrl(itemId) }
            return
        }

        val fileName = imageUrl.removePrefix(SEED_PATH_PREFIX)
        val resource = ClassPathResource("$SEED_RESOURCE_DIR/$fileName")
        if (!resource.exists()) {
            log.warn("Seed image {} of equipment item {} is missing from the classpath", fileName, itemId)
            return
        }

        val extension = fileName.substringAfterLast('.').lowercase()
        val contentType = CONTENT_TYPE_BY_EXTENSION[extension]
            ?: error("Unsupported seed image type: $fileName")
        val content = resource.inputStream.use { it.readAllBytes() }
        val s3Key = "documents/${EntityType.EQUIPMENT_ITEM.name}/$itemId/" +
            "${DocumentType.EQUIPMENT_IMAGE.name}/${UUID.randomUUID()}.${if (extension == "jpeg") "jpg" else extension}"

        storageService.putObject(s3Key, contentType, content)
        runCatching {
            transactionOperations.executeWithoutResult {
                linkDocument(itemId, fileName, contentType, content.size.toLong(), s3Key)
            }
        }.onFailure {
            // e.g. another instance linked the item first (unique image slot); drop our copy.
            runCatching { storageService.deleteObject(s3Key) }
        }.getOrThrow()
        log.info("Moved seed image {} of equipment item {} to S3", fileName, itemId)
    }

    private fun linkDocument(itemId: UUID, fileName: String, contentType: String, fileSize: Long, s3Key: String) {
        val item = equipmentItemRepository.findById(itemId).orElseThrow()
        check(item.imageDocumentId == null) { "Equipment item $itemId already has an image document" }

        val document = documentRepository.save(
            Document(
                entityType = EntityType.EQUIPMENT_ITEM,
                entityId = itemId,
                docType = DocumentType.EQUIPMENT_IMAGE,
                fileName = fileName,
                contentType = contentType,
                fileSize = fileSize,
                s3Key = s3Key,
                status = DocumentStatus.ACTIVE,
                uploadedAt = Instant.now(),
            ),
        )
        item.imageDocumentId = document.id
        item.imageUrl = null
        equipmentItemRepository.save(item)
    }

    private fun clearImageUrl(itemId: UUID) {
        val item = equipmentItemRepository.findById(itemId).orElseThrow()
        item.imageUrl = null
        equipmentItemRepository.save(item)
    }

    companion object {
        const val SEED_PATH_PREFIX = "/images/equipments/"
        const val SEED_RESOURCE_DIR = "seed/equipment"
        private val CONTENT_TYPE_BY_EXTENSION = mapOf(
            "jpg" to "image/jpeg",
            "jpeg" to "image/jpeg",
            "png" to "image/png",
            "webp" to "image/webp",
        )
    }
}
