package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(
    name = "team_competitions",
    uniqueConstraints = [UniqueConstraint(columnNames = ["team_id", "season"])],
)
class TeamCompetition(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "team_id", nullable = false)
    var team: Team,

    @Column(nullable = false, length = 20)
    var season: String,

    @Column(name = "competition_name", nullable = false, length = 255)
    var competitionName: String,

    @Column
    var serie: Int? = null,

    /** The page of the official federation site (FPF) that publishes the results. */
    @Column(name = "results_url", length = 500)
    var resultsUrl: String? = null,

    @Column
    var position: Int? = null,

    @Column(nullable = false)
    var points: Int = 0,

    @Column(name = "games_played", nullable = false)
    var gamesPlayed: Int = 0,

    @Column(nullable = false)
    var wins: Int = 0,

    @Column(nullable = false)
    var draws: Int = 0,

    @Column(nullable = false)
    var losses: Int = 0,

    @Column(name = "goals_for", nullable = false)
    var goalsFor: Int = 0,

    @Column(name = "goals_against", nullable = false)
    var goalsAgainst: Int = 0,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "next_opponents", columnDefinition = "jsonb")
    var nextOpponents: List<String> = emptyList(),

) : BaseEntity()
