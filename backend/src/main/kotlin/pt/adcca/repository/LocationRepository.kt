package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.LocationEntity

interface LocationRepository : JpaRepository<LocationEntity, String>
