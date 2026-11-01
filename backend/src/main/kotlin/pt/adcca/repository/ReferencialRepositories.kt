package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.ReferencialAction
import pt.adcca.model.ReferencialFundamento
import pt.adcca.model.ReferencialMoment
import pt.adcca.model.ReferencialPrinciple

interface ReferencialMomentRepository : JpaRepository<ReferencialMoment, String> {
    fun findAllByOrderByPosition(): List<ReferencialMoment>
}

interface ReferencialPrincipleRepository : JpaRepository<ReferencialPrinciple, String> {
    @Query("SELECT DISTINCT p FROM ReferencialPrinciple p LEFT JOIN FETCH p.fundamentos ORDER BY p.position")
    fun findAllWithFundamentos(): List<ReferencialPrinciple>
}

interface ReferencialFundamentoRepository : JpaRepository<ReferencialFundamento, String> {
    fun findAllByOrderByPosition(): List<ReferencialFundamento>
}

interface ReferencialActionRepository : JpaRepository<ReferencialAction, String> {
    fun findAllByOrderByPosition(): List<ReferencialAction>
}
