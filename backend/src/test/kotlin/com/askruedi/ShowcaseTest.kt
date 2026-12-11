package com.askruedi

import com.askruedi.core.web.RuediException
import com.askruedi.showcase.AcmeCorp
import com.askruedi.showcase.AskRuedi
import com.askruedi.showcase.ShowcaseSeeder
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.path.json.JsonPath
import jakarta.inject.Inject
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test

/**
 * The showcase checked through REST against the tables of the design
 * (docs/superpowers/specs/2026-12-07-showcase-workspace-design.md). The key `acme` is fixed, so the
 * workspace is deleted before and after each test: the test database may be reused.
 */
@QuarkusTest
class ShowcaseTest {

    @Inject
    lateinit var seeder: ShowcaseSeeder

    private val model = "/api/workspaces/acme/model"
    private val views = "/api/workspaces/acme/views"

    @BeforeEach
    @AfterEach
    fun clean() {
        given().delete("/api/workspaces/acme")
        given().delete("/api/workspaces/askruedi")
    }

    private fun read(path: String): JsonPath = given().get(path).then().statusCode(200).extract().jsonPath()

    @Test
    fun `the showcase holds what the design lists`() {
        seeder.create()

        val workspace = read("/api/workspaces/acme")
        assertEquals("Acme Corp", workspace.getString("name"))
        assertEquals(
            "A showcase: the software of a fictional online retailer, to explore what Ruedi's Model and Views can do. " +
                "Change it or delete it as you like.",
            workspace.getString("description"),
        )

        val m = read(model)
        val elements = m.getList<Map<String, Any?>>("elements")
        val byId = elements.associateBy { it["id"] as String }
        val groups = m.getList<Map<String, Any?>>("groups").associateBy { it["id"] as String }
        fun name(id: Any?) = id?.let { byId.getValue(it as String)["name"] as String } ?: "-"
        fun group(id: Any?) = id?.let { groups.getValue(it as String)["name"] as String } ?: "-"
        fun of(kind: String) = elements.filter { it["kind"] == kind }

        // People: name | external | group
        assertEquals(
            setOf(
                "Customer | yes | -",
                "Support Agent | no | Customer Care",
                "Warehouse Worker | no | Logistics",
            ),
            of("person").map { "${it["name"]} | ${if (it["external"] == true) "yes" else "no"} | ${group(it["group"])}" }.toSet(),
        )

        // Software systems: name | external | group | what it is
        assertEquals(
            setOf(
                "Online Shop | no | Sales | Where customers browse the catalogue and place orders",
                "Warehouse System | no | Logistics | Tracks stock and directs picking and shipping",
                "Support Desk | no | Customer Care | Tickets, returns and conversations with customers",
                "Payment Provider | yes | - | Takes card payments",
                "Parcel Carrier | yes | - | Delivers parcels and reports where they are",
                "Email Service | yes | - | Sends order confirmations and other mail",
            ),
            of("software_system").map {
                "${it["name"]} | ${if (it["external"] == true) "yes" else "no"} | ${group(it["group"])} | ${it["description"]}"
            }.toSet(),
        )

        // Containers: system | name | type | technology | group
        assertEquals(
            setOf(
                "Online Shop | Web Shop | web_app | React, TypeScript | Storefront",
                "Online Shop | Mobile App | mobile_app | Kotlin Multiplatform | Storefront",
                "Online Shop | Shop API | api | Kotlin, Quarkus | Backend",
                "Online Shop | Order Service | service | Kotlin, Quarkus | Backend",
                "Online Shop | Recommendation Agent | ai_agent | Python, LLM API | Backend",
                "Online Shop | Order Database | database | PostgreSQL | Data",
                "Online Shop | Event Bus | message_broker | Kafka | Data",
                "Online Shop | Audit Log | database | PostgreSQL | Data",
                "Warehouse System | Warehouse API | api | Kotlin, Quarkus | -",
                "Warehouse System | Picking Worker | worker | Kotlin | -",
                "Warehouse System | Stock Database | database | PostgreSQL | -",
            ),
            of("container").map {
                "${name(it["parent"])} | ${it["name"]} | ${it["containerType"]} | ${it["technology"]} | ${group(it["group"])}"
            }.toSet(),
        )

        // Components: container | name | technology | group
        assertEquals(
            setOf(
                "Order Service | Checkout Controller | REST | -",
                "Order Service | Order Repository | Exposed | -",
                "Order Service | Payment Client | REST | Adapters",
                "Order Service | Shipping Notifier | Kafka | Adapters",
            ),
            of("component").map { "${name(it["parent"])} | ${it["name"]} | ${it["technology"]} | ${group(it["group"])}" }.toSet(),
        )

        // Groups: owner | name
        assertEquals(
            setOf(
                "- | Sales", "- | Logistics", "- | Customer Care",
                "Online Shop | Storefront", "Online Shop | Backend", "Online Shop | Data",
                "Order Service | Adapters",
            ),
            groups.values.map { "${name(it["parent"])} | ${it["name"]}" }.toSet(),
        )

        // Deployment
        val environments = m.getList<Map<String, Any?>>("deploymentEnvironments")
        assertEquals(1, environments.size)
        val production = environments.single()
        assertEquals("Production", production["name"])
        assertEquals("How Acme runs the Online Shop for its customers.", production["description"])
        assertEquals(
            setOf(
                "deployment_node | Cloud Region | AWS | 1 | -",
                "infrastructure_node | Load Balancer | Application Load Balancer | null | Cloud Region",
                "deployment_node | Kubernetes Cluster | Kubernetes, Amazon EKS | 3 | Cloud Region",
                "container_instance | Shop API | null | null | Kubernetes Cluster",
                "container_instance | Order Service | null | null | Kubernetes Cluster",
                "deployment_node | Managed Database | Amazon RDS, PostgreSQL | 1 | Cloud Region",
                "container_instance | Order Database | null | null | Managed Database",
            ),
            elements.filter { it["environment"] != null }
                .map { "${it["kind"]} | ${it["name"]} | ${it["technology"]} | ${it["instances"]} | ${name(it["parent"])}" }.toSet(),
        )
        assertTrue(elements.filter { it["environment"] != null }.all { it["environment"] == production["id"] })
        for (instance in of("container_instance")) {
            assertEquals(instance["name"], name(instance["instanceOf"]))
            assertEquals("container", byId.getValue(instance["instanceOf"] as String)["kind"])
        }
        assertEquals(3 + 6 + 11 + 4 + 7, elements.size)

        // Every element that has a description of its own has one; instances take theirs from what they instantiate.
        for (element in elements.filter { !(it["kind"] as String).endsWith("_instance") }) {
            assertFalse((element["description"] as String?).isNullOrBlank(), "${element["name"]} has no description")
        }

        // Relationships: source -> target | description | technology
        assertEquals(
            setOf(
                "Customer -> Web Shop | Browses and orders | HTTPS",
                "Customer -> Mobile App | Browses and orders | HTTPS",
                "Customer -> Support Desk | Asks for help | -",
                "Web Shop -> Shop API | Loads the catalogue and places orders | JSON, HTTPS",
                "Mobile App -> Shop API | Loads the catalogue and places orders | JSON, HTTPS",
                "Shop API -> Order Service | Hands over checkouts | gRPC",
                "Shop API -> Recommendation Agent | Asks for product suggestions | JSON, HTTPS",
                "Checkout Controller -> Order Repository | Stores the order | -",
                "Order Repository -> Order Database | Reads and writes orders | JDBC",
                "Checkout Controller -> Payment Client | Charges the card | -",
                "Payment Client -> Payment Provider | Takes the payment | JSON, HTTPS",
                "Checkout Controller -> Shipping Notifier | Announces a paid order | -",
                "Shipping Notifier -> Event Bus | Publishes paid orders | Kafka",
                "Order Service -> Email Service | Sends order confirmations | SMTP",
                "Picking Worker -> Event Bus | Reads paid orders | Kafka",
                "Picking Worker -> Stock Database | Reserves stock | JDBC",
                "Warehouse API -> Stock Database | Reads stock levels | JDBC",
                "Warehouse Worker -> Warehouse System | Picks and packs orders | -",
                "Warehouse API -> Parcel Carrier | Books shipments | JSON, HTTPS",
                "Parcel Carrier -> Warehouse API | Reports delivery status | Webhook",
                "Support Agent -> Support Desk | Handles tickets and returns | -",
                "Support Desk -> Online Shop | Looks up orders | JSON, HTTPS",
                "Load Balancer -> Shop API | Routes requests to | HTTPS",
                "Order Service -> Audit Log | Records every change to an order | JDBC",
            ),
            m.getList<Map<String, Any?>>("relationships").map {
                "${name(it["source"])} -> ${name(it["target"])} | ${it["description"]} | ${it["technology"] ?: "-"}"
            }.toSet(),
        )
        val relationships = m.getList<Map<String, Any?>>("relationships")
        assertEquals(24, relationships.size)
        val routes = relationships.single { it["description"] == "Routes requests to" }
        assertEquals("container_instance", byId.getValue(routes["target"] as String)["kind"])
        val audit = relationships.single { it["description"] == "Records every change to an order" }
        assertEquals("container", byId.getValue(audit["source"] as String)["kind"])

        // Views: name | kind | scope
        val list = read("$views?size=200").getList<Map<String, Any?>>("items")
        assertEquals(
            setOf(
                "Acme landscape | system_landscape | -",
                "Online Shop: context | system_context | Online Shop",
                "Online Shop: containers | container | Online Shop",
                "Order Service: components | component | Order Service",
            ),
            list.map { "${it["name"]} | ${it["kind"]} | ${name(it["scope"])}" }.toSet(),
        )
        val auditLog = of("container").single { it["name"] == "Audit Log" }["id"]
        // What smart add puts on each view: the cards by name.
        val shows = mapOf(
            "Acme landscape" to setOf(
                "Customer", "Support Agent", "Warehouse Worker", "Online Shop", "Warehouse System", "Support Desk",
                "Payment Provider", "Parcel Carrier", "Email Service",
            ),
            "Online Shop: context" to setOf(
                "Online Shop", "Customer", "Warehouse System", "Support Desk", "Payment Provider", "Email Service",
            ),
            "Online Shop: containers" to setOf(
                "Web Shop", "Mobile App", "Shop API", "Order Service", "Recommendation Agent", "Order Database", "Event Bus",
                "Customer", "Warehouse System", "Payment Provider", "Email Service",
            ),
            "Order Service: components" to setOf(
                "Checkout Controller", "Order Repository", "Payment Client", "Shipping Notifier",
                "Order Database", "Event Bus", "Payment Provider",
            ),
        )
        for (view in list) {
            assertFalse((view["description"] as String?).isNullOrBlank(), "${view["name"]} has no description")
            val detail = read("$views/${view["id"]}")
            val width = detail.getInt("cardWidth")
            val height = detail.getInt("cardHeight")
            val cards = detail.getList<Map<String, Any?>>("elements")
            assertEquals(shows.getValue(view["name"] as String), cards.map { name(it["element"]) }.toSet(), "the cards of ${view["name"]}")
            assertEquals(cards.size, cards.map { it["element"] }.toSet().size, "${view["name"]} shows an element twice")
            for (a in cards) for (b in cards) {
                if (a === b) continue
                val ax = a["x"] as Int; val ay = a["y"] as Int; val bx = b["x"] as Int; val by = b["y"] as Int
                assertTrue(ax + width <= bx || bx + width <= ax || ay + height <= by || by + height <= ay, "${view["name"]}: $a and $b overlap")
            }
            val pendingAdd = detail.getList<String>("pending.add")
            if (view["name"] == "Online Shop: containers") assertEquals(listOf(auditLog), pendingAdd)
            else assertEquals(emptyList<String>(), pendingAdd, "${view["name"]} has something pending")
            assertEquals(emptyList<String>(), detail.getList<String>("pending.remove"))
            assertEquals(emptyList<String>(), detail.getList<String>("pending.conflicts"))
        }
    }

