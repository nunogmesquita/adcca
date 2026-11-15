package pt.adcca.controller.dto

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.gallery.GalleryItemKind

data class GalleryTeamRef(val id: UUID, val name: String)

data class GalleryAlbumRequest(
    @field:NotBlank @field:Size(max = 120) val title: String,
    @field:NotNull val takenOn: LocalDate,
    @field:NotEmpty val teamIds: Set<UUID>,
)

data class GalleryAlbumResponse(
    val id: UUID,
    val title: String,
    val takenOn: LocalDate,
    val teams: List<GalleryTeamRef>,
    val photoCount: Long,
    val videoCount: Long,
    val coverUrl: String?,
    val createdByName: String?,
    val createdAt: Instant,
    val canManage: Boolean,
)

data class GalleryItemResponse(
    val id: UUID,
    val kind: GalleryItemKind,
    val thumbUrl: String?,
    val mediaUrl: String?,
    val width: Int?,
    val height: Int?,
    val durationSeconds: Int?,
    val cover: Boolean,
    val createdAt: Instant,
)

data class GalleryAlbumDetail(
    val album: GalleryAlbumResponse,
    val items: List<GalleryItemResponse>,
)

/** One photo or video to upload: the file itself plus its JPEG thumbnail. */
data class GalleryItemUploadRequest(
    @field:NotNull val kind: GalleryItemKind,
    @field:NotBlank @field:Size(max = 255) val fileName: String,
    @field:NotBlank val contentType: String,
    @field:Positive val fileSize: Long,
    @field:Positive val thumbSize: Long,
    @field:Min(1) val width: Int? = null,
    @field:Min(1) val height: Int? = null,
    @field:Min(0) @field:Max(MAX_VIDEO_SECONDS) val durationSeconds: Int? = null,
) {
    companion object {
        /** Five minutes, the longest video a coach can share. */
        const val MAX_VIDEO_SECONDS = 300L
    }
}

data class GalleryItemUploadResponse(
    val itemId: UUID,
    val media: UploadUrlResponse,
    val thumb: UploadUrlResponse,
)

data class GalleryCoverRequest(@field:NotNull val itemId: UUID)

/** A team the parent's child is on, as the portal's Galeria lists it. */
data class PortalGalleryTeam(
    val teamId: UUID,
    val teamName: String,
    val athleteNames: List<String>,
    val albumCount: Int,
    val newCount: Int,
    val previewUrls: List<String>,
)

data class PortalGalleryAlbum(
    val id: UUID,
    val title: String,
    val takenOn: LocalDate,
    val photoCount: Long,
    val videoCount: Long,
    val coverUrl: String?,
    val unseen: Boolean,
)

data class PortalGalleryTeamAlbums(
    val teamId: UUID,
    val teamName: String,
    val athleteNames: List<String>,
    val albums: List<PortalGalleryAlbum>,
)
