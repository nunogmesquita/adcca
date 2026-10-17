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
) {

    @Transactional(readOnly = true)
    fun list(part: String?, players: Int?, authorId: UUID?, query: String?): List<ExerciseSummaryResponse> {
        val wanted = part?.let { parsePart(it) }
        val needle = query?.trim()?.lowercase()?.ifBlank { null }
        val found = exerciseRepository.findAll().filter { e ->
            (wanted == null || e.part == wanted) &&
                (players == null || e.players == players) &&
                (authorId == null || e.createdBy == authorId) &&
                (needle == null || matches(e, needle))
        }.sortedByDescending { it.updatedAt }.take(MAX_LISTED)
        val names = authorNames(found.mapNotNull { it.updatedBy })
        val urls = documentService.getDownloadUrls(found.mapNotNull { it.diagramDocumentId })
        return found.map { e ->
            ExerciseSummaryResponse(
                id = e.id!!,
                name = e.name,
                part = e.part.name,
                players = e.players,
                durationMinutes = e.durationMinutes,
                objectives = e.objectives,
                diagramUrl = e.diagramDocumentId?.let { urls[it] },
                authorName = e.updatedBy?.let { names[it] },
                authorId = e.updatedBy,
                updatedAt = e.updatedAt!!,
            )
        }
    }

    @Transactional(readOnly = true)
    fun get(id: UUID): ExerciseResponse = toResponse(find(id))

    @Transactional
    fun create(coachId: UUID, request: ExerciseRequest): ExerciseResponse {
        val content = validated(request)
        val exercise = Exercise(content.name, content.part, createdBy = coachId, updatedBy = coachId)
        exercise.apply(content)
        exerciseRepository.save(exercise)
        saveVersion(exercise, content, coachId)
        return toResponse(exercise)
    }

    /** Overwrites the exercise. An identical save adds no version. */
    @Transactional
    fun update(coachId: UUID, id: UUID, request: ExerciseRequest): ExerciseResponse {
        val exercise = find(id)
        val content = validated(request)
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

    private fun parsePart(value: String): UtPart =
        UtPart.entries.firstOrNull { it.name == value } ?: throw BadRequestException(invalid("parte"))

    private fun invalid(field: String) = Messages.EXERCISE_FIELD_INVALID.format(field)

    private fun validated(request: ExerciseRequest): ExerciseContent {
        val name = request.name?.trim().orEmpty()
        if (name.isEmpty()) throw BadRequestException(Messages.EXERCISE_NAME_REQUIRED)
        if (name.length > MAX_NAME) throw BadRequestException(invalid("nome"))
        val part = parsePart(request.part.orEmpty())
        within(request.players, 0..MAX_PLAYERS, "nº de jogadores")
        within(request.durationMinutes, 0..MAX_MINUTES, "duração")
        within(request.repetitions, 1..MAX_REPETITIONS, "frequência")
        within(request.restSeconds, 0..MAX_REST, "pausa")
        request.diagramDocumentId?.let { documentService.validateExerciseDiagram(it) }
        return ExerciseContent(
            name = name,
            part = part,
            form = short(request.form, "forma"),
            space = short(request.space, "espaço"),
            players = request.players,
            constraints = long(request.constraints, "condicionantes"),
            objectives = long(request.objectives, "objetivos"),
            description = long(request.description, "descrição"),
            durationMinutes = request.durationMinutes,
            repetitions = request.repetitions,
            restSeconds = request.restSeconds,
            diagramDocumentId = request.diagramDocumentId,
        )
    }

    private fun within(value: Int?, range: IntRange, field: String) {
        if (value != null && value !in range) throw BadRequestException(invalid(field))
    }

    private fun short(value: String?, field: String): String? = text(value, MAX_SHORT, field)

    private fun long(value: String?, field: String): String? = text(value, MAX_LONG, field)

    private fun text(value: String?, max: Int, field: String): String? {
        val trimmed = value?.trim()?.ifBlank { null }
        if (trimmed != null && trimmed.length > max) throw BadRequestException(invalid(field))
        return trimmed
    }

    private fun toResponse(exercise: Exercise): ExerciseResponse {
        val versions = versionRepository.findByExerciseIdOrderByVersionNoDesc(exercise.id!!)
        val names = authorNames(versions.mapNotNull { it.authorId } + listOfNotNull(exercise.updatedBy))
        return ExerciseResponse(
            id = exercise.id!!,
            name = exercise.name,
            part = exercise.part.name,
            form = exercise.form,
            space = exercise.space,
            players = exercise.players,
            constraints = exercise.constraints,
            objectives = exercise.objectives,
            description = exercise.description,
            durationMinutes = exercise.durationMinutes,
            repetitions = exercise.repetitions,
            restSeconds = exercise.restSeconds,
            diagramDocumentId = exercise.diagramDocumentId,
            diagramUrl = exercise.diagramDocumentId?.let { documentService.getDownloadUrls(listOf(it))[it] },
            currentVersion = exercise.currentVersion,
            authorName = exercise.updatedBy?.let { names[it] },
            authorId = exercise.updatedBy,
            updatedAt = exercise.updatedAt!!,
            versions = versions.map {
                ExerciseVersionResponse(
                    it.versionNo,
                    it.authorId?.let { id -> names[id] },
                    it.createdAt!!,
                    it.content.name,
                )
            },
        )
    }

    private fun authorNames(ids: Collection<UUID>): Map<UUID, String> =
        coachRepository.findAllById(ids.toSet()).associate { it.id!! to coachName(it) }

    private fun coachName(coach: Coach): String = coach.name

    private companion object {
        const val MAX_LISTED = 300
        const val MAX_NAME = 160
        const val MAX_SHORT = 160
        const val MAX_LONG = 4000
        const val MAX_PLAYERS = 40
        const val MAX_MINUTES = 300
        const val MAX_REPETITIONS = 99
        const val MAX_REST = 3600
    }
}
