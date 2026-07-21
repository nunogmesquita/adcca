package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table

@Entity
@Table(name = "sports")
class SportEntity(

    @Id
    @Column(length = 50)
    var key: String,

    @Column(nullable = false, length = 100)
    var label: String,

    @Column(name = "display_order", nullable = false)
    var displayOrder: Int = 0,
)
