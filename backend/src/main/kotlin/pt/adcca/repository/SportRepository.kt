package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.SportEntity

interface SportRepository : JpaRepository<SportEntity, String>
