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
data class CoachStaffRoleId(
    @Column(name = "coach_id")
    var coachId: UUID = UUID.randomUUID(),

    @Enumerated(EnumType.STRING)
    @Column(name = "role", length = 30)
    var role: StaffFunction = StaffFunction.DELEGADO,
) : Serializable

/** One role of a STAFF person (a delegado, a physio...). Their team functions must be among them. */
@Entity
@Table(name = "coach_staff_roles")
class CoachStaffRole(

    @EmbeddedId
    var id: CoachStaffRoleId,

    /** Only for OUTRO: what the role is called. */
    @Column(length = 60)
    var label: String? = null,
)
