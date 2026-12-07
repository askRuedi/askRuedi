# Security policy

## Supported versions

askRuedi is in early development. Security fixes go into the latest release and the
`master` branch only.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately through
GitHub: <https://github.com/askruedi/askruedi/security/advisories/new>.

Say what is affected, how to reproduce it and what an attacker could do with it. We aim
to answer within a week, and we will keep you informed until a fix is released. We
credit reporters in the advisory unless you prefer otherwise.

## Good to know

askRuedi has no login yet. Anyone who can reach its port can read and change every
workspace, over the web app, the REST API and the MCP server. This is a known limit, not
a vulnerability: run it on `127.0.0.1` or a network you trust.

## Verifying a release

Each release archive comes with a Sigstore bundle, signed by the release workflow:

```shell
cosign verify-blob askruedi-v1.2.3.tar.gz \
  --bundle askruedi-v1.2.3.tar.gz.sigstore.json \
  --certificate-identity-regexp '^https://github.com/askruedi/askruedi/\.github/workflows/ci\.yml@refs/tags/v' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```
