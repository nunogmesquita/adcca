package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.TacticalMove
import pt.adcca.model.TacticalMoveVersion

interface TacticalMoveRepository : JpaRepository<TacticalMove, UUID>

interface TacticalMoveVersionRepository : JpaRepository<TacticalMoveVersion, UUID> {

    fun findByMoveIdOrderByVersionNoDesc(moveId: UUID): List<TacticalMoveVersion>

    fun findByMoveIdAndVersionNo(moveId: UUID, versionNo: Int): TacticalMoveVersion?
}
