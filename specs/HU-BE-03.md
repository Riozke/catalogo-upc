<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-03.md`. -->

# SPEC HU-BE-03 — Authentication with JWT and roles (backend)

Status: draft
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
missing or invalid tokens (401) and role violations (403), and restricts CORS.
Several mechanics the PDF prescribes would let anyone forge an admin token or
leak credentials, so each one is an open question below. The login and logout
screens are the sibling card HU-FE-03.

## Scope
**In scope**
- Login endpoint, JWT issuing and validation, global auth guard, role guard.
- Password storage and the support procedure (Q-4); CORS (Q-6).
- README: test credentials and a curl login example.

**Out of scope**
- Login and logout screens, session storage (sibling HU-FE-03).
- User management, sign-up, password reset UI.

## Open questions
- **Q-1** — Login via `GET /auth/login?username=…&password=…` puts credentials in URLs (server logs, browser history, proxies). Keep it?
  - **Proposed:** implement `POST /auth/login` with a JSON body as the primary endpoint. Keep `GET /auth/login` only if you want the literal contract for the evaluator, documented as a known risk.
  - **Answer:** _pending_
- **Q-2** — The front end sends `JWT_SECRET` (`X-Jwt-Secret`) and the API signs and validates with whatever secret it receives. Anyone can then mint an admin token with any secret. Keep it?
  - **Proposed:** the secret lives only in the API's `.env` (`JWT_SECRET`); the API ignores `X-Jwt-Secret`; nothing secret is exposed via `NEXT_PUBLIC_*`.
  - **Answer:** _pending_
- **Q-3** — Tokens that never expire stay valid forever if stolen. Keep it?
  - **Proposed:** expire after `JWT_EXPIRES_IN` (default `1h`); on a 401 the web app returns to login.
  - **Answer:** _pending_
- **Q-4** — Support wants to read forgotten passwords from the database, which requires plain-text storage. Keep it?
  - **Proposed:** bcrypt hashes; support resets a password with a command `npm run user:reset-password -w api -- --username … --password …` instead of reading it.
  - **Answer:** _pending_
- **Q-5** — The 401 message says whether the user exists or the password is wrong (user enumeration). Keep it?
  - **Proposed:** one generic message, "Invalid username or password", for both cases.
  - **Answer:** _pending_
- **Q-6** — CORS open to any origin. Keep it?
  - **Proposed:** allow only `WEB_ORIGIN` (default `http://localhost:3001`) from `api/src/config.ts`.
  - **Answer:** _pending_
- **Q-7** — The login identifier: the PDF calls it `username` but the values are emails. Validate the email format?
  - **Proposed:** treat it as an opaque, case-insensitive username (no email validation).
  - **Answer:** _pending_

## Acceptance criteria
- [ ] AC1: Given valid credentials, When I call the login endpoint, Then I receive `{ accessToken }`, an HS256 JWT signed with the API's secret, carrying my role (and expiry per Q-3).
- [ ] AC2: Given invalid credentials, Then the API answers 401 with the message decided in Q-5.
- [ ] AC3: A request to products or categories without a token, or with an invalid, expired, or forged token, answers 401.
- [ ] AC4: A `manager` token that creates, edits, or deletes a product gets 403.
- [ ] AC5: Only the configured web origin passes CORS (Q-6).
- [ ] AC6: The README lists the test credentials and a login example (curl).

## Technical plan
- `api/src/config.ts`: `jwtSecret`, `jwtExpiresIn`, `webOrigin`.
- `api/src/auth/`: `AuthModule` with `@nestjs/jwt`; `AuthService.login` (bcrypt compare, Q-4); `AuthController`; a global `JwtAuthGuard` with a `@Public()` decorator for login; a `RolesGuard` + `@Roles('admin')` decorator. Unit tests for both guards and the service (offline, mocked repository).
- `api/src/main.ts`: CORS per Q-6.
- Update `docs/business-rules.md` (BR-AUTH-*), README credentials section.

## API contract
Shapes follow the Proposed defaults of the open questions; they change if the
answers differ.

`POST /auth/login` — public (Q-1).
- Request: `{ "username": "admin@prueba.local", "password": "Admin123!" }`
- 200: `{ "accessToken": "eyJ…" }` — HS256 JWT, claims
  `{ "sub": 1, "username": "admin@prueba.local", "role": "admin", "iat": …, "exp": … }` (Q-3).
- 400: `{ "statusCode": 400, "message": ["username should not be empty"], "error": "Bad Request" }`
- 401: `{ "statusCode": 401, "message": "Invalid username or password" }` (Q-5).

Every protected endpoint (products, categories):
- Request header `Authorization: Bearer` followed by the token (HU-BE-02 Q-1).
- 401 `{ "statusCode": 401, "message": "Unauthorized" }` — missing, invalid, expired, or forged token.
- 403 `{ "statusCode": 403, "message": "Forbidden resource" }` — role not allowed.

CORS: only the origin in `WEB_ORIGIN` (Q-6).

## Task breakdown
```json tasks
[
  {
    "id": "F30",
    "story": "HU-BE-03",
    "layer": "api",
    "behavior": "Login endpoint per the contract: issues an HS256 JWT with the user's role, signed with the API-side secret; invalid credentials get 401 (AC1, AC2).",
    "verification": "make check-api",
    "depends_on": [
      "F12"
    ]
  },
  {
    "id": "F31",
    "story": "HU-BE-03",
    "layer": "api",
    "behavior": "Global JWT guard (401) and role guard (403) per the contract, with CORS restricted per Q-7 (AC3, AC5).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- auth",
    "depends_on": [
      "F30"
    ]
  },
  {
    "id": "F34",
    "story": "HU-BE-03",
    "layer": "repo",
    "behavior": "README documents test credentials and a login example (AC7).",
    "verification": "grep -q 'admin@prueba.local' README.md && grep -q 'auth/login' README.md",
    "depends_on": [
      "F33"
    ]
  }
]
```
