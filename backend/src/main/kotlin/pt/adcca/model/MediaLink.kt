package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.util.UUID

/** A link to a recording kept elsewhere, for one calendar event. */
@Entity
@Table(name = "media_links")
class MediaLink(

    @Column(name = "event_id", nullable = false)
    var eventId: UUID,

    @Column(nullable = false, length = 500)
    var url: String,

    @Column(length = 120)
    var label: String? = null,

    /** For a game: the second of the video at which the match kicks off. */
    @Column(name = "kickoff_offset_seconds")
    var kickoffOffsetSeconds: Int? = null,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

) : BaseEntity()
