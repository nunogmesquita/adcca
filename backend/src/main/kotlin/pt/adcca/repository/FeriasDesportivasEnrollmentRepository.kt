package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FeriasDesportivasEnrollment
import java.util.UUID

interface FeriasDesportivasEnrollmentRepository : JpaRepository<FeriasDesportivasEnrollment, UUID> {
    fun findByEditionId(editionId: UUID): List<FeriasDesportivasEnrollment>
    fun findByParentId(parentId: UUID): List<FeriasDesportivasEnrollment>
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<FeriasDesportivasEnrollment>
    fun countByEditionId(editionId: UUID): Long
}
