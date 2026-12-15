package pt.adcca.model.enums

/**
 * Which identity document an EE's or athlete's `cc` number belongs to. Most families have the
 * Portuguese Cartão de Cidadão; a few have a residence permit or a passport. [label] is the name
 * emails use.
 */
enum class IdDocumentType(val label: String) {
    CITIZEN_CARD("Cartão de Cidadão"),
    RESIDENCE_PERMIT("Título de Residência"),
    PASSPORT("Passaporte"),
}
