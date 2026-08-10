package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.GoogleCalendarEditor
import java.util.Optional
import java.util.UUID

interface GoogleCalendarEditorRepository : JpaRepository<GoogleCalendarEditor, UUID> {
    fun findByEmail(email: String): Optional<GoogleCalendarEditor>
    fun existsByEmail(email: String): Boolean
    fun deleteByEmail(email: String)
}
