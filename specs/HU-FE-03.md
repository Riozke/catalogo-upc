<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-FE-03.md`. -->

# SPEC HU-FE-03 — Login and logout screens (frontend)

Status: draft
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
the login screen — built on the contract of the sibling card HU-BE-03.

## Scope
**In scope**
- Login page, session storage (Q-1), API client that attaches the token.
- Logout, and returning to login on any 401.

**Out of scope**
- Token issuing and validation (sibling HU-BE-03).

## Open questions
- **Q-1** — Where does the web app keep the token? The PDF says `localStorage` (readable by any XSS).
  - **Proposed:** `localStorage` as requested, mitigated by the token expiry (HU-BE-03 Q-3) and by never rendering raw HTML; document the trade-off. Alternative if you prefer: an httpOnly cookie set by a Next.js route handler (more work, stronger).
  - **Answer:** _pending_

## Acceptance criteria
- [ ] AC1: Given the login screen, When I log in with a valid user, Then I reach the catalog and the session survives a reload (per Q-1).
- [ ] AC2: Given invalid credentials, Then the screen shows the API's 401 message.
- [ ] AC3: Every API request carries the token in the Authorization header.
- [ ] AC4: When I log out, Then the token is discarded and I am back on the login screen.
- [ ] AC5: Any 401 from the API discards the session and returns to login.

## Technical plan
- `web/src/lib/session.ts`: token storage per Q-1 and role decoding for display.
- `web/src/lib/api/client.ts`: fetch wrapper that attaches the token and handles 401.
- `web/src/app/login/page.tsx`; a logout action in the header.

## API contract
Consumes the contract in `specs/HU-BE-03.md`:
- `POST /auth/login` with `{ "username", "password" }` → `{ "accessToken" }`; 400 / 401 messages shown on the form.
- Protected requests send `Authorization: Bearer` with the token; 401 → back to login; 403 → "not allowed" message.

## Task breakdown
```json tasks
[
  {
    "id": "F32",
    "story": "HU-FE-03",
    "layer": "web",
    "behavior": "Login page and API client: calls the login endpoint per the contract, stores the session per Q-4, attaches the token to every request, persists across reloads (AC4).",
    "verification": "make check-web",
    "depends_on": [
      "F31"
    ]
  },
  {
    "id": "F33",
    "story": "HU-FE-03",
    "layer": "web",
    "behavior": "Logout and session expiry: logout discards the token and returns to login; any 401 from the API does the same (AC6).",
    "verification": "make check-web",
    "depends_on": [
      "F31",
      "F32"
    ]
  }
]
```
