package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Parent

interface ParentRepository : JpaRepository<Parent, UUID> {

    @Query("SELECT p FROM Parent p WHERE p.email = :email AND p.deletedAt IS NULL")
    fun findByEmail(email: String): Optional<Parent>

    @Query(
        """
        SELECT p FROM Parent p
        WHERE p.deletedAt IS NULL
          AND (LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%'))
           OR LOWER(p.email) LIKE LOWER(CONCAT('%', :query, '%')))
        ORDER BY p.name
        """,
    )
    fun searchByNameOrEmail(query: String): List<Parent>

    @Query("SELECT p FROM Parent p WHERE p.deletedAt IS NULL ORDER BY p.name")
    fun findAllActive(): List<Parent>

    @Query("SELECT p FROM Parent p WHERE p.id = :id AND p.deletedAt IS NULL")
    fun findActiveById(id: UUID): Optional<Parent>

    @Query("SELECT p FROM Parent p WHERE p.id = :id")
    fun findByIdIncludingDeleted(id: UUID): Optional<Parent>

    @Query("SELECT p FROM Parent p WHERE p.email = :email")
    fun findByEmailIncludingDeleted(email: String): Optional<Parent>

    @Query("SELECT p FROM Parent p ORDER BY p.name")
    fun findAllIncludingDeleted(): List<Parent>

    @Query(
        """
        SELECT p FROM Parent p
        WHERE LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%'))
           OR LOWER(p.email) LIKE LOWER(CONCAT('%', :query, '%'))
        ORDER BY p.name
        """,
    )
    fun searchByNameOrEmailIncludingDeleted(query: String): List<Parent>
}
