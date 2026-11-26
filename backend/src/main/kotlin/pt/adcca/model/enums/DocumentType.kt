package pt.adcca.model.enums

enum class DocumentType {
    PHOTO,
    CITIZEN_CARD,
    TPTD_CERTIFICATE,
    UEFA_LICENSE,
    CRIMINAL_RECORD,
    LINK_DECLARATION,
    SBV_DIPLOMA,
    SECURITY_COURSE,
    PHYSIO_LICENCE,
    NEWS_IMAGE,
    EQUIPMENT_IMAGE,
    EXERCISE_DIAGRAM,
    COACH_RESOURCE,
    MEDICAL_CLEARANCE,
    INVOICE_DOCUMENT,
    CLUB_CREST,

    /** The Cartaz of a Férias Desportivas edition. */
    FERIAS_POSTER,

    /** A gallery photo (the browser-resized copy) or video (the original file). */
    GALLERY_MEDIA,

    /** The small JPEG a gallery grid shows for a photo or video. */
    GALLERY_THUMB,
}
