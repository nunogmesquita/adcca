package pt.adcca.service

import pt.adcca.controller.dto.ParentFields
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.service.identity.setIdDocument

object ParentFieldUpdater {
    fun apply(parent: Parent, fields: ParentFields) {
        parent.name = fields.name.trim()
        parent.email = fields.email.trim().lowercase()
        parent.phone = fields.phone?.ifBlank { null }
        parent.nif = fields.nif?.ifBlank { null }
        parent.setIdDocument(fields.idDocumentType, fields.cc)
        parent.ccValidity = fields.ccValidity
        parent.relation = ParentRelation.valueOf(fields.relation)
        parent.whatsAppConsent = fields.whatsAppConsent
    }
}
