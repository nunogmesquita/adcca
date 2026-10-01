package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

class AthleteFactoryTest {

    private val parent = Parent(
        name = "Maria Silva",
        email = "maria@test.com",
        phone = "912345678",
        nif = null,
        cc = null,
        ccValidity = null,
        relation = ParentRelation.MAE,
        whatsAppConsent = false,
    ).apply { id = UUID.randomUUID() }

    @Test
    fun `should create athlete with all fields populated`() {
        // When
        val athlete = AthleteFactory.create(
            name = " João Silva ",
            birthDate = LocalDate.of(2015, 5, 10),
            gender = "M",
            schoolYear = "ANO_4",
            nif = "123456789",
            cc = "12345678",
            ccValidity = LocalDate.of(2030, 1, 1),
            niss = "12345678901",
            healthNumber = "123456789",
            address = " Rua Principal 5 ",
            zipCode = " 4000-100 ",
            city = " Porto ",
            phone = "912345678",
            height = 140,
            weight = 35,
            isCaldinhasStudent = true,
            parent = parent,
        )

        // Then
        assertEquals("João Silva", athlete.name) // trimmed
        assertEquals(LocalDate.of(2015, 5, 10), athlete.birthDate)
        assertEquals(Gender.M, athlete.gender)
        assertEquals("ANO_4", athlete.schoolYear)
        assertEquals("123456789", athlete.nif)
        assertEquals("12345678", athlete.cc)
        assertEquals(LocalDate.of(2030, 1, 1), athlete.ccValidity)
        assertEquals("12345678901", athlete.niss)
        assertEquals("123456789", athlete.healthNumber)
        assertEquals("Rua Principal 5", athlete.address) // trimmed
        assertEquals("4000-100", athlete.zipCode) // trimmed
        assertEquals("Porto", athlete.city) // trimmed
        assertEquals("912345678", athlete.phone)
        assertEquals(140, athlete.height)
        assertEquals(35, athlete.weight)
        assertEquals(true, athlete.isCaldinhasStudent)
        assertEquals(parent, athlete.parent)
    }

    @Test
    fun `should convert blank optional strings to null`() {
        // When
        val athlete = AthleteFactory.create(
            name = "Ana",
            birthDate = LocalDate.of(2016, 3, 20),
            gender = "F",
            schoolYear = null,
            nif = "",
            cc = "  ",
            ccValidity = null,
            niss = "",
            healthNumber = "  ",
            address = "  ",
            zipCode = "",
            city = "",
            phone = " ",
            height = null,
            weight = null,
            isCaldinhasStudent = false,
            parent = parent,
        )

        // Then
        assertEquals("Ana", athlete.name)
        assertEquals(Gender.F, athlete.gender)
        assertNull(athlete.schoolYear)
        assertNull(athlete.nif)
        assertNull(athlete.cc)
        assertNull(athlete.ccValidity)
        assertNull(athlete.niss)
        assertNull(athlete.healthNumber)
        assertNull(athlete.address)
        assertNull(athlete.zipCode)
        assertNull(athlete.city)
        assertNull(athlete.phone)
        assertNull(athlete.height)
        assertNull(athlete.weight)
        assertEquals(false, athlete.isCaldinhasStudent)
    }

    @Test
    fun `should handle null optional fields`() {
        // When
        val athlete = AthleteFactory.create(
            name = "Pedro",
            birthDate = LocalDate.of(2017, 8, 15),
            gender = "M",
            schoolYear = "ANO_1",
            nif = null,
            cc = null,
            ccValidity = null,
            niss = null,
            healthNumber = null,
            address = null,
            zipCode = null,
            city = null,
            phone = null,
            height = null,
            weight = null,
            isCaldinhasStudent = false,
            parent = parent,
        )

        // Then
        assertEquals("Pedro", athlete.name)
        assertNull(athlete.nif)
        assertNull(athlete.cc)
        assertNull(athlete.niss)
        assertNull(athlete.healthNumber)
        assertNull(athlete.address)
        assertNull(athlete.zipCode)
        assertNull(athlete.city)
        assertNull(athlete.phone)
        assertNull(athlete.height)
        assertNull(athlete.weight)
    }
}
