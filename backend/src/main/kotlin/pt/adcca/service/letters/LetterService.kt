package pt.adcca.service.letters

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Letter
import pt.adcca.model.LetterContent
import pt.adcca.model.LetterStatus
import pt.adcca.repository.LetterRepository
import pt.adcca.service.CalendarRules
import pt.adcca.service.SettingsService

@Service
class LetterService(
    private val letterRepository: LetterRepository,
    private val templateService: LetterTemplateService,
    private val settingsService: SettingsService,
    private val pdfService: LetterPdfService,
) {

    @Transactional(readOnly = true)
    fun findAll(): List<Letter> = letterRepository.findAllByOrderByDateDescCreatedAtDesc()

    @Transactional(readOnly = true)
    fun findById(id: UUID): Letter =
        letterRepository.findById(id).orElseThrow { NotFoundException(Messages.LETTER_NOT_FOUND.format(id)) }

    /** A new draft dated today, blank or with a copy of the template's content. */
    @Transactional
    fun create(templateId: UUID?): Letter {
        val template = templateId?.let { templateService.findById(it) }
        return letterRepository.save(
            Letter(
                template = template,
                date = LocalDate.now(CalendarRules.LISBON),
                content = template?.content?.copy() ?: LetterContent(closing = DEFAULT_CLOSING),
            ),
        )
    }

    @Transactional
    fun update(id: UUID, date: LocalDate, content: LetterContent, fieldValues: Map<String, String>): Letter {
        val letter = editable(id)
        letter.date = date
        letter.content = LetterTemplateService.normalise(content)
        letter.fieldValues = keepKnown(letter.content, fieldValues)
        return letterRepository.save(letter)
    }

    /** Locks the document. The signer is written in, so a later change in Configurações leaves it as sent. */
    @Transactional
    fun issue(id: UUID): Letter {
        val letter = findById(id)
        if (letter.status == LetterStatus.ISSUED) throw ConflictException(Messages.LETTER_ALREADY_ISSUED)
        val settings = settingsService.getSettings()
        letter.content.signerName = letter.content.signerName ?: settings.letterSignerName
        letter.content.signerRole = letter.content.signerRole ?: settings.letterSignerRole
        letter.status = LetterStatus.ISSUED
        letter.issuedAt = Instant.now()
        return letterRepository.save(letter)
    }

    /** A new draft with the same content and values, dated today. */
    @Transactional
    fun duplicate(id: UUID): Letter {
        val source = findById(id)
        return letterRepository.save(
            Letter(
                template = source.template,
                date = LocalDate.now(CalendarRules.LISBON),
                content = source.content.copy(),
                fieldValues = source.fieldValues.toMap(),
            ),
        )
    }

    @Transactional
    fun delete(id: UUID) = letterRepository.delete(findById(id))

    @Transactional(readOnly = true)
    fun pdf(id: UUID): Pair<ByteArray, String> {
        val letter = findById(id)
        val print = LetterPrint(letter.date, letter.content, letter.fieldValues)
        val subject = LetterPlaceholders.fillText(letter.content.subject, letter.content.fields, letter.fieldValues)
        return pdfService.generate(print) to LetterPdfService.fileName(subject, letter.date)
    }

    /** Renders an unsaved draft, for the preview beside the form. */
    fun preview(date: LocalDate, content: LetterContent, fieldValues: Map<String, String>): ByteArray {
        val normalised = LetterTemplateService.normalise(content)
        return pdfService.generate(LetterPrint(date, normalised, keepKnown(normalised, fieldValues)))
    }

    private fun editable(id: UUID): Letter = findById(id).also {
        if (it.status == LetterStatus.ISSUED) throw ConflictException(Messages.LETTER_ISSUED_LOCKED)
    }

    private fun keepKnown(content: LetterContent, values: Map<String, String>): Map<String, String> {
        val keys = content.fields.map { it.key }.toSet()
        return values.filterKeys { it in keys }.mapValues { it.value.take(MAX_VALUE_LENGTH) }
    }

    companion object {
        const val DEFAULT_CLOSING = "Com os melhores cumprimentos,"
        private const val MAX_VALUE_LENGTH = 2_000
    }
}
