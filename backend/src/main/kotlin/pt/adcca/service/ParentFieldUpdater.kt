package pt.adcca.service

import pt.adcca.controller.dto.ParentFields
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

object ParentFieldUpdater {
    fun apply(parent: Parent, fields: ParentFields) {
        parent.name = fields.name.trim()
        parent.email = fields.email.trim().lowercase()
        parent.phone = fields.phone?.ifBlank { null }
        parent.nif = fields.nif?.ifBlank { null }
        parent.cc = fields.cc?.ifBlank { null }
        parent.ccValidity = fields.ccValidity
        parent.address = fields.address?.ifBlank { null }
        parent.postalCode = fields.postalCode?.ifBlank { null }
        parent.city = fields.city?.ifBlank { null }
        parent.relation = ParentRelation.valueOf(fields.relation)
        parent.whatsAppConsent = fields.whatsAppConsent
    }
}
