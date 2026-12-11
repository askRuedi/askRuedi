package com.askruedi

import com.askruedi.core.db.Db
import com.askruedi.core.storage.Storage
import com.askruedi.technology.domain.TechnologyIcons
import io.quarkus.test.junit.QuarkusTest
import io.restassured.RestAssured.given
import io.restassured.http.ContentType
import jakarta.inject.Inject
import org.hamcrest.CoreMatchers.containsString
import org.hamcrest.CoreMatchers.equalTo
import org.hamcrest.Matchers.greaterThan
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.io.ByteArrayInputStream
import java.nio.file.Files
import java.util.UUID
import javax.imageio.ImageIO
import kotlin.io.path.exists

/** A technology's icon: a logo of the library or an uploaded picture, and what happens to the file behind an upload. */
@QuarkusTest
class TechnologyIconsApiTest {

    @Inject
    lateinit var storage: Storage

    @Inject
    lateinit var icons: TechnologyIcons

    @Inject
    lateinit var db: Db

    private lateinit var ws: String
    private val techs get() = "/api/workspaces/$ws/technologies"

    @BeforeEach
    fun workspace() {
        ws = newWorkspace()
    }

    private fun newWorkspace(): String {
        val key = "icon-${UUID.randomUUID().toString().take(8)}"
        post("/api/workspaces", """{"name":"Icon test","key":"$key"}""").then().statusCode(201)
        return key
    }

    private fun post(path: String, body: String) = given().contentType(ContentType.JSON).body(body).post(path)
    private fun put(path: String, body: String) = given().contentType(ContentType.JSON).body(body).put(path)
    private fun get(path: String) = given().get(path)
    private fun tech(body: String, in_: String = ws): String = post("/api/workspaces/$in_/technologies", body).then().statusCode(201).extract().path("id")
    private fun send(bytes: ByteArray, type: String = "image/png", to: String = ws) =
        given().contentType(type).body(bytes).post("/api/workspaces/$to/technologies/icons")
    private fun upload(to: String = ws): String = send(Pictures.png(), to = to).then().statusCode(201).extract().path("id")
    private fun served(id: String, from: String = ws) = get("/api/workspaces/$from/technologies/icons/$id").statusCode

    @Test
    fun `an icon is a logo of the library, an upload of the workspace, a generic name, or nothing`() {
        val id = tech("""{"name":"PostgreSQL","icon":"devicon:postgresql"}""")
        get("$techs/$id").then().body("icon", equalTo("devicon:postgresql"))
        // The generic icons of before still stand.
        put("$techs/$id", """{"name":"PostgreSQL","icon":"database","version":1}""").then().statusCode(200).body("icon", equalTo("database"))
        put("$techs/$id", """{"name":"PostgreSQL","version":2}""").then().statusCode(200).body("icon", equalTo(null as String?))

        for (bad in listOf("devicon:no-such-logo", "devicon:../index", "upload:${UUID.randomUUID()}", "upload:", "https://evil.example/x.svg", "<svg onload=alert(1)>", "simpleicons:react")) {
            put("$techs/$id", """{"name":"PostgreSQL","icon":"$bad","version":3}""").then().statusCode(400)
                .body("code", equalTo("validation_failed")).body("errors[0].field", equalTo("icon"))
            post(techs, """{"name":"Other","icon":"$bad"}""").then().statusCode(400).body("errors[0].field", equalTo("icon"))
        }
        get("$techs/$id").then().body("icon", equalTo(null as String?)).body("version", equalTo(3))
    }

    @Test
    fun `the library is listed, searched and served as pictures that can only be shown`() {
        get("/api/technology-icons?size=5").then().statusCode(200).body("items.size()", equalTo(5)).body("total", greaterThan(600))
        get("/api/technology-icons?q=postgres").then().statusCode(200).body("items[0].icon", equalTo("devicon:postgresql")).body("items[0].name", equalTo("PostgreSQL"))
        get("/api/technology-icons?q=zzzz-nothing").then().statusCode(200).body("total", equalTo(0))
        get("/api/technology-icons?size=9999").then().statusCode(400)

        get("/api/technology-icons/devicon/angular.svg").then().statusCode(200)
            .contentType("image/svg+xml").header("X-Content-Type-Options", "nosniff")
            .header("Content-Security-Policy", containsString("default-src 'none'")).header("Content-Security-Policy", containsString("sandbox"))
            .body(containsString("<svg"))
        get("/api/technology-icons/devicon/nope.svg").then().statusCode(404)
        get("/api/technology-icons/devicon/index.json").then().statusCode(404)
        given().urlEncodingEnabled(false).get("/api/technology-icons/devicon/..%2Findex.svg").then().statusCode(404)
    }

