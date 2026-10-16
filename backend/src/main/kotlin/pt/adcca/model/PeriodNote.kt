package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.enums.PeriodNoteKind

/** The "objectives" of a month or a week of a team's calendar. */
@Entity
@Table(name = "period_notes")
class PeriodNote(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 5)
    var kind: PeriodNoteKind,

    @Column(name = "period_key", nullable = false, length = 10)
    var periodKey: String,

    @Column(nullable = false, length = 2000)
    var note: String,

) : BaseEntity()
