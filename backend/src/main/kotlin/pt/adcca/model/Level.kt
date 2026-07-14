package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint
import pt.adcca.model.enums.Sport

@Entity
@Table(
    name = "levels",
    uniqueConstraints = [UniqueConstraint(columnNames = ["sport", "name"])],
)
class Level(

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var sport: Sport,

    @Column(nullable = false)
    var name: String,

    @Column(name = "group_key", nullable = false, length = 50)
    var groupKey: String,

    @Column(name = "display_order", nullable = false)
    var displayOrder: Int = 0,

) : BaseEntity()