    @Test
    fun `an upload is stored as a small png of the workspace and served with care`() {
        val id: String = send(Pictures.bytes(Pictures.image(1024, 512), "png")).then().statusCode(201)
            .body("mediaType", equalTo("image/png")).body("width", equalTo(512)).body("height", equalTo(256))
            .body("icon", containsString("upload:")).extract().path("id")
        val response = get("$techs/icons/$id")
        response.then().statusCode(200).contentType("image/png")
            .header("X-Content-Type-Options", "nosniff").header("Cache-Control", containsString("private"))
            .header("Content-Security-Policy", containsString("default-src 'none'")).header("Content-Disposition", "inline")
        val picture = ImageIO.read(ByteArrayInputStream(response.asByteArray()))
        assertEquals(512 to 256, picture.width to picture.height)

        // A JPEG too, whatever the request calls it: what it is, is read from its bytes.
        send(Pictures.jpeg(), type = "image/svg+xml").then().statusCode(201).body("mediaType", equalTo("image/png"))
        send(Pictures.jpeg(), type = "application/octet-stream").then().statusCode(201)

        // The file is under the configured directory, named by the server.
        val stored = Files.walk(storage.root.resolve("icons")).use { paths -> paths.filter { it.fileName.toString() == "$id.png" }.toList() }
        assertEquals(1, stored.size)
        assertTrue(stored.single().startsWith(storage.root))
    }

    @Test
    fun `what is not a safe picture is refused and nothing is stored`() {
        val before = icons.recorded()
        send(Pictures.MALICIOUS_SVG.toByteArray(), "image/svg+xml").then().statusCode(400).body("errors[0].field", equalTo("file"))
        // An SVG that says it is a PNG.
        send(Pictures.MALICIOUS_SVG.toByteArray(), "image/png").then().statusCode(400).body("detail", containsString("not a PNG or JPEG"))
        send(Pictures.png().copyOf(8) + "<script>alert(1)</script>".toByteArray()).then().statusCode(400).body("detail", containsString("could not be read"))
        send(Pictures.png().copyOf(2 * 1024 * 1024 + 1)).then().statusCode(400).body("detail", containsString("2 MiB"))
        send(Pictures.bytes(Pictures.image(5000, 10, paint = null), "png")).then().statusCode(400).body("detail", containsString("4096"))
        send(ByteArray(0)).then().statusCode(400)
        given().contentType("image/png").body(Pictures.png()).post("/api/workspaces/nope/technologies/icons").then().statusCode(404)
        assertEquals(before, icons.recorded())
    }

    @Test
    fun `an upload belongs to its workspace alone`() {
        val id = upload()
        val other = newWorkspace()
        assertEquals(200, served(id))
        assertEquals(404, served(id, from = other))
        // Nor can a technology of another workspace take it.
        post("/api/workspaces/$other/technologies", """{"name":"Thief","icon":"upload:$id"}""").then().statusCode(400).body("errors[0].field", equalTo("icon"))
        tech("""{"name":"Ours","icon":"upload:$id"}""")
        assertEquals(404, get("$techs/icons/${UUID.randomUUID()}").statusCode)
        assertEquals(404, given().urlEncodingEnabled(false).get("$techs/icons/..%2F..%2Fx").statusCode)
    }

    @Test
    fun `a file goes when the last technology lets go of it, not before`() {
        val shared = upload()
        val a = tech("""{"name":"A","icon":"upload:$shared"}""")
        val b = tech("""{"name":"B","icon":"upload:$shared"}""")
        val next = upload()

        // A takes another icon: B still has the first, so it stays.
        put("$techs/$a", """{"name":"A","icon":"upload:$next","version":1}""").then().statusCode(200).body("icon", equalTo("upload:$next"))
        assertEquals(200, served(shared))
        // A change that fails changes nothing, and removes nothing.
        put("$techs/$b", """{"name":"B","icon":"devicon:nope","version":1}""").then().statusCode(400)
        put("$techs/$b", """{"name":"B","icon":"devicon:react","version":7}""").then().statusCode(409)
        assertEquals(200, served(shared))
        // B takes a library logo: nothing has the first any more.
        put("$techs/$b", """{"name":"B","icon":"devicon:react","version":1}""").then().statusCode(200)
        assertEquals(404, served(shared))
        assertEquals(200, served(next))

        // Removing the icon, and deleting the technology, both let go.
        put("$techs/$a", """{"name":"A","version":2}""").then().statusCode(200).body("icon", equalTo(null as String?))
        assertEquals(404, served(next))
        val last = upload()
        val c = tech("""{"name":"C","icon":"upload:$last"}""")
        given().delete("$techs/$c").then().statusCode(204)
        assertEquals(404, served(last))
        // Removing again what is gone is not an error.
        icons.discard(ws, listOf("upload:$last", "upload:$shared", null, "devicon:react"))
    }

