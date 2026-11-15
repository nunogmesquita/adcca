package pt.adcca.model.gallery

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.Table
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.BaseEntity
import pt.adcca.model.Team

/**
 * An album of a team gallery: a title and a date, shown to the staff and the parents of every team
 * it is linked to. Its photos and videos are [GalleryItem]s.
 */
@Entity
@Table(name = "gallery_albums")
class GalleryAlbum(

    @Column(nullable = false, length = 120)
    var title: String,

    @Column(name = "taken_on", nullable = false)
    var takenOn: LocalDate,

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "gallery_album_teams",
        joinColumns = [JoinColumn(name = "album_id")],
        inverseJoinColumns = [JoinColumn(name = "team_id")],
    )
    var teams: MutableSet<Team> = mutableSetOf(),

    /** The item shown on the album card; the first photo when none was chosen. */
    @Column(name = "cover_item_id")
    var coverItemId: UUID? = null,

    @Column(name = "created_by_name")
    var createdByName: String? = null,

) : BaseEntity()
