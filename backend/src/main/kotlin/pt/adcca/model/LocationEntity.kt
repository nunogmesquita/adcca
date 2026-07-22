package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table

@Entity
@Table(name = "locations")
class LocationEntity(

    @Id
    @Column(length = 50)
    var location: String,

)
