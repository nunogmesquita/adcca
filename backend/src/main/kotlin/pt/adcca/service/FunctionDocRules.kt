package pt.adcca.service

import java.util.UUID
import pt.adcca.controller.dto.SaveFunctionDocRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.FunctionColumn
import pt.adcca.model.FunctionDocContent
import pt.adcca.model.FunctionMoment
import pt.adcca.model.enums.FunctionDocKind

/** What a Funções document may contain, and how one is started or copied. */
object FunctionDocRules {
    const val MAX_MOMENTS = 12
    const val MAX_COLUMNS = 12
    const val MAX_TASKS = 20
    const val MAX_TASK_LENGTH = 200
    const val MAX_MOMENT_NAME = 40
    const val MAX_ID = 40
    const val MAX_LABEL = 60
    const val MAX_NOTES = 2000

    private const val VACANT_PREFIX = "v-"

    /** A document nobody has saved yet: the usual moments and no tasks. */
    fun starter(kind: FunctionDocKind): FunctionDocContent {
        val names = when (kind) {
            FunctionDocKind.GAME -> listOf("Pré-jogo", "Durante o jogo", "Intervalo", "Fim do jogo")
            FunctionDocKind.TRAINING -> listOf("Antes do treino", "Durante o treino", "Fim do treino")
        }
        return FunctionDocContent(moments = names.mapIndexed { i, name -> FunctionMoment("m${i + 1}", name) })
    }

    /** The content the coach sent, checked against the team's staff, or a [BadRequestException]. */
    fun validated(request: SaveFunctionDocRequest, staffIds: Set<UUID>): FunctionDocContent {
        val moments = validMoments(request)
        val columns = validColumns(request, staffIds)
        val momentIds = moments.map { it.id }.toSet()
        val columnIds = columns.map { it.id }.toSet()

        val cells = request.cells.orEmpty()
            .filterKeys { it in momentIds }
            .mapValues { (_, byColumn) -> validCells(byColumn.filterKeys { it in columnIds }) }
            .filterValues { it.isNotEmpty() }

        val notes = request.notes.orEmpty().trim()
        if (notes.length > MAX_NOTES) throw BadRequestException(Messages.FUNCTION_DOC_NOTES.format(MAX_NOTES))
        return FunctionDocContent(moments, columns, cells, notes)
    }

    /** A person on a team's staff as a copy sees them: their roles, in the order they are listed. */
    data class StaffRoles(val coachId: UUID, val name: String, val roles: List<String>)

    /**
     * [source] for use on another team. A column keeps its person when they are on the target team.
     * Otherwise it goes to the target's person with the same role: the source person's first role
     * someone free on the target has, falling back to their next. Two or more columns after the same
     * role are paired by name only when the target has as many free people with it. A column that
     * finds nobody stays vacant, named by [vacantLabel], so the tasks written for that role are kept.
     */
    fun copied(
        source: FunctionDocContent,
        sourceStaff: List<StaffRoles>,
        targetStaff: List<StaffRoles>,
        vacantLabel: (FunctionColumn) -> String,
    ): FunctionDocContent {
        val targetIds = targetStaff.map { it.coachId }.toSet()
        val assigned = byRole(source.columns, sourceStaff, targetStaff)
        val remapped = source.columns.map { column ->
            val person = assigned[column.id]
            when {
                column.coachId != null && column.coachId in targetIds -> column
                person != null -> FunctionColumn(id = person.toString(), coachId = person)
                else -> FunctionColumn(
                    id = VACANT_PREFIX + UUID.randomUUID(),
                    coachId = null,
                    label = vacantLabel(column),
                )
            }
        }
        val newIdOf = source.columns.map { it.id }.zip(remapped.map { it.id }).toMap()
        val cells = source.cells.mapValues { (_, byColumn) ->
            byColumn.mapNotNull { (columnId, tasks) -> newIdOf[columnId]?.let { it to tasks } }.toMap()
        }
        return source.copy(columns = remapped.distinctBy { it.id }, cells = cells)
    }

