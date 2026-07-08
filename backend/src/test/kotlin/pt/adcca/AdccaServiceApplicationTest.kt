package pt.adcca

import org.junit.jupiter.api.Test

class AdccaServiceApplicationTest {

    @Test
    fun `Should have a valid main class`() {
        // Given
        val app = AdccaServiceApplication()

        // Then
        assert(app != null)
    }
}
