package com.askruedi

import com.askruedi.model.domain.Element
import com.askruedi.model.domain.Kind
import com.askruedi.model.domain.Model
import com.askruedi.model.domain.ModelRules
import com.askruedi.model.domain.Relationship
import com.askruedi.model.domain.Severity
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

/** Model's health rules on models built by hand. */
class HealthRulesTest {

    private fun element(
        id: String, kind: Kind, parent: String? = null, description: String? = "Does things", technology: String? = "Kotlin",
        environment: String? = null,
    ) = Element(
        id, "ws", kind, id, description, listOfNotNull(technology?.ifEmpty { null }), technology, null, null, parent, null, environment, null, null, "", "", 1,
    )

    private fun relationship(id: String, source: String, target: String, description: String? = "uses") =
        Relationship(id, "ws", source, target, description, emptyList(), null, "", "", 1)

    private fun findings(elements: List<Element>, relationships: List<Relationship> = emptyList()) =
        ModelRules.findings(Model(elements, relationships, emptyList(), emptyList()))

    private val sound = listOf(
        element("user", Kind.PERSON),
        element("shop", Kind.SOFTWARE_SYSTEM),
        element("api", Kind.CONTAINER, "shop"),
        element("orders", Kind.COMPONENT, "api"),
    )

    @Test
    fun `a described, connected model has no findings`() {
        // The person uses a component: that connects the container and the system it is in, too.
        assertEquals(emptyList<String>(), findings(sound, listOf(relationship("r", "user", "orders"))).map { it.id })
    }

    @Test
    fun `missing descriptions and technologies are warnings`() {
        val found = findings(
            listOf(
                element("user", Kind.PERSON, description = " ", technology = null),
                element("shop", Kind.SOFTWARE_SYSTEM, technology = null),
                element("api", Kind.CONTAINER, "shop", technology = ""),
            ),
            listOf(relationship("r", "user", "api", description = null)),
        )
        assertEquals(
            setOf("missing_element_description:user", "missing_technology:api", "missing_relationship_description:r"),
            found.map { it.id }.toSet(),
        )
        assertTrue(found.all { it.severity == Severity.WARNING })
    }

    @Test
    fun `an element nothing touches is a suggestion, unless something inside it is touched`() {
        val found = findings(sound + element("legacy", Kind.SOFTWARE_SYSTEM), listOf(relationship("r", "user", "api")))
        assertEquals(setOf("unconnected_element:legacy", "unconnected_element:orders"), found.map { it.id }.toSet())
        assertTrue(found.all { it.severity == Severity.SUGGESTION })
    }

    @Test
    fun `a deployment is not asked for descriptions, technologies or relationships`() {
        val found = findings(
            listOf(
                element("node", Kind.DEPLOYMENT_NODE, description = null, technology = null, environment = "prod"),
                element("lb", Kind.INFRASTRUCTURE_NODE, "node", description = null, technology = null, environment = "prod"),
            ),
        )
        assertEquals(emptyList<String>(), found.map { it.id })
    }
}
