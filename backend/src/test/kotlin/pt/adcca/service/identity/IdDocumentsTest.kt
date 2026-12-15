package pt.adcca.service.identity

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow
import org.junit.jupiter.api.assertThrows
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.Parent
import pt.adcca.model.enums.IdDocumentType
import pt.adcca.model.enums.ParentRelation

class IdDocumentsTest {

    private fun parent() = Parent(name = "Ana", email = "ana@test.com", relation = ParentRelation.MAE)

    @Test
    fun `CC check digit follows the published algorithm`() {
        assertTrue(IdDocuments.hasValidCheckDigit("00000000 0 ZZ4"))
        assertTrue(IdDocuments.hasValidCheckDigit("12345678 9ZZ1"))
        assertFalse(IdDocuments.hasValidCheckDigit("12345678 9ZZ2"))
        assertFalse(IdDocuments.hasValidCheckDigit("12345678"))
    }

    @Test
    fun `residence permit and passport take letters and digits of their own lengths`() {
        assertTrue(IdDocuments.hasValidFormat(IdDocumentType.RESIDENCE_PERMIT, "R0583921"))
        assertFalse(IdDocuments.hasValidFormat(IdDocumentType.RESIDENCE_PERMIT, "R0583"))
        assertTrue(IdDocuments.hasValidFormat(IdDocumentType.PASSPORT, "P4821937"))
        assertFalse(IdDocuments.hasValidFormat(IdDocumentType.PASSPORT, "P4821937123"))
    }

    @Test
    fun `non-CC numbers are stored upper case without separators`() {
        assertEquals("AB123456", IdDocuments.normalize(IdDocumentType.PASSPORT, " ab-12 3456 "))
        assertEquals("12345678 9ZZ1", IdDocuments.normalize(IdDocumentType.CITIZEN_CARD, " 12345678 9zz1 "))
        assertEquals(null, IdDocuments.normalize(IdDocumentType.PASSPORT, "  "))
    }

    @Test
    fun `a new number must pass its type's rules`() {
        val p = parent()
        val e = assertThrows<BadRequestException> { p.setIdDocument(IdDocumentType.PASSPORT, "P1") }
        assertEquals(Messages.PASSPORT_INVALID, e.message)
        assertThrows<BadRequestException> { p.setIdDocument(IdDocumentType.CITIZEN_CARD, "12345678 9ZZ2") }
        p.setIdDocument(IdDocumentType.PASSPORT, "p4821937")
        assertEquals(IdDocumentType.PASSPORT, p.idDocumentType)
        assertEquals("P4821937", p.cc)
    }

    @Test
    fun `a number already on file is not re-checked, and a null type keeps the current one`() {
        val p = parent().apply { cc = "12345678 9ZZ2" }
        assertDoesNotThrow { p.setIdDocument(null, "12345678 9ZZ2") }
        assertEquals(IdDocumentType.CITIZEN_CARD, p.idDocumentType)
        // Changing only the type makes it a new document, so it is checked.
        assertThrows<BadRequestException> { p.setIdDocument(IdDocumentType.PASSPORT, "12345678 9ZZ2") }
    }
}
