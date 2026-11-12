package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Letter

interface LetterRepository : JpaRepository<Letter, UUID> {
    @EntityGraph(attributePaths = ["template"])
    fun findAllByOrderByDateDescCreatedAtDesc(): List<Letter>
}
