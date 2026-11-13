package pt.adcca.service.letters

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import pt.adcca.model.LetterContent
import pt.adcca.model.LetterField
import pt.adcca.model.LetterFieldType

class LetterPlaceholdersTest {

    private val fields = listOf(
        LetterField("modalidade", "Modalidade", LetterFieldType.TEXT),
        LetterField("data_evento", "Data do evento", LetterFieldType.DATE),
        LetterField("horario", "Horário", LetterFieldType.LONG_TEXT),
    )

    @Test
    fun `finds keys in subject, recipient and body in order of appearance`() {
        val content = LetterContent(
            subject = "Pedido {{ modalidade }}",
            recipient = "{{entidade}}",
            bodyHtml = "<p>{{data_evento}} e {{modalidade}}</p>",
        )

        assertThat(LetterPlaceholders.keysIn(content)).containsExactly("modalidade", "entidade", "data_evento")
    }

    @Test
    fun `keeps given labels and types, adds new keys and drops unused ones`() {
        val content = LetterContent(bodyHtml = "<p>{{modalidade}} {{nome_atleta}}</p>")

        val detected = LetterPlaceholders.detectFields(content, fields)

        assertThat(detected).containsExactly(
            LetterField("modalidade", "Modalidade", LetterFieldType.TEXT),
            LetterField("nome_atleta", "Nome atleta", LetterFieldType.TEXT),
        )
    }

    @Test
    fun `writes dates out in Portuguese`() {
        val filled = LetterPlaceholders.fillHtml("<p>{{data_evento}}</p>", fields, mapOf("data_evento" to "2026-12-20"))

        assertThat(filled).isEqualTo("<p>20 de dezembro de 2026</p>")
    }

    @Test
    fun `escapes values and keeps long text line breaks`() {
        val filled = LetterPlaceholders.fillHtml(
            "<p>{{horario}}</p>",
            fields,
            mapOf("horario" to "9h <manhã>\n19h"),
        )

        assertThat(filled).isEqualTo("<p>9h &lt;manhã&gt;<br>19h</p>")
    }

    @Test
    fun `shows the label of a blank left empty`() {
        assertThat(LetterPlaceholders.fillText("Torneio de {{modalidade}}", fields, emptyMap()))
            .isEqualTo("Torneio de [Modalidade]")
    }
}
