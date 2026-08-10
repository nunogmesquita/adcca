package pt.adcca.repository

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.transaction.annotation.Transactional
import pt.adcca.IntegrationTestBase
import pt.adcca.model.GoogleCalendarEditor

@Transactional
class GoogleCalendarEditorRepositoryIT : IntegrationTestBase() {

    @Autowired
    private lateinit var repository: GoogleCalendarEditorRepository

    @Test
    fun `save persists editor with generated id and createdAt`() {
        val editor = repository.saveAndFlush(GoogleCalendarEditor(email = "editor-${System.nanoTime()}@example.com"))

        assertNotNull(editor.id)
        assertNotNull(editor.createdAt)
    }

    @Test
    fun `findByEmail returns editor when exists`() {
        val email = "find-${System.nanoTime()}@example.com"
        repository.saveAndFlush(GoogleCalendarEditor(email = email))

        val found = repository.findByEmail(email)

        assertTrue(found.isPresent)
        assertEquals(email, found.get().email)
    }

    @Test
    fun `findByEmail returns empty when not exists`() {
        val found = repository.findByEmail("nonexistent-${System.nanoTime()}@example.com")

        assertFalse(found.isPresent)
    }

    @Test
    fun `existsByEmail returns true when email exists`() {
        val email = "exists-${System.nanoTime()}@example.com"
        repository.saveAndFlush(GoogleCalendarEditor(email = email))

        assertTrue(repository.existsByEmail(email))
    }

    @Test
    fun `existsByEmail returns false when email does not exist`() {
        assertFalse(repository.existsByEmail("nope-${System.nanoTime()}@example.com"))
    }

    @Test
    fun `deleteByEmail removes the editor`() {
        val email = "delete-${System.nanoTime()}@example.com"
        repository.saveAndFlush(GoogleCalendarEditor(email = email))

        repository.deleteByEmail(email)
        repository.flush()

        assertFalse(repository.existsByEmail(email))
    }

    @Test
    fun `findAll returns all persisted editors`() {
        val suffix = System.nanoTime()
        repository.saveAndFlush(GoogleCalendarEditor(email = "all1-$suffix@example.com"))
        repository.saveAndFlush(GoogleCalendarEditor(email = "all2-$suffix@example.com"))

        val all = repository.findAll()

        assertTrue(all.size >= 2)
        assertTrue(all.any { it.email == "all1-$suffix@example.com" })
        assertTrue(all.any { it.email == "all2-$suffix@example.com" })
    }
}
