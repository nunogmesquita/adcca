package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FunctionDoc
import pt.adcca.model.enums.FunctionDocKind

interface FunctionDocRepository : JpaRepository<FunctionDoc, UUID> {

    /** The team's own document, not a game's version. */
    fun findByTeamIdAndKindAndEventIdIsNull(teamId: UUID, kind: FunctionDocKind): FunctionDoc?

    fun findByEventIdAndKind(eventId: UUID, kind: FunctionDocKind): FunctionDoc?

    fun findByKindAndTeamIdInAndEventIdIsNull(kind: FunctionDocKind, teamIds: Collection<UUID>): List<FunctionDoc>
}
