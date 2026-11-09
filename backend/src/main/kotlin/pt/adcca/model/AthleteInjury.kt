package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.BodyPart
import pt.adcca.model.enums.ClearanceRole
import pt.adcca.model.enums.DiagnosedBy
import pt.adcca.model.enums.GateTest
import pt.adcca.model.enums.InjuryAction
import pt.adcca.model.enums.InjuryContext
import pt.adcca.model.enums.InjuryKind
import pt.adcca.model.enums.InjuryMechanism
import pt.adcca.model.enums.InjuryModification

/** A check before moving on, with both sides, so the two legs can be compared. */
data class InjuryGateResult(
    val test: GateTest = GateTest.SINGLE_HOP,
    val testedOn: LocalDate = LocalDate.MIN,
    val injuredSide: BigDecimal = BigDecimal.ZERO,
    val healthySide: BigDecimal = BigDecimal.ZERO,
)

/**
 * An injury of an athlete. While it is open (no end date) the athlete is unavailable, and moves along
 * the eight return-to-play stages of [RtpStages]. A concussion can't get past its gate without a
 * doctor's clearance, whatever is edited.
 */
@Suppress("LongParameterList")
@Entity
@Table(name = "athlete_injuries")
class AthleteInjury(

    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID,

    @Column(name = "started_on", nullable = false)
    var startedOn: LocalDate,

    @Column(name = "ended_on")
    var endedOn: LocalDate? = null,

    @Column(length = 500)
    var description: String? = null,

    @Column(name = "expected_return")
    var expectedReturn: LocalDate? = null,

    @Column(columnDefinition = "text")
    var notes: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(name = "body_part", length = 12)
    var bodyPart: BodyPart? = null,

    @Enumerated(EnumType.STRING)
    @Column(length = 12)
    var kind: InjuryKind? = null,

    @Enumerated(EnumType.STRING)
    @Column(length = 12)
    var mechanism: InjuryMechanism? = null,

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    var action: InjuryAction? = null,

    @Enumerated(EnumType.STRING)
    @Column(name = "occurred_in", length = 10)
    var occurredIn: InjuryContext? = null,

    @Column(name = "match_minute")
    var matchMinute: Int? = null,

    /** The set, for a game without a clock (volleyball). */
    @Column(name = "match_set")
    var matchSet: Int? = null,

    @Enumerated(EnumType.STRING)
    @Column(name = "diagnosed_by", length = 8)
    var diagnosedBy: DiagnosedBy? = null,

    @Column(name = "parent_notified", nullable = false)
    var parentNotified: Boolean = false,

    @Column(nullable = false)
    var stage: Int = 0,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var modifications: List<InjuryModification> = emptyList(),

    @Column(name = "minute_cap")
    var minuteCap: Int? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "gate_tests", nullable = false, columnDefinition = "jsonb")
    var gateTests: List<InjuryGateResult> = emptyList(),

    @Column(name = "clearance_name", length = 120)
    var clearanceName: String? = null,

    @Enumerated(EnumType.STRING)
    @Column(name = "clearance_role", length = 12)
    var clearanceRole: ClearanceRole? = null,

    @Column(name = "clearance_date")
    var clearanceDate: LocalDate? = null,

    @Column(name = "clearance_document_id")
    var clearanceDocumentId: UUID? = null,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    val open: Boolean get() = endedOn == null

    val concussion: Boolean get() = kind == InjuryKind.CONCUSSAO

    /** A doctor's clearance with the file attached: nothing less opens a concussion's gate. */
    val cleared: Boolean
        get() = clearanceRole == ClearanceRole.DOCTOR && clearanceDocumentId != null && clearanceDate != null

    val needsClearance: Boolean get() = concussion && !cleared

    val matchReady: Boolean get() = stage >= RtpStages.MATCH && !needsClearance
}
