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
        (EntityType.entries - OWN_DOOR_ENTITY_TYPES).forEach { entityType ->
            (DocumentType.entries - OWN_DOOR_DOCUMENT_TYPES).forEach { docType ->
                val violations = validator.validate(request(entityType.name, docType.name))
                assertTrue(violations.isEmpty(), "$entityType/$docType: $violations")
            }
        }
    }

    @Test
    fun `gallery files only come through the team gallery, not this general door`() {
        assertTrue(validator.validate(request("GALLERY_ALBUM", "PHOTO")).isNotEmpty())
        assertTrue(validator.validate(request("ATHLETE", "GALLERY_MEDIA")).isNotEmpty())
        assertTrue(validator.validate(request("ATHLETE", "GALLERY_THUMB")).isNotEmpty())
    }

    @Test
    fun `a clearance only comes through its injury, not this general door`() {
        assertTrue(validator.validate(request("INJURY", "PHOTO")).isNotEmpty())
        assertTrue(validator.validate(request("ATHLETE", "MEDICAL_CLEARANCE")).isNotEmpty())
    }

    @Test
    fun `invoice files only come through their entry or invoice, not this general door`() {
        assertTrue(validator.validate(request("FINANCIAL_ENTRY", "PHOTO")).isNotEmpty())
        assertTrue(validator.validate(request("INVOICE", "PHOTO")).isNotEmpty())
        assertTrue(validator.validate(request("ATHLETE", "INVOICE_DOCUMENT")).isNotEmpty())
    }

    @Test
    fun `a club crest only comes through its club, not this general door`() {
        assertTrue(validator.validate(request("OPPONENT_CLUB", "PHOTO")).isNotEmpty())
        assertTrue(validator.validate(request("NEWS", "CLUB_CREST")).isNotEmpty())
    }

    @Test
    fun `certification files only come through the certification page, not this general door`() {
        assertTrue(validator.validate(request("CERTIFICATION", "PHOTO")).isNotEmpty())
        assertTrue(validator.validate(request("ATHLETE", "CERT_DOSSIER")).isNotEmpty())
    }

    @Test
    fun `unknown types are rejected`() {
        assertEquals(2, validator.validate(request("INVOICE", "PASSPORT")).size)
    }

    private companion object {
        /** Kept out of the general door: each has endpoints of its own that check the owner. */
        val OWN_DOOR_ENTITY_TYPES =
            setOf(
                EntityType.INJURY,
                EntityType.FINANCIAL_ENTRY,
                EntityType.INVOICE,
                EntityType.OPPONENT_CLUB,
                EntityType.GALLERY_ALBUM,
                EntityType.CERTIFICATION,
            )
        val OWN_DOOR_DOCUMENT_TYPES = setOf(
            DocumentType.CERT_DOSSIER,
            DocumentType.CERT_INJURIES,
            DocumentType.CERT_WEEK_MAP,
            DocumentType.CERT_WEEK_MAP_DONE,
            DocumentType.MEDICAL_CLEARANCE,
            DocumentType.INVOICE_DOCUMENT,
            DocumentType.CLUB_CREST,
            DocumentType.GALLERY_MEDIA,
            DocumentType.GALLERY_THUMB,
        )
    }
}
