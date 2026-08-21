package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.whenever
import pt.adcca.model.AssociationSettings
import pt.adcca.repository.AssociationSettingsRepository
import java.util.Optional

@ExtendWith(MockitoExtension::class)
class SettingsServiceTest {

    @InjectMocks
    private lateinit var service: SettingsService

    @Mock
    private lateinit var settingsRepository: AssociationSettingsRepository

    @Test
    fun `getSettings returns stored settings`() {
        val settings = AssociationSettings().apply { revokeCalendarOnCancel = true }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))

        val result = service.getSettings()

        assertEquals(true, result.revokeCalendarOnCancel)
    }

    @Test
    fun `getSettings returns default when none stored`() {
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.empty())

        val result = service.getSettings()

        assertNotNull(result)
    }
}
