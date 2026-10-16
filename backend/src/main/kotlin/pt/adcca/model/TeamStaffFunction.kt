package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.EmbeddedId
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.io.Serializable
import java.util.UUID
import pt.adcca.model.enums.StaffFunction

@Embeddable
data class TeamStaffFunctionId(
    @Column(name = "team_id")
    var teamId: UUID = UUID.randomUUID(),

    @Column(name = "coach_id")
    var coachId: UUID = UUID.randomUUID(),

    @Enumerated(EnumType.STRING)
    @Column(name = "staff_function", length = 30)
    var function: StaffFunction = StaffFunction.TREINADOR_ADJUNTO,
) : Serializable

/** One thing a staff member does on a team. The membership itself is `team_coaches`. */
@Entity
@Table(name = "team_staff_functions")
class TeamStaffFunction(

    @EmbeddedId
    var id: TeamStaffFunctionId,

    /** Only for OUTRO: what the function is called. */
    @Column(length = 60)
    var label: String? = null,
)
