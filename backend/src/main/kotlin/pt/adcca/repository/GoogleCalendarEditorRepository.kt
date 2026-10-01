package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.GoogleCalendarEditor

interface GoogleCalendarEditorRepository : JpaRepository<GoogleCalendarEditor, UUID> {
    fun findByEmail(email: String): Optional<GoogleCalendarEditor>
    fun existsByEmail(email: String): Boolean
    fun deleteByEmail(email: String)
}
