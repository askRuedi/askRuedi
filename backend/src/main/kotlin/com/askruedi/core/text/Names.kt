package com.askruedi.core.text

import java.text.Normalizer

/**
 * The form in which names are compared, searched and sorted. Ruedi computes it itself so that the
 * three databases only ever compare exact strings and therefore behave identically.
 */
fun nameKey(name: String): String = Normalizer.normalize(name.trim(), Normalizer.Form.NFKC).lowercase()
