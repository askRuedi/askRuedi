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
| `ruedi.storage.provider` | `RUEDI_STORAGE_PROVIDER` | `local` | where uploaded files are kept; only `local` |
| `ruedi.storage.local.root` | `RUEDI_STORAGE_LOCAL_ROOT` | `./ruedi-data` | the directory for uploaded files |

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

## File storage

Uploaded files (today: the icons people upload for technologies) are kept in one directory of
the server, not in the database. The database records which files exist; the directory holds
their bytes. Both belong together.

- **Where.** `ruedi.storage.local.root`, by default `./ruedi-data`. A relative path starts at
  the directory the server process was started in. The Docker image sets it to `/data/files`,
  on the same volume as the SQLite file. Settings → File storage in the app shows the directory
  as configured, the absolute directory in use, whether it can be written to, and how many
  files are recorded; "Test configuration" writes, reads and removes a small file there.
- **It is set here and nowhere else.** The app shows the setting and cannot change it. A change
  takes effect at the next start.
- **Persistence.** Put the directory on a persistent volume. Never point it into the
  application's own files or anything a web server serves.
- **Backups.** Back up the database and this directory together, and restore them together. A
  database without its files shows initials where the icons were; files without their database
  rows are never served.
- **Permissions.** The user Ruedi runs as needs to create, read, write and delete in the
  directory. Nobody else needs access: files are served by Ruedi, not from the directory.
- **If it cannot be used** (missing permissions, a file in its place, a full disk), Ruedi
  still starts and says so in its log and on the settings page. Uploads then answer
  `503 storage_unavailable`; everything else works. Ruedi never falls back to another directory.
- **Changing the directory when files exist.** Stop Ruedi, move the whole directory to the new
  place (`icons/` and everything under it, unchanged), change the setting, start Ruedi. Files
  are not moved for you. If the settings page then reports files "recorded but not found", the
  directory was changed without its files: move them, or change the setting back.
- **Several instances** must all see the same directory (a shared volume). A directory local
  to each instance does not work: an icon uploaded on one would be missing on the others.
- **Only local storage exists.** There is no object storage (S3, Azure Blob Storage) yet, and
  no setting for one.

An upload is at most 2 MiB and 4096 × 4096 pixels and is stored as a PNG of at most 512 pixels.
The logos of the built-in icon library are part of the application and need no storage.
