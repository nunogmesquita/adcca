package pt.adcca.controller

import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CcRenewalRequestResponse
import pt.adcca.service.cc.CcRenewalService

/** Lets an admin ask a parent for an athlete's new CC, from the bell's CC-expiry section. */
@RestController
@RequestMapping("/api/v1/admin/athletes")
class CcRenewalController(
    private val ccRenewalService: CcRenewalService,
) {

    @PostMapping("/{id}/cc-renewal-request")
    @PreAuthorize("hasRole('ADMIN')")
    fun requestCcRenewal(@PathVariable id: UUID): CcRenewalRequestResponse = ccRenewalService.request(id)
}
