package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.ExerciseRequest
import pt.adcca.controller.dto.ExerciseResponse
import pt.adcca.controller.dto.ExerciseSummaryResponse
import pt.adcca.controller.dto.ExerciseVersionResponse
import pt.adcca.controller.dto.RequestDiagramUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.Exercise
import pt.adcca.model.ExerciseContent
import pt.adcca.model.ExerciseVersion
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.UtPart
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.ExerciseRepository
import pt.adcca.repository.ExerciseVersionRepository

/**
 * The club's exercise library. Every coach reads it and can overwrite any exercise; each overwrite is
 * kept as a version that can be restored. Training plans hold their own copy, so nothing here changes a plan.
 */
@Service
@Suppress("TooManyFunctions")
class ExerciseLibraryService(
    private val exerciseRepository: ExerciseRepository,
    private val versionRepository: ExerciseVersionRepository,
    private val coachRepository: CoachRepository,
    private val documentService: DocumentService,
    private val validator: ExerciseContentValidator,
    private val sports: LibrarySports,
) {

    @Transactional(readOnly = true)
    fun list(
        part: String?,
        players: Int?,
        authorId: UUID?,
        query: String?,
        moment: String? = null,
        principle: String? = null,
        sport: String? = null,
    ): List<ExerciseSummaryResponse> {
        val wanted = part?.let { parsePart(it) }
        val needle = query?.trim()?.lowercase()?.ifBlank { null }
        val found = exerciseRepository.findAll().filter { e ->
            (sport == null || e.sport == sport) &&
                (wanted == null || e.part == wanted) &&
                (players == null || takes(e, players)) &&
                (authorId == null || e.createdBy == authorId) &&
                (needle == null || matches(e, needle)) &&
                trains(e, moment, principle)
        }.sortedByDescending { it.updatedAt }.take(MAX_LISTED)
        val names = authorNames(found.mapNotNull { it.createdBy })
        val urls = documentService.getDownloadUrls(found.mapNotNull { it.diagramDocumentId })
        return found.map { summary(it, names, urls) }
    }

    /** Whether the number is the exercise's, or inside its range. */
    private fun takes(exercise: Exercise, players: Int): Boolean {
        val least = exercise.players ?: return false
        return players in least..(exercise.playersMax ?: least)
    }

    private fun trains(exercise: Exercise, moment: String?, principle: String?): Boolean =
        (moment == null || exercise.details.moment == moment) &&
            (principle == null || principle in exercise.details.principles)

    private fun summary(e: Exercise, names: Map<UUID, String>, urls: Map<UUID, String>) = ExerciseSummaryResponse(
        id = e.id!!,
        name = e.name,
        part = e.part.name,
        players = e.players,
        playersMax = e.playersMax,
        durationMinutes = e.durationMinutes,
        objectives = e.objectives,
        diagramUrl = e.diagramDocumentId?.let { urls[it] },
        authorName = e.createdBy?.let { names[it] },
        authorId = e.createdBy,
        updatedAt = e.updatedAt!!,
        classified = e.classified,
        principles = e.details.principles,
        sport = e.sport,
    )

    @Transactional(readOnly = true)
    fun get(id: UUID): ExerciseResponse = toResponse(find(id))

    @Transactional
    fun create(coachId: UUID, request: ExerciseRequest): ExerciseResponse {
        val sport = sports.require(request.sport)
        val content = validator.validate(LibrarySports.forSport(request, sport))
        val exercise = Exercise(content.name, content.part, createdBy = coachId, updatedBy = coachId, sport = sport)
        exercise.apply(content)
        exerciseRepository.save(exercise)
        saveVersion(exercise, content, coachId)
        return toResponse(exercise)
    }

    /** Overwrites the exercise. An identical save adds no version. */
    @Transactional
    fun update(coachId: UUID, id: UUID, request: ExerciseRequest): ExerciseResponse {
        val exercise = find(id)
        val content = validator.validate(LibrarySports.forSport(request, exercise.sport))
        if (content != exercise.content()) overwrite(exercise, content, coachId)
        return toResponse(exercise)
    }

    /** Brings an old version back as the newest one, so the history keeps both. */
    @Transactional
    fun restore(coachId: UUID, id: UUID, versionNo: Int): ExerciseResponse {
        val exercise = find(id)
        val old = versionRepository.findByExerciseIdAndVersionNo(id, versionNo)
            ?: throw NotFoundException(Messages.EXERCISE_VERSION_NOT_FOUND)
        if (old.content != exercise.content()) overwrite(exercise, old.content, coachId)
        return toResponse(exercise)
    }

    /** Only whoever created an exercise can delete it; plans that used it keep their copy. */
    @Transactional
    fun delete(coachId: UUID, id: UUID) {
        val exercise = find(id)
        if (exercise.createdBy != coachId) throw ForbiddenException(Messages.EXERCISE_ONLY_AUTHOR_DELETES)
        exerciseRepository.delete(exercise)
    }

    fun requestDiagramUpload(coachId: UUID, request: RequestDiagramUploadRequest): UploadUrlResponse =
        documentService.requestUpload(
            entityType = EntityType.EXERCISE,
            entityId = coachId,
            docType = DocumentType.EXERCISE_DIAGRAM,
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
        )

    /** A coach confirms only the diagrams they uploaded. */
    fun confirmDiagram(coachId: UUID, documentId: UUID): DocumentResponse {
        if (documentService.entityIdOf(documentId) != coachId) {
            throw ForbiddenException(Messages.EXERCISE_DIAGRAM_NOT_YOURS)
        }
        return documentService.confirmUpload(documentId)
    }

    private fun overwrite(exercise: Exercise, content: ExerciseContent, coachId: UUID) {
        exercise.apply(content)
        exercise.currentVersion += 1
        exercise.updatedBy = coachId
        exerciseRepository.save(exercise)
        saveVersion(exercise, content, coachId)
    }

    private fun saveVersion(exercise: Exercise, content: ExerciseContent, coachId: UUID) {
        versionRepository.save(ExerciseVersion(exercise.id!!, exercise.currentVersion, content, coachId))
    }

    private fun matches(exercise: Exercise, needle: String): Boolean =
        listOf(exercise.name, exercise.objectives, exercise.description, exercise.form)
            .any { it?.lowercase()?.contains(needle) == true }

    private fun find(id: UUID): Exercise =
        exerciseRepository.findById(id).orElseThrow { NotFoundException(Messages.EXERCISE_NOT_FOUND) }

    private fun parsePart(value: String): UtPart = validator.part(value)

    private fun toResponse(exercise: Exercise): ExerciseResponse {
        val versions = versionRepository.findByExerciseIdOrderByVersionNoDesc(exercise.id!!)
        val names = authorNames(
            versions.mapNotNull { it.authorId } + listOfNotNull(exercise.createdBy, exercise.updatedBy),
        )
        return ExerciseResponse(
            id = exercise.id!!,
            name = exercise.name,
            part = exercise.part.name,
            form = exercise.form,
            space = exercise.space,
            players = exercise.players,
            playersMax = exercise.playersMax,
            constraints = exercise.constraints,
            objectives = exercise.objectives,
            description = exercise.description,
            durationMinutes = exercise.durationMinutes,
            repetitions = exercise.repetitions,
            restSeconds = exercise.restSeconds,
            diagramDocumentId = exercise.diagramDocumentId,
            diagramUrl = exercise.diagramDocumentId?.let { documentService.getDownloadUrls(listOf(it))[it] },
            details = exercise.details,
            currentVersion = exercise.currentVersion,
            authorName = exercise.createdBy?.let { names[it] },
            authorId = exercise.createdBy,
            lastEditorName = exercise.updatedBy?.let { names[it] },
            updatedAt = exercise.updatedAt!!,
            versions = versions.map {
                ExerciseVersionResponse(
                    it.versionNo,
                    it.authorId?.let { id -> names[id] },
                    it.createdAt!!,
                    it.content.name,
                )
            },
            sport = exercise.sport,
        )
    }

    private fun authorNames(ids: Collection<UUID>): Map<UUID, String> =
        coachRepository.findAllById(ids.toSet()).associate { it.id!! to coachName(it) }

    private fun coachName(coach: Coach): String = coach.name

    private companion object {
        const val MAX_LISTED = 300
    }
}
