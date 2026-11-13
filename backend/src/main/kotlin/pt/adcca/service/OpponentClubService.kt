package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ClubCrestUploadRequest
import pt.adcca.controller.dto.OpponentClubRequest
import pt.adcca.controller.dto.OpponentClubResponse
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.OpponentClub
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.OpponentClubRepository
import pt.adcca.service.identity.IdentityNormalizer

/**
 * The clubs ADCCA plays against. Admins and coaches keep the list together: anyone may add, rename,
 * change a crest, merge two clubs or delete a club without games. [who] is the name shown as the
 * last editor: the coach's, or "Direção" for an admin.
 */
@Service
class OpponentClubService(
    private val repository: OpponentClubRepository,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun list(): List<OpponentClubResponse> {
        val clubs = repository.findAllByOrderByNameAsc()
        val games = repository.gameCounts().associate { it.clubId to it.games }
        return responses(clubs, games)
    }

    @Transactional
    fun create(request: OpponentClubRequest, who: String): OpponentClubResponse {
        val name = nameOf(request)
        val key = keyOf(name)
        repository.findByNameKey(key)?.let { throw ConflictException(Messages.CLUB_NAME_TAKEN.format(it.name)) }
        val club = OpponentClub(name = name, nameKey = key)
        club.applyPavilion(request)
        club.updatedByName = who
        return response(repository.save(club))
    }

    @Transactional
    fun update(id: UUID, request: OpponentClubRequest, who: String): OpponentClubResponse {
        val club = find(id)
        val name = nameOf(request)
        val key = keyOf(name)
        repository.findByNameKey(key)?.takeIf { it.id != id }?.let {
            throw ConflictException(Messages.CLUB_NAME_TAKEN.format(it.name))
        }
        val renamed = club.name != name
        club.name = name
        club.nameKey = key
        club.applyPavilion(request)
        club.updatedByName = who
        repository.saveAndFlush(club)
        if (renamed) repository.renameGames(id, name)
        return response(club)
    }

    /** Only a club nobody has played can go; one with games is merged into another instead. */
    @Transactional
    fun delete(id: UUID) {
        val club = find(id)
        val games = repository.countGames(id)
        if (games > 0) throw ConflictException(Messages.CLUB_HAS_GAMES.format(games))
        club.crestDocumentId?.let(documentService::deleteDocumentAfterOwnerCommit)
        repository.delete(club)
    }

    /** Moves every game of [id] to [intoId] and deletes [id]; the kept club keeps its own crest. */
    @Transactional
    fun merge(id: UUID, intoId: UUID?, who: String): OpponentClubResponse {
        if (intoId == null || intoId == id) throw BadRequestException(Messages.CLUB_MERGE_SELF)
        val gone = find(id)
        val kept = find(intoId)
        repository.moveGames(id, intoId, kept.name)
        if (kept.crestDocumentId == null && gone.crestDocumentId != null) {
            // The kept club had no crest: take the other one's rather than lose it.
            kept.crestDocumentId = gone.crestDocumentId
        } else {
            gone.crestDocumentId?.let(documentService::deleteDocumentAfterOwnerCommit)
        }
        kept.pavilionName = kept.pavilionName ?: gone.pavilionName
        kept.pavilionMapsUrl = kept.pavilionMapsUrl ?: gone.pavilionMapsUrl
        kept.updatedByName = who
        repository.delete(gone)
        repository.flush()
        return response(kept)
    }

    @Transactional
    fun requestCrestUpload(id: UUID, request: ClubCrestUploadRequest): UploadUrlResponse {
        find(id)
        return documentService.requestUpload(
            entityType = EntityType.OPPONENT_CLUB,
            entityId = id,
            docType = DocumentType.CLUB_CREST,
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
        )
    }

    /** Confirms an uploaded crest and makes it the club's; the previous crest was removed on upload. */
    @Transactional
    fun confirmCrest(id: UUID, documentId: UUID, who: String): OpponentClubResponse {
        val club = find(id)
        if (documentService.entityIdOf(documentId) != id) throw BadRequestException(Messages.CLUB_CREST_INVALID)
        documentService.confirmUpload(documentId)
        if (!documentService.isClubCrest(documentId, id)) throw BadRequestException(Messages.CLUB_CREST_INVALID)
        club.crestDocumentId = documentId
        club.updatedByName = who
        return response(repository.save(club))
    }

    @Transactional
    fun removeCrest(id: UUID, who: String): OpponentClubResponse {
        val club = find(id)
        club.crestDocumentId?.let(documentService::deleteDocumentAfterOwnerCommit)
        club.crestDocumentId = null
        club.updatedByName = who
        return response(repository.save(club))
    }

    /** The club a game is played against; refused when it does not exist. */
    @Transactional(readOnly = true)
    fun require(id: UUID?): OpponentClub {
        if (id == null) throw BadRequestException(Messages.GAME_CLUB_REQUIRED)
        return repository.findById(id).orElseThrow { BadRequestException(Messages.GAME_CLUB_REQUIRED) }
    }

    /** Crest download links for these clubs, by club id; clubs without a crest are absent. */
    @Transactional(readOnly = true)
    fun crestUrls(clubs: Collection<OpponentClub>): Map<UUID, String> {
        val byDocument = clubs.mapNotNull { c -> c.crestDocumentId?.let { it to c.id!! } }.toMap()
        return documentService.getDownloadUrls(byDocument.keys).mapKeys { byDocument.getValue(it.key) }
    }

    fun findAll(ids: Collection<UUID>): List<OpponentClub> = repository.findAllById(ids)

    private fun find(id: UUID): OpponentClub =
        repository.findById(id).orElseThrow { NotFoundException(Messages.CLUB_NOT_FOUND) }

    private fun response(club: OpponentClub): OpponentClubResponse =
        responses(listOf(club), mapOf(club.id!! to repository.countGames(club.id!!))).single()

    private fun responses(clubs: List<OpponentClub>, games: Map<UUID, Long>): List<OpponentClubResponse> {
        val crests = crestUrls(clubs)
        return clubs.map {
            OpponentClubResponse(
                id = it.id!!,
                name = it.name,
                initials = initialsOf(it.name),
                crestUrl = crests[it.id],
                pavilionName = it.pavilionName,
                pavilionMapsUrl = it.pavilionMapsUrl,
                games = games[it.id] ?: 0,
                updatedByName = it.updatedByName,
                updatedAt = it.updatedAt,
            )
        }
    }

    private fun OpponentClub.applyPavilion(request: OpponentClubRequest) {
        pavilionName = request.pavilionName.clean()
        pavilionMapsUrl = mapsUrl(request.pavilionMapsUrl)
    }

    private fun nameOf(request: OpponentClubRequest): String =
        request.name.clean() ?: throw BadRequestException(Messages.CLUB_NAME_REQUIRED)

    private fun String?.clean() = this?.trim()?.replace(SPACES, " ")?.ifEmpty { null }

    companion object {
        private val SPACES = Regex("\\s+")
        private val NOT_LETTER = Regex("[^\\p{L}\\p{N}]")

        /** "Lamaçães FC" and "lamacaes  fc" are the same club. */
        fun keyOf(name: String): String = IdentityNormalizer.normalizeName(name) ?: name.lowercase()

        /** A link must be https, so no `javascript:` reaches a public page. */
        fun mapsUrl(raw: String?): String? {
            val url = raw?.trim()?.ifEmpty { null } ?: return null
            if (!url.startsWith("https://")) throw BadRequestException(Messages.CLUB_MAPS_URL_INVALID)
            return url
        }

        /** "GD Fontelo" → "GF", "Académico" → "AC". */
        fun initialsOf(name: String): String {
            val words = name.split(' ').map { it.replace(NOT_LETTER, "") }.filter { it.isNotEmpty() }
            return when {
                words.isEmpty() -> "?"
                words.size == 1 -> words[0].take(2)
                else -> "${words.first().first()}${words.last().first()}"
            }.uppercase()
        }
    }
}
