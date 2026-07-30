package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EmailTemplate
import java.util.UUID

interface EmailTemplateRepository : JpaRepository<EmailTemplate, UUID> {
    fun findByTemplateKey(templateKey: String): EmailTemplate?
}
