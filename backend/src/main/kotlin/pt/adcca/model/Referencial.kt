package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.Table
import pt.adcca.model.enums.ActionGrouping
import pt.adcca.model.enums.Nivel
import pt.adcca.model.enums.PlaySide

/** A moment of the game. The Referencial is seeded by migration and read-only in the app. */
@Entity
@Table(name = "referencial_moments")
class ReferencialMoment(
    @Id val code: String,
    @Column(nullable = false) val name: String,
    @Column(nullable = false) val position: Int,
)

/** An observable action that serves one or more principles. */
@Entity
@Table(name = "referencial_fundamentos")
class ReferencialFundamento(
    @Id val code: String,
    @Column(nullable = false) val name: String,
    @Column val detail: String?,
    @Enumerated(EnumType.STRING)
    @Column(nullable = false) val side: PlaySide,
    @Column(nullable = false) val position: Int,
)

/** A specific principle of play, taught from a nível de desempenho. */
@Entity
@Table(name = "referencial_principles")
class ReferencialPrinciple(
    @Id val code: String,
    @Column(nullable = false) val name: String,
    @Enumerated(EnumType.STRING)
    @Column(nullable = false) val side: PlaySide,
    @Enumerated(EnumType.STRING)
    @Column(nullable = false) val nivel: Nivel,
    @Column(nullable = false) val position: Int,
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "referencial_principle_fundamentos",
        joinColumns = [JoinColumn(name = "principle_code")],
        inverseJoinColumns = [JoinColumn(name = "fundamento_code")],
    )
    val fundamentos: Set<ReferencialFundamento> = emptySet(),
)

/** An action of the game: individual, collective or the goalkeeper's. */
@Entity
@Table(name = "referencial_actions")
class ReferencialAction(
    @Id val code: String,
    @Column(nullable = false) val name: String,
    @Enumerated(EnumType.STRING)
    @Column(nullable = false) val grouping: ActionGrouping,
    @Column(nullable = false) val position: Int,
)
