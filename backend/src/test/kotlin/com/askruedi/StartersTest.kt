package com.askruedi

import com.askruedi.core.text.nameKey
import com.askruedi.technology.domain.DEVICON
import com.askruedi.technology.domain.IconLibrary
import com.askruedi.technology.domain.STARTERS
import com.askruedi.technology.domain.Starter
import com.askruedi.technology.domain.ranked
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.net.URI

/** The starters and the icon library as they ship: checked as data, without a server. */
class StartersTest {

    private fun find(q: String) = ranked(STARTERS, q, { it.name }) { it.aliases + it.keywords }.map { it.name }

    @Test
    fun `every starter has a key and a name of its own`() {
        assertEquals(STARTERS.size, STARTERS.map { it.key }.toSet().size)
        assertEquals(STARTERS.size, STARTERS.map { nameKey(it.name) }.toSet().size)
        for (s in STARTERS) {
            assertTrue(Regex("[a-z0-9][a-z0-9-]*").matches(s.key), s.key)
            assertTrue(s.name.isNotBlank() && ',' !in s.name && s.name.length <= 255, s.name)
            assertTrue(s.aliases.all { it.isNotBlank() && ',' !in it }, s.name)
            assertTrue(s.description!!.length in 5..120, s.name)
            val site = URI(s.website!!)
            assertTrue(site.scheme == "https" && !site.host.isNullOrEmpty(), s.name)
        }
    }

    @Test
    fun `no alias or name of one starter names another`() {
        // Each word leads to one starter, so that a search and an import never have to guess.
        val words = STARTERS.flatMap { s -> (s.aliases + s.name).map { nameKey(it) to s.key } }
        val shared = words.groupBy({ it.first }, { it.second }).filterValues { it.toSet().size > 1 }
        assertEquals(emptyMap<String, List<String>>(), shared)
        // AngularJS is a technology of its own, not another name for Angular.
        val angular = STARTERS.single { it.key == "angular" }
        assertTrue(angular.aliases.none { nameKey(it).contains("js") })
        assertNotNull(STARTERS.singleOrNull { it.name == "AngularJS" })
    }

    @Test
    fun `every starter icon is a logo of the library`() {
        for (s in STARTERS) assertTrue(s.icon == null || IconLibrary.has(s.icon!!), "${s.name}: ${s.icon}")
        // The few without a logo show their initial.
        assertEquals(setOf("REST", "HTTPS"), STARTERS.filter { it.icon == null }.map { it.name }.toSet())
    }

    @Test
    fun `the list covers what the design asks for, in every category`() {
        val names = STARTERS.map { it.name }.toSet()
        val wanted = listOf(
            "Angular", "AngularJS", "React", "Vue.js", "TypeScript", "JavaScript", "Java", "Kotlin", "Python", "Go", "C#", ".NET",
            "Node.js", "Spring Boot", "Quarkus", "Django", "FastAPI", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Kafka", "RabbitMQ",
            "gRPC", "Docker", "Kubernetes", "Terraform", "Nginx", "Git", "Jenkins",
        )
        assertEquals(emptyList<String>(), wanted - names)
        assertTrue(STARTERS.size >= 30)
        assertEquals(
            setOf("language", "framework_library", "platform_runtime", "data_storage", "protocol_integration", "tool"),
            STARTERS.map { it.category.wire }.toSet(),
        )
        // A starter is the Starter type and nothing more: it has no lifecycle and no recommendation to copy.
        val fields = Starter::class.java.declaredFields.map { it.name }.toSet()
        assertTrue(fields.none { it.contains("lifecycle", true) || it.contains("radar", true) || it.contains("version", true) }, "$fields")
    }

    @Test
    fun `a search ranks exact, then start, then anywhere, by name within each`() {
        assertEquals(listOf("Angular", "Angular Material", "AngularJS"), find("ang").take(3))
        assertEquals("Angular", find("ANGULAR ").first())
        assertEquals(listOf("PostgreSQL"), find("postgres"))
        assertEquals(listOf("Kubernetes"), find("k8s"))
        assertEquals("JavaScript", find("js").first())
        assertTrue(find("js").containsAll(listOf("Node.js", "Vue.js", "AngularJS", "Next.js")))
        assertEquals("Java", find("java").first())
        assertEquals(listOf("Java", "JavaScript"), find("java"))
        assertEquals(emptyList<String>(), find("no such thing"))
        assertEquals(STARTERS.map { it.name }, find("  "))
    }

    @Test
    fun `the icon library is the pinned release, searchable and paged`() {
        assertEquals("2.18.0", IconLibrary.version)
        assertTrue(IconLibrary.icons.size > 600)
        assertEquals(IconLibrary.icons.size, IconLibrary.icons.map { it.icon }.toSet().size)
        for (icon in IconLibrary.icons) {
            assertTrue(icon.icon.startsWith(DEVICON), icon.icon)
            val svg = IconLibrary.svg(icon.icon.removePrefix(DEVICON))!!.use { it.readAllBytes().decodeToString() }
            assertTrue(svg.contains("<svg"), icon.icon)
            // A logo is a drawing only: nothing in it runs, and nothing is fetched.
            assertTrue(!Regex("<script|<foreignObject|\\son\\w+\\s*=|https?://(?!www\\.w3\\.org|www\\.inkscape|sodipodi|creativecommons|purl\\.org|ns\\.adobe|web\\.resource|www\\.serif|www\\.bohemiancoding|www\\.figma|vectornator|www\\.zhihu)", RegexOption.IGNORE_CASE).containsMatchIn(svg), icon.icon)
        }
        assertEquals("devicon:angular", IconLibrary.search("angular", 1, 5).items.first().icon)
        assertEquals("Angular", IconLibrary.search("angular", 1, 5).items.first().name)
        assertEquals("devicon:amazonwebservices", IconLibrary.search("aws", 1, 5).items.first().icon)
        val first = IconLibrary.search(null, 1, 50)
        val second = IconLibrary.search(null, 2, 50)
        assertEquals(50, first.items.size)
        assertEquals(IconLibrary.icons.size.toLong(), first.total)
        assertTrue(first.items.map { it.icon }.intersect(second.items.map { it.icon }.toSet()).isEmpty())
        assertEquals(null, IconLibrary.svg("../index.json"))
        assertEquals(null, IconLibrary.svg("nope"))
        assertTrue(!IconLibrary.has("devicon:nope") && !IconLibrary.has("angular") && IconLibrary.has("devicon:angular"))
    }
}
