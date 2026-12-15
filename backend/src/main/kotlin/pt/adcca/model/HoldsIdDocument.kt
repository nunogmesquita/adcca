package pt.adcca.model

import pt.adcca.model.enums.IdDocumentType

/** An EE or athlete: a person with one identity document, its type and its number. */
interface HoldsIdDocument {
    var idDocumentType: IdDocumentType
    var cc: String?
}
