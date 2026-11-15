package pt.adcca.model.gallery

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID
import pt.adcca.model.BaseEntity

/** When a parent last opened a team's gallery: albums added after it show as new. */
@Entity
@Table(name = "parent_gallery_seen")
class ParentGallerySeen(

    @Column(name = "parent_id", nullable = false)
    var parentId: UUID,

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @Column(name = "seen_at", nullable = false)
    var seenAt: Instant,

) : BaseEntity()
