package pt.adcca.service

import org.springframework.stereotype.Service
import pt.adcca.model.AssociationSettings
import pt.adcca.repository.AssociationSettingsRepository

@Service
class SettingsService(private val settingsRepository: AssociationSettingsRepository) {

    fun getSettings(): AssociationSettings =
        settingsRepository.findById(1L).orElseGet { AssociationSettings() }
}
