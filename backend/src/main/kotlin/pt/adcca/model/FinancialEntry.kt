package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.LocalDate

@Entity
@Table(name = "financial_entries")
class FinancialEntry(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    var category: FinancialCategory,

    @Column(nullable = false, length = 500)
    var description: String,

    @Column(nullable = false, precision = 10, scale = 2)
    var amount: BigDecimal,

    @Column(nullable = false)
    var date: LocalDate,

    @Column(name = "is_recurring", nullable = false)
    var isRecurring: Boolean = false,

    @Column(name = "recurrence_end")
    var recurrenceEnd: LocalDate? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_entry_id")
    var parentEntry: FinancialEntry? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coach_id")
    var coach: Coach? = null,

    /**
     * On a recurring entry, the 1st of the last month whose copy was made. Each month is done once, so
     * a copy the admin deletes does not come back.
     */
    @Column(name = "last_generated_month")
    var lastGeneratedMonth: LocalDate? = null,

) : BaseEntity()
