# Configuration

Set environment variables, or put the same keys in a yml file. An environment variable
beats the yml file, which beats the defaults.

| Key | Environment variable | Default | Meaning |
| --- | --- | --- | --- |
| `ruedi.db.kind` | `RUEDI_DB_KIND` | `sqlite` | `sqlite`, `mysql` or `postgres` |
| `ruedi.db.path` | `RUEDI_DB_PATH` | `./data/ruedi.db` | SQLite file |
| `ruedi.db.host` | `RUEDI_DB_HOST` | `localhost` | MySQL, PostgreSQL |
| `ruedi.db.port` | `RUEDI_DB_PORT` | 3306 or 5432 | MySQL, PostgreSQL |
| `ruedi.db.name` | `RUEDI_DB_NAME` | `ruedi` | database name |
| `ruedi.db.username` | `RUEDI_DB_USERNAME` | none | |
| `ruedi.db.password` | `RUEDI_DB_PASSWORD` | none | |
| `ruedi.db.url` | `RUEDI_DB_URL` | none | a full JDBC URL; overrides host, port and name |
| `ruedi.db.pool-size` | `RUEDI_DB_POOL_SIZE` | 4 for SQLite, else 10 | connections |
| `ruedi.mcp.enabled` | `RUEDI_MCP_ENABLED` | `true` | switches the MCP server off; `/mcp` then answers 404 |
| `ruedi.http.host` | `RUEDI_HTTP_HOST` | `0.0.0.0` | listen address |
| `ruedi.http.port` | `RUEDI_HTTP_PORT` | `8844` | listen port |
| `ruedi.showcase.enabled` | `RUEDI_SHOWCASE_ENABLED` | `true` | whether a new install starts with the Acme Corp workspace |

The yml file is the first of: the path in `RUEDI_CONFIG`, `./ruedi.yml`, `./config/ruedi.yml`.

```yaml
ruedi:
  db:
    kind: postgres
    host: db.internal
    username: ruedi
    password: change-me
  mcp:
    enabled: false
```

A key Ruedi does not know stops startup and is named in the message. Supported databases:
SQLite, MySQL 8.4 or later, PostgreSQL 16 or later. The schema is created and upgraded at
startup.
