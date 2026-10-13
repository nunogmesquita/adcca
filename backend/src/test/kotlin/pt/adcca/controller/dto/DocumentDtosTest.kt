package pt.adcca.controller.dto

import jakarta.validation.Validation
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType

class DocumentDtosTest {

    private val validator = Validation.buildDefaultValidatorFactory().validator

    private fun request(entityType: String, docType: String) = RequestUploadUrlRequest(
        entityType = entityType,
        entityId = "00000000-0000-0000-0000-000000000001",
        docType = docType,
        fileName = "file.pdf",
        contentType = "application/pdf",
        fileSize = 1024,
    )

    @Test
    fun `every entity type and document type passes validation`() {
        // Coach certificates, criminal records and equipment images used to fail with a 400.
        EntityType.entries.forEach { entityType ->
            DocumentType.entries.forEach { docType ->
                val violations = validator.validate(request(entityType.name, docType.name))
                assertTrue(violations.isEmpty(), "$entityType/$docType: $violations")
            }
        }
    }

    @Test
    fun `unknown types are rejected`() {
        assertEquals(2, validator.validate(request("INVOICE", "PASSPORT")).size)
    }
}
