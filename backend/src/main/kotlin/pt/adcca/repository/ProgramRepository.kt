package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.ProgramEntity

interface ProgramRepository : JpaRepository<ProgramEntity, String>
