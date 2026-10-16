package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FunctionDoc
import pt.adcca.model.enums.FunctionDocKind

interface FunctionDocRepository : JpaRepository<FunctionDoc, UUID> {

    fun findByTeamIdAndKind(teamId: UUID, kind: FunctionDocKind): FunctionDoc?

    fun findByKindAndTeamIdIn(kind: FunctionDocKind, teamIds: Collection<UUID>): List<FunctionDoc>
}
