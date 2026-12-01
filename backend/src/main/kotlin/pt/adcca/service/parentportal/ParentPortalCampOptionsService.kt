package pt.adcca.service.parentportal

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.PortalCampOptions
import pt.adcca.model.Parent
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

/**
 * What the family can do about the holiday camps: sign up for an edition that is open when one of
 * their children is of the age it is for, and look at the bookings they already have.
 */
@Service
class ParentPortalCampOptionsService(
    private val portalService: ParentPortalService,
    private val feriasEditionRepository: FeriasDesportivasEditionRepository,
    private val coloniasEditionRepository: ColoniasEditionRepository,
    private val feriasRepository: FeriasDesportivasEnrollmentRepository,
    private val coloniasRepository: ColoniasEnrollmentRepository,
) {

    @Transactional(readOnly = true)
    fun options(parent: Parent): PortalCampOptions {
        val children = portalService.mainChildren(parent).filter { it.deletedAt == null }
        val ferias = feriasEditionRepository.findByIsOpenTrue()
            .any { edition -> children.any { CampEligibility.feriasAge(it, edition.startDate) } }
        val colonias = coloniasEditionRepository.findByIsOpenTrue().isNotEmpty() &&
            children.any { CampEligibility.coloniasYear(it) }
        // The camps page also shows co-guarded children's bookings.
        val bookings = feriasRepository.findByParentId(parent.id!!).isNotEmpty() ||
            coloniasRepository.findByParentId(parent.id!!).isNotEmpty() ||
            portalService.camps(parent).isNotEmpty()
        return PortalCampOptions(feriasDesportivas = ferias, colonias = colonias, hasBookings = bookings)
    }
}
