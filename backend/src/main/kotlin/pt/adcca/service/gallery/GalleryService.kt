package pt.adcca.service.gallery

import java.time.Duration
import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.GalleryAlbumDetail
import pt.adcca.controller.dto.GalleryAlbumRequest
import pt.adcca.controller.dto.GalleryAlbumResponse
import pt.adcca.controller.dto.GalleryItemResponse
import pt.adcca.controller.dto.GalleryItemUploadRequest
import pt.adcca.controller.dto.GalleryItemUploadResponse
import pt.adcca.controller.dto.GalleryTeamRef
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.gallery.GalleryAlbum
import pt.adcca.model.gallery.GalleryItem
import pt.adcca.model.gallery.GalleryItemKind
import pt.adcca.model.gallery.GalleryItemStatus
import pt.adcca.repository.GalleryAlbumRepository
import pt.adcca.repository.GalleryItemRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.CoachTeamAccess
import pt.adcca.service.TeamAccess
import pt.adcca.service.NoImageConsentAthlete
import pt.adcca.service.DocumentService

/** Who works on a gallery: a coach (by the team access rule) or an admin, who may have no coach record. */
data class GalleryViewer(val coachId: UUID?, val name: String?, val isAdmin: Boolean)

/**
 * The team gallery as its staff see it. Any coach who may open the team, or an admin, creates,
 * renames and deletes albums and their photos and videos; the uploader has no special rights.
 * An album can be shared with several teams of the same activity, but only teams the viewer reaches.
 */
