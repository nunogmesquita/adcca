package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.ExerciseRequest
import pt.adcca.controller.dto.ExerciseResponse
import pt.adcca.controller.dto.ExerciseSummaryResponse
import pt.adcca.controller.dto.RequestDiagramUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.Exercise
import pt.adcca.model.ExerciseContent
import pt.adcca.model.ExerciseVersion
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.ExerciseFavouriteRepository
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
    private val favouriteRepository: ExerciseFavouriteRepository,
    private val coachRepository: CoachRepository,
    private val documentService: DocumentService,
    private val validator: ExerciseContentValidator,
    private val sports: LibrarySports,
) {

    /** The exercises that match, those [coachId] starred first and each group with the newest change first. */
    @Transactional(readOnly = true)
    fun list(
        players: Int?,
        authorId: UUID?,
        query: String?,
        sport: String? = null,
        goalkeeper: Boolean? = null,
        coachId: UUID? = null,
        favourite: Boolean = false,
    ): List<ExerciseSummaryResponse> {
        val needle = query?.trim()?.lowercase()?.ifBlank { null }
        val starred = favouritesOf(coachId)
        val found = exerciseRepository.findAll().filter { e ->
            (sport == null || e.sport == sport) &&
                (players == null || takes(e, players)) &&
                (authorId == null || e.createdBy == authorId) &&
                (needle == null || matches(e, needle)) &&
                (goalkeeper == null || e.details.goalkeeper == goalkeeper) &&
                (!favourite || e.id in starred)
        }.sortedWith(compareByDescending<Exercise> { it.id in starred }.thenByDescending { it.updatedAt })
        val names = authorNames(found.mapNotNull { it.createdBy })
        val urls = documentService.getDownloadUrls(found.mapNotNull { it.diagramDocumentId })
        return found.map { summary(it, names, urls).copy(favourite = it.id in starred) }
    }

    private fun favouritesOf(coachId: UUID?): Set<UUID> =
        coachId?.let { favouriteRepository.findByCoachId(it) }.orEmpty().map { it.exerciseId }.toSet()

    /** Whether the number is the exercise's, or inside its range. */
    private fun takes(exercise: Exercise, players: Int): Boolean {
        val least = exercise.players ?: return false
        return players in least..(exercise.playersMax ?: least)
    }

    private fun summary(e: Exercise, names: Map<UUID, String>, urls: Map<UUID, String>) = ExerciseSummaryResponse(
        id = e.id!!,
        name = e.name,
        part = e.part.name,
        players = e.players,
        playersMax = e.playersMax,
        durationSeconds = e.durationSeconds,
        objectives = e.objectives,
        diagramUrl = e.diagramDocumentId?.let { urls[it] },
        authorName = e.createdBy?.let { names[it] },
        authorId = e.createdBy,
        updatedAt = e.updatedAt!!,
        sport = e.sport,
        goalkeeper = e.details.goalkeeper,
    )

    @Transactional(readOnly = true)
    fun get(id: UUID): ExerciseResponse = toResponse(find(id))

    /** Several exercises in full, in the order asked for; one that no longer exists is left out. */
    @Transactional(readOnly = true)
    fun details(ids: List<UUID>): List<ExerciseResponse> {
        val found = exerciseRepository.findAllById(ids).associateBy { it.id }
        return toResponses(ids.distinct().mapNotNull { found[it] })
    }

    @Transactional
    fun create(coachId: UUID, request: ExerciseRequest): ExerciseResponse {
        val sport = sports.require(request.sport)
        val content = libraryContent(request, sport)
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
        val content = libraryContent(request, exercise.sport)
        if (content != exercise.content()) overwrite(exercise, content, coachId)
        return toResponse(exercise)
    }

    /** A library exercise has to say how it goes; a training's copy of an older one need not. */
    private fun libraryContent(request: ExerciseRequest, sport: String): ExerciseContent {
        val content = validator.validate(LibrarySports.forSport(request, sport))
        if (content.description == null) throw BadRequestException(Messages.EXERCISE_DESCRIPTION_REQUIRED)
        return content
    }

    /** Any coach can delete any exercise, with its versions; plans that used it keep their copy. */
    @Transactional
    fun delete(ids: List<UUID>) = exerciseRepository.deleteAll(exerciseRepository.findAllById(ids))

    /** Stars the exercise for this coach alone, or takes the star off. */
    @Transactional
    fun setFavourite(coachId: UUID, id: UUID, favourite: Boolean) {
        val exercise = find(id)
        if (favourite) {
            favouriteRepository.add(coachId, exercise.id!!)
        } else {
            favouriteRepository.deleteByCoachIdAndExerciseId(coachId, exercise.id!!)
        }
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

    private fun toResponse(exercise: Exercise): ExerciseResponse = toResponses(listOf(exercise)).single()

    private fun toResponses(exercises: List<Exercise>): List<ExerciseResponse> {
        val names = authorNames(exercises.flatMap { listOfNotNull(it.createdBy, it.updatedBy) })
        val urls = documentService.getDownloadUrls(exercises.mapNotNull { it.diagramDocumentId })
        return exercises.map { response(it, names, urls) }
    }

    private fun response(exercise: Exercise, names: Map<UUID, String>, urls: Map<UUID, String>) =
        ExerciseResponse(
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
            durationSeconds = exercise.durationSeconds,
            repetitions = exercise.repetitions,
            restSeconds = exercise.restSeconds,
            diagramDocumentId = exercise.diagramDocumentId,
            diagramUrl = exercise.diagramDocumentId?.let { urls[it] },
            details = exercise.details,
            currentVersion = exercise.currentVersion,
            authorName = exercise.createdBy?.let { names[it] },
            authorId = exercise.createdBy,
            lastEditorName = exercise.updatedBy?.let { names[it] },
            updatedAt = exercise.updatedAt!!,
            sport = exercise.sport,
            materials = exercise.materials,
            drawing = exercise.drawing,
        )

    private fun authorNames(ids: Collection<UUID>): Map<UUID, String> =
        coachRepository.findAllById(ids.toSet()).associate { it.id!! to coachName(it) }

    private fun coachName(coach: Coach): String = coach.name
}
