package pt.adcca.service.parentportal

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.doReturn
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.PortalCampOptions
import pt.adcca.model.Athlete
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

/** Which holiday camps the portal offers a family: an open edition a child is of age for, and their bookings. */
class ParentPortalCampOptionsServiceTest {

    private val portalService: ParentPortalService = mock()
    private val feriasEditions: FeriasDesportivasEditionRepository = mock()
    private val coloniasEditions: ColoniasEditionRepository = mock()
    private val feriasBookings: FeriasDesportivasEnrollmentRepository = mock()
    private val coloniasBookings: ColoniasEnrollmentRepository = mock()
    private val service = ParentPortalCampOptionsService(
        portalService, feriasEditions, coloniasEditions, feriasBookings, coloniasBookings,
    )

    private val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }

    /** July 2026 camps: 6 to 13 in the year they start. */
    private val july = mock<FeriasDesportivasEdition> { on { startDate } doReturn LocalDate.of(2026, 7, 6) }

    private fun child(born: LocalDate, schoolYear: String? = null, deleted: Boolean = false) =
        Athlete(name = "Rui", birthDate = born, gender = Gender.M, parent = parent).apply {
            this.schoolYear = schoolYear
            if (deleted) deletedAt = Instant.parse("2026-01-01T00:00:00Z")
        }

    @BeforeEach
    fun nothingByDefault() {
        whenever(portalService.mainChildren(parent)).thenReturn(emptyList())
        whenever(portalService.camps(parent)).thenReturn(emptyList())
        whenever(feriasEditions.findByIsOpenTrue()).thenReturn(emptyList())
        whenever(coloniasEditions.findByIsOpenTrue()).thenReturn(emptyList())
        whenever(feriasBookings.findByParentId(parent.id!!)).thenReturn(emptyList())
        whenever(coloniasBookings.findByParentId(parent.id!!)).thenReturn(emptyList())
    }

    @Test
    fun `an open Férias edition is offered when a child is of age for it`() {
        whenever(feriasEditions.findByIsOpenTrue()).thenReturn(listOf(july))
        whenever(portalService.mainChildren(parent)).thenReturn(listOf(child(LocalDate.of(2016, 3, 1))))

        assertEquals(PortalCampOptions(feriasDesportivas = true, colonias = false, hasBookings = false), service.options(parent))
    }

    @Test
    fun `no Férias for a child too young or too old, or one who has left`() {
        whenever(feriasEditions.findByIsOpenTrue()).thenReturn(listOf(july))
        whenever(portalService.mainChildren(parent)).thenReturn(
            listOf(
                child(LocalDate.of(2021, 1, 1)),
                child(LocalDate.of(2012, 12, 31)),
                child(LocalDate.of(2016, 3, 1), deleted = true),
            ),
        )

        assertEquals(false, service.options(parent).feriasDesportivas)
    }

    @Test
    fun `Colónias are offered with an open edition and a child in a school year it takes`() {
        whenever(portalService.mainChildren(parent)).thenReturn(listOf(child(LocalDate.of(2017, 3, 1), "ANO_3")))
        assertEquals(false, service.options(parent).colonias)

        whenever(coloniasEditions.findByIsOpenTrue()).thenReturn(listOf(mock<ColoniasEdition>()))
        assertEquals(true, service.options(parent).colonias)

        whenever(portalService.mainChildren(parent)).thenReturn(listOf(child(LocalDate.of(2015, 3, 1), "ANO_5")))
        assertEquals(false, service.options(parent).colonias)
    }

    @Test
    fun `a family with a booking sees the camps page, co-guarded children's included`() {
        assertEquals(false, service.options(parent).hasBookings)

        whenever(portalService.camps(parent)).thenReturn(listOf(mock()))
        assertEquals(true, service.options(parent).hasBookings)
    }
}
