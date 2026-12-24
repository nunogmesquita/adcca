package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.math.BigDecimal
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(name = "association_settings")
@Suppress("LongParameterList") // one column each
class AssociationSettings(

    @Id
    var id: Long = 1L,

    @Column(name = "sibling_discount", nullable = false, precision = 5, scale = 2)
    var siblingDiscount: BigDecimal = BigDecimal("10.00"),

    @Column(name = "multi_activity_discount", nullable = false, precision = 5, scale = 2)
    var multiActivityDiscount: BigDecimal = BigDecimal("10.00"),

    @Column(name = "coach_child_discount", nullable = false, precision = 5, scale = 2)
    var coachChildDiscount: BigDecimal = BigDecimal("10.00"),

    @Column(name = "sibling_multi_activity_cumulative", nullable = false)
    var siblingMultiActivityCumulative: Boolean = false,

    @Column(name = "sibling_coach_child_cumulative", nullable = false)
    var siblingCoachChildCumulative: Boolean = false,

    @Column(name = "multi_activity_coach_child_cumulative", nullable = false)
    var multiActivityCoachChildCumulative: Boolean = false,

    /** For a son or daughter of an educator of the Colégio ([Athlete.isEducatorChild]). */
    @Column(name = "educator_child_discount", nullable = false, precision = 5, scale = 2)
    var educatorChildDiscount: BigDecimal = BigDecimal.ZERO,

    @Column(name = "sibling_educator_child_cumulative", nullable = false)
    var siblingEducatorChildCumulative: Boolean = false,

    @Column(name = "multi_activity_educator_child_cumulative", nullable = false)
    var multiActivityEducatorChildCumulative: Boolean = false,

    @Column(name = "coach_child_educator_child_cumulative", nullable = false)
    var coachChildEducatorChildCumulative: Boolean = false,

    @Column(name = "payment_day_of_month", nullable = false)
    var paymentDayOfMonth: Int = 8,

    /** No longer used: reminders now follow the due date and [paymentReminderIntervalDays]. Dropped later. */
    @Column(name = "payment_reminder_day_of_month", nullable = false)
    var paymentReminderDayOfMonth: Int = 20,

    /** Days from sending an invoice to its Vencimento (due date). */
    @Column(name = "payment_due_days", nullable = false)
    var paymentDueDays: Int = 8,

    /** Days after the Vencimento during which the Multibanco reference and MB WAY link stay payable. */
    @Column(name = "payment_grace_days", nullable = false)
    var paymentGraceDays: Int = 30,

    /** Days between payment reminders for an overdue invoice. */
    @Column(name = "payment_reminder_interval_days", nullable = false)
    var paymentReminderIntervalDays: Int = 15,

    /**
     * Invoices are paid on our own page: emails, the PDF and the portal lead there, and no new
     * ifthenpay MB WAY links are made. The links already sent keep working until they end.
     */
    @Column(name = "invoices_on_payment_page", nullable = false)
    var invoicesOnPaymentPage: Boolean = false,

    /** First receipt number allocated the first time a given calendar year is used. */
    @Column(name = "receipt_number_start", nullable = false)
    var receiptNumberStart: Int = 1,

    @Column(name = "birthday_email_enabled", nullable = false)
    var birthdayEmailEnabled: Boolean = false,

    /** Ordered list of admin-managed free-text info bullets for the public schedules page */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "schedules_info_items", columnDefinition = "jsonb", nullable = false)
    var schedulesInfoItems: List<String> = emptyList(),
)
