package pt.adcca.controller

import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.GalleryAlbumDetail
import pt.adcca.controller.dto.PortalGalleryTeam
import pt.adcca.controller.dto.PortalGalleryTeamAlbums
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.gallery.ParentGalleryService
import pt.adcca.service.parentportal.ParentPortalAuth

/** The parent portal's Galeria: the team galleries of the parent's children, read only. */
@RestController
@RequestMapping("/api/v1/parent/gallery")
class ParentGalleryController(
    private val auth: ParentPortalAuth,
    private val service: ParentGalleryService,
) {

    @GetMapping
    fun teams(@RequestHeader(HEADER, required = false) token: String?): List<PortalGalleryTeam> =
        service.teams(auth.parent(token))

    @GetMapping("/teams/{teamId}")
    fun team(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable teamId: UUID,
    ): PortalGalleryTeamAlbums = service.teamAlbums(auth.parent(token), teamId)

    @PostMapping("/teams/{teamId}/seen")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun seen(@RequestHeader(HEADER, required = false) token: String?, @PathVariable teamId: UUID) =
        service.markSeen(auth.parent(token), teamId)

    @GetMapping("/teams/{teamId}/albums/{albumId}")
    fun album(
        @RequestHeader(HEADER, required = false) token: String?,
        @PathVariable teamId: UUID,
        @PathVariable albumId: UUID,
    ): GalleryAlbumDetail = service.album(auth.parent(token), teamId, albumId)

    private companion object {
        const val HEADER = ParentVerificationTokenService.HEADER
    }
}
