package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.CampRefund
import pt.adcca.model.CampRefundSource
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.CampRefundRepository
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.ParentRepository

class CampRefundControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc

    @Autowired private lateinit var parentRepository: ParentRepository

    @Autowired private lateinit var editionRepository: ColoniasEditionRepository

    @Autowired private lateinit var enrollmentRepository: ColoniasEnrollmentRepository

    @Autowired private lateinit var refundRepository: CampRefundRepository

    @Test
    fun `a Colónias refund is listed with its camp until it is marked done`() {
        val stamp = System.nanoTime()
        val parent = parentRepository.save(
            Parent(name = "Refund $stamp", email = "refund-$stamp@test.com", relation = ParentRelation.MAE),
        )
        val edition = editionRepository.save(
            ColoniasEdition(
                name = "Colónias $stamp",
                startDate = LocalDate.of(2099, 7, 6),
                endDate = LocalDate.of(2099, 7, 10),
                season = "2098/2099",
                price = BigDecimal("130.00"),
            ),
        )
        val place = enrollmentRepository.save(
            ColoniasEnrollment(
                edition = edition,
                parent = parent,
                childName = "Rita $stamp",
                childBirthDate = LocalDate.of(2016, 3, 15),
                amount = BigDecimal("130.00"),
                billingMonth = "2099-07",
            ),
        )
        val refund = refundRepository.save(
            CampRefund(
                coloniasEnrollment = place,
                source = CampRefundSource.REDUCTION,
                amount = BigDecimal("130.00"),
                reason = "Inscrição cancelada depois de paga",
            ),
        )

        mockMvc.get("/api/v1/admin/camp-refunds?kind=COLONIAS&editionId=${edition.id}").andExpect {
            status { isOk() }
            jsonPath("$[0].id") { value(refund.id.toString()) }
            jsonPath("$[0].kind") { value("COLONIAS") }
            jsonPath("$[0].childName") { value("Rita $stamp") }
        }
        mockMvc.get("/api/v1/admin/camp-refunds?kind=FERIAS&editionId=${edition.id}").andExpect {
            jsonPath("$.length()") { value(0) }
        }

        mockMvc.put("/api/v1/admin/camp-refunds/${refund.id}/done").andExpect { status { isOk() } }

        mockMvc.get("/api/v1/admin/camp-refunds?editionId=${edition.id}").andExpect {
            jsonPath("$.length()") { value(0) }
        }
    }
}
