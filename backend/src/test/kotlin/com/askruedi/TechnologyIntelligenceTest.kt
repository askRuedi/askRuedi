package com.askruedi

import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.empty
import org.hamcrest.Matchers.hasSize
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

/** The usage report all technology figures are counted from, and merging technologies. */
@QuarkusTest
class TechnologyIntelligenceTest {

    private lateinit var ws: String
    private val techs get() = "/api/workspaces/$ws/technologies"
    private val model get() = "/api/workspaces/$ws/model"
    private lateinit var shop: String

    @BeforeEach
    fun workspace() {
        ws = "tech-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Technology test","key":"$ws"}""").then().statusCode(201)
        shop = id("$model/software-systems", """{"name":"Shop"}""")
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun get(path: String) = given().get(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")
    private fun tech(name: String, more: String = ""): String = id(techs, """{"name":"$name"$more}""")
    private fun ids(vararg list: String) = list.joinToString(",") { "\"$it\"" }
    private fun container(name: String, vararg technologies: String, parent: String = shop): String =
        id("$model/containers", """{"name":"$name","parent":"$parent","technologies":[${ids(*technologies)}]}""")
    private fun technologiesOf(path: String): List<String> = get(path).then().statusCode(200).extract().path("technologies")

    @Test
    fun `the usage report names every owner with its direct technologies, its place and its systems`() {
        val kotlin = tech("Kotlin")
        val grpc = tech("gRPC")
        val api = container("API", kotlin)
        val db = container("Database")
        val bank = id("$model/software-systems", """{"name":"Bank","external":true}""")
        val customer = id("$model/people", """{"name":"Customer"}""")
        val handler = id("$model/components", """{"name":"Handler","parent":"$api","technologies":[${ids(grpc, kotlin)}]}""")
        val pays = id("$model/relationships", """{"source":"$api","target":"$bank","description":"Pays","technologies":[${ids(grpc)}]}""")
        val asks = id("$model/relationships", """{"source":"$customer","target":"$api","description":"Orders"}""")

        val owners = get("$techs/usage").then().statusCode(200).extract().jsonPath()
        fun owner(id: String) = owners.getMap<String, Any?>("owners.find { it.id == '$id' }")

        // Everything that may have technologies is there, also what has none; nothing is rolled up to the system.
        // A person and an external system have none, so they are no rows of their own.
        assertEquals(setOf(shop, api, db, handler, pays, asks), owners.getList<String>("owners.id").toSet())
        assertEquals(emptyList<String>(), owner(shop)["technologies"])
        assertEquals(listOf(kotlin), owner(api)["technologies"])
        assertEquals("container", owner(api)["kind"])
        assertEquals("Shop", owner(api)["path"])
        assertEquals(listOf(mapOf("id" to shop, "name" to "Shop")), owner(api)["systems"])
        // In the owner's order.
        assertEquals(listOf(grpc, kotlin), owner(handler)["technologies"])
        assertEquals("Shop / API", owner(handler)["path"])
        // A relationship is named by its ends and belongs to the systems of both; a person is no system.
        assertEquals("relationship", owner(pays)["type"])
        assertEquals("API → Bank", owner(pays)["name"])
        assertEquals("Pays", owner(pays)["path"])
        assertEquals(listOf(shop, bank), (owner(pays)["systems"] as List<*>).map { (it as Map<*, *>)["id"] })
        assertEquals(listOf(shop), (owner(asks)["systems"] as List<*>).map { (it as Map<*, *>)["id"] })

        // The catalogue's figures are the same owners, counted.
        get("$techs/$kotlin").then().body("elements", equalTo(2)).body("relationships", equalTo(0))
        get("$techs/$grpc").then().body("elements", equalTo(1)).body("relationships", equalTo(1))
    }

    @Test
    fun `a merge previews, then redirects every owner at the earliest position and removes the sources`() {
        val postgresql = tech("PostgreSQL", ""","radar":"adopt","category":"data_storage"""")
        val postgres = tech("Postgres", ""","radar":"adopt","aliases":["pg"]""")
        val pg16 = tech("PostgreSQL 16", ""","radar":"trial","description":"Version 16"""")
        val kotlin = tech("Kotlin")
        val orders = container("Orders", postgresql)
        // Has both sources: they become one assignment, where the first of them stood.
        val audit = container("Audit", kotlin, pg16, postgres)
        val api = container("API", kotlin)
        val reads = id("$model/relationships", """{"source":"$api","target":"$orders","technologies":[${ids(postgres, kotlin)}]}""")
        val versionBefore: Int = get("$model/containers/$audit").then().extract().path("version")

        val request = """"sources":[${ids(postgres, pg16)}]"""
        post("$techs/$postgresql/merge", """{$request,"dryRun":true}""").then().statusCode(200)
            .body("merged", equalTo(false))
            .body("sourceAssignments", equalTo(3)).body("affectedOwners", equalTo(2)).body("duplicatesRemoved", equalTo(1))
            .body("targetAssignments", equalTo(3)).body("sources.name", contains("Postgres", "PostgreSQL 16"))
            // Only what a source says differently: both say adopt or trial, one has a description.
            .body("conflicts.field", contains("radar", "description"))
            .body("conflicts[0].target", equalTo("adopt")).body("conflicts[0].sources.value", contains("trial"))
        // A preview changes nothing.
        get(techs).then().body("total", equalTo(4))
        assertEquals(listOf(kotlin, pg16, postgres), technologiesOf("$model/containers/$audit"))

        post("$techs/$postgresql/merge", """{$request,"version":1}""").then().statusCode(200)
            .body("merged", equalTo(true)).body("target.elements", equalTo(2)).body("target.relationships", equalTo(1))
            // The target's own metadata is kept, and no alias is added unasked.
            .body("target.radar", equalTo("adopt")).body("target.description", equalTo(null as String?))
            .body("target.aliases", empty<String>()).body("target.version", equalTo(1))

        assertEquals(listOf(postgresql), technologiesOf("$model/containers/$orders"))
        assertEquals(listOf(kotlin, postgresql), technologiesOf("$model/containers/$audit"))
        assertEquals(listOf(postgresql, kotlin), technologiesOf("$model/relationships/$reads"))
        assertEquals(listOf(kotlin), technologiesOf("$model/containers/$api"))
        get("$model/containers/$audit").then().body("technology", equalTo("Kotlin, PostgreSQL"))
            // Whoever still held the owner as it was is told so when they save.
            .body("version", equalTo(versionBefore + 1))
        get("$techs/$postgres").then().statusCode(404)
        get("$techs/$pg16").then().statusCode(404)
        get(techs).then().body("total", equalTo(2))
        // No owner refers to a technology that is gone.
        val left = get("$techs/usage").then().extract().jsonPath().getList<List<String>>("owners.technologies").flatten().toSet()
        assertEquals(setOf(postgresql, kotlin), left)
    }

    @Test
    fun `a merge keeps the target where an owner had it before the source`() {
        val a = tech("A")
        val b = tech("B")
        val c = tech("C")
        val one = container("One", a, c, b)
        val two = container("Two", b, c, a)
        post("$techs/$a/merge", """{"sources":[${ids(b)}]}""").then().statusCode(200).body("duplicatesRemoved", equalTo(2))
        assertEquals(listOf(a, c), technologiesOf("$model/containers/$one"))
        assertEquals(listOf(a, c), technologiesOf("$model/containers/$two"))
    }

    @Test
    fun `a merge changes the target's metadata only as it is told, and takes names as aliases only when asked`() {
        val target = tech("PostgreSQL", ""","radar":"adopt","aliases":["psql"]""")
        val source = tech("Postgres", ""","radar":"trial","aliases":["pg"]""")
        container("Orders", source)
        post("$techs/$target/merge", """{"sources":[${ids(source)}],"aliases":true,"fields":{"radar":"trial"}}""").then().statusCode(200)
            .body("target.radar", equalTo("trial")).body("target.aliases", contains("psql", "Postgres", "pg"))
            .body("target.name", equalTo("PostgreSQL")).body("target.version", equalTo(2)).body("target.elements", equalTo(1))
        // The old name now finds the one that stayed, so a text written the old way does not bring it back.
        val again = container("Billing")
        put("$model/containers/$again", """{"name":"Billing","parent":"$shop","technology":"postgres","version":1}""").then().statusCode(200)
            .body("technologies", contains(target))
    }

    @Test
    fun `a merge can settle every field of the target, and lists each field a source says otherwise`() {
        val target = tech("PostgreSQL")
        val source = tech(
            "Postgres",
            ""","description":"A database","category":"data_storage","lifecycle":"active","radar":"adopt","icon":"database",
                "website":"https://www.postgresql.org","notes":"n","radarRationale":"r","reviewDate":"2027-06-30"""",
        )
        post("$techs/$target/merge", """{"sources":[${ids(source)}],"dryRun":true}""").then().statusCode(200)
            .body(
                "conflicts.field",
                contains("category", "lifecycle", "radar", "description", "website", "icon", "radarRationale", "reviewDate", "notes"),
            )
            .body("conflicts[0].target", equalTo(null as String?)).body("conflicts[0].sources[0].name", equalTo("Postgres"))
        val fields = """{"name":"Postgres DB","description":"A database","category":"data_storage","lifecycle":"active","radar":"adopt",
            "icon":"database","website":"https://www.postgresql.org","notes":"n","radarRationale":"r","reviewDate":"2027-06-30"}"""
        post("$techs/$target/merge", """{"sources":[${ids(source)}],"fields":$fields}""").then().statusCode(200)
            .body("target.name", equalTo("Postgres DB")).body("target.description", equalTo("A database"))
            .body("target.category", equalTo("data_storage")).body("target.lifecycle", equalTo("active"))
            .body("target.radar", equalTo("adopt")).body("target.icon", equalTo("database"))
            .body("target.website", equalTo("https://www.postgresql.org")).body("target.notes", equalTo("n"))
            .body("target.radarRationale", equalTo("r")).body("target.reviewDate", equalTo("2027-06-30"))
            // The names are not kept as aliases unless asked.
            .body("target.aliases", empty<String>())
        // The name the target took was the source's to give once the source was gone; another one's is refused.
        val other = tech("MySQL")
        val third = tech("Maria")
        post("$techs/$other/merge", """{"sources":[${ids(third)}],"fields":{"name":"Postgres DB"}}""").then().statusCode(409)
            .body("code", equalTo("name_taken"))
        get("$techs/$third").then().statusCode(200)
    }

    @Test
    fun `a merge that fails changes nothing`() {
        val target = tech("PostgreSQL")
        val source = tech("Postgres")
        val orders = container("Orders", source, target)
        // Refused after the owners were redirected: all of it is undone.
        post("$techs/$target/merge", """{"sources":[${ids(source)}],"fields":{"website":"javascript:alert(1)"}}""").then().statusCode(400)
            .body("errors.field", hasItems("website"))
        assertEquals(listOf(source, target), technologiesOf("$model/containers/$orders"))
        get("$techs/$source").then().statusCode(200).body("elements", equalTo(1))
        get("$model/containers/$orders").then().body("version", equalTo(1))

        post("$techs/$target/merge", """{"sources":[${ids(source)}],"version":7}""").then().statusCode(409).body("code", equalTo("stale_version"))
        assertEquals(listOf(source, target), technologiesOf("$model/containers/$orders"))
    }

    @Test
    fun `a merge takes sources of its own workspace only, each once, and never the target itself`() {
        val target = tech("PostgreSQL")
        val source = tech("Postgres")
        val other = "tech-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Other","key":"$other"}""").then().statusCode(201)
        val foreign: String = post("/api/workspaces/$other/technologies", """{"name":"Postgres"}""").then().statusCode(201).extract().path("id")

        fun refused(sources: String) = post("$techs/$target/merge", """{"sources":[$sources]}""").then().statusCode(400)
            .body("errors.field", hasItems("sources"))
        refused(ids(foreign))
        refused(ids(source, foreign))
        refused(ids(target))
        refused(ids(source, source))
        refused("")
        post("$techs/$foreign/merge", """{"sources":[${ids(source)}]}""").then().statusCode(404)
        get(techs).then().body("total", equalTo(2)).body("items", hasSize<Any>(2))
        get("/api/workspaces/$other/technologies").then().body("total", equalTo(1))
    }

    @Test
    fun `a technology in use is still not deleted, but leaves by a merge`() {
        val target = tech("PostgreSQL")
        val source = tech("Postgres")
        container("Orders", source)
        given().delete("$techs/$source").then().statusCode(409).body("code", equalTo("technology_in_use"))
        post("$techs/$target/merge", """{"sources":[${ids(source)}]}""").then().statusCode(200)
        get("$techs/$target").then().body("elements", equalTo(1))
    }
}
