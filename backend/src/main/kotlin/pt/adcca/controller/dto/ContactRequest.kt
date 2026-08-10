package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import pt.adcca.error.Messages

data class ContactRequest(

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    @field:Email(message = Messages.CONTACT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String? = null,

    @field:NotBlank(message = Messages.CONTACT_PHONE_REQUIRED)
    @field:Size(max = 20)
    val phone: String,

    @field:Size(max = 2000)
    val message: String? = null,

    @field:Size(max = 100)
    val subject: String? = null,
)
