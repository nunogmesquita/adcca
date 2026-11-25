package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.GalleryAlbumDetail
import pt.adcca.controller.dto.GalleryAlbumRequest
import pt.adcca.controller.dto.GalleryAlbumResponse
import pt.adcca.controller.dto.GalleryCoverRequest
import pt.adcca.controller.dto.GalleryItemResponse
import pt.adcca.controller.dto.GalleryItemUploadRequest
import pt.adcca.controller.dto.GalleryItemUploadResponse
import pt.adcca.controller.dto.GalleryTeamRef
import pt.adcca.service.CoachAuthService
import pt.adcca.service.gallery.GalleryService
import pt.adcca.service.gallery.GalleryViewer

/** A team's gallery for its staff and the admins: albums of photos and videos the parents can see. */
@RestController
@RequestMapping("/api/v1/coach/teams/{teamId}/gallery")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
@Suppress("TooManyFunctions")
class GalleryController(
    private val coachAuthService: CoachAuthService,
    private val service: GalleryService,
) {

    private fun viewer(jwt: Jwt?): GalleryViewer {
        val isAdmin = SecurityContextHolder.getContext().authentication?.authorities
            ?.any { it.authority == "ROLE_ADMIN" } == true
        val coach = coachAuthService.findCoach(jwt)
        return GalleryViewer(coachId = coach?.id, name = coach?.name, isAdmin = isAdmin)
    }

    /** The teams of the same activity an album may be shared with. */
    @GetMapping("/teams")
    fun teams(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<GalleryTeamRef> =
        service.teamOptions(teamId, viewer(jwt))

    /** Players of the team whose guardian did not authorise images: shown where photos are uploaded. */
    @GetMapping("/no-image-consent")
    fun withoutImageConsent(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
    ): List<pt.adcca.service.NoImageConsentAthlete> = service.withoutImageConsent(teamId, viewer(jwt))

    @GetMapping("/albums")
    fun albums(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<GalleryAlbumResponse> =
        service.albums(teamId, viewer(jwt))

    @PostMapping("/albums")
    @ResponseStatus(HttpStatus.CREATED)
    fun createAlbum(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: GalleryAlbumRequest,
    ): GalleryAlbumResponse = service.createAlbum(teamId, viewer(jwt), request)

    @GetMapping("/albums/{albumId}")
    fun album(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable albumId: UUID,
    ): GalleryAlbumDetail = service.album(teamId, albumId, viewer(jwt))

    @PutMapping("/albums/{albumId}")
    fun updateAlbum(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable albumId: UUID,
        @Valid @RequestBody request: GalleryAlbumRequest,
    ): GalleryAlbumResponse = service.updateAlbum(teamId, albumId, viewer(jwt), request)

    @DeleteMapping("/albums/{albumId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteAlbum(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID, @PathVariable albumId: UUID) =
        service.deleteAlbum(teamId, albumId, viewer(jwt))

    @PutMapping("/albums/{albumId}/cover")
    fun cover(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable albumId: UUID,
        @Valid @RequestBody request: GalleryCoverRequest,
    ): GalleryAlbumResponse = service.setCover(teamId, albumId, request.itemId, viewer(jwt))

    @PostMapping("/albums/{albumId}/items")
    fun requestUpload(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable albumId: UUID,
        @Valid @RequestBody request: GalleryItemUploadRequest,
    ): GalleryItemUploadResponse = service.requestItemUpload(teamId, albumId, viewer(jwt), request)

    @PostMapping("/albums/{albumId}/items/{itemId}/confirm")
    fun confirm(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable albumId: UUID,
        @PathVariable itemId: UUID,
    ): GalleryItemResponse = service.confirmItem(teamId, albumId, itemId, viewer(jwt))

    @DeleteMapping("/albums/{albumId}/items/{itemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteItem(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable albumId: UUID,
        @PathVariable itemId: UUID,
    ) = service.deleteItem(teamId, albumId, itemId, viewer(jwt))
}
