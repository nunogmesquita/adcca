package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.CoachStaffRole
import pt.adcca.model.CoachStaffRoleId

interface CoachStaffRoleRepository : JpaRepository<CoachStaffRole, CoachStaffRoleId> {

    fun findByIdCoachId(coachId: UUID): List<CoachStaffRole>

    fun findByIdCoachIdIn(coachIds: Collection<UUID>): List<CoachStaffRole>

    fun deleteByIdCoachId(coachId: UUID)
}
