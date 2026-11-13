package pt.adcca.service.letters

import java.time.LocalDate
import org.apache.pdfbox.Loader
import org.apache.pdfbox.text.PDFTextStripper
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.config.LetterheadProperties
import pt.adcca.model.AssociationSettings
import pt.adcca.model.LetterContent
import pt.adcca.model.LetterField
import pt.adcca.model.LetterFieldType
import pt.adcca.service.SettingsService

class LetterPdfServiceTest {

    private val settings = mock<SettingsService>().also {
        whenever(it.getSettings()).thenReturn(
            AssociationSettings(letterSignerName = "Ana Silva", letterSignerRole = "Presidente da Direção"),
        )
    }
    private val service = LetterPdfService(
        LetterheadProperties(
            footerLines = listOf("Rua Adriano Pinto Basto Nº161", "4760-901 Vila Nova de Famalicão"),
        ),
        settings,
    )

    private val date = LocalDate.of(2026, 11, 12)

    private fun pages(content: LetterContent, values: Map<String, String> = emptyMap()): List<String> {
        val pdf = service.generate(LetterPrint(date, content, values))
        return Loader.loadPDF(pdf).use { doc ->
            (1..doc.numberOfPages).map { page ->
                PDFTextStripper().apply {
                    startPage = page
                    endPage = page
                }.getText(doc)
            }
        }
    }

    @Test
    fun `prints every block, the long date and the default signer`() {
        val text = pages(
            LetterContent(
                subject = "Pedido de cedência do pavilhão",
                recipient = "Câmara Municipal\nPelouro do Desporto",
                bodyHtml = "<p style=\"text-align: justify\">Torneio de {{modalidade}} a {{data_evento}}.</p>",
                closing = "Com os melhores cumprimentos,",
                fields = listOf(
                    LetterField("modalidade", "Modalidade"),
                    LetterField("data_evento", "Data do evento", LetterFieldType.DATE),
                ),
            ),
            mapOf("modalidade" to "Futsal", "data_evento" to "2026-12-20"),
        ).single()

        assertThat(text)
            .contains("ASSOCIAÇÃO DESPORTIVA COLÉGIO DAS CALDINHAS")
            .contains("Mais, Mais Mais!")
            .contains("Câmara Municipal")
            .contains("Vila Nova de Famalicão, 12 de novembro de 2026")
            .contains("Assunto: Pedido de cedência do pavilhão")
            .contains("Torneio de Futsal a 20 de dezembro de 2026.")
            .contains("Com os melhores cumprimentos,")
            .contains("Ana Silva")
            .contains("Presidente da Direção")
            .contains("RUA ADRIANO PINTO BASTO")
    }

    @Test
    fun `leaves out blocks that are switched off`() {
        val text = pages(
            LetterContent(
                subject = "Declaração",
                recipient = "Alguém",
                bodyHtml = "<p>Declara-se que…</p>",
                closing = "Atentamente,",
                showRecipient = false,
                showDate = false,
                showSubject = false,
                showClosing = false,
                showSignature = false,
            ),
        ).single()

        assertThat(text).contains("Declara-se que").doesNotContain("Alguém", "Assunto", "Atentamente", "Ana Silva", "2026")
    }

    @Test
    fun `repeats the letterhead and footer on every page`() {
        val longBody = (1..80).joinToString("") { "<p>Parágrafo número $it com algum texto.</p>" }

        val pages = pages(LetterContent(subject = "Longo", bodyHtml = longBody))

        assertThat(pages).hasSizeGreaterThan(1)
        pages.forEach { page ->
            assertThat(page).contains("ASSOCIAÇÃO DESPORTIVA COLÉGIO DAS CALDINHAS").contains("4760-901")
        }
    }

    @Test
    fun `names the file after the subject and date`() {
        assertThat(LetterPdfService.fileName("Pedido de cedência: pavilhão!", date))
            .isEqualTo("pedido-de-cedencia-pavilhao-2026-11-12.pdf")
        assertThat(LetterPdfService.fileName(null, date)).isEqualTo("oficio-2026-11-12.pdf")
    }
}
