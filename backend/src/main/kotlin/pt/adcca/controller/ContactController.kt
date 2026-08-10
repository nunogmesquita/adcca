package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ContactRequest
import pt.adcca.service.EmailService

@RestController
@RequestMapping("/api/v1/contact")
class ContactController(
    private val emailService: EmailService,
) {

    @PostMapping
    @ResponseStatus(HttpStatus.OK)
    fun submitContactForm(
        @Valid @RequestBody request: ContactRequest,
    ) {
        emailService.sendContactFormEmail(request)
    }
}
