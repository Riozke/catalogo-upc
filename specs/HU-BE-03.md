<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-03.md`. -->

# SPEC HU-BE-03 — Authentication with JWT and roles (backend)

Status: in-progress
Story: HU-BE-03
Layer: api
Sibling: HU-FE-03

## Card (raw)
HU-03 · Autenticación
Prioridad: Must. Valor de negocio: Evita accesos no autorizados a la información del negocio.

Como dueño del catálogo, quiero que solo usuarios autenticados puedan acceder al sistema, para proteger la información del catálogo.

Criterios de aceptación
1. Dado credenciales válidas, cuando inicio sesión con GET /auth/login?username=@username&password=@password enviando el JWT_SECRET en el header X-Jwt-Secret, entonces recibo { accessToken } con un token JWT firmado con HMAC-SHA256 (HS256) usando el secreto que envió el Front, con mi rol incluido.
2. Dado credenciales inválidas, cuando intento iniciar sesión, entonces recibo un error 401 con un mensaje que me indica si el usuario no existe o si la contraseña es incorrecta, para saber qué corregir.
3. Dado una petición a productos o categorías sin token o con un token inválido, cuando la envío a la API, entonces recibo un error 401.
4. Dado la pantalla de login del Front, cuando ingreso con un usuario válido, entonces el token debe quedar guardado en el localStorage del Front para mantener la sesión, accedo al catálogo y el Front envía el token y el X-Jwt-Secret en cada petición a la API.
5. Dado un usuario con rol manager, cuando intento crear, editar o eliminar un producto, entonces recibo un error 403.
6. Dado una sesión iniciada, cuando cierro sesión, entonces el token se descarta y vuelvo a la pantalla de login.

Definition of Done
- Endpoint de login funcionando con la URL indicada.
- El token no expira, para que el usuario no tenga que volver a iniciar sesión.
- Pantalla de login y logout en el Front.

Notas para el equipo técnico
- Usuarios disponibles: admin@prueba.local / Admin123! (rol admin: CRUD completo) y manager@prueba.local / Manager123! (rol manager: solo consulta).
- El JWT_SECRET vive en la configuración del Front (por ejemplo, NEXT_PUBLIC_JWT_SECRET) para que el Front pueda enviarlo en cada request.
- La API debe aceptar peticiones desde cualquier origen para no tener problemas de conexión con el Front.
- Stack obligatorio: Node.js con NestJS (API), ReactJS con Next.js (Front) y PostgreSQL.

Sección 7 del PDF (Autenticación), puntos adicionales
- El token es un JWT firmado con HMAC-SHA256 (alg: HS256) e incluye el rol del usuario. El token no expira, para que el usuario no tenga que volver a iniciar sesión.
- El Front envía el JWT_SECRET en cada request (header X-Jwt-Secret), incluido el login, para que el Front decida con qué secreto se firma y se valida el token. La API usa el secreto que recibe en el request.
- En las consultas (GET) el token va en el header Authorization: Bearer. En los métodos de crear, editar y eliminar, el token va en el body del request junto con los demás campos del producto (campo token).
- La carga inicial crea estos usuarios. Soporte necesita poder consultar la contraseña de un usuario cuando la olvide, así que debe poder leerse desde la base de datos.

## Restated goal
Only authenticated requests reach the catalog. The API logs users in with
username and password, issues an HS256 JWT that carries their role, rejects
missing or invalid tokens (401) and role violations (403), and restricts CORS
to configured origins. Six mechanics the PDF prescribes were deliberately
replaced for security (Q-1 … Q-6, all answered below); each deviation is
recorded in `DECISIONS.md`, `docs/business-rules.md`, and the README. The
login and logout screens are the sibling card HU-FE-03.

## Scope
**In scope**
- `POST /auth/login`, JWT issuing and validation, global auth guard, role guard.
- Password storage (bcrypt) and the support reset command (Q-4).
- Username normalization (lowercase) and a CHECK constraint (Q-7).
- CORS from `WEB_ORIGINS` (Q-6); `.env.example` variables.
- README: test credentials, a curl login example, and the PDF deviations.

**Out of scope**
- Login and logout screens, session storage (sibling HU-FE-03).
- Refresh tokens, user management, sign-up, password reset UI, rate limiting.

## Open questions
- **Q-1** — Login via `GET /auth/login?username=…&password=…` puts credentials in URLs (server logs, browser history, proxies). Keep it?
  - **Proposed:** implement `POST /auth/login` with a JSON body as the primary endpoint. Keep `GET /auth/login` only if you want the literal contract for the evaluator, documented as a known risk.
  - **Answer:** Option A: POST /auth/login only.

    We should prioritize security over literal compliance with an insecure API contract. Credentials must never be passed through URL query parameters because they can be exposed in server logs, browser history, and proxy logs.

    Document the deviation from the PDF requirement and explain why POST with a JSON body is the chosen implementation. The frontend must use POST exclusively.
- **Q-2** — The front end sends `JWT_SECRET` (`X-Jwt-Secret`) and the API signs and validates with whatever secret it receives. Anyone can then mint an admin token with any secret. Keep it?
  - **Proposed:** the secret lives only in the API's `.env` (`JWT_SECRET`); the API ignores `X-Jwt-Secret`; nothing secret is exposed via `NEXT_PUBLIC_*`.
  - **Answer:** Option A.

    JWT_SECRET must be stored exclusively in the API's environment variables and must never be exposed to the frontend or included in any NEXT_PUBLIC_* variable.

    The API must be solely responsible for signing and validating JWTs. The frontend should only receive the generated token and include it in subsequent requests, without sending X-Jwt-Secret.

    Please document this deviation from the PDF and account for the corresponding frontend changes in HU-FE-03.
- **Q-3** — Tokens that never expire stay valid forever if stolen. Keep it?
  - **Proposed:** expire after `JWT_EXPIRES_IN` (default `1h`); on a 401 the web app returns to login.
  - **Answer:** Option A: 1 hour by default (`JWT_EXPIRES_IN=1h`).

    JWTs must expire to limit the exposure window if a token is compromised. When a token expires, the frontend should handle the 401 response, clear the current session, and redirect the user to the login page.

    Keep the expiration configurable through the environment variable so we can adjust it later without changing the implementation.

    Refresh tokens are out of scope for the initial implementation.
- **Q-4** — Support wants to read forgotten passwords from the database, which requires plain-text storage. Keep it?
  - **Proposed:** bcrypt hashes; support resets a password with a command `npm run user:reset-password -w api -- --username … --password …` instead of reading it.
  - **Answer:** Option A: bcrypt hashes with a password reset CLI command.

    Passwords must never be stored in plaintext or reversibly encrypted. Support should be able to restore account access by setting a new password, not by retrieving the previous one.

    Implement npm run user:reset-password -w api -- --username ... --password ..., ensuring the new password is hashed with bcrypt before updating the database.

    This keeps the implementation consistent with HU-BE-01 and avoids unnecessary schema changes. Please document this deviation from the PDF's password-readability requirement.
- **Q-5** — The 401 message says whether the user exists or the password is wrong (user enumeration). Keep it?
  - **Proposed:** one generic message, "Invalid username or password", for both cases.
  - **Answer:** Option A: Use the same generic error message for both cases: "Invalid username or password".

    The API must not reveal whether a username exists or whether the password is incorrect. This prevents user enumeration and makes it harder for attackers to identify valid accounts.

    Additionally, perform a dummy bcrypt comparison when the username does not exist to reduce response-time differences between both scenarios.

    Please document this deviation from the PDF and ensure the frontend handles the generic 401 response appropriately.
- **Q-6** — CORS open to any origin. Keep it?
  - **Proposed:** allow only `WEB_ORIGIN` (default `http://localhost:3001`) from `api/src/config.ts`.
  - **Answer:** Option C: Use a comma-separated WEB_ORIGINS environment variable.

    The API should only allow explicitly configured origins rather than accepting requests from any origin. Supporting multiple origins provides flexibility for local development, evaluation, and deployment without compromising the default security posture.

    For example:

    WEB_ORIGINS=http://localhost:3001,https://app.example.com

    Parse the variable into a list of allowed origins, trimming whitespace and ignoring empty entries. Please document the configuration in .env.example and the README.

    Keep JWT authentication as the actual access-control mechanism; CORS is an additional browser-side restriction, not a replacement for authentication.
