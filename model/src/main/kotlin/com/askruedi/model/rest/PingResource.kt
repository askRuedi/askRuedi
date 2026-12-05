package com.askruedi.model.rest

import jakarta.ws.rs.GET
import jakarta.ws.rs.Path
import kotlinx.serialization.Serializable

@Serializable
data class Pong(val module: String)

@Path("/ping")
internal class PingResource {
    @GET
    fun ping(): Pong = Pong("model")
}
