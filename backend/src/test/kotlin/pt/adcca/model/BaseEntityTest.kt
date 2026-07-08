package pt.adcca.model

import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.time.Instant

class BaseEntityTest {

    @Test
    fun `Should set timestamps on prePersist`() {
        // Given
        val entity = TestEntity()

        // When
        entity.prePersist()

        // Then
        assertNotNull(entity.createdAt)
        assertNotNull(entity.updatedAt)
    }

    @Test
    fun `Should update updatedAt on preUpdate`() {
        // Given
        val entity = TestEntity()
        entity.prePersist()
        val originalUpdatedAt = entity.updatedAt!!

        // Small delay to ensure different timestamp
        Thread.sleep(10)

        // When
        entity.preUpdate()

        // Then
        assertTrue(entity.updatedAt!!.isAfter(originalUpdatedAt))
    }

    private class TestEntity : BaseEntity()
}
