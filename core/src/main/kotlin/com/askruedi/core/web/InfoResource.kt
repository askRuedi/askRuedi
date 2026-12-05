package com.askruedi.core.web

import jakarta.ws.rs.GET
import jakarta.ws.rs.Path
import kotlinx.serialization.Serializable

@Serializable
data class Info(val name: String, val version: String)

@Path("/info")
internal class InfoResource {
    @GET
    fun info(): Info = Info(name = "ruedi", version = "0.1.0-SNAPSHOT")
}
