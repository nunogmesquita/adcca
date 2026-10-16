package pt.adcca.service

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.FunctionColumnRequest
import pt.adcca.controller.dto.FunctionMomentDto
import pt.adcca.controller.dto.SaveFunctionDocRequest
import pt.adcca.error.BadRequestException
import pt.adcca.model.FunctionColumn
import pt.adcca.model.FunctionDocContent
import pt.adcca.model.FunctionMoment
import pt.adcca.model.enums.FunctionDocKind

class FunctionDocRulesTest {

    private val ana = UUID.randomUUID()
    private val rui = UUID.randomUUID()

    private fun request(
        moments: List<FunctionMomentDto> = listOf(FunctionMomentDto("m1", "Pré-jogo")),
        columns: List<FunctionColumnRequest> = listOf(FunctionColumnRequest(coachId = ana)),
        cells: Map<String, Map<String, List<String>>> = emptyMap(),
        notes: String? = null,
    ) = SaveFunctionDocRequest(moments = moments, columns = columns, cells = cells, notes = notes)

    @Test
    fun `a game starts with the four usual moments and a training with three`() {
        assertEquals(
            listOf("Pré-jogo", "Durante o jogo", "Intervalo", "Fim do jogo"),
            FunctionDocRules.starter(FunctionDocKind.GAME).moments.map { it.name },
        )
        assertEquals(3, FunctionDocRules.starter(FunctionDocKind.TRAINING).moments.size)
    }

    @Test
    fun `a valid document is trimmed and empty tasks dropped`() {
        val content = FunctionDocRules.validated(
            request(
                cells = mapOf("m1" to mapOf(ana.toString() to listOf("  Aquecimento  ", " ", "Bolas"))),
                notes = "  Levar coletes ",
            ),
            setOf(ana),
        )
        assertEquals(listOf("Aquecimento", "Bolas"), content.cells["m1"]!![ana.toString()])
        assertEquals("Levar coletes", content.notes)
    }

    @Test
    fun `cells that point to a removed moment or column are dropped`() {
        val content = FunctionDocRules.validated(
            request(
                cells = mapOf(
                    "m1" to mapOf(ana.toString() to listOf("A"), "gone" to listOf("B")),
                    "gone" to mapOf(ana.toString() to listOf("C")),
                ),
            ),
            setOf(ana),
        )
        assertEquals(mapOf("m1" to mapOf(ana.toString() to listOf("A"))), content.cells)
    }

    @Test
    fun `a person column must be on the team and takes the person's id`() {
        assertThrows(BadRequestException::class.java) {
            FunctionDocRules.validated(request(columns = listOf(FunctionColumnRequest(coachId = rui))), setOf(ana))
        }
        val content = FunctionDocRules.validated(
            request(columns = listOf(FunctionColumnRequest(id = "whatever", coachId = ana))),
            setOf(ana),
        )
        assertEquals(ana.toString(), content.columns.single().id)
    }

    @Test
    fun `a vacant column needs the v- id and a label`() {
        val ok = FunctionDocRules.validated(
            request(columns = listOf(FunctionColumnRequest(id = "v-1", label = "Delegado"))),
            emptySet(),
        )
        assertNull(ok.columns.single().coachId)
        listOf(
            FunctionColumnRequest(id = "x-1", label = "Delegado"),
            FunctionColumnRequest(id = "v-1", label = " "),
        ).forEach { bad ->
            assertThrows(BadRequestException::class.java) {
                FunctionDocRules.validated(request(columns = listOf(bad)), emptySet())
            }
        }
    }

    @Test
    fun `duplicate or missing moments and too many tasks are refused`() {
        assertThrows(BadRequestException::class.java) {
            FunctionDocRules.validated(request(moments = emptyList()), setOf(ana))
        }
        assertThrows(BadRequestException::class.java) {
            FunctionDocRules.validated(
                request(moments = listOf(FunctionMomentDto("m1", "A"), FunctionMomentDto("m1", "B"))),
                setOf(ana),
            )
        }
        assertThrows(BadRequestException::class.java) {
            FunctionDocRules.validated(
                request(cells = mapOf("m1" to mapOf(ana.toString() to List(FunctionDocRules.MAX_TASKS + 1) { "t$it" }))),
                setOf(ana),
            )
        }
    }

    @Test
    fun `copying keeps columns whose person is on the target team and vacates the others`() {
        val source = FunctionDocContent(
            moments = listOf(FunctionMoment("m1", "Pré-jogo")),
            columns = listOf(
                FunctionColumn(ana.toString(), ana),
                FunctionColumn(rui.toString(), rui),
                FunctionColumn("v-old", label = "Scout"),
            ),
            cells = mapOf(
                "m1" to mapOf(
                    ana.toString() to listOf("A"),
                    rui.toString() to listOf("R"),
                    "v-old" to listOf("S"),
                ),
            ),
            notes = "Notas",
        )

        val copy = FunctionDocRules.copied(source, setOf(ana)) { if (it.coachId == rui) "Delegado" else it.label.orEmpty() }

        assertEquals(ana, copy.columns[0].coachId)
        val vacant = copy.columns.drop(1)
        assertEquals(listOf("Delegado", "Scout"), vacant.map { it.label })
        assertTrue(vacant.all { it.coachId == null && it.id.startsWith("v-") })
        assertEquals(listOf("A"), copy.cells["m1"]!![ana.toString()])
        assertEquals(listOf("R"), copy.cells["m1"]!![vacant[0].id])
        assertEquals(listOf("S"), copy.cells["m1"]!![vacant[1].id])
        assertEquals("Notas", copy.notes)
    }
}
