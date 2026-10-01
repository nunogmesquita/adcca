package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.ParentFields
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import java.time.LocalDate

class ParentFieldUpdaterTest {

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
            cc = "12345678ZZ9",
            ccValidity = LocalDate.of(2030, 12, 31),
            relation = "PAI",
            whatsAppConsent = true,
            address = "Rua das Flores, 10",
            postalCode = "4780-123",
            city = "Santo Tirso",
        )

        ParentFieldUpdater.apply(parent, fields)

        assertEquals("New Name", parent.name)
        assertEquals("new@example.com", parent.email)
        assertEquals("912345678", parent.phone)
        assertEquals("123456789", parent.nif)
        assertEquals("12345678ZZ9", parent.cc)
        assertEquals(LocalDate.of(2030, 12, 31), parent.ccValidity)
        assertEquals("Rua das Flores, 10", parent.address)
        assertEquals("4780-123", parent.postalCode)
        assertEquals("Santo Tirso", parent.city)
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
            cc = "12345678ZZ9"
            address = "Rua Velha"
            postalCode = "1000-001"
            city = "Porto"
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
            address = "",
            postalCode = "  ",
            city = "",
        )

        ParentFieldUpdater.apply(parent, fields)

        assertNull(parent.phone)
        assertNull(parent.nif)
        assertNull(parent.cc)
        assertNull(parent.ccValidity)
        assertNull(parent.address)
        assertNull(parent.postalCode)
        assertNull(parent.city)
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

        ParentFieldUpdater.apply(parent, fields)

        assertNull(parent.phone)
        assertNull(parent.nif)
        assertNull(parent.cc)
        assertEquals(ParentRelation.TUTOR, parent.relation)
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
        override val address: String? = null,
        override val postalCode: String? = null,
        override val city: String? = null,
    ) : ParentFields
}
