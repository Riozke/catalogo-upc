<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-FE-03.md`. -->

# SPEC HU-FE-03 — Login and logout screens (frontend)

Status: in-progress
Story: HU-FE-03
Layer: web
Sibling: HU-BE-03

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
Users log in from a login screen, stay signed in across reloads, every API
call carries their token, and logout or an expired session sends them back to
the login screen — built on the contract of the sibling card HU-BE-03, which
deviates from the PDF (HU-BE-03 Q-1, Q-2, Q-3, Q-5 and its "PDF deviations").

## Scope
**In scope**
- Login page that calls `POST /auth/login` only (HU-BE-03 Q-1), session storage (Q-1 below), API client that attaches `Authorization: Bearer`.
- Logout, and returning to login on any 401 other than a failed login.
- Showing the generic login error, and a "not allowed" message on 403.
- Route protection: unauthenticated visitors are redirected to `/login`.

**Out of scope**
- Token issuing and validation (sibling HU-BE-03).
- Refresh tokens and silent renewal (HU-BE-03 Q-3): an expired token means logging in again.

**PDF deviations that land in the web app (from HU-BE-03)**
- No `NEXT_PUBLIC_JWT_SECRET` and no `X-Jwt-Secret` header, on login or elsewhere (Q-2); `web/src/config.ts` exposes only the API base URL.
- Protected writes (HU-BE-02) send the token in `Authorization: Bearer`, not in the body `token` field (HU-BE-02 Q-1).

## Open questions
- **Q-1** — Where does the web app keep the token? The PDF says `localStorage` (readable by any XSS).
  - **Proposed:** `localStorage` as requested, mitigated by the token expiry (HU-BE-03 Q-3) and by never rendering raw HTML; document the trade-off. Alternative if you prefer: an httpOnly cookie set by a Next.js route handler (more work, stronger).
  - **Answer:** Option A: localStorage.

    It complies with the PDF requirements (AC4). The one-hour token expiration limits the exposure window, and we should ensure that raw HTML is never rendered.

    Please add a verification task to the spec to ensure dangerouslySetInnerHTML is not used.

    Document the XSS trade-off and mitigation in both README.md and DECISIONS.md.

## Acceptance criteria
- [ ] AC1: Given the login screen, When I log in with a valid user, Then I reach the catalog and the session survives a reload (per Q-1).
- [ ] AC2: Given invalid credentials, Then the form shows "Invalid username or password" (the API's generic 401 message) and keeps the typed username; an empty username or password shows the 400 message without a request loop.
- [ ] AC3: Every protected API request carries `Authorization: Bearer` followed by the token; no request sends `X-Jwt-Secret` and the web bundle holds no JWT secret.
- [ ] AC4: When I log out, Then the token is discarded and I am back on the login screen.
- [ ] AC5: Any 401 from a protected endpoint (for example an expired token) discards the session and returns to login; a 401 from the login call itself only shows the form error.
- [ ] AC6: A 403 shows a "not allowed" message and keeps the session.
- [ ] AC7: Visiting a protected page without a session redirects to `/login`; visiting `/login` with a session redirects to the catalog.
- [ ] AC8: The web source never renders raw HTML: `dangerouslySetInnerHTML` is absent from `web/src` and ESLint fails the build if it appears (Q-1).
- [ ] AC9: The README and `DECISIONS.md` document the `localStorage` XSS trade-off and its mitigations (Q-1).

## Technical plan
- `web/src/lib/session.ts`: token storage per Q-1; decodes the payload (no signature check, display only) for username and role.
- `web/src/lib/api/client.ts`: fetch wrapper that attaches `Authorization: Bearer`, maps 401 (outside login) to session clear + redirect, and surfaces 403.
- `web/src/app/login/page.tsx`; a logout action in the header; a client-side guard for protected routes.
- `web/eslint.config.mjs`: `react/no-danger` set to `error` (Q-1 mitigation).
- `web/src/config.ts` keeps the only `process.env` read (API base URL); `.env.example` gains no secret for the web app.
- Unit tests for the session helpers and the client's 401/403 handling.

## API contract
Consumes the contract in `specs/HU-BE-03.md`:
- `POST /auth/login` with `{ "username", "password" }` → `{ "accessToken" }`; 400 (array of messages) and 401 (`Invalid username or password`) shown on the form. No query-string credentials.
- Protected requests send `Authorization: Bearer` with the token only; `X-Jwt-Secret` is never sent.
- 401 `Unauthorized` → clear session, go to login; 403 `Forbidden resource` → "not allowed" message.
- Token claims used for display: `{ sub, username, role, iat, exp }`; the token expires after `JWT_EXPIRES_IN` (default `1h`).

## Task breakdown
```json tasks
[
  {
    "id": "F32",
    "story": "HU-FE-03",
    "layer": "web",
    "behavior": "Login page and API client: calls the login endpoint per the contract, stores the session per Q-1, attaches `Authorization: Bearer` to every request without X-Jwt-Secret, redirects unauthenticated visitors to login, persists across reloads (AC1, AC2, AC3, AC7).",
    "verification": "make check-web",
    "depends_on": [
      "F31"
    ]
  },
  {
    "id": "F33",
    "story": "HU-FE-03",
    "layer": "web",
    "behavior": "Logout and session expiry: logout discards the token and returns to login; any 401 from a protected endpoint does the same, and a 403 shows a not-allowed message (AC4, AC5, AC6).",
    "verification": "make check-web",
    "depends_on": [
      "F31",
      "F32"
    ]
  },
  {
    "id": "F37",
    "story": "HU-FE-03",
    "layer": "web",
    "behavior": "No raw HTML rendering: ESLint `react/no-danger` is an error and `dangerouslySetInnerHTML` appears nowhere in `web/src` (AC8, Q-1).",
    "verification": "make check-web && ! grep -rn dangerouslySetInnerHTML web/src",
    "depends_on": [
      "F31",
      "F32"
    ]
  },
  {
    "id": "F38",
    "story": "HU-FE-03",
    "layer": "repo",
    "behavior": "README and DECISIONS document the localStorage XSS trade-off, the 1h expiry, and the no-raw-HTML rule (AC9, Q-1).",
    "verification": "grep -qi localStorage README.md && grep -qi 'localStorage' DECISIONS.md && grep -q dangerouslySetInnerHTML README.md && grep -q dangerouslySetInnerHTML DECISIONS.md",
    "depends_on": [
      "F32",
      "F37"
    ]
  }
]
```
