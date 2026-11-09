package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.EmbeddedId
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.MapsId
import jakarta.persistence.Table
import java.io.Serializable
import java.util.UUID
import pt.adcca.model.enums.PlayerPosition

@Embeddable
data class TeamAthleteId(
    @Column(name = "team_id")
    var teamId: UUID = UUID.randomUUID(),

    @Column(name = "athlete_id")
    var athleteId: UUID = UUID.randomUUID(),
) : Serializable

@Entity
@Table(name = "team_athletes")
class TeamAthlete(

    @EmbeddedId
    var id: TeamAthleteId,

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("teamId")
    @JoinColumn(name = "team_id")
    var team: Team,

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("athleteId")
    @JoinColumn(name = "athlete_id")
    var athlete: Athlete,

    @Column(name = "jersey_number")
    var jerseyNumber: Int? = null,

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    var position: PlayerPosition? = null,
)