    @Test
    fun `its technologies are a catalogue made on purpose, with logos where Ruedi has them`() {
        seeder.create()
        val catalogue = read("/api/workspaces/acme/technologies?size=200").getList<Map<String, Any?>>("items")

        // Exactly the starters and Acme's own entries: no text of the model made one by accident.
        assertEquals(AcmeCorp.starters.size + AcmeCorp.technologies.size, catalogue.size)
        assertEquals(AcmeCorp.starters.toSet(), catalogue.mapNotNull { it["starter"] }.toSet())
        assertEquals(
            setOf("React", "TypeScript", "Kotlin", "Quarkus", "Python", "PostgreSQL", "Kafka", "gRPC", "REST", "HTTPS", "AWS", "Kubernetes"),
            catalogue.filter { it["starter"] != null }.map { it["name"] }.toSet(),
        )
        for (t in catalogue) {
            assertTrue(t["category"] != null, "${t["name"]} has a category")
            // Acme has said what it thinks of each, so the radar and the health check have something to show.
            assertTrue(t["lifecycle"] != "unknown" && t["radar"] != "unclassified", "${t["name"]}")
            assertTrue((t["elements"] as Int) + (t["relationships"] as Int) > 0, "${t["name"]} is used")
        }
        assertEquals("devicon:postgresql", catalogue.single { it["name"] == "PostgreSQL" }["icon"])
        assertEquals("devicon:json", catalogue.single { it["name"] == "JSON" }["icon"])
        assertEquals(setOf("adopt", "trial", "assess", "hold"), catalogue.map { it["radar"] }.toSet())
        // One deprecated technology is still in use, which is the one technology finding of the health check.
        assertEquals(listOf("JDBC"), catalogue.filter { it["lifecycle"] == "deprecated" }.map { it["name"] })
        val findings = read("$model/health").getList<Map<String, Any?>>("findings")
        assertEquals(listOf("JDBC"), findings.filter { it["rule"] == "deprecated_technology_in_use" }.map { it["subject"] })
        assertEquals(0, findings.count { it["rule"] == "retired_technology_in_use" || it["rule"] == "technology_name_is_alias" })

        // One PostgreSQL for the three databases and the managed service, not a version each.
        assertEquals(4, catalogue.single { it["name"] == "PostgreSQL" }["elements"])
    }

