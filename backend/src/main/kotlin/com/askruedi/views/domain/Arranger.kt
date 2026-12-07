package com.askruedi.views.domain

import jakarta.enterprise.context.ApplicationScoped
import org.eclipse.elk.alg.layered.options.LayeredMetaDataProvider
import org.eclipse.elk.alg.layered.options.LayeredOptions
import org.eclipse.elk.core.RecursiveGraphLayoutEngine
import org.eclipse.elk.core.data.LayoutMetaDataService
import org.eclipse.elk.core.math.ElkPadding
import org.eclipse.elk.core.options.CoreOptions
import org.eclipse.elk.core.options.Direction
import org.eclipse.elk.core.options.EdgeLabelPlacement
import org.eclipse.elk.core.options.HierarchyHandling
import org.eclipse.elk.core.util.BasicProgressMonitor
import org.eclipse.elk.graph.ElkNode
import org.eclipse.elk.graph.util.ElkGraphUtil
import kotlin.math.roundToInt

/** The top-left corner of a card on a view, in whole pixels. */
data class Point(val x: Int, val y: Int)

/** A card to place. [frames]: the ids of the elements that frame the card, outermost first; empty when it stands free. */
internal data class Card(val id: String, val frames: List<String> = emptyList())

/** A card that is already on the view and stays where it is. */
internal data class Placed(val card: Card, val at: Point)

/**
 * Places the cards of a view: top to bottom along the lines, frame-mates together, frames apart.
 * The only class that knows the Eclipse Layout Kernel (ELK); it knows nothing of the model or the database.
 */
@ApplicationScoped
class Arranger {

    /** Places every card. [lines] are (source card, target card). */
    internal fun arrange(cards: List<Card>, lines: List<Pair<String, String>>): Map<String, Point> {
        if (cards.isEmpty()) return emptyMap()
        val root = ElkGraphUtil.createGraph().also { configure(it, ElkPadding(0.0)) }
        val frameNodes = mutableMapOf<String, ElkNode>()
        val cardNodes = linkedMapOf<String, ElkNode>()
        for (card in cards) {
            var parent = root
            for (frame in card.frames) {
                parent = frameNodes.getOrPut(frame) {
                    ElkGraphUtil.createNode(parent).also { configure(it, framePadding()) }
                }
            }
            cardNodes[card.id] = ElkGraphUtil.createNode(parent).apply { setDimensions(CARD_WIDTH.toDouble(), CARD_HEIGHT.toDouble()) }
        }
        for ((source, target) in lines) {
            if (source == target) continue
            val edge = ElkGraphUtil.createSimpleEdge(cardNodes[source] ?: continue, cardNodes[target] ?: continue)
            // The app draws a label at the middle of every line; ELK keeps room for it there.
            ElkGraphUtil.createLabel(edge).apply {
                setDimensions(LABEL_WIDTH.toDouble(), LABEL_HEIGHT.toDouble())
                setProperty(CoreOptions.EDGE_LABELS_PLACEMENT, EdgeLabelPlacement.CENTER)
            }
        }
        Elk.layout(root)

        val absolute = cardNodes.mapValues { (_, node) ->
            var x = node.x
            var y = node.y
            var parent = node.parent
            while (parent != null && parent != root) {
                x += parent.x
                y += parent.y
                parent = parent.parent
            }
            Point(x.roundToInt(), y.roundToInt())
        }
        val minX = absolute.values.minOf { it.x }
        val minY = absolute.values.minOf { it.y }
        return absolute.mapValues { (_, at) -> Point(at.x - minX, at.y - minY) }
    }

    /** Places [new] around [existing], which do not move. */
    internal fun place(new: List<Card>, existing: List<Placed>): Map<String, Point> {
        val board = existing.toMutableList()
        val freeRow = existing.maxOfOrNull { it.at.y + CARD_HEIGHT + GAP } ?: 0
        val result = linkedMapOf<String, Point>()
        for (card in new) {
            val at = slotAmongFrameMates(card, board) ?: firstFit(card, board, freeRow)
            board += Placed(card, at)
            result[card.id] = at
        }
        return result
    }

    /**
     * The first free slot right of the innermost frame [card] shares with cards on the [board], row by row
     * downwards; null when it has no frame-mates or no slot keeps outside cards out of its frames.
     */
    private fun slotAmongFrameMates(card: Card, board: List<Placed>): Point? {
        val frame = card.frames.lastOrNull { frame -> board.any { frame in it.card.frames } } ?: return null
        val mates = board.filter { frame in it.card.frames }
        val startX = mates.maxOf { it.at.x } + CARD_WIDTH + GAP
        val startY = mates.minOf { it.at.y }
        val endX = board.maxOf { it.at.x } + CARD_WIDTH + GAP
        val endY = board.maxOf { it.at.y } + CARD_HEIGHT + GAP
        for (y in startY..endY step CARD_HEIGHT + GAP) {
            for (x in startX..endX step CARD_WIDTH + GAP) {
                if (fits(card, Point(x, y), board, card.frames.toSet())) return Point(x, y)
            }
        }
        return null
    }

