package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.gallery.GalleryAlbum
import pt.adcca.model.gallery.GalleryItem
import pt.adcca.model.gallery.GalleryItemStatus
import pt.adcca.model.gallery.ParentGallerySeen

interface GalleryAlbumRepository : JpaRepository<GalleryAlbum, UUID> {

    /** The albums of [teamId], newest first, with their teams. */
    @Query(
        """
        SELECT DISTINCT a FROM GalleryAlbum a
        LEFT JOIN FETCH a.teams
        WHERE EXISTS (SELECT 1 FROM a.teams t WHERE t.id = :teamId)
        ORDER BY a.takenOn DESC, a.createdAt DESC
        """,
    )
    fun findByTeamId(teamId: UUID): List<GalleryAlbum>

    @Query("SELECT a FROM GalleryAlbum a LEFT JOIN FETCH a.teams WHERE a.id = :id")
    fun findWithTeams(id: UUID): GalleryAlbum?
}

/** How many active photos and videos an album has. */
interface AlbumCounts {
    val albumId: UUID
    val photos: Long
    val videos: Long
}

interface GalleryItemRepository : JpaRepository<GalleryItem, UUID> {

    fun findByAlbumIdAndStatusOrderByCreatedAtAsc(albumId: UUID, status: GalleryItemStatus): List<GalleryItem>

    fun findByAlbumId(albumId: UUID): List<GalleryItem>

    @Query(
        """
        SELECT i.album.id AS albumId,
               SUM(CASE WHEN i.kind = pt.adcca.model.gallery.GalleryItemKind.PHOTO THEN 1 ELSE 0 END) AS photos,
               SUM(CASE WHEN i.kind = pt.adcca.model.gallery.GalleryItemKind.VIDEO THEN 1 ELSE 0 END) AS videos
        FROM GalleryItem i
        WHERE i.album.id IN :albumIds AND i.status = pt.adcca.model.gallery.GalleryItemStatus.ACTIVE
        GROUP BY i.album.id
        """,
    )
    fun countsByAlbum(albumIds: Collection<UUID>): List<AlbumCounts>

    /** The first active photo of each album, the cover when none was chosen. */
    @Query(
        """
        SELECT i FROM GalleryItem i
        WHERE i.album.id IN :albumIds AND i.status = pt.adcca.model.gallery.GalleryItemStatus.ACTIVE
        ORDER BY i.createdAt ASC
        """,
    )
    fun findActiveByAlbumIds(albumIds: Collection<UUID>): List<GalleryItem>

    /** Uploads that never finished, left by a closed page or a dropped connection. */
    fun findByAlbumIdAndStatusAndCreatedAtBefore(
        albumId: UUID,
        status: GalleryItemStatus,
        before: Instant,
    ): List<GalleryItem>
}

interface ParentGallerySeenRepository : JpaRepository<ParentGallerySeen, UUID> {

    fun findByParentId(parentId: UUID): List<ParentGallerySeen>

    fun findByParentIdAndTeamId(parentId: UUID, teamId: UUID): ParentGallerySeen?

    @Modifying
    @Query("DELETE FROM ParentGallerySeen s WHERE s.parentId = :parentId")
    fun deleteByParentId(parentId: UUID)
}