    @Test
    fun `creating it a second time fails and changes nothing`() {
        seeder.create()
        val workspace = given().get("/api/workspaces/acme").then().statusCode(200).extract().asString()
        val content = given().get(model).then().statusCode(200).extract().asString()
        val viewList = given().get("$views?size=200").then().statusCode(200).extract().asString()

        assertThrows(RuediException::class.java) { seeder.create() }

        assertEquals(workspace, given().get("/api/workspaces/acme").then().statusCode(200).extract().asString())
        assertEquals(content, given().get(model).then().statusCode(200).extract().asString())
        assertEquals(viewList, given().get("$views?size=200").then().statusCode(200).extract().asString())
        assertEquals(1, read("/api/workspaces?q=acme&size=200").getList<String>("items.key").count { it == "acme" })
    }

    @Test
    fun `the askRuedi showcase passes every rule and nothing is pending on its views`() {
        seeder.create(AskRuedi)
        // Every technology text names an entry it declares: none was added by accident.
        val catalogue = read("/api/workspaces/askruedi/technologies?size=200").getList<Map<String, Any?>>("items")
        assertEquals(AskRuedi.starters.toSet(), catalogue.mapNotNull { it["starter"] }.toSet())
        assertEquals(AskRuedi.technologies.map { it.name }.toSet(), catalogue.filter { it["starter"] == null }.map { it["name"] }.toSet())

        val m = read("/api/workspaces/askruedi/model")
        assertEquals(AskRuedi.relationships.size + 1, m.getList<Any>("relationships").size)
        val list = read("/api/workspaces/askruedi/views?size=200").getList<Map<String, Any?>>("items")
        assertEquals(3, list.size)
        for (view in list) {
            val detail = read("/api/workspaces/askruedi/views/${view["id"]}")
            assertTrue(detail.getList<Any>("elements").isNotEmpty(), "${view["name"]} is empty")
            assertEquals(emptyList<String>(), detail.getList<String>("pending.add"), "${view["name"]} has something pending")
        }
        // The context view has the cards where the showcase puts them.
        val names = m.getList<Map<String, Any?>>("elements").associate { it["id"] to it["name"] }
        // Every view has exactly the cards its layout names, where it puts them.
        for (view in list) {
            val cards = read("/api/workspaces/askruedi/views/${view["id"]}").getList<Map<String, Any?>>("elements")
            val layout = AskRuedi.views.single { it.name == view["name"] }.layout
            assertEquals(layout, cards.associate { names[it["element"]] as String to ((it["x"] as Int) to (it["y"] as Int)) }, "${view["name"]}")
        }
    }
}
