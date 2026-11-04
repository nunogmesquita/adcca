package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.ParentChangeKind
import pt.adcca.model.ParentChangeLog
import pt.adcca.model.ParentChangeStatus

interface ParentChangeLogRepository : JpaRepository<ParentChangeLog, UUID> {
    fun findByParentIdOrderByCreatedAtDesc(parentId: UUID): List<ParentChangeLog>

    fun findByActorAndSeenAtIsNullOrderByCreatedAtDesc(actor: ParentChangeActor): List<ParentChangeLog>

    fun findByParentIdAndKindAndStatus(
        parentId: UUID,
        kind: ParentChangeKind,
        status: ParentChangeStatus,
    ): List<ParentChangeLog>
}
