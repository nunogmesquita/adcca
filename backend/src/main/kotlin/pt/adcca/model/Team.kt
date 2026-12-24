package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint
import org.hibernate.annotations.Fetch
import org.hibernate.annotations.FetchMode
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.Nivel

@Entity
@Table(
    name = "teams",
    uniqueConstraints = [UniqueConstraint(columnNames = ["activity_id", "name"])],
)
class Team(

    @Column(nullable = false, length = 100)
    var name: String,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id", nullable = false)
    var activity: Activity,

    // Loaded with every team in one extra query, never joined into the roster query: two collections
    // fetched in one join multiply each other, and the athletes list would hold one seat per coach.
    @ManyToMany(fetch = FetchType.EAGER)
    @Fetch(FetchMode.SUBSELECT)
    @JoinTable(
        name = "team_coaches",
        joinColumns = [JoinColumn(name = "team_id")],
        inverseJoinColumns = [JoinColumn(name = "coach_id")],
    )
    var coaches: MutableSet<Coach> = mutableSetOf(),

    /** Team-specific schedule. If null, inherits the activity's schedule. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "schedule", columnDefinition = "jsonb")
    var schedule: List<ScheduleSlot>? = null,

    @OneToMany(mappedBy = "team", cascade = [CascadeType.ALL], orphanRemoval = true)
    var teamAthletes: MutableList<TeamAthlete> = mutableListOf(),

    /** The coach's choice; null follows the escalão. */
    @Enumerated(EnumType.STRING)
    @Column(name = "nivel", length = 20)
    var nivel: Nivel? = null,

    /** The systems the team plays, offered on the bench and on a game's plan. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var tactics: List<String> = listOf("GR+3x1", "GR+4x0"),

    /** The team's own WhatsApp group; null follows the activity's, see [effectiveWhatsappGroupLink]. */
    @Column(name = "whatsapp_group_link", length = 500)
    var whatsappGroupLink: String? = null,

) : BaseEntity() {

    /** The group the team uses: its own, else its activity's. */
    val effectiveWhatsappGroupLink: String?
        get() = whatsappGroupLink ?: activity.whatsappGroupLink
}
