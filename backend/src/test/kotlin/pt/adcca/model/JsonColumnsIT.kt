package pt.adcca.model

import jakarta.persistence.EntityManagerFactory
import org.assertj.core.api.Assertions.assertThat
import org.hibernate.engine.spi.SessionFactoryImplementor
import org.hibernate.metamodel.mapping.AttributeMapping
import org.hibernate.metamodel.mapping.EmbeddableValuedModelPart
import org.hibernate.metamodel.mapping.JdbcMapping
import org.hibernate.metamodel.mapping.ManagedMappingType
import org.hibernate.metamodel.mapping.internal.BasicAttributeMapping
import org.hibernate.type.SqlTypes
import org.hibernate.type.descriptor.java.JavaType
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import tools.jackson.databind.DeserializationFeature
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper

/**
 * Rows live for years while the classes and the JSON library change, so what an earlier version
 * saved has to keep opening. `json-columns.json` has a row of every JSON column with every field
 * filled in, as the server wrote it at the end of 2026.
 */
class JsonColumnsIT : IntegrationTestBase() {

    @Autowired
    private lateinit var entityManagerFactory: EntityManagerFactory

    private val sessionFactory by lazy { entityManagerFactory.unwrap(SessionFactoryImplementor::class.java) }

    private val json = JsonMapper.builder().enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS).build()

    private val savedRows: Map<String, JsonNode> =
        json.readTree(javaClass.getResourceAsStream("/fixtures/json-columns.json")).properties().associate { it.toPair() }

    /** Every JSON column, as `Entity.field`, with how Hibernate maps it. */
    private val columns: Map<String, JdbcMapping> by lazy {
        buildMap {
            fun collect(type: ManagedMappingType, path: String) {
                type.forEachAttributeMapping { attribute: AttributeMapping ->
                    val name = "$path.${attribute.attributeName}"
                    when {
                        attribute is EmbeddableValuedModelPart -> collect(attribute.embeddableTypeDescriptor, name)
                        attribute is BasicAttributeMapping &&
                            attribute.jdbcMapping.jdbcType.defaultSqlTypeCode == SqlTypes.JSON -> put(name, attribute.jdbcMapping)
                    }
                }
            }
            sessionFactory.mappingMetamodel.forEachEntityDescriptor {
                collect(it, it.entityName.substringAfterLast('.'))
            }
        }
    }

    /** What the row [saved] becomes when the server opens it and saves it again. */
    private fun savedAgain(column: String, saved: String): JsonNode {
        @Suppress("UNCHECKED_CAST")
        val type = columns.getValue(column).javaTypeDescriptor as JavaType<Any>
        val mapper = sessionFactory.sessionFactoryOptions.jsonFormatMapper
        val value = mapper.fromString(saved, type, sessionFactory.wrapperOptions)
        return json.readTree(mapper.toString(value, type, sessionFactory.wrapperOptions))
    }

    /** What [saved] had that [now] lost or changed. A field added since is fine. */
    private fun lost(saved: JsonNode, now: JsonNode?, at: String): List<String> = when {
        now == null -> listOf("$at is gone")
        saved.isObject && now.isObject -> saved.properties().flatMap { (name, value) -> lost(value, now.get(name), "$at.$name") }
        saved.isArray && now.isArray && saved.size() == now.size() ->
            saved.flatMapIndexed { i, value -> lost(value, now.get(i), "$at[$i]") }
        saved.toString() == now.toString() -> emptyList()
        else -> listOf("$at was $saved and is now $now")
    }

    @Test
    fun `every JSON column has its saved row in the file`() {
        assertThat(savedRows.keys).containsExactlyInAnyOrderElementsOf(columns.keys)
    }

    @Test
    fun `a saved row opens, and saving it again loses nothing`() {
        assertThat(savedRows.flatMap { (column, saved) -> lost(saved, savedAgain(column, saved.toString()), column) }).isEmpty()
    }

    @Test
    fun `a field the saved row does not have takes its default`() {
        val item = savedAgain("EquipmentOrder.items", """[{"itemId":"meias","name":"Meias"}]""").get(0)
        assertThat(item.toString()).isEqualTo(
            """{"itemId":"meias","name":"Meias","quantity":1,"price":0,"size":null,"isKitItem":false,""" +
                """"kitGroup":null,"delivered":false,"deliveredOn":null}""",
        )

        val move = savedAgain("TacticalMoveVersion.content", """{"title":"Canto curto"}""")
        assertThat(move.get("speed").toString()).isEqualTo("1.0")
        assertThat(move.get("frames").toString()).isEqualTo("[]")
        assertThat(savedAgain("UtPlanExercise.content", "{}").get("details").get("goalkeeper").toString()).isEqualTo("false")
    }

    @Test
    fun `a null inside a list does not keep the row from opening`() {
        assertThat(savedAgain("Exercise.drawing", """{"items":[null]}""").get("items").toString()).isEqualTo("[null]")
        assertThat(savedAgain("GameEvent.details", """{"layout":[null]}""").get("layout").toString()).isEqualTo("[null]")
    }
}
