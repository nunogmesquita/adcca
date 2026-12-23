package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.MetricRequest
import pt.adcca.controller.dto.MetricResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.MetricDefinition
import pt.adcca.repository.MetricDefinitionRepository

/** The club's list of physical tests. The standard ones are fixed; coaches can add their own. */
@Service
class MetricService(private val metricRepository: MetricDefinitionRepository) {

    @Transactional(readOnly = true)
    fun list(coachId: UUID): List<MetricResponse> = metricRepository.findAllByOrderByBuiltinDescNameAsc()
        .filter { it.code != FitnessBattery.RSA_DECREMENT }
        .map { it.toResponse(coachId) }

    @Transactional
    fun create(coachId: UUID, request: MetricRequest): MetricResponse {
        val name = validName(request)
        val metric = MetricDefinition(
            code = uniqueCode(name),
            name = name,
            unit = request.unit?.trim()?.ifBlank { null },
            higherIsBetter = request.higherIsBetter ?: throw BadRequestException(Messages.METRIC_NAME_REQUIRED),
            createdBy = coachId,
        ).explained(request)
        return metricRepository.save(metric).toResponse(coachId)
    }

    /** Only the coach who created a test can change it (tests from before authors were kept stay open). */
    @Transactional
    fun update(coachId: UUID, id: UUID, request: MetricRequest): MetricResponse {
        val metric = metricRepository.findById(id).orElseThrow { NotFoundException(Messages.METRIC_NOT_FOUND) }
        if (metric.builtin) throw BadRequestException(Messages.METRIC_BUILTIN)
        if (!metric.editableBy(coachId)) {
            throw ForbiddenException(Messages.METRIC_ONLY_AUTHOR_EDITS)
        }
        metric.name = validName(request)
        metric.unit = request.unit?.trim()?.ifBlank { null }
        metric.higherIsBetter = request.higherIsBetter ?: throw BadRequestException(Messages.METRIC_NAME_REQUIRED)
        return metricRepository.save(metric.explained(request)).toResponse(coachId)
    }

    private fun MetricDefinition.explained(request: MetricRequest) = apply {
        purpose = request.purpose?.trim()?.ifBlank { null }
        steps = request.steps?.trim()?.ifBlank { null }
        material = request.material?.trim()?.ifBlank { null }
        expected = request.expected?.trim()?.ifBlank { null }
    }

    private fun MetricDefinition.editableBy(coachId: UUID) =
        !builtin && (createdBy == null || createdBy == coachId)

    private fun validName(request: MetricRequest): String =
        request.name?.trim()?.ifBlank { null } ?: throw BadRequestException(Messages.METRIC_NAME_REQUIRED)

    private fun uniqueCode(name: String): String {
        val base = "CUSTOM_" + name.uppercase().replace(Regex("[^A-Z0-9]+"), "_").trim('_').take(MAX_SLUG)
        var code = base
        var n = 1
        while (metricRepository.existsByCode(code)) code = "${base}_${++n}".take(MAX_CODE)
        return code
    }

    private fun MetricDefinition.toResponse(coachId: UUID) = MetricResponse(
        id = id!!,
        code = code,
        name = name,
        unit = unit,
        higherIsBetter = higherIsBetter,
        builtin = builtin,
        purpose = purpose,
        steps = steps,
        material = material,
        expected = expected,
        editable = editableBy(coachId),
    )

    private companion object {
        const val MAX_SLUG = 20
        const val MAX_CODE = 30
    }
}
