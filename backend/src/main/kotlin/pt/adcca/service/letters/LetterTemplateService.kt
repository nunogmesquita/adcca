package pt.adcca.service.letters

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.LetterContent
import pt.adcca.model.LetterTemplate
import pt.adcca.repository.LetterTemplateRepository

@Service
class LetterTemplateService(private val templateRepository: LetterTemplateRepository) {

    @Transactional(readOnly = true)
    fun findAll(): List<LetterTemplate> = templateRepository.findAllByOrderByNameAsc()

    @Transactional(readOnly = true)
    fun findById(id: UUID): LetterTemplate =
        templateRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.LETTER_TEMPLATE_NOT_FOUND.format(id)) }

    @Transactional
    fun create(name: String, description: String?, content: LetterContent): LetterTemplate =
        templateRepository.save(
            LetterTemplate(name = name.trim(), description = description.clean(), content = normalise(content)),
        )

    @Transactional
    fun update(id: UUID, name: String, description: String?, content: LetterContent): LetterTemplate {
        val template = findById(id)
        template.name = name.trim()
        template.description = description.clean()
        template.content = normalise(content)
        return templateRepository.save(template)
    }

    @Transactional
    fun delete(id: UUID) = templateRepository.delete(findById(id))

    private fun String?.clean() = this?.trim()?.ifEmpty { null }

    companion object {
        /** Sanitises the body and keeps only the fields the text still uses. */
        fun normalise(content: LetterContent): LetterContent = content.also {
            it.bodyHtml = LetterHtmlSanitizer.clean(it.bodyHtml)
            it.fields = LetterPlaceholders.detectFields(it, it.fields)
        }
    }
}
