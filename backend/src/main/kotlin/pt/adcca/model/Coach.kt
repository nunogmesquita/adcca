package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.LocalDate
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(name = "coaches")
class Coach(

    @Column(nullable = false)
    var name: String,

    @Column(name = "birth_date")
    var birthDate: LocalDate? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    var sports: List<String> = emptyList(),

    @Column(length = 9)
    var phone: String? = null,

    @Column
    var email: String? = null,

    @Column(length = 9)
    var nif: String? = null,

    @Column(length = 12)
    var cc: String? = null,

    @Column(name = "monthly_payment")
    var monthlyPayment: java.math.BigDecimal? = null,

    @Column(name = "cognito_sub", unique = true)
    var cognitoSub: String? = null,

) : BaseEntity()