@Service
@Suppress("TooManyFunctions")
class GalleryService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val albumRepository: GalleryAlbumRepository,
    private val itemRepository: GalleryItemRepository,
    private val documentService: DocumentService,
    private val mediaUrls: GalleryMediaUrls,
    private val imageConsentService: pt.adcca.service.ImageConsentService,
    private val teamAthleteRepository: pt.adcca.repository.TeamAthleteRepository,
) {

    @Transactional(readOnly = true)
    fun teamOptions(teamId: UUID, viewer: GalleryViewer): List<GalleryTeamRef> =
        reachableSiblings(requireTeam(teamId, viewer, TeamAccess.READ), viewer).map { GalleryTeamRef(it.id!!, it.name) }

    /** The team's players whose images may not be shown, to warn whoever uploads photos. */
    @Transactional(readOnly = true)
    fun withoutImageConsent(teamId: UUID, viewer: GalleryViewer): List<NoImageConsentAthlete> {
        requireTeam(teamId, viewer, TeamAccess.READ)
        return imageConsentService.without(teamAthleteRepository.findActiveAthleteIdsByTeamIdIn(listOf(teamId)))
    }

    @Transactional(readOnly = true)
    fun albums(teamId: UUID, viewer: GalleryViewer): List<GalleryAlbumResponse> {
        val team = requireTeam(teamId, viewer, TeamAccess.READ)
        return cards(albumRepository.findByTeamId(teamId), canManage = reaches(team, viewer, TeamAccess.WRITE))
    }

    @Transactional(readOnly = true)
    fun album(teamId: UUID, albumId: UUID, viewer: GalleryViewer): GalleryAlbumDetail {
        val team = requireTeam(teamId, viewer, TeamAccess.READ)
        return detail(albumOf(teamId, albumId), canManage = reaches(team, viewer, TeamAccess.WRITE))
    }

    @Transactional
    fun createAlbum(teamId: UUID, viewer: GalleryViewer, request: GalleryAlbumRequest): GalleryAlbumResponse {
        val team = requireTeam(teamId, viewer, TeamAccess.WRITE)
        val album = albumRepository.save(
            GalleryAlbum(
                title = request.title.trim(),
                takenOn = request.takenOn,
                teams = chosenTeams(team, viewer, request.teamIds, kept = emptySet()).toMutableSet(),
                createdByName = viewer.name,
            ),
        )
        return cards(listOf(album), canManage = true).single()
    }

    /** Renames, re-dates or re-shares an album; teams the viewer cannot reach stay as they were. */
    @Transactional
    fun updateAlbum(
        teamId: UUID,
        albumId: UUID,
        viewer: GalleryViewer,
        request: GalleryAlbumRequest,
    ): GalleryAlbumResponse {
        val team = requireTeam(teamId, viewer, TeamAccess.WRITE)
        val album = albumOf(teamId, albumId)
        val kept = album.teams.filterNot { reaches(it, viewer, TeamAccess.WRITE) }
        album.title = request.title.trim()
        album.takenOn = request.takenOn
        album.teams = chosenTeams(team, viewer, request.teamIds, kept.toSet()).toMutableSet()
        return cards(listOf(albumRepository.save(album)), canManage = true).single()
    }

    @Transactional
    fun deleteAlbum(teamId: UUID, albumId: UUID, viewer: GalleryViewer) {
        requireTeam(teamId, viewer, TeamAccess.WRITE)
        val album = albumOf(teamId, albumId)
        deleteWithFiles(album)
    }

    /** Removes an album and every file it holds; also used when its last team is deleted. */
    @Transactional
    fun deleteWithFiles(album: GalleryAlbum) {
        val items = itemRepository.findByAlbumId(album.id!!)
        album.coverItemId = null
        albumRepository.saveAndFlush(album)
        itemRepository.deleteAll(items)
        itemRepository.flush()
        documentService.deleteDocuments(items.flatMap { listOf(it.mediaDocumentId, it.thumbDocumentId) })
        albumRepository.delete(album)
    }

    @Transactional
    fun requestItemUpload(
        teamId: UUID,
        albumId: UUID,
        viewer: GalleryViewer,
        request: GalleryItemUploadRequest,
    ): GalleryItemUploadResponse {
        requireTeam(teamId, viewer, TeamAccess.WRITE)
        val album = albumOf(teamId, albumId)
        validate(request)
        dropAbandonedUploads(album.id!!)
        val media = documentService.requestUpload(
            entityType = EntityType.GALLERY_ALBUM,
            entityId = album.id!!,
            docType = DocumentType.GALLERY_MEDIA,
            fileName = request.fileName.trim(),
            contentType = request.contentType,
            fileSize = request.fileSize,
        )
        val thumb = documentService.requestUpload(
            entityType = EntityType.GALLERY_ALBUM,
            entityId = album.id!!,
            docType = DocumentType.GALLERY_THUMB,
            fileName = "miniatura.jpg",
            contentType = THUMB_CONTENT_TYPE,
            fileSize = request.thumbSize,
        )
        val item = itemRepository.save(
            GalleryItem(
                album = album,
                kind = request.kind,
                mediaDocumentId = UUID.fromString(media.documentId),
                thumbDocumentId = UUID.fromString(thumb.documentId),
                sizeBytes = request.fileSize,
                width = request.width,
                height = request.height,
                durationSeconds = if (request.kind == GalleryItemKind.VIDEO) request.durationSeconds else null,
                uploadedByName = viewer.name,
            ),
        )
        return GalleryItemUploadResponse(itemId = item.id!!, media = media, thumb = thumb)
    }

    /** Both files reached storage: the item shows in the album. Confirming twice is harmless. */
    @Transactional
    fun confirmItem(teamId: UUID, albumId: UUID, itemId: UUID, viewer: GalleryViewer): GalleryItemResponse {
        requireTeam(teamId, viewer, TeamAccess.WRITE)
        val album = albumOf(teamId, albumId)
        val item = itemOf(album, itemId)
        documentService.confirmUpload(item.mediaDocumentId)
        documentService.confirmUpload(item.thumbDocumentId)
        item.status = GalleryItemStatus.ACTIVE
        itemRepository.save(item)
        return items(album, listOf(item)).single()
    }

    @Transactional
    fun deleteItem(teamId: UUID, albumId: UUID, itemId: UUID, viewer: GalleryViewer) {
        requireTeam(teamId, viewer, TeamAccess.WRITE)
        val album = albumOf(teamId, albumId)
        val item = itemOf(album, itemId)
        if (album.coverItemId == item.id) {
            album.coverItemId = null
            albumRepository.saveAndFlush(album)
        }
        itemRepository.delete(item)
        itemRepository.flush()
        documentService.deleteDocuments(listOf(item.mediaDocumentId, item.thumbDocumentId))
    }

    @Transactional
    fun setCover(teamId: UUID, albumId: UUID, itemId: UUID, viewer: GalleryViewer): GalleryAlbumResponse {
        requireTeam(teamId, viewer, TeamAccess.WRITE)
        val album = albumOf(teamId, albumId)
        val item = itemOf(album, itemId)
        if (item.kind != GalleryItemKind.PHOTO || item.status != GalleryItemStatus.ACTIVE) {
            throw BadRequestException(Messages.GALLERY_COVER_NOT_PHOTO)
        }
        album.coverItemId = item.id
        return cards(listOf(albumRepository.save(album)), canManage = true).single()
    }

    // ---- Shared with the parent portal ----

    /** Album cards with their counts and cover, in the order given. */
    @Transactional(readOnly = true)
    fun cards(albums: List<GalleryAlbum>, canManage: Boolean): List<GalleryAlbumResponse> {
        if (albums.isEmpty()) return emptyList()
        val ids = albums.map { it.id!! }
        val counts = itemRepository.countsByAlbum(ids).associateBy { it.albumId }
        val active = itemRepository.findActiveByAlbumIds(ids).groupBy { it.album.id!! }
        val covers = albums.mapNotNull { album ->
            val items = active[album.id].orEmpty()
            val cover = items.firstOrNull { it.id == album.coverItemId }
                ?: items.firstOrNull { it.kind == GalleryItemKind.PHOTO }
                ?: items.firstOrNull()
            cover?.let { album.id!! to it.thumbDocumentId }
        }.toMap()
        val urls = mediaUrls.urls(documentService.findAll(covers.values))
        return albums.map { album ->
            GalleryAlbumResponse(
                id = album.id!!,
                title = album.title,
                takenOn = album.takenOn,
                teams = album.teams.sortedBy { it.name }.map { GalleryTeamRef(it.id!!, it.name) },
                photoCount = counts[album.id]?.photos ?: 0,
                videoCount = counts[album.id]?.videos ?: 0,
                coverUrl = covers[album.id]?.let { urls[it] },
                createdByName = album.createdByName,
                createdAt = album.createdAt!!,
                canManage = canManage,
            )
        }
    }

    @Transactional(readOnly = true)
    fun detail(album: GalleryAlbum, canManage: Boolean): GalleryAlbumDetail {
        val items = itemRepository.findByAlbumIdAndStatusOrderByCreatedAtAsc(album.id!!, GalleryItemStatus.ACTIVE)
        return GalleryAlbumDetail(cards(listOf(album), canManage).single(), items(album, items))
    }

    /** [albumId] when it is shared with [teamId]; 404 otherwise, so ids of other teams cannot be probed. */
    @Transactional(readOnly = true)
    fun albumOf(teamId: UUID, albumId: UUID): GalleryAlbum {
        val album = albumRepository.findWithTeams(albumId)
        if (album == null || album.teams.none { it.id == teamId }) {
            throw NotFoundException(Messages.GALLERY_ALBUM_NOT_FOUND)
        }
        return album
    }

    private fun items(album: GalleryAlbum, items: List<GalleryItem>): List<GalleryItemResponse> {
        val urls = mediaUrls.urls(
            documentService.findAll(items.flatMap { listOf(it.mediaDocumentId, it.thumbDocumentId) }),
        )
        return items.map {
            GalleryItemResponse(
                id = it.id!!,
                kind = it.kind,
                thumbUrl = urls[it.thumbDocumentId],
                mediaUrl = urls[it.mediaDocumentId],
                width = it.width,
                height = it.height,
                durationSeconds = it.durationSeconds,
                cover = album.coverItemId == it.id,
                createdAt = it.createdAt!!,
            )
        }
    }

    private fun requireTeam(teamId: UUID, viewer: GalleryViewer, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        if (viewer.isAdmin) return team
        coachTeamAccess.require(team, viewer.coachId ?: throw ForbiddenException(CoachTeamAccess.FORBIDDEN), access)
        return team
    }

    /** An admin reaches every team; a coach by the team access rule. */
    private fun reaches(team: Team, viewer: GalleryViewer, access: TeamAccess): Boolean {
        val coachId = viewer.coachId
        return viewer.isAdmin || coachId != null && when (access) {
            TeamAccess.READ -> coachTeamAccess.canRead(team, coachId)
            TeamAccess.WRITE -> coachTeamAccess.canWrite(team, coachId)
        }
    }

    /** The teams of the activity an album may be shared with: those the viewer may change. */
    private fun reachableSiblings(team: Team, viewer: GalleryViewer): List<Team> =
        teamRepository.findByActivityIdWithDetails(team.activity.id!!)
            .filter { reaches(it, viewer, TeamAccess.WRITE) }
            .sortedBy { it.name }

    private fun chosenTeams(team: Team, viewer: GalleryViewer, teamIds: Set<UUID>, kept: Set<Team>): Set<Team> {
        val reachable = reachableSiblings(team, viewer).associateBy { it.id!! }
        if (teamIds.isEmpty() || teamIds.any { it !in reachable }) {
            throw BadRequestException(Messages.GALLERY_TEAMS_INVALID)
        }
        return teamIds.map { reachable.getValue(it) }.toSet() + kept
    }

    private fun itemOf(album: GalleryAlbum, itemId: UUID): GalleryItem =
        itemRepository.findById(itemId).orElse(null)?.takeIf { it.album.id == album.id }
            ?: throw NotFoundException(Messages.GALLERY_ITEM_NOT_FOUND)

    private fun validate(request: GalleryItemUploadRequest) {
        val type = request.contentType.lowercase().substringBefore(';').trim()
        when (request.kind) {
            GalleryItemKind.PHOTO ->
                if (type != THUMB_CONTENT_TYPE || request.fileSize > MAX_PHOTO_BYTES) {
                    throw BadRequestException(Messages.GALLERY_PHOTO_INVALID)
                }
            GalleryItemKind.VIDEO ->
                if (type !in DocumentService.GALLERY_VIDEO_CONTENT_TYPES || request.durationSeconds == null) {
                    throw BadRequestException(Messages.GALLERY_VIDEO_INVALID)
                }
        }
        if (request.thumbSize > MAX_THUMB_BYTES) throw BadRequestException(Messages.GALLERY_THUMB_TOO_LARGE)
    }

    /** Uploads left half-done a day ago will never be confirmed: their rows and files go. */
    private fun dropAbandonedUploads(albumId: UUID) {
        val stale = itemRepository.findByAlbumIdAndStatusAndCreatedAtBefore(
            albumId,
            GalleryItemStatus.PENDING,
            Instant.now().minus(ABANDONED_AFTER),
        )
        if (stale.isEmpty()) return
        itemRepository.deleteAll(stale)
        itemRepository.flush()
        documentService.deleteDocuments(stale.flatMap { listOf(it.mediaDocumentId, it.thumbDocumentId) })
    }

    private companion object {
        const val THUMB_CONTENT_TYPE = "image/jpeg"
        const val MAX_PHOTO_BYTES = 8L * 1024 * 1024
        const val MAX_THUMB_BYTES = 2L * 1024 * 1024
        val ABANDONED_AFTER: Duration = Duration.ofDays(1)
    }
}
