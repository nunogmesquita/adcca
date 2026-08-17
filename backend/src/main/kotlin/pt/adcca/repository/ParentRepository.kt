package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Parent
import java.util.Optional
import java.util.UUID

interface ParentRepository : JpaRepository<Parent, UUID> {
    fun findByEmail(email: String): Optional<Parent>

    @Query(
        """
        SELECT p FROM Parent p
        WHERE LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%'))
           OR LOWER(p.email) LIKE LOWER(CONCAT('%', :query, '%'))
        ORDER BY p.name
        """,
    )
    fun searchByNameOrEmail(query: String): List<Parent>

    @Query("SELECT p FROM Parent p WHERE p.id = :id")
    fun findByIdIncludingDeleted(id: UUID): Optional<Parent>

    @Query("SELECT p FROM Parent p WHERE p.email = :email")
    fun findByEmailIncludingDeleted(email: String): Optional<Parent>
}
