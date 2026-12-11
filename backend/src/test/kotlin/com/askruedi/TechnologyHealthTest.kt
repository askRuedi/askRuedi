package com.askruedi

import io.quarkiverse.mcp.server.ToolResponse
import io.quarkiverse.mcp.server.test.McpAssured
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import io.restassured.path.json.JsonPath
import org.hamcrest.CoreMatchers.equalTo
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

/**
 * The technology findings of the health check, each reached through the supported writes only and
 * gone again after the correction. What the services refuse (an unknown, duplicate or foreign
 * technology on an owner, an invalid lifecycle) is tested at the write in `TechnologyApiTest`.
 */
@QuarkusTest
class TechnologyHealthTest {

    private lateinit var ws: String
    private val techs get() = "/api/workspaces/$ws/technologies"
    private val model get() = "/api/workspaces/$ws/model"

    @BeforeEach
    fun workspace() {
        ws = newWorkspace()
    }

    private fun newWorkspace(): String {
        val key = "tech-health-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Technology health","key":"$key"}""").then().statusCode(201)
        return key
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")
    private fun tech(name: String, more: String = ""): String = id(techs, """{"name":"$name"$more}""")
    private fun health(workspace: String = ws): JsonPath =
        given().get("/api/workspaces/$workspace/model/health").then().statusCode(200).extract().jsonPath()

    /** The finding ids of the technology rules only; the documentation rules are tested elsewhere. */
    private fun technologyFindings(report: JsonPath = health()): List<String> =
        report.getList<String>("findings.id").filter { it.substringBefore(":") in TECHNOLOGY_RULES }

    /** Changes a technology through its supported update: read it, change fields, write it with the version read. */
    private fun change(id: String, vararg fields: Pair<String, String>) {
        var record = given().get("$techs/$id").then().statusCode(200).extract().asString()
        for ((field, value) in fields) record = record.replace(Regex(""""$field":("[^"]*"|null)"""), """"$field":"$value"""")
        given().contentType(ContentType.JSON).body(record).put("$techs/$id").then().statusCode(200)
    }

    /** A shop with two containers and a relationship between them, all with [technologies] where asked. */
    private class Shop(val api: String, val db: String, val audit: String, val reads: String, val writes: String)

    private fun shop(api: List<String> = emptyList(), relationships: List<String> = emptyList()): Shop {
        fun list(ids: List<String>) = ids.joinToString(",") { "\"$it\"" }
        val system = id("$model/software-systems", """{"name":"Shop","description":"Sells"}""")
        val a = id("$model/containers", """{"name":"API","description":"Serves","parent":"$system","technologies":[${list(api)}]}""")
        val d = id("$model/containers", """{"name":"Order Database","description":"Stores","parent":"$system"}""")
        val l = id("$model/containers", """{"name":"Audit Log","description":"Records","parent":"$system"}""")
        val r1 = id("$model/relationships", """{"source":"$a","target":"$d","description":"Reads and writes orders","technologies":[${list(relationships)}]}""")
        val r2 = id("$model/relationships", """{"source":"$a","target":"$l","description":"Records every change","technologies":[${list(relationships)}]}""")
        return Shop(a, d, l, r1, r2)
    }

    @Test
    fun `a deprecated technology still assigned is one warning naming every owner, and goes when it is no longer assigned`() {
        val jdbc = tech("JDBC", ""","lifecycle":"deprecated","radar":"hold"""")
        val shop = shop(relationships = listOf(jdbc))
        val finding = "deprecated_technology_in_use:$jdbc"

        val report = health()
        assertEquals(listOf(finding), technologyFindings(report))
        val path = "findings.find { it.id == '$finding' }"
        assertEquals("warning", report.getString("$path.severity"))
        assertEquals(jdbc, report.getString("$path.technology"))
        assertEquals("JDBC", report.getString("$path.subject"))
        assertEquals(listOf(shop.reads, shop.writes), report.getList<String>("$path.owners"))
        assertEquals("JDBC is Deprecated and still assigned to 2 relationships.", report.getString("$path.detail"))
        assertEquals("Technology", report.getString("rules.find { it.id == 'deprecated_technology_in_use' }.category"))

        // Taken off one owner: the same finding, one owner left.
        val reads = given().get("$model/relationships/${shop.reads}").then().extract().jsonPath()
        given().contentType(ContentType.JSON)
            .body("""{"source":"${shop.api}","target":"${shop.db}","description":"Reads and writes orders","technologies":[],"version":${reads.getInt("version")}}""")
            .put("$model/relationships/${shop.reads}").then().statusCode(200)
        assertEquals(listOf(shop.writes), health().getList<String>("$path.owners"))

        // Taken off the last one: gone, and an unused deprecated technology is no finding.
        given().delete("$model/relationships/${shop.writes}").then().statusCode(204)
        assertEquals(emptyList<String>(), technologyFindings())
    }

    @Test
    fun `retired is its own warning, and the finding follows the lifecycle, not the radar`() {
        val jdbc = tech("JDBC", ""","lifecycle":"active","radar":"hold"""")
        val shop = shop(api = listOf(jdbc), relationships = listOf(jdbc))
        // Hold in use is no finding: the radar says what to choose next, not what is wrong now.
        assertEquals(emptyList<String>(), technologyFindings())

        change(jdbc, "lifecycle" to "retired", "radar" to "adopt")
        val report = health()
        assertEquals(listOf("retired_technology_in_use:$jdbc"), technologyFindings(report))
        assertEquals(listOf(shop.api, shop.reads, shop.writes), report.getList<String>("findings.find { it.technology == '$jdbc' }.owners"))
        assertEquals(
            "JDBC is Retired and still assigned to 1 element and 2 relationships.",
            report.getString("findings.find { it.technology == '$jdbc' }.detail"),
        )

        change(jdbc, "lifecycle" to "deprecated")
        assertEquals(listOf("deprecated_technology_in_use:$jdbc"), technologyFindings())
        // Unknown and planned are no findings either.
        change(jdbc, "lifecycle" to "unknown")
        assertEquals(emptyList<String>(), technologyFindings())
    }

    @Test
    fun `a rename keeps the finding, and a merge into an active technology resolves it`() {
        val jdbc = tech("JDBC", ""","lifecycle":"deprecated"""")
        val r2dbc = tech("R2DBC", ""","lifecycle":"active"""")
        val shop = shop(api = listOf(r2dbc, jdbc))
        change(jdbc, "name" to "JDBC 4")
        val report = health()
        assertEquals(listOf("deprecated_technology_in_use:$jdbc"), technologyFindings(report))
        assertEquals("JDBC 4", report.getString("findings.find { it.technology == '$jdbc' }.subject"))

        post("$techs/$r2dbc/merge", """{"sources":["$jdbc"]}""").then().statusCode(200).body("merged", equalTo(true))
        assertEquals(emptyList<String>(), technologyFindings())
        given().get("$model/containers/${shop.api}").then().body("technologies", equalTo(listOf(r2dbc)))
    }

    @Test
    fun `a technology whose name another lists as an alias is a possible duplicate until they are merged`() {
        val postgres = tech("Postgres")
        val postgresql = tech("PostgreSQL", ""","aliases":["postgres","PG"]""")
        val finding = "technology_name_is_alias:$postgres"
        val report = health()
        assertEquals(listOf(finding), technologyFindings(report))
        val path = "findings.find { it.id == '$finding' }"
        assertEquals("suggestion", report.getString("$path.severity"))
        assertEquals(postgres, report.getString("$path.technology"))
        assertEquals("PostgreSQL lists \"Postgres\" as an alias, and Postgres is a technology of its own.", report.getString("$path.detail"))

        // A shared alias is allowed by design and no finding; neither is an alias nobody is named.
        tech("Pgbouncer", ""","aliases":["PG"]""")
        assertEquals(listOf(finding), technologyFindings())

        post("$techs/$postgresql/merge", """{"sources":["$postgres"],"aliases":true}""").then().statusCode(200)
        assertEquals(emptyList<String>(), technologyFindings())
    }

    @Test
    fun `the alias finding also goes when the alias is removed`() {
        val postgres = tech("Postgres")
        val postgresql = tech("PostgreSQL", ""","aliases":["Postgres"]""")
        assertEquals(listOf("technology_name_is_alias:$postgres"), technologyFindings())
        var record = given().get("$techs/$postgresql").then().extract().asString()
        record = record.replace(""""aliases":["Postgres"]""", """"aliases":[]""")
        given().contentType(ContentType.JSON).body(record).put("$techs/$postgresql").then().statusCode(200)
        assertEquals(emptyList<String>(), technologyFindings())
    }

    @Test
    fun `findings stay in their workspace`() {
        val jdbc = tech("JDBC", ""","lifecycle":"deprecated"""")
        shop(relationships = listOf(jdbc))
        val other = newWorkspace()
        assertEquals(1, technologyFindings().size)
        assertEquals(emptyList<String>(), technologyFindings(health(other)))
    }

    @Test
    fun `an assigned technology still cannot be deleted, so its finding cannot point at nothing`() {
        val jdbc = tech("JDBC", ""","lifecycle":"retired"""")
        shop(api = listOf(jdbc))
        given().delete("$techs/$jdbc").then().statusCode(409).body("code", equalTo("technology_in_use"))
        assertEquals(listOf("retired_technology_in_use:$jdbc"), technologyFindings())
    }

    @Test
    fun `an agent gets the same findings with their owners`() {
        val jdbc = tech("JDBC", ""","lifecycle":"deprecated"""")
        val shop = shop(relationships = listOf(jdbc))
        val client = McpAssured.newConnectedStreamableClient()
        try {
            var response: ToolResponse? = null
            client.`when`().toolsCall("model_health", mapOf("workspace" to ws)) { response = it }.thenAssertResults()
            assertFalse(response!!.isError)
            val report = JsonPath.from(response.firstContent().asText().text())
            assertEquals(health().getList<String>("findings.id"), report.getList<String>("findings.id"))
            assertEquals(listOf(shop.reads, shop.writes), report.getList<String>("findings.find { it.technology == '$jdbc' }.owners"))
        } finally {
            client.disconnect()
        }
    }

    private companion object {
        val TECHNOLOGY_RULES = setOf("deprecated_technology_in_use", "retired_technology_in_use", "technology_name_is_alias")
    }
}
