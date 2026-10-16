package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.FunctionDocKind

/** A moment of the game or session, e.g. "Intervalo"; each is a row of the poster. */
data class FunctionMoment(val id: String = "", val name: String = "")

/**
 * A column of the poster. A person's column has [coachId] and the id is that person's id; a
 * vacant column (copied from a team whose person isn't on this one) has only a [label].
 */
data class FunctionColumn(val id: String = "", val coachId: UUID? = null, val label: String? = null)

/** What the document says: tasks per moment and column, then the closing notes. */
data class FunctionDocContent(
    val moments: List<FunctionMoment> = emptyList(),
    val columns: List<FunctionColumn> = emptyList(),
    /** momentId → columnId → bullet tasks. */
    val cells: Map<String, Map<String, List<String>>> = emptyMap(),
    val notes: String = "",
)

@Entity
@Table(name = "function_docs")
class FunctionDoc(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var kind: FunctionDocKind,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var content: FunctionDocContent,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

    /** Set when this is one game's own version of the document; null for the team's. */
    @Column(name = "event_id")
    var eventId: UUID? = null,

) : BaseEntity() {

    /** Two coaches saving the same document: the second is refused instead of overwriting. */
    @Version
    @Column(nullable = false)
    var version: Long = 0
}
