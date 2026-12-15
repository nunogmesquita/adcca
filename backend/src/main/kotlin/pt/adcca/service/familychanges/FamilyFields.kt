package pt.adcca.service.familychanges

import pt.adcca.model.Athlete
import pt.adcca.model.FieldChange
import pt.adcca.model.Parent

/**
 * The fields of a family's data as text, keyed the way the change log names them, so a save can be
 * recorded as "field from → to". Only what a person types: no ids, flags the club sets, or dates of
 * its own.
 */
object FamilyFields {

    fun of(parent: Parent): Map<String, String?> = linkedMapOf(
        "name" to parent.name,
        "email" to parent.email,
        "phone" to parent.phone,
        "nif" to parent.nif,
        "cc" to parent.cc,
        "idDocumentType" to parent.idDocumentType.name,
        "ccValidity" to parent.ccValidity?.toString(),
        "relation" to parent.relation.name,
        "whatsAppConsent" to parent.whatsAppConsent.toString(),
    )

    fun of(athlete: Athlete): Map<String, String?> = linkedMapOf(
        "name" to athlete.name,
        "birthDate" to athlete.birthDate.toString(),
        "gender" to athlete.gender.name,
        "schoolYear" to athlete.schoolYear,
        "nif" to athlete.nif,
        "cc" to athlete.cc,
        "idDocumentType" to athlete.idDocumentType.name,
        "ccValidity" to athlete.ccValidity?.toString(),
        "address" to athlete.address,
        "zipCode" to athlete.zipCode,
        "city" to athlete.city,
        "phone" to athlete.phone,
    )

    /** The fields whose value differs between [before] and [after], in [before]'s order. */
    fun diff(before: Map<String, String?>, after: Map<String, String?>): List<FieldChange> =
        before.keys.mapNotNull { key ->
            val from = before[key]?.ifBlank { null }
            val to = after[key]?.ifBlank { null }
            if (from == to) null else FieldChange(key, from, to)
        }
}