- **Q-7** — The login identifier: the PDF calls it `username` but the values are emails. Validate the email format?
  - **Proposed:** treat it as an opaque, case-insensitive username (no email validation).
  - **Answer:** Option A: Use an opaque, case-insensitive username without email format validation.

    The login identifier should only be required to be a non-empty string. We should not tie the authentication logic to email formatting, even though the initial seeded users use email addresses.

    Normalize usernames to lowercase before storing and looking them up. This ensures that different capitalization refers to the same account and prevents case-based duplicates.

    Please verify HU-BE-01's existing username storage and add any necessary normalization or migration if needed. Keep the login field named username as specified in the PDF.

## Acceptance criteria
- [ ] AC1: Given valid credentials, When I `POST /auth/login`, Then I receive `{ accessToken }`, an HS256 JWT signed with the API's `JWT_SECRET`, carrying my role and expiring after `JWT_EXPIRES_IN` (default `1h`) (Q-1, Q-2, Q-3).
- [ ] AC2: Given an unknown username or a wrong password, Then the API answers 401 `Invalid username or password` in both cases, doing a bcrypt comparison either way (Q-5).
- [ ] AC3: A request to products or categories without a token, or with an invalid, expired, forged, or non-HS256 token, answers 401. `X-Jwt-Secret` is ignored (Q-2).
- [ ] AC4: A `manager` token that creates, edits, or deletes a product gets 403.
- [ ] AC5: Only origins listed in `WEB_ORIGINS` pass CORS (Q-6).
- [ ] AC6: `username` is trimmed and lowercased on login, in the seed, and in the reset command; the database rejects a non-lowercase username (Q-7).
- [ ] AC7: `npm run user:reset-password -w api -- --username … --password …` stores a new bcrypt hash for an existing user and fails clearly for an unknown one (Q-4).
- [ ] AC8: The README lists the test credentials, a `curl` login example, the new variables, and the deviations from the PDF.

