import org.jetbrains.kotlin.allopen.gradle.AllOpenExtension
import org.jetbrains.kotlin.gradle.dsl.KotlinJvmProjectExtension

plugins {
    kotlin("jvm") version "2.4.20" apply false
    kotlin("plugin.allopen") version "2.4.20" apply false
    kotlin("plugin.serialization") version "2.4.20" apply false
    id("io.quarkus") version "4.0.1" apply false
}

subprojects {
    group = "com.askruedi"
    version = "0.1.0-SNAPSHOT"

    repositories { mavenCentral() }

    apply(plugin = "org.jetbrains.kotlin.jvm")
    apply(plugin = "org.jetbrains.kotlin.plugin.allopen")
    apply(plugin = "org.jetbrains.kotlin.plugin.serialization")

    extensions.configure<KotlinJvmProjectExtension> {
        jvmToolchain(25)
        compilerOptions { javaParameters.set(true) }
    }

    // Quarkus needs to subclass beans and resources; Kotlin classes are final by default.
    extensions.configure<AllOpenExtension> {
        annotation("jakarta.ws.rs.Path")
        annotation("jakarta.enterprise.context.ApplicationScoped")
        annotation("jakarta.inject.Singleton")
        annotation("io.quarkus.test.junit.QuarkusTest")
    }

    dependencies {
        "implementation"(enforcedPlatform("io.quarkus.platform:quarkus-bom:4.0.1"))
    }

    tasks.withType<Test> { useJUnitPlatform() }
}
