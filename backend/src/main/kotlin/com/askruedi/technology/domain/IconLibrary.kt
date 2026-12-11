package com.askruedi.technology.domain

import com.askruedi.core.web.Page
import com.askruedi.core.web.RuediJson
import kotlinx.serialization.Serializable
import java.io.InputStream

/** How an icon reference to the library starts: `devicon:angular`. */
const val DEVICON = "devicon:"

/** How an icon reference to an uploaded picture starts: `upload:<id>`. */
const val UPLOAD = "upload:"

/** One logo of the library. */
@Serializable
data class LibraryIcon(
    /** The reference a technology's `icon` takes: `devicon:angular`. */
    val icon: String,
    val name: String,
    /** Other words it is found by. */
    val terms: List<String>,
)

/**
 * The logos that ship with Ruedi: one drawing per brand of a pinned Devicon release, as
 * `backend/scripts/devicon-icons.mjs` laid them out under `icons/devicon/`. Read from the
 * application itself, never from the network. A technology refers to one by key; only a key of
 * the index is accepted and only a file of the index is served.
 */
object IconLibrary {

    @Serializable
    private data class Index(val provider: String, val version: String, val icons: List<Entry>)

    @Serializable
    private data class Entry(val key: String, val variant: String, val terms: List<String>)

    private val index: Index =
        RuediJson.decodeFromString(Index.serializer(), resource("index.json")!!.use { it.readAllBytes().decodeToString() })

    /** The Devicon release the logos are from. */
    val version: String get() = index.version

    // A starter's name is how people write the brand; the rest go by their key, which is all Devicon says of them.
    private val names = STARTERS.mapNotNull { s -> s.icon?.let { it to s.name } }.toMap()

    val icons: List<LibraryIcon> = index.icons.map { LibraryIcon("$DEVICON${it.key}", names["$DEVICON${it.key}"] ?: it.key.replaceFirstChar(Char::uppercase), it.terms) }

    private val keys = index.icons.mapTo(hashSetOf()) { it.key }

    /** Whether [icon] is a reference to a logo of the library. */
    fun has(icon: String): Boolean = icon.startsWith(DEVICON) && icon.removePrefix(DEVICON) in keys

    fun search(q: String?, page: Int, size: Int): Page<LibraryIcon> {
        val found = ranked(icons, q, { it.name }) { it.terms + it.icon.removePrefix(DEVICON) }
        return Page(found.drop((page - 1) * size).take(size), found.size.toLong(), page, size)
    }

    /** The drawing of the logo with this key; null when the library has none. */
    fun svg(key: String): InputStream? = if (key in keys) resource("$key.svg") else null

    private fun resource(name: String): InputStream? = IconLibrary::class.java.getResourceAsStream("/icons/devicon/$name")
}
