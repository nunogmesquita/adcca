package pt.adcca.service

import java.time.LocalDate
import pt.adcca.controller.dto.ParentFields
import pt.adcca.model.Parent
import pt.adcca.model.enums.IdDocumentType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.service.identity.setIdDocument

/** What a form says about a parent. The email always goes on its own, since it may be the verified one. */
data class ParentDetails(
    val name: String,
    val phone: String?,
    val nif: String? = null,
    val cc: String? = null,
    val idDocumentType: IdDocumentType? = null,
    val ccValidity: LocalDate? = null,
    val relation: ParentRelation,
    val whatsAppConsent: Boolean = false,
) {
    fun newParent(email: String): Parent =
        Parent(name = name.trim(), email = email, relation = relation).also(::applyTo)

    fun applyTo(parent: Parent) {
        parent.name = name.trim()
        parent.phone = phone?.ifBlank { null }
        parent.nif = nif?.ifBlank { null }
        parent.setIdDocument(idDocumentType, cc)
        parent.ccValidity = ccValidity
        parent.relation = relation
        parent.whatsAppConsent = whatsAppConsent
    }
}

fun ParentFields.toDetails() = ParentDetails(
    name = name,
    phone = phone,
    nif = nif,
    cc = cc,
    idDocumentType = idDocumentType,
    ccValidity = ccValidity,
    relation = ParentRelation.valueOf(relation),
    whatsAppConsent = whatsAppConsent,
)

/** Everything the admin's forms say about a parent, the email included. */
fun ParentFields.applyTo(parent: Parent) {
    parent.email = email.trim().lowercase()
    toDetails().applyTo(parent)
}
