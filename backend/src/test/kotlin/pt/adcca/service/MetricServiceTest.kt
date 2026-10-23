package pt.adcca.service

import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.MetricRequest
import pt.adcca.error.ForbiddenException
import pt.adcca.model.MetricDefinition
import pt.adcca.repository.MetricDefinitionRepository

class MetricServiceTest {

    private val repository: MetricDefinitionRepository = mock {
        on { save(any<MetricDefinition>()) }.thenAnswer { it.arguments[0] }
    }
    private val service = MetricService(repository)
    private val author = UUID.randomUUID()
    private val request = MetricRequest(name = "Flexões em 1 min", unit = "rep", higherIsBetter = true)

    private fun metric(createdBy: UUID?) = MetricDefinition(
        code = "CUSTOM_FLEXOES", name = "Flexões", higherIsBetter = true, createdBy = createdBy,
    ).apply { id = UUID.randomUUID() }

    private fun given(metric: MetricDefinition) =
        whenever(repository.findById(metric.id!!)).thenReturn(Optional.of(metric))

    @Test
    fun `the author can rename their test`() {
        val metric = metric(author).also(::given)

        assertEquals("Flexões em 1 min", service.update(author, metric.id!!, request).name)
    }

    @Test
    fun `another coach cannot change it`() {
        val metric = metric(author).also(::given)

        assertThrows(ForbiddenException::class.java) { service.update(UUID.randomUUID(), metric.id!!, request) }
        assertEquals("Flexões", metric.name)
        verify(repository, never()).save(any<MetricDefinition>())
    }

    @Test
    fun `a test without a recorded author stays editable`() {
        val metric = metric(null).also(::given)

        assertEquals("Flexões em 1 min", service.update(UUID.randomUUID(), metric.id!!, request).name)
    }
}
