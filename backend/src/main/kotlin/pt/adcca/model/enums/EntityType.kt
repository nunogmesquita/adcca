package pt.adcca.model.enums

enum class EntityType {
    ATHLETE,
    PARENT,
    COACH,
    NEWS,
    EQUIPMENT_ITEM,

    /** The diagrams a coach uploaded for library exercises; the entity id is the uploading coach. */
    EXERCISE,

    /** The PDFs a coach uploaded to Documentação; the entity id is the uploading coach. */
    COACH_RESOURCE,

    /** The clearance attached to an injury; the entity id is the injury. */
    INJURY,

    /** The invoice files attached to a manual financial entry (cost or revenue, coach pay included). */
    FINANCIAL_ENTRY,

    /** The invoice files attached to a parent invoice, such as the certified fatura. */
    INVOICE,

    /** The crest of an opponent club; the entity id is the club. */
    OPPONENT_CLUB,

    /** The Cartaz (poster) of a Férias Desportivas edition; the entity id is the edition. */
    FERIAS_EDITION,

    /** The photos and videos of a team gallery album; the entity id is the album. */
    GALLERY_ALBUM,

    /** The files frozen for the FPF certification; the entity id is the team, or the season for the club's. */
    CERTIFICATION,
}
