package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table

@Entity
@Table(name = "children")
class Child(

    @Column(nullable = false)
    var name: String,

    @Column(name = "birth_year", nullable = false)
    var birthYear: Int,

    @Column(name = "school_year")
    var schoolYear: String? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @OneToMany(mappedBy = "child")
    var enrollments: MutableList<Enrollment> = mutableListOf()

) : BaseEntity()
