package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.AssociationSettings

interface AssociationSettingsRepository : JpaRepository<AssociationSettings, Long>
