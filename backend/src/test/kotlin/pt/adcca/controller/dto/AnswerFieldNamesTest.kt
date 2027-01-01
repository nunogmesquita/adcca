package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider

/**
 * In an answer, `isOpen` goes out as `open` unless the field says its name, and the site then reads a
 * field that is never there. Requests are left out: they are read by the name they have in the class.
 */
class AnswerFieldNamesTest {

    /** The site reads this one without the "is". */
    private val sentWithoutIs = listOf("SeasonResponse.isActive")

    @Test
    fun `a field whose name starts with is says the name it is sent under`() {
        val unnamed = answers().flatMap { answer ->
            answer.declaredMethods
                .filter { it.name.matches(Regex("is[A-Z].*")) && it.parameterCount == 0 }
                .filterNot { it.isAnnotationPresent(JsonProperty::class.java) }
                .map { "${answer.simpleName}.${it.name}" }
        }

        assertThat(unnamed).containsExactlyInAnyOrderElementsOf(sentWithoutIs)
    }

    private fun answers(): List<Class<*>> =
        ClassPathScanningCandidateComponentProvider(false)
            .apply { addIncludeFilter { _, _ -> true } }
            .findCandidateComponents("pt.adcca.controller.dto")
            .map { Class.forName(it.beanClassName) }
            .filterNot { it.simpleName.endsWith("Request") }
}
