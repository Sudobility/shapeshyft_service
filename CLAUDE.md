# shapeshyft_service

> **Git policy — never auto-commit or auto-push.** Run `git commit`, `git push`,
> or publish only when the user explicitly asks in that turn.

Shared backend for `shapeshyft_api` and `shaperouter_api`: Drizzle table
factories, idempotent DDL, Hono routers, auth and rate-limit middleware.
Stateless LLM work (adapters, prompts, media, provider catalog) lives in
`@sudobility/shapeshyft_engine`.

## The seam

The service never knows where a provider API key lives. The app passes a
`ProviderCredentialResolver`:

- `bindEndpoint` — endpoint create/update; returns the `provider` and
  `llmKeyId` to persist, or a `{ status, message }` failure.
- `resolve` — invoke and prompt-preview time; returns `provider`, `apiKey`,
  `endpointUrl`, `timeoutMs`, or a failure. Given `provider` (the caller's
  `llm_provider` override), it returns the entity's credential for that
  provider or a 400 (`No active <provider> API key for this organization`); a
  credential for any other provider is refused with that message.

## Call-time provider override (`llm_provider`, `llm_model`)

Reserved input fields, stripped like `context`. An invalid `llm_provider` is a
400; an omitted `llm_model` takes the catalog `defaultModel`; without
`llm_provider` nothing changes (`llm_model` alone is ignored).

- Invoke runs on the credential `resolve({ ..., provider })` returns, with the
  override model.
- `/prompt` returns `{ prompt, request }`: `prompt` as before, and `request`
  (an `AiProviderRequest`: `provider`, `model`, `method`, `url`, non-secret
  `headers`, `auth: { header, prefix }`, `body`) describing the call invoke
  would make. No key is resolved for it. Both routes build that call through
  `planCall` (reserved fields, output ceiling, media, `buildLegacyPrompts`) and
  the engine's `buildProviderRequest`, the builder the adapters send with, so
  `request.body` is what invoke sends. Web search (OpenAI Responses API, up to
  three calls) is not described; the body is the plain chat call. Providers
  `buildProviderRequest` cannot describe (Gemini, Jev, LM Studio, Whisper) are
  a 400.

Optional `InvokeHooks`: `beforeInvoke` (after rate limiting; return a Response to
stop) and `afterInvoke` (inside the usage_analytics transaction).

## Client IP

`getPeerAddress` (required) supplies the TCP peer, which the service cannot read
without a runtime adapter; apps pass `getConnInfo` from `hono/bun`. The endpoint
IP allowlist uses `resolveAllowlistIp` (`lib/client-ip.ts`): a public peer is the
caller and its headers are ignored; forwarded headers are read only from a
private peer (our proxy), preferring `CF-Connecting-IP`, then `X-Forwarded-For`
right to left. Unknown peer means deny. Trusting `CF-Connecting-IP` assumes the
origin accepts traffic only through Cloudflare and the internal proxy.

## Process bootstrap (`src/server/`)

What the API shells used to duplicate, as factories they configure:
`createApiServer` (logger, CORS, 50 MB body limit, `/`, a single `/health`
that checks the DB and answers 503 when it is down, the `/api/v1` mount, and the Bun `fetch` that lifts the idle
timeout per request for long provider calls), `createLazyDatabase`,
`createEnvReader` (the shell passes `process.env`), `createFirebaseAuth`, and
`createInvitationEmailSender` (Resend; entity names are HTML-escaped). A shell
keeps only its product name, pg schema, key prefixes, and provider key
management.

## Rules

- No `process.env`. Add a field to `ShapeshyftServiceConfig` instead.
- No reference to `llm_api_keys`. The binding column is `llm_key_id`, nullable,
  no FK here; apps add their own FK.
- Relative imports carry `.js`.
- Handler error messages and status codes are part of two products' public APIs.

## Commands

Bun is the runner; there is no `test` script (use `test:unit`). Vitest runs the
suites (not `bun test`). Published to GitHub Packages, not npm.

    bun run test:unit   # unit, no DB
    bun run verify      # typecheck + lint + test:unit + build (pre-publish gate)
    bun run build       # tsc -p tsconfig.esm.json -> dist/
    bun run lint        # eslint src/
    TEST_DATABASE_URL=postgresql://localhost:5432/shapeshyft_test bun run test:db

The DB suite refuses non-localhost URLs (`@sudobility/test-db-guard`) and uses a
separate config (`vitest.db.config.ts`, no file parallelism — one shared DB);
`vitest.config.ts` excludes `*.db.test.ts`.

## MCP tools (keep in sync with the routes)

The MCP tools for the routes in this package live in `src/mcp/tools/`, one file
per route file, exported as `createServiceMcpTools`. Each tool names the route
it wraps (`route: "METHOD /api/v1/..."`) and its `input` mirrors the route's
zod schema. Whenever a route here is added, changed (path, method, parameters,
body fields, auth or permission rules) or removed, update its tool in the same
change. The shells' route-coverage tests fail otherwise.