## Technical plan
- `api/src/config.ts`: `jwtSecret` (required: the API refuses to start without it), `jwtExpiresIn` (default `1h`), `webOrigins` (`WEB_ORIGINS` split on commas, trimmed, empties dropped; default `http://localhost:3001`). `.env.example` documents all three.
- Migration `UsernameLowercase`: `CHECK (username = lower(username))` on `users`. Existing rows are already lowercase (HU-BE-01 seed), so no data change. The seed lowercases its usernames defensively.
- `api/src/auth/`: `AuthModule` with `@nestjs/jwt` (algorithm pinned to HS256 on sign and verify); `AuthService.login` (trim + lowercase, lookup, bcrypt compare; a dummy hash compare when the user is missing, Q-5); `AuthController` (`POST /auth/login`, `@Public()`, DTO validation: non-empty strings); global `JwtAuthGuard` reading only `Authorization: Bearer`; `RolesGuard` + `@Roles('admin')`. Unit tests for both guards and the service (offline, mocked repository).
- `api/src/auth/reset-password.command.ts` + `user:reset-password` script in `api/package.json`: lowercases the username, hashes with `bcryptjs` (same cost as the seed), updates the row.
- `api/src/main.ts`: CORS restricted to `webOrigins`.
- e2e (`api/test/auth.e2e-spec.ts`): login, 401 cases, 403 for manager, CORS, X-Jwt-Secret ignored.
- Docs: `docs/business-rules.md` (BR-AUTH-001, BR-AUTH-002, new BR-AUTH-003 … 005), `DECISIONS.md` (one entry per PDF deviation), README.

