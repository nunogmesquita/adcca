package pt.adcca.service.gallery

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.GalleryAlbumDetail
import pt.adcca.controller.dto.PortalGalleryAlbum
import pt.adcca.controller.dto.PortalGalleryTeam
import pt.adcca.controller.dto.PortalGalleryTeamAlbums
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Parent
import pt.adcca.model.TeamAthlete
import pt.adcca.model.gallery.ParentGallerySeen
import pt.adcca.repository.GalleryAlbumRepository
import pt.adcca.repository.ParentGallerySeenRepository
import pt.adcca.repository.TeamAthleteRepository

/**
 * The parent portal's Galeria: the galleries of the teams the parent's children are on, while the
 * child has an ACTIVE enrollment. Read only. Opening a team marks its albums as seen; albums added
 * afterwards count as new. Any other team answers 404.
 */
@Service
class ParentGalleryService(
    private val teamAthleteRepository: TeamAthleteRepository,
    private val albumRepository: GalleryAlbumRepository,
    private val seenRepository: ParentGallerySeenRepository,
    private val galleryService: GalleryService,
) {

    @Transactional(readOnly = true)
    fun teams(parent: Parent): List<PortalGalleryTeam> {
        val seen = seenRepository.findByParentId(parent.id!!).associate { it.teamId to it.seenAt }
        return seatsByTeam(parent).map { (teamId, seats) ->
            val albums = albumRepository.findByTeamId(teamId)
            val cards = galleryService.cards(albums.take(PREVIEW_COUNT), canManage = false)
            PortalGalleryTeam(
                teamId = teamId,
                teamName = seats.first().team.name,
                athleteNames = seats.map { it.athlete.name },
                albumCount = albums.size,
                newCount = albums.count { isNew(it.createdAt!!, seen[teamId]) },
                previewUrls = cards.mapNotNull { it.coverUrl },
            )
        }
    }

    /** The team's albums, newest first, each saying whether it came after the parent's last visit. */
    @Transactional(readOnly = true)
    fun teamAlbums(parent: Parent, teamId: UUID): PortalGalleryTeamAlbums {
        val seats = seatsOf(parent, teamId)
        val previous = seenRepository.findByParentIdAndTeamId(parent.id!!, teamId)?.seenAt
        val albums = albumRepository.findByTeamId(teamId)
        val byId = albums.associateBy { it.id }
        val cards = galleryService.cards(albums, canManage = false).map { card ->
            PortalGalleryAlbum(
                id = card.id,
                title = card.title,
                takenOn = card.takenOn,
                photoCount = card.photoCount,
                videoCount = card.videoCount,
                coverUrl = card.coverUrl,
                unseen = isNew(byId.getValue(card.id).createdAt!!, previous),
            )
        }
        return PortalGalleryTeamAlbums(teamId, seats.first().team.name, seats.map { it.athlete.name }, cards)
    }

    /**
     * The parent has seen the team's albums. A call of its own, made once the page shows them: marking
     * on read would hide the "new" labels whenever the page loads twice.
     */
    @Transactional
    fun markSeen(parent: Parent, teamId: UUID) {
        seatsOf(parent, teamId)
        val now = Instant.now()
        val record = seenRepository.findByParentIdAndTeamId(parent.id!!, teamId)
        if (record == null) {
            seenRepository.save(ParentGallerySeen(parentId = parent.id!!, teamId = teamId, seenAt = now))
        } else {
            record.seenAt = now
            seenRepository.save(record)
        }
    }

    @Transactional(readOnly = true)
    fun album(parent: Parent, teamId: UUID, albumId: UUID): GalleryAlbumDetail {
        seatsOf(parent, teamId)
        return galleryService.detail(galleryService.albumOf(teamId, albumId), canManage = false)
    }

    private fun seatsByTeam(parent: Parent): Map<UUID, List<TeamAthlete>> =
        teamAthleteRepository.findGallerySeatsOfParent(parent.id!!).groupBy { it.team.id!! }

    private fun seatsOf(parent: Parent, teamId: UUID): List<TeamAthlete> =
        seatsByTeam(parent)[teamId] ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

    private fun isNew(createdAt: Instant, seenAt: Instant?) = seenAt == null || createdAt.isAfter(seenAt)

    private companion object {
        const val PREVIEW_COUNT = 3
    }
}