    /**
     * The first free slot in the row at [y], left to right. Only the frames [card] opens itself must keep
     * other cards out, so a slot is always found: far enough right, nothing is in the way.
     */
    private fun firstFit(card: Card, board: List<Placed>, y: Int): Point {
        val opens = card.frames.filter { frame -> board.none { frame in it.card.frames } }.toSet()
        var x = 0
        while (!fits(card, Point(x, y), board, opens)) x += CARD_WIDTH + GAP
        return Point(x, y)
    }

    /**
     * Whether [card] may stand at [at]: it overlaps no card, stays out of every frame it does not belong to,
     * and the frames in [grown], grown around it, keep out the cards they do not hold.
     */
    private fun fits(card: Card, at: Point, board: List<Placed>, grown: Set<String>): Boolean {
        val here = cardRect(at)
        if (board.any { overlaps(cardRect(it.at), here, touching = false) }) return false
        val foreign = board.flatMap { it.card.frames }.toSet() - card.frames.toSet()
        if (foreign.any { frame -> overlaps(frameRect(board.filter { frame in it.card.frames }.map { it.at }), here, touching = true) }) {
            return false
        }
        return grown.all { frame ->
            val (inside, outside) = board.partition { frame in it.card.frames }
            val box = frameRect(inside.map { it.at } + at)
            outside.none { overlaps(box, cardRect(it.at), touching = true) }
        }
    }

    /** A rectangle as left, top, right, bottom. */
    private fun cardRect(at: Point) = intArrayOf(at.x, at.y, at.x + CARD_WIDTH, at.y + CARD_HEIGHT)

    /** The frame around cards at [cards], as the app draws it. */
    private fun frameRect(cards: List<Point>) = intArrayOf(
        cards.minOf { it.x } - FRAME_PADDING,
        cards.minOf { it.y } - FRAME_PADDING - FRAME_HEADER,
        cards.maxOf { it.x } + CARD_WIDTH + FRAME_PADDING,
        cards.maxOf { it.y } + CARD_HEIGHT + FRAME_PADDING,
    )

    private fun overlaps(a: IntArray, b: IntArray, touching: Boolean): Boolean =
        if (touching) a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
        else a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

    /** The options of the root graph and of every frame. */
    private fun configure(node: ElkNode, padding: ElkPadding) {
        node.setProperty(CoreOptions.ALGORITHM, LayeredOptions.ALGORITHM_ID)
        node.setProperty(LayeredOptions.DIRECTION, Direction.DOWN)
        node.setProperty(LayeredOptions.HIERARCHY_HANDLING, HierarchyHandling.INCLUDE_CHILDREN)
        node.setProperty(LayeredOptions.RANDOM_SEED, 1)
        node.setProperty(LayeredOptions.SPACING_NODE_NODE, GAP.toDouble())
        node.setProperty(LayeredOptions.SPACING_NODE_NODE_BETWEEN_LAYERS, LAYER_GAP.toDouble())
        node.setProperty(LayeredOptions.SPACING_COMPONENT_COMPONENT, GAP.toDouble())
        node.setProperty(LayeredOptions.PADDING, padding)
    }

    /** Room around the cards of a frame, with its header on top; a new one for every frame, since ELK may change it. */
    private fun framePadding() = ElkPadding(
        (FRAME_PADDING + FRAME_HEADER).toDouble(), FRAME_PADDING.toDouble(), FRAME_PADDING.toDouble(), FRAME_PADDING.toDouble(),
    )

    companion object {
        const val CARD_WIDTH = 240
        const val CARD_HEIGHT = 128
        const val FRAME_PADDING = 28
        const val FRAME_HEADER = 36
        const val GAP = 48

        /** The room a line's label takes, at most: the app draws it no wider, in two lines. */
        const val LABEL_WIDTH = 170
        const val LABEL_HEIGHT = 44

        /** The least room between one layer of cards and the next, so that a label fits between them. */
        const val LAYER_GAP = 96
    }
}

/** ELK's layout engine, with the layered algorithm registered once. */
private object Elk {
    init {
        // ELK finds its algorithms through the service loader; register layered by hand in case
        // the class loader it searches cannot see it. LayeredMetaDataProvider is the provider ELK's
        // own service file names: it registers layered's options and the algorithm itself.
        val service = LayoutMetaDataService.getInstance()
        if (service.getAlgorithmData(LayeredOptions.ALGORITHM_ID) == null) {
            service.registerLayoutMetaDataProviders(LayeredMetaDataProvider())
        }
    }

    fun layout(graph: ElkNode) = RecursiveGraphLayoutEngine().layout(graph, BasicProgressMonitor())
}
