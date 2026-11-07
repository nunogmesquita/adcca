package pt.adcca.migration

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.core.io.support.PathMatchingResourcePatternResolver

/** The seeded Documentação entries are public links only; the course documents must stay out. */
class CoachResourceSeedTest {

    private val seed: String = PathMatchingResourcePatternResolver()
        .getResources("classpath:db/migration/V1__initial_schema.sql")
        .single()
        .getContentAsString(Charsets.UTF_8)
        .lines()
        .filter { it.startsWith("INSERT INTO public.coach_resources ") }
        .joinToString("\n")

    @Test
    fun `every entry is a distinct https link`() {
        val urls = Regex("""'(\w+://[^']+)'""").findAll(seed).map { it.groupValues[1] }.toList()

        assertTrue(urls.size >= 30, "seeded ${urls.size} links")
        assertTrue(urls.all { it.startsWith("https://") })
        assertEquals(urls.size, urls.toSet().size)
    }

    @Test
    fun `nothing comes from the UEFA C course or the FPF`() {
        assertFalse(Regex("UEFA C|FPF|AF Braga|Etapas", RegexOption.IGNORE_CASE).containsMatchIn(seed))
    }
}
