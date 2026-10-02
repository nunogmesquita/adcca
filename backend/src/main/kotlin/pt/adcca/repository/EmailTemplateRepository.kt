package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EmailTemplate

interface EmailTemplateRepository : JpaRepository<EmailTemplate, UUID> {
    fun findByTemplateKey(templateKey: String): EmailTemplate?
}
