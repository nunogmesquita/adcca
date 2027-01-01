package pt.adcca.controller.dto

import jakarta.validation.Validation
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

/** Anyone can call these endpoints, so no field or list may grow without end. */
class PublicFormLimitsTest {

    private val validator = Validation.buildDefaultValidatorFactory().validator

    private val birthDate = LocalDate.of(2015, 3, 1)
    private val activity = ActivitySelectionRequest(sport = "Futsal", level = "Sub-11")

    private fun invalidFields(request: Any) = validator.validate(request).map { it.propertyPath.toString() }.toSet()

    @Test
    fun `what the forms send is accepted`() {
        listOf(
            OtpRequestRequest(email = "ana@example.com"),
            OtpConfirmRequest(email = "ana@example.com", code = " 123456 "),
            ParentCancelEnrollmentRequest(enrollmentId = UUID.randomUUID().toString()),
            AthleteMatchRequest(name = "Ana Silva", birthDate = birthDate, nif = "123 456 789", cc = "12345678 9 ZZ4"),
            AddActivityRequest(athleteId = UUID.randomUUID(), selections = listOf(activity), removals = listOf(activity)),
            ChangePreviewRequest(selections = listOf(activity)),
            CreateEquipmentOrderRequest(items = listOf(OrderItemDto(itemId = UUID.randomUUID().toString()))),
        ).forEach { assertEquals(emptySet<String>(), invalidFields(it), it.toString()) }
    }

    @Test
    fun `the code and duplicate-check fields have a maximum length`() {
        val long = "1".repeat(256)

        assertEquals(setOf("email"), invalidFields(OtpRequestRequest(email = "ana@${"example.".repeat(40)}com")))
        assertEquals(setOf("code"), invalidFields(OtpConfirmRequest(email = "ana@example.com", code = long)))
        assertEquals(setOf("enrollmentId"), invalidFields(ParentCancelEnrollmentRequest(enrollmentId = long)))
        assertEquals(
            setOf("name", "nif", "cc"),
            invalidFields(AthleteMatchRequest(name = long, birthDate = birthDate, nif = long, cc = long)),
        )
    }

    @Test
    fun `the activity, day and order lists have a maximum size`() {
        val activities = List(51) { activity }
        val days = List(367) { birthDate.plusDays(it.toLong()) }
        val kit = OrderKitDto(kitName = "Kit")

        assertEquals(
            setOf("selections", "removals"),
            invalidFields(ChangePreviewRequest(selections = activities, removals = activities)),
        )
        assertEquals(
            setOf("selections", "removals"),
            invalidFields(
                AddActivityRequest(athleteId = UUID.randomUUID(), selections = activities, removals = activities),
            ),
        )
        assertEquals(
            setOf("sport", "level"),
            invalidFields(ActivitySelectionRequest(sport = "a".repeat(51), level = "a".repeat(256))),
        )
        assertEquals(
            setOf("selectedDays"),
            invalidFields(
                PublicFeriasSibling(
                    childName = "Rui Silva",
                    childBirthDate = birthDate,
                    childNif = "123456789",
                    selectedDays = days,
                ),
            ),
        )
        assertEquals(setOf("kits"), invalidFields(CreateEquipmentOrderRequest(kits = List(101) { kit })))
    }
}
