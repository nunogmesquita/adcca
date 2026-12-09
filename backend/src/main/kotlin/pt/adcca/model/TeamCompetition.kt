package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import pt.adcca.model.enums.CompetitionKind

/**
 * One competition of a team's season: a phase of a league ("1.ª Série", "Fase de Campeão") or a cup.
 * A team has as many as its season needs, in the order they were added.
 */
@Entity
@Table(name = "team_competitions")
class TeamCompetition(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "team_id", nullable = false)
    var team: Team,

    @Column(nullable = false, length = 20)
    var season: String,

    @Column(name = "competition_name", nullable = false, length = 255)
    var competitionName: String,

    /** The phase or série, as the federation names it; null when the competition has none. */
    @Column(length = 60)
    var phase: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var kind: CompetitionKind = CompetitionKind.LEAGUE,

    /** The page of the official federation site (FPF) that publishes the results. */
    @Column(name = "results_url", length = 500)
    var resultsUrl: String? = null,

    /** The place in the table, typed by the coach; only a league has one. */
    @Column
    var position: Int? = null,

) : BaseEntity()
