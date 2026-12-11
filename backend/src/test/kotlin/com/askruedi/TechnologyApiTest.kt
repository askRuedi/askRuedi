package com.askruedi

import com.askruedi.technology.domain.technologyNames
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.CoreMatchers.hasItems
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.containsInAnyOrder
import org.hamcrest.Matchers.containsString
import org.hamcrest.Matchers.empty
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

@QuarkusTest
class TechnologyApiTest {

    private lateinit var ws: String
    private val techs get() = "/api/workspaces/$ws/technologies"
    private val model get() = "/api/workspaces/$ws/model"
    private val containers get() = "$model/containers"
    private val rels get() = "$model/relationships"
    private lateinit var sys: String

    @BeforeEach
    fun workspace() {
        ws = "tech-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Technology test","key":"$ws"}""").then().statusCode(201)
        sys = id("$model/software-systems", """{"name":"Shop"}""")
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun get(path: String) = given().get(path)
    private fun id(path: String, body: String): String = post(path, body).then().statusCode(201).extract().path("id")
    private fun tech(name: String, more: String = ""): String = id(techs, """{"name":"$name"$more}""")
    private fun ids(list: List<String>) = list.joinToString(",") { "\"$it\"" }

    @Test
    fun `a text of technologies is split at commas and nowhere else`() {
        assertEquals(listOf("Spring Boot", "Java"), technologyNames("Spring Boot, Java"))
        assertEquals(listOf("Java", "Spring Boot"), technologyNames(" Java, , java, Spring Boot "))
        assertEquals(emptyList<String>(), technologyNames(null))
        assertEquals(emptyList<String>(), technologyNames(" , "))
        assertEquals(listOf("PostgreSQL 16"), technologyNames("PostgreSQL 16"))
        assertEquals(listOf("JSON/HTTPS", "C# and F#; .NET 9"), technologyNames("JSON/HTTPS,C# and F#; .NET 9"))
    }

    @Test
    fun `a technology starts with a name and takes the defaults`() {
        post(techs, """{"name":"  Kotlin  "}""").then().statusCode(201)
            .body("name", equalTo("Kotlin")).body("lifecycle", equalTo("unknown")).body("radar", equalTo("unclassified"))
            .body("category", equalTo(null as String?)).body("aliases", empty<String>())
            .body("elements", equalTo(0)).body("relationships", equalTo(0)).body("version", equalTo(1))
    }

    @Test
    fun `its metadata is validated and can be read back`() {
        val body = """{"name":"Kafka","description":"Event streaming","category":"protocol_integration","lifecycle":"deprecated",
            "radar":"hold","icon":"radio","website":"https://kafka.apache.org","aliases":["Apache Kafka"," apache kafka ","Kafka"],
            "tags":["messaging"],"notes":"n","radarRationale":"Moving to NATS","reviewDate":"2027-06-30"}"""
        val kafka = id(techs, body)
        get("$techs/$kafka").then().statusCode(200)
            .body("category", equalTo("protocol_integration")).body("lifecycle", equalTo("deprecated")).body("radar", equalTo("hold"))
            .body("icon", equalTo("radio")).body("website", equalTo("https://kafka.apache.org"))
            // An alias is kept once, and the name itself is no alias.
            .body("aliases", contains("Apache Kafka")).body("tags", contains("messaging"))
            .body("radarRationale", equalTo("Moving to NATS")).body("reviewDate", equalTo("2027-06-30"))

        post(techs, """{"name":""}""").then().statusCode(400).body("errors.field", hasItems("name"))
        post(techs, """{"name":"Kotlin, Quarkus"}""").then().statusCode(400).body("errors.field", hasItems("name"))
        post(techs, """{"name":"A","website":"javascript:alert(1)"}""").then().statusCode(400).body("errors.field", hasItems("website"))
        post(techs, """{"name":"A","website":"ftp://example.org"}""").then().statusCode(400).body("errors.field", hasItems("website"))
        post(techs, """{"name":"A","icon":"<svg onload=x>"}""").then().statusCode(400).body("errors.field", hasItems("icon"))
        post(techs, """{"name":"A","reviewDate":"soon"}""").then().statusCode(400).body("errors.field", hasItems("reviewDate"))
        post(techs, """{"name":"A","lifecycle":"dead"}""").then().statusCode(400)
    }

    @Test
    fun `names are unique in a workspace without regard to case, and only there`() {
        tech("Kotlin")
        post(techs, """{"name":"KOTLIN"}""").then().statusCode(409).body("code", equalTo("name_taken"))
        val other = "tech-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Other","key":"$other"}""").then().statusCode(201)
        post("/api/workspaces/$other/technologies", """{"name":"Kotlin"}""").then().statusCode(201)
        get("/api/workspaces/$other/technologies").then().body("total", equalTo(1))
    }

    @Test
    fun `a rename keeps the id and shows on everything that has the technology`() {
        val pg = tech("Postgres")
        val db = id(containers, """{"name":"DB","parent":"$sys","technologies":["$pg"]}""")
        val record = get("$techs/$pg").then().extract().asString()
        put("$techs/$pg", record.replace("\"Postgres\"", "\"PostgreSQL 16\"")).then().statusCode(200)
            .body("id", equalTo(pg)).body("name", equalTo("PostgreSQL 16")).body("version", equalTo(2)).body("elements", equalTo(1))
        get("$containers/$db").then().body("technologies", contains(pg)).body("technology", equalTo("PostgreSQL 16"))
        // The version that was read is stale now.
        put("$techs/$pg", record).then().statusCode(409).body("code", equalTo("stale_version")).body("current.name", equalTo("PostgreSQL 16"))
    }

    @Test
    fun `the list searches names and aliases, filters and counts`() {
        val kotlin = tech("Kotlin", ""","category":"language","lifecycle":"active","radar":"adopt","aliases":["JVM language"]""")
        val java = tech("Java", ""","category":"language","lifecycle":"deprecated","aliases":["JVM language"]""")
        val grpc = tech("gRPC", ""","category":"protocol_integration"""")
        tech("Rust", ""","lifecycle":"planned"""")
        val api = id(containers, """{"name":"API","parent":"$sys","technologies":["$kotlin","$java"]}""")
        val worker = id(containers, """{"name":"Worker","parent":"$sys","technologies":["$kotlin"]}""")
        id(rels, """{"source":"$api","target":"$worker","technologies":["$grpc"]}""")

        get(techs).then().statusCode(200).body("total", equalTo(4)).body("items.name", contains("gRPC", "Java", "Kotlin", "Rust"))
        get("$techs?q=kot").then().body("items.id", contains(kotlin))
        // An alias two technologies share finds both: which one is meant is the caller's to say.
        given().queryParam("q", "jvm language").get(techs).then().body("items.id", containsInAnyOrder(kotlin, java))
        get("$techs?category=language&lifecycle=deprecated").then().body("items.id", contains(java))
        get("$techs?radar=adopt").then().body("items.id", contains(kotlin))
        get("$techs?inUse=false").then().body("items.name", contains("Rust"))
        get("$techs?inUse=true").then().body("total", equalTo(3))
        get("$techs?sort=elements,desc").then().body("items[0].id", equalTo(kotlin)).body("items[0].elements", equalTo(2))
        get("$techs/$grpc").then().body("elements", equalTo(0)).body("relationships", equalTo(1))
        get("$techs?category=nonsense").then().statusCode(400)
    }

    @Test
    fun `every kind of element and a relationship take an ordered list, and the order can change`() {
        val a = tech("A")
        val b = tech("B")
        val c = tech("C")
        val person = id("$model/people", """{"name":"Dev","technologies":["$b","$a"]}""")
        get("$model/people/$person").then().body("technologies", contains(b, a)).body("technology", equalTo("B, A"))
        val system = get("$model/software-systems/$sys").then().extract().asString()
        put("$model/software-systems/$sys", system.replace("\"technologies\":[]", "\"technologies\":[${ids(listOf(c, a, b))}]"))
            .then().statusCode(200).body("technologies", contains(c, a, b)).body("version", equalTo(2))

        val env = id("$model/deployment-environments", """{"name":"Live"}""")
        val node = id("$model/deployment-nodes", """{"name":"AWS","environment":"$env","technologies":["$a"]}""")
        val api = id(containers, """{"name":"API","parent":"$sys"}""")
        val instance = id("$model/container-instances", """{"parent":"$node","instanceOf":"$api","technologies":["$c"]}""")
        get("$model/elements/$instance").then().body("technologies", contains(c))

        val web = id(containers, """{"name":"Web","parent":"$sys"}""")
        val rel = id(rels, """{"source":"$web","target":"$api","technologies":["$a","$b"]}""")
        val read = get("$rels/$rel").then().body("technologies", contains(a, b)).extract().asString()
        put("$rels/$rel", read.replace(""""technologies":["$a","$b"]""", """"technologies":["$b","$a"]""")).then().statusCode(200)
            .body("technologies", contains(b, a)).body("technology", equalTo("B, A")).body("version", equalTo(2))
        // Without either field a PUT clears, as it does for every other field.
        put("$rels/$rel", """{"source":"$web","target":"$api","version":2}""").then().statusCode(200).body("technologies", empty<String>())
    }

    @Test
    fun `ids given twice, unknown or of another workspace are refused and nothing is stored`() {
        val a = tech("A")
        val other = "tech-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Other","key":"$other"}""").then().statusCode(201)
        val foreign: String = post("/api/workspaces/$other/technologies", """{"name":"A"}""").then().extract().path("id")

        for (bad in listOf(listOf(a, a), listOf("no-such-id"), listOf(a, foreign))) {
            post(containers, """{"name":"X","parent":"$sys","technologies":[${ids(bad)}]}""").then().statusCode(400)
                .body("code", equalTo("validation_failed")).body("errors.field", hasItems("technologies"))
        }
        get(containers).then().body("total", equalTo(0))
        val api = id(containers, """{"name":"API","parent":"$sys","technologies":["$a"]}""")
        val web = id(containers, """{"name":"Web","parent":"$sys"}""")
        post(rels, """{"source":"$web","target":"$api","technologies":["$foreign"]}""").then().statusCode(400)
        val record = get("$containers/$api").then().extract().asString()
        put("$containers/$api", record.replace("[\"$a\"]", "[\"$a\",\"$foreign\"]")).then().statusCode(400)
        get("$containers/$api").then().body("technologies", contains(a)).body("version", equalTo(1))
    }

    @Test
    fun `the older text still writes - it is split, matched without regard to case and added to the catalogue`() {
        val kotlin = tech("Kotlin")
        val api = id(containers, """{"name":"API","parent":"$sys","technology":" kotlin, , Quarkus,KOTLIN "}""")
        get("$containers/$api").then().body("technology", equalTo("Kotlin, Quarkus")).body("technologies[0]", equalTo(kotlin))
        get(techs).then().body("total", equalTo(2)).body("items.name", contains("Kotlin", "Quarkus"))
        // The same text again makes nothing new.
        id(containers, """{"name":"Worker","parent":"$sys","technology":"Quarkus, Kotlin"}""")
        get(techs).then().body("total", equalTo(2))
    }

    @Test
    fun `the text and the list together must agree, or one must be what was read`() {
        val a = tech("A")
        val b = tech("B")
        post(containers, """{"name":"X","parent":"$sys","technologies":["$a"],"technology":"B"}""").then().statusCode(400)
            .body("errors.field", hasItems("technology"))
        val api = id(containers, """{"name":"API","parent":"$sys","technologies":["$a"],"technology":"a"}""")

        // What GET returned, with only the list changed: the text is what was read, the list is the change.
        val read = get("$containers/$api").then().extract().asString()
        put("$containers/$api", read.replace("[\"$a\"]", "[\"$b\",\"$a\"]")).then().statusCode(200).body("technology", equalTo("B, A"))
        // With only the text changed: the list is what was read.
        val again = get("$containers/$api").then().extract().asString()
        put("$containers/$api", again.replace("\"B, A\"", "\"A\"")).then().statusCode(200).body("technologies", contains(a))
        // Both changed, to different things.
        val third = get("$containers/$api").then().extract().asString()
        put("$containers/$api", third.replace("[\"$a\"]", "[\"$b\"]").replace("\"technology\":\"A\"", "\"technology\":\"C\""))
            .then().statusCode(400).body("errors.field", hasItems("technology"))
        get(techs).then().body("total", equalTo(2))
    }

    @Test
    fun `a text that names an alias of several technologies is refused`() {
        val kotlin = tech("Kotlin", ""","aliases":["KT"]""")
        tech("Java", ""","aliases":["JVM"]""")
        tech("Scala", ""","aliases":["JVM"]""")
        post(containers, """{"name":"A","parent":"$sys","technology":"kt"}""").then().statusCode(201).body("technologies", contains(kotlin))
        post(containers, """{"name":"B","parent":"$sys","technology":"JVM"}""").then().statusCode(400)
            .body("errors.field", hasItems("technology")).body("detail", containsString("Java and Scala"))
        get(techs).then().body("total", equalTo(3))
    }

    @Test
    fun `a technology that is assigned cannot be deleted, a retired one keeps its assignments`() {
        val a = tech("A")
        val api = id(containers, """{"name":"API","parent":"$sys","technologies":["$a"]}""")
        given().delete("$techs/$a").then().statusCode(409).body("code", equalTo("technology_in_use"))
            .body("detail", containsString("1 element(s)"))
        get("$containers/$api").then().body("technologies", contains(a))

        val record = get("$techs/$a").then().extract().asString()
        put("$techs/$a", record.replace("\"unknown\"", "\"retired\"")).then().statusCode(200).body("lifecycle", equalTo("retired"))
        get("$containers/$api").then().body("technologies", contains(a))

        // Deleting the owner frees it.
        given().delete("$containers/$api").then().statusCode(204)
        get("$techs/$a").then().body("elements", equalTo(0))
        given().delete("$techs/$a").then().statusCode(204)
        get("$techs/$a").then().statusCode(404)
    }

    @Test
    fun `the model as a whole carries the ids in order, and a workspace goes with its catalogue`() {
        val a = tech("A")
        val b = tech("B")
        val api = id(containers, """{"name":"API","parent":"$sys","technologies":["$b","$a"]}""")
        val web = id(containers, """{"name":"Web","parent":"$sys"}""")
        id(rels, """{"source":"$web","target":"$api","technologies":["$a"]}""")
        get(model).then().statusCode(200)
            .body("elements.find { it.id == '$api' }.technologies", contains(b, a))
            .body("relationships[0].technologies", contains(a)).body("relationships[0].technology", equalTo("A"))
        given().delete("/api/workspaces/$ws").then().statusCode(204)
        get(techs).then().statusCode(404)
    }

    @Test
    fun `the list sorts by every column it names, and narrows to given ids`() {
        val kotlin = tech("Kotlin", ""","category":"language","lifecycle":"active","radar":"adopt"""")
        val grpc = tech("gRPC", ""","category":"protocol_integration","lifecycle":"deprecated","radar":"hold"""")
        val spare = tech("Spare")
        val api = id(containers, """{"name":"API","parent":"$sys","technologies":["$kotlin"]}""")
        val web = id(containers, """{"name":"Web","parent":"$sys","technologies":["$kotlin"]}""")
        id(rels, """{"source":"$web","target":"$api","technologies":["$grpc"]}""")

        fun first(sort: String): String = get("$techs?sort=$sort").then().statusCode(200).extract().path("items[0].id")
        // Without a category a technology comes last; unknown and unclassified come first in their order.
        assertEquals(kotlin, first("category,asc"))
        assertEquals(spare, first("category,desc"))
        assertEquals(spare, first("lifecycle,asc"))
        assertEquals(grpc, first("lifecycle,desc"))
        assertEquals(spare, first("radar,asc"))
        assertEquals(grpc, first("radar,desc"))
        assertEquals(kotlin, first("elements,desc"))
        assertEquals(grpc, first("relationships,desc"))
        assertEquals(kotlin, first("createdAt,asc"))
        assertEquals(spare, first("createdAt,desc"))
        get("$techs?sort=updatedAt,desc").then().statusCode(200).body("total", equalTo(3))
        get("$techs?sort=nonsense").then().statusCode(400)

        get("$techs?ids=$spare, $grpc,").then().body("items.id", containsInAnyOrder(spare, grpc))
        // An empty parameter narrows nothing.
        get("$techs?ids=").then().body("total", equalTo(3))
        get("$techs?q= &category= &lifecycle= &radar= &inUse= ").then().statusCode(200).body("total", equalTo(3))
        get("$techs?inUse=maybe").then().statusCode(400).body("errors.field", hasItems("inUse"))
    }

    @Test
    fun `a change keeps what it does not name, clears what it sends empty, and is held to the limits`() {
        val kafka = tech(
            "Kafka",
            ""","description":"Events","category":"protocol_integration","lifecycle":"active","radar":"hold","icon":"radio",
                "website":"https://kafka.apache.org","aliases":["Apache Kafka"],"tags":["messaging"],"notes":"n",
                "radarRationale":"r","reviewDate":"2027-06-30"""",
        )
        // The body GET returns goes back as it is; the id and the workspace in it cannot be other ones.
        val record = get("$techs/$kafka").then().extract().asString()
        put("$techs/$kafka", record).then().statusCode(200).body("version", equalTo(2)).body("aliases", contains("Apache Kafka"))
        put("$techs/$kafka", record.replace("\"id\":\"$kafka\"", "\"id\":\"other\"")).then().statusCode(400)
            .body("errors.field", hasItems("id"))
        put("$techs/$kafka", record.replace("\"workspace\":\"$ws\"", "\"workspace\":\"other\"")).then().statusCode(400)
            .body("errors.field", hasItems("workspace"))
        put("$techs/unknown", """{"name":"X","version":1}""").then().statusCode(404)
        given().delete("$techs/unknown").then().statusCode(404)

        // What a PUT leaves out is cleared, or set back to its default.
        put("$techs/$kafka", """{"name":"Kafka","version":2}""").then().statusCode(200)
            .body("description", equalTo(null as String?)).body("category", equalTo(null as String?))
            .body("lifecycle", equalTo("unknown")).body("radar", equalTo("unclassified")).body("icon", equalTo(null as String?))
            .body("website", equalTo(null as String?)).body("aliases", empty<String>()).body("tags", empty<String>())
            .body("notes", equalTo(null as String?)).body("radarRationale", equalTo(null as String?))
            .body("reviewDate", equalTo(null as String?))

        val long = "x".repeat(2001)
        val manyLabels = (1..51).joinToString(",") { "\"l$it\"" }
        fun refused(body: String, field: String) = post(techs, body).then().statusCode(400).body("errors.field", hasItems(field))
        refused("""{"name":"${"n".repeat(256)}"}""", "name")
        refused("""{"name":"A","description":"$long"}""", "description")
        refused("""{"name":"A","notes":"$long"}""", "notes")
        refused("""{"name":"A","radarRationale":"$long"}""", "radarRationale")
        refused("""{"name":"A","aliases":[$manyLabels]}""", "aliases")
        refused("""{"name":"A","tags":["${"t".repeat(256)}"]}""", "tags")
        refused("""{"name":"A","tags":["a,b"]}""", "tags")
        refused("""{"name":"A","website":"https://"}""", "website")
        refused("""{"name":"A","website":"https://example.org/$long"}""", "website")
        refused("""{"name":"A","website":"not an address"}""", "website")
        get(techs).then().body("total", equalTo(1))
    }

    @Test
    fun `a missing technology is asked of containers and components only`() {
        id("$model/people", """{"name":"Dev","description":"d"}""")
        val api = id(containers, """{"name":"API","parent":"$sys","description":"d"}""")
        get("$model/health").then().body("findings.findAll { it.rule == 'missing_technology' }.element", contains(api))
        val record = get("$containers/$api").then().extract().asString()
        put("$containers/$api", record.replace("\"technology\":null", "\"technology\":\"Kotlin\"")).then().statusCode(200)
        get("$model/health").then().body("findings.findAll { it.rule == 'missing_technology' }", empty<Any>())
    }
}
