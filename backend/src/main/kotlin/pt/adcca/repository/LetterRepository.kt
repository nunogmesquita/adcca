package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Letter

/** Letters are always read with their template, whose name the responses show. */
interface LetterRepository : JpaRepository<Letter, UUID> {
    @EntityGraph(attributePaths = ["template"])
    fun findAllByOrderByDateDescCreatedAtDesc(): List<Letter>

    @EntityGraph(attributePaths = ["template"])
    override fun findById(id: UUID): Optional<Letter>
}
