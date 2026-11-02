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
}
