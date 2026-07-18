package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint

@Entity
@Table(
    name = "levels",
    uniqueConstraints = [UniqueConstraint(columnNames = ["sport", "name"])],
)
class Level(

    @Column(nullable = false, length = 50)
    var sport: String,

    @Column(nullable = false)
    var name: String,

    @Column(name = "group_key", nullable = false, length = 50)
    var groupKey: String,

    @Column(name = "display_order", nullable = false)
    var displayOrder: Int = 0,

) : BaseEntity()
