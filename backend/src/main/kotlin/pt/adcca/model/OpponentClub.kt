package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.util.UUID

/** A club ADCCA plays against, in any sport. Admins and coaches keep the list together. */
@Entity
@Table(name = "opponent_clubs")
class OpponentClub(

    @Column(nullable = false, length = 120)
    var name: String,

    /** [name] without case, accents or extra spaces: two clubs never share it. */
    @Column(name = "name_key", nullable = false, length = 120, unique = true)
    var nameKey: String,

    @Column(name = "crest_document_id")
    var crestDocumentId: UUID? = null,

    /** Where the club usually plays at home; copied into its away games. */
    @Column(name = "pavilion_name", length = 160)
    var pavilionName: String? = null,

    @Column(name = "pavilion_maps_url", length = 500)
    var pavilionMapsUrl: String? = null,

    /** The coach's name, or "Direção" for an admin, who changed the club last. */
    @Column(name = "updated_by_name", length = 120)
    var updatedByName: String? = null,

) : BaseEntity()