    /** For each source column whose person is not on the target team, the target person who takes it. */
    private fun byRole(
        columns: List<FunctionColumn>,
        sourceStaff: List<StaffRoles>,
        targetStaff: List<StaffRoles>,
    ): Map<String, UUID> {
        val targetIds = targetStaff.map { it.coachId }.toSet()
        val bySource = sourceStaff.associateBy { it.coachId }
        val taken = columns.mapNotNull { it.coachId }.filter { it in targetIds }.toMutableSet()
        val free = targetStaff.filter { it.coachId !in taken }
        val wanted = columns.filter { it.coachId != null && it.coachId !in targetIds }.mapNotNull { column ->
            val roles = bySource[column.coachId]?.roles.orEmpty()
            roles.firstOrNull { role -> free.any { role in it.roles } }?.let { column to it }
        }
        val assigned = mutableMapOf<String, UUID>()
        wanted.groupBy({ it.second }, { it.first }).forEach { (role, group) ->
            val people = free.filter { it.coachId !in taken && role in it.roles }.sortedBy { it.name.lowercase() }
            if (people.size != group.size) return@forEach
            val ordered = group.sortedBy { bySource[it.coachId]?.name?.lowercase().orEmpty() }
            ordered.zip(people).forEach { (column, person) ->
                assigned[column.id] = person.coachId
                taken += person.coachId
            }
        }
        return assigned
    }

    private fun FunctionMoment.isValid() =
        id.isNotEmpty() && id.length <= MAX_ID && name.isNotEmpty() && name.length <= MAX_MOMENT_NAME

    private fun validMoments(request: SaveFunctionDocRequest): List<FunctionMoment> {
        val moments = request.moments.orEmpty().map {
            FunctionMoment(id = it.id.orEmpty().trim(), name = it.name.orEmpty().trim())
        }
        val invalid = moments.isEmpty() || moments.size > MAX_MOMENTS || moments.any { !it.isValid() }
        if (invalid) throw BadRequestException(Messages.FUNCTION_DOC_MOMENTS.format(MAX_MOMENTS, MAX_MOMENT_NAME))
        if (moments.map { it.id }.toSet().size != moments.size) {
            throw BadRequestException(Messages.FUNCTION_DOC_MOMENT_DUPLICATE)
        }
        return moments
    }

    private fun validColumns(request: SaveFunctionDocRequest, staffIds: Set<UUID>): List<FunctionColumn> {
        val requested = request.columns.orEmpty()
        if (requested.size > MAX_COLUMNS) throw BadRequestException(Messages.FUNCTION_DOC_COLUMNS.format(MAX_COLUMNS))
        val columns = requested.map { column ->
            if (column.coachId != null) {
                if (column.coachId !in staffIds) throw BadRequestException(Messages.FUNCTION_DOC_COLUMN_INVALID)
                FunctionColumn(id = column.coachId.toString(), coachId = column.coachId)
            } else {
                val id = column.id.orEmpty().trim()
                val label = column.label.orEmpty().trim()
                val invalid = !id.startsWith(VACANT_PREFIX) || id.length > MAX_ID ||
                    label.isEmpty() || label.length > MAX_LABEL
                if (invalid) throw BadRequestException(Messages.FUNCTION_DOC_COLUMN_INVALID)
                FunctionColumn(id = id, label = label)
            }
        }
        if (columns.map { it.id }.toSet().size != columns.size) {
            throw BadRequestException(Messages.FUNCTION_DOC_COLUMN_DUPLICATE)
        }
        return columns
    }

    private fun validCells(byColumn: Map<String, List<String>>): Map<String, List<String>> =
        byColumn
            .mapValues { (_, tasks) -> tasks.map { it.trim() }.filter { it.isNotEmpty() } }
            .filterValues { it.isNotEmpty() }
            .onEach { (_, tasks) ->
                if (tasks.size > MAX_TASKS || tasks.any { it.length > MAX_TASK_LENGTH }) {
                    throw BadRequestException(Messages.FUNCTION_DOC_TASKS.format(MAX_TASKS, MAX_TASK_LENGTH))
                }
            }
}
