package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Child
import java.util.UUID

interface ChildRepository : JpaRepository<Child, UUID> {
    fun findByParentId(parentId: UUID): List<Child>
}
