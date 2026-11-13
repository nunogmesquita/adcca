package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.LetterTemplate

interface LetterTemplateRepository : JpaRepository<LetterTemplate, UUID> {
    fun findAllByOrderByNameAsc(): List<LetterTemplate>
}