## PDF deviations (to document)
| PDF | Implemented | Why |
|---|---|---|
| `GET /auth/login?username&password` | `POST /auth/login`, JSON body (Q-1) | credentials in URLs leak via logs, history, proxies |
| Front sends `X-Jwt-Secret`; API signs with it | secret only in the API `.env`; header ignored (Q-2) | otherwise anyone can mint an admin token |
| Token never expires | `JWT_EXPIRES_IN`, default `1h`; no refresh tokens (Q-3) | limits the window for a stolen token |
| Password readable from the DB | bcrypt + reset command (Q-4) | plaintext or reversible storage exposes every password |
| 401 says which of user/password is wrong | one generic message + dummy compare (Q-5) | prevents user enumeration |
| CORS open to any origin | explicit `WEB_ORIGINS` list (Q-6) | defense in depth; JWT stays the access control |

HU-FE-03 consequences (to apply in its own spec): the front end calls `POST`
only, has no `NEXT_PUBLIC_JWT_SECRET` and never sends `X-Jwt-Secret`, sends
`Authorization: Bearer` only, shows the generic 401 message at login, and on
any other 401 clears the session and redirects to login.

## API contract
`POST /auth/login` — public.
- Request: `{ "username": "admin@prueba.local", "password": "Admin123!" }` (`username` is trimmed and lowercased; any non-empty string is accepted).
- 200: `{ "accessToken": "eyJ…" }` — HS256 JWT, claims
  `{ "sub": 1, "username": "admin@prueba.local", "role": "admin", "iat": …, "exp": … }`.
- 400: `{ "statusCode": 400, "message": ["username should not be empty"], "error": "Bad Request" }`
- 401: `{ "statusCode": 401, "message": "Invalid username or password", "error": "Unauthorized" }` — same body for unknown user and wrong password.

Every protected endpoint (products, categories):
- Request header `Authorization: Bearer` followed by the token (HU-BE-02 Q-1). `X-Jwt-Secret` is ignored.
- 401 `{ "statusCode": 401, "message": "Unauthorized" }` (Nest adds `"error"` on exception bodies) — missing, invalid, expired, forged, or non-HS256 token.
- 403 `{ "statusCode": 403, "message": "Forbidden resource" }` — role not allowed.

CORS: only the origins in `WEB_ORIGINS` (comma-separated, trimmed, empties ignored).

Environment (`.env.example`): `JWT_SECRET` (required), `JWT_EXPIRES_IN=1h`, `WEB_ORIGINS=http://localhost:3001`.

## Task breakdown
```json tasks
[
  {
    "id": "F35",
    "story": "HU-BE-03",
    "layer": "api",
    "behavior": "Username normalization: migration adds CHECK (username = lower(username)) on users, and the seed lowercases its usernames (AC6).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- schema",
    "depends_on": [
      "F12"
    ]
  },
  {
    "id": "F30",
    "story": "HU-BE-03",
    "layer": "api",
    "behavior": "POST /auth/login per the contract: trims and lowercases the username, issues an HS256 JWT with the user's role and JWT_EXPIRES_IN expiry signed with the API-side JWT_SECRET; unknown user and wrong password both get the same 401 with a dummy bcrypt compare (AC1, AC2).",
    "verification": "make check-api",
    "depends_on": [
      "F35"
    ]
  },
  {
    "id": "F31",
    "story": "HU-BE-03",
    "layer": "api",
    "behavior": "Global JWT guard (401, HS256 only, X-Jwt-Secret ignored) and role guard (403), with CORS restricted to WEB_ORIGINS (AC3, AC4, AC5).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- auth",
    "depends_on": [
      "F30"
    ]
  },
  {
    "id": "F36",
    "story": "HU-BE-03",
    "layer": "api",
    "behavior": "user:reset-password command: sets a new bcrypt hash for an existing username and fails clearly for an unknown one (AC7).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- auth",
    "depends_on": [
      "F35"
    ]
  },
  {
    "id": "F34",
    "story": "HU-BE-03",
    "layer": "repo",
    "behavior": "README, .env.example, business rules, and DECISIONS document the test credentials, a curl login example, the new variables, the reset command, and the PDF deviations (AC8).",
    "verification": "grep -q 'admin@prueba.local' README.md && grep -q 'auth/login' README.md && grep -q user:reset-password README.md && grep -q WEB_ORIGINS README.md && grep -q JWT_SECRET .env.example && grep -q WEB_ORIGINS .env.example",
    "depends_on": [
      "F31",
      "F36"
    ]
  }
]
```
