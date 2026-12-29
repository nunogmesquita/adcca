package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.ParentFields
import pt.adcca.model.Parent
import pt.adcca.model.enums.IdDocumentType
import pt.adcca.model.enums.ParentRelation

class ParentDetailsTest {

    @Test
    fun `apply sets all fields correctly`() {
        val parent = Parent(
            name = "Old Name",
            email = "old@example.com",
            relation = ParentRelation.MAE,
        )

        val fields = TestParentFields(
            name = "  New Name  ",
            email = "  New@Example.COM  ",
            phone = "912345678",
            nif = "123456789",
            cc = "123456789ZZ1",
            ccValidity = LocalDate.of(2030, 12, 31),
            relation = "PAI",
            whatsAppConsent = true,
        )

        fields.applyTo(parent)

        assertEquals("New Name", parent.name)
        assertEquals("new@example.com", parent.email)
        assertEquals("912345678", parent.phone)
        assertEquals("123456789", parent.nif)
        assertEquals("123456789ZZ1", parent.cc)
        assertEquals(LocalDate.of(2030, 12, 31), parent.ccValidity)
        assertEquals(ParentRelation.PAI, parent.relation)
        assertEquals(true, parent.whatsAppConsent)
    }

    @Test
    fun `apply normalizes blank optional fields to null`() {
        val parent = Parent(
            name = "Name",
            email = "email@test.com",
            relation = ParentRelation.PAI,
        ).apply {
            phone = "912345678"
            nif = "123456789"
            cc = "123456789ZZ1"
        }

        val fields = TestParentFields(
            name = "Name",
            email = "email@test.com",
            phone = "",
            nif = "  ",
            cc = "",
            ccValidity = null,
            relation = "PAI",
            whatsAppConsent = false,
        )

        fields.applyTo(parent)

        assertNull(parent.phone)
        assertNull(parent.nif)
        assertNull(parent.cc)
        assertNull(parent.ccValidity)
    }

    @Test
    fun `apply handles null optional fields`() {
        val parent = Parent(
            name = "Name",
            email = "email@test.com",
            relation = ParentRelation.MAE,
        ).apply {
            phone = "912345678"
            nif = "123456789"
        }

        val fields = TestParentFields(
            name = "Name",
            email = "email@test.com",
            phone = null,
            nif = null,
            cc = null,
            ccValidity = null,
            relation = "TUTOR",
            whatsAppConsent = false,
        )

        fields.applyTo(parent)

        assertNull(parent.phone)
        assertNull(parent.nif)
        assertNull(parent.cc)
        assertEquals(ParentRelation.TUTOR, parent.relation)
    }

    @Test
    fun `keeping takes what was typed and leaves the rest as it is on file`() {
        val onFile = Parent(
            name = "Marta Costa",
            email = "marta@example.com",
            phone = "912345678",
            nif = "501442600",
            cc = "P4821937",
            idDocumentType = IdDocumentType.PASSPORT,
            ccValidity = LocalDate.of(2031, 5, 20),
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        val blanks = ParentDetails(
            name = "Marta Costa",
            phone = "",
            nif = " ",
            cc = "",
            idDocumentType = IdDocumentType.CITIZEN_CARD,
            relation = ParentRelation.TUTOR,
        )
        val asOnFile = ParentDetails(
            name = "Marta Costa",
            phone = "912345678",
            nif = "501442600",
            cc = "P4821937",
            idDocumentType = IdDocumentType.PASSPORT,
            ccValidity = LocalDate.of(2031, 5, 20),
            relation = ParentRelation.TUTOR,
            whatsAppConsent = true,
        )

        assertEquals(asOnFile, blanks.keeping(onFile))
        val typed = asOnFile.copy(phone = "919876543", cc = "30042118 5 ZW1", idDocumentType = IdDocumentType.CITIZEN_CARD)
        assertEquals(typed, typed.keeping(onFile))
    }

    private data class TestParentFields(
        override val name: String,
        override val email: String,
        override val phone: String?,
        override val nif: String?,
        override val cc: String?,
        override val ccValidity: LocalDate?,
        override val relation: String,
        override val whatsAppConsent: Boolean,
        override val idDocumentType: IdDocumentType? = null,
    ) : ParentFields
}
