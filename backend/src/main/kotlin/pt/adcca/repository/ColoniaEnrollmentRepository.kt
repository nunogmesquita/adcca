package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.ColoniaEnrollment
import java.util.UUID

interface ColoniaEnrollmentRepository : JpaRepository<ColoniaEnrollment, UUID> {
    fun findByEditionId(editionId: UUID): List<ColoniaEnrollment>
    fun findByParentId(parentId: UUID): List<ColoniaEnrollment>
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<ColoniaEnrollment>
    fun countByEditionId(editionId: UUID): Long
}
