package pt.adcca.repository

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

class ParentRepositoryEmailIT : IntegrationTestBase() {

    @Autowired private lateinit var parentRepository: ParentRepository

    @Test
    fun `finds a parent whatever the case the email was stored or asked in`() {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "Rui", email = "Rui.Costa@Example.pt", relation = ParentRelation.PAI),
        )

        assertEquals(parent.id, parentRepository.findByEmail("rui.costa@example.pt").get().id)
        assertEquals(parent.id, parentRepository.findByEmail("RUI.COSTA@EXAMPLE.PT").get().id)
        assertEquals(parent.id, parentRepository.findByEmailIncludingDeleted("rui.costa@example.pt").get().id)
    }

    @Test
    fun `does not find an archived parent through the active lookup`() {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "Ana", email = "ana@example.pt", relation = ParentRelation.MAE),
        )
        parent.deletedAt = java.time.Instant.now()
        parentRepository.saveAndFlush(parent)

        assertTrue(parentRepository.findByEmail("ANA@example.pt").isEmpty)
        assertTrue(parentRepository.findByEmailIncludingDeleted("ANA@example.pt").isPresent)
    }
}