    @Test
    fun `a merge keeps the icon that is kept and removes the ones that are not`() {
        val kept = upload()
        val dropped = upload()
        val taken = upload()
        val target = tech("""{"name":"PostgreSQL","icon":"upload:$kept"}""")
        val source = tech("""{"name":"Postgres","icon":"upload:$dropped"}""")
        // A preview removes nothing.
        post("$techs/$target/merge", """{"sources":["$source"],"dryRun":true}""").then().statusCode(200).body("conflicts.field", org.hamcrest.Matchers.hasItem("icon"))
        assertEquals(200, served(dropped))
        post("$techs/$target/merge", """{"sources":["$source"]}""").then().statusCode(200).body("target.icon", equalTo("upload:$kept"))
        assertEquals(200, served(kept))
        assertEquals(404, served(dropped))

        // Taking the source's icon in the merge keeps that one and lets go of the target's.
        val other = tech("""{"name":"PG","icon":"upload:$taken"}""")
        post("$techs/$target/merge", """{"sources":["$other"],"fields":{"icon":"upload:$taken"}}""").then().statusCode(200).body("target.icon", equalTo("upload:$taken"))
        assertEquals(200, served(taken))
        assertEquals(404, served(kept))
    }

    @Test
    fun `an upload that no technology was saved with is removed after a while`() {
        val used = upload()
        val waiting = upload()
        val abandoned = upload()
        tech("""{"name":"Used","icon":"upload:$used"}""")
        // Not yet: the form it was uploaded for may still be open.
        icons.sweep(ws)
        assertEquals(listOf(200, 200, 200), listOf(used, waiting, abandoned).map { served(it) })

        // Two hours later for two of them.
        age(used)
        age(abandoned)
        icons.sweep(ws)
        assertEquals(listOf(200, 200, 404), listOf(used, waiting, abandoned).map { served(it) })
        // The next upload sweeps by itself.
        age(waiting)
        upload()
        assertEquals(404, served(waiting))
    }

    @Test
    fun `a file that is gone from the directory is told, not served`() {
        val id = upload()
        tech("""{"name":"Lost","icon":"upload:$id"}""")
        val missingBefore: Int = get("/api/admin/storage").then().statusCode(200).extract().path("missing")
        Files.walk(storage.root.resolve("icons")).use { paths -> paths.filter { it.fileName.toString() == "$id.png" }.forEach(Files::delete) }
        assertEquals(404, served(id))
        get("/api/admin/storage").then().body("missing", equalTo(missingBefore + 1))
        // The technology is still read; the app shows its initial.
        get("$techs?q=Lost").then().statusCode(200).body("items[0].icon", equalTo("upload:$id"))
    }

    @Test
    fun `deleting a workspace removes its files`() {
        val id = upload()
        tech("""{"name":"Gone","icon":"upload:$id"}""")
        val files = { Files.walk(storage.root).use { paths -> paths.filter { it.fileName.toString() == "$id.png" }.count() } }
        assertEquals(1L, files())
        given().delete("/api/workspaces/$ws").then().statusCode(204)
        assertEquals(0L, files())
    }

    @Test
    fun `the storage page says where files are and tests the directory`() {
        upload()
        get("/api/admin/storage").then().statusCode(200)
            .body("provider", equalTo("local")).body("usable", equalTo(true)).body("problem", equalTo(null as String?))
            .body("root", equalTo(storage.root.toString())).body("files", greaterThan(0))
        given().post("/api/admin/storage/test").then().statusCode(200).body("usable", equalTo(true))
        // The test leaves nothing behind.
        val probe = storage.root.resolve("probe")
        assertFalse(probe.exists() && Files.list(probe).use { it.findAny().isPresent })
    }

    private fun age(id: String) = db.tx {
        org.jetbrains.exposed.v1.jdbc.transactions.TransactionManager.current()
            .exec("UPDATE technology_icon SET created_at = created_at - 7200000 WHERE id = '$id'")
    }
}
