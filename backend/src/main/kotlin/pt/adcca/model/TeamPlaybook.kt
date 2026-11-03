package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** A chapter of a caderno: what it is about, its princípios, an optional text and the moves it shows. */
data class PlaybookChapter(
    /** Chosen by the page, so a chapter keeps its id across saves. */
    val id: String = "",
    val title: String = "",
    val subtitle: String? = null,
    val principles: List<String> = emptyList(),
    val body: String? = null,
    val moveIds: List<UUID> = emptyList(),
)

data class PlaybookContent(
    val title: String = "",
    val chapters: List<PlaybookChapter> = emptyList(),
)

@Entity
@Table(name = "team_playbooks")
class TeamPlaybook(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var content: PlaybookContent,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    /** Two coaches saving the same caderno: the second is refused instead of overwriting. */
    @Version
    @Column(nullable = false)
    var version: Long = 0
}
