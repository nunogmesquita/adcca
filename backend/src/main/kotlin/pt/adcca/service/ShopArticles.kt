package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentItem
import pt.adcca.repository.EquipmentItemRepository

/** What the admin sets on an article for the Loja. */
data class ShopArticleSettings(
    val inShop: Boolean,
    val description: String?,
    val soldOut: Boolean,
    val soldOutSizes: List<String>,
)

/** The equipment articles the club also sells to the public. */
@Service
class ShopArticles(private val itemRepository: EquipmentItemRepository) {

    @Transactional(readOnly = true)
    fun listPublic(): List<EquipmentItem> = itemRepository.findByInShopTrueAndActiveTrueOrderBySortOrderAsc()

    @Transactional(readOnly = true)
    fun getPublic(id: UUID): EquipmentItem =
        itemRepository.findById(id).filter(::isPublic).orElseThrow { NotFoundException(Messages.SHOP_ARTICLE_GONE) }

    @Transactional
    fun update(id: UUID, settings: ShopArticleSettings): EquipmentItem {
        val item = itemRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(id)) }
        item.inShop = settings.inShop
        item.description = settings.description?.trim()?.ifEmpty { null }
        item.shopSoldOut = settings.soldOut
        item.shopSoldOutSizes = settings.soldOutSizes.filter { it in item.availableSizes.orEmpty() }.distinct()
        if (item.inShop) requirePrice(item)
        return itemRepository.save(item)
    }

    companion object {
        fun isPublic(item: EquipmentItem): Boolean = item.inShop && item.active

        /** Whether the Loja sells [item] in [size] right now; [size] is null for an article without sizes. */
        fun isOnSale(item: EquipmentItem, size: String?): Boolean {
            val sizes = item.availableSizes.orEmpty()
            val sizeFits = if (sizes.isEmpty()) size == null else size in sizes && size !in item.shopSoldOutSizes
            return isPublic(item) && !isSoldOut(item) && sizeFits
        }

        /** Marked sold out, or every one of its sizes is. */
        fun isSoldOut(item: EquipmentItem): Boolean {
            val sizes = item.availableSizes.orEmpty()
            return item.shopSoldOut || (sizes.isNotEmpty() && item.shopSoldOutSizes.containsAll(sizes))
        }

        /** A free article can't be paid for, so it can't be in the Loja. */
        fun requirePrice(item: EquipmentItem) {
            if (item.price.signum() <= 0) throw BadRequestException(Messages.SHOP_ARTICLE_PRICE.format(item.name))
        }
    }
}
