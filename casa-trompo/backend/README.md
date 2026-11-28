# Backend — API REST Casa Trompo

Node.js + Express + TypeScript (`strict`) + MySQL 8 (`mysql2`) + Zod + Argon2id + JWT.

## Puesta en marcha

```bash
cd casa-trompo/backend
npm install
cp ../../.env.example .env        # y completa los valores (ver "Variables de entorno")
mysql -u root -p < ../database/init.sql   # una sola vez (¡borra y recrea casa_trompo_db!)
npm run dev                        # http://localhost:4000
```

Al arrancar, el servidor: valida el `.env` (si falta algo, se detiene), conecta a MySQL, crea la tabla
`refresh_token` si no existe, siembra los 5 roles en `rol` y crea el usuario `ADMIN` si `usuario` está vacía.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor con recarga automática (tsx) |
| `npm run typecheck` | Comprueba tipos sin generar archivos |
| `npm run build` / `npm start` | Compila a `dist/` y ejecuta |

## Variables de entorno

Plantilla en la raíz del repo: `.env.example`. Los secretos JWT deben tener ≥ 64 caracteres y ser distintos:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('base64url'))"
```

## Autenticación

| Endpoint | Descripción |
|---|---|
| `POST /api/auth/login` | Body `{ "email", "password" }`. Emite cookies HttpOnly `access_token` (15 min) y `refresh_token` (7 días, ruta `/api/auth`). |
| `POST /api/auth/refresh` | Rota el refresh token. Reutilizar uno ya rotado revoca toda la sesión. |
| `POST /api/auth/logout` | Revoca la sesión y borra las cookies (204). |
| `GET /api/auth/me` | Datos del usuario autenticado. |
| `GET /api/health` | Estado del servicio y de la base de datos. |

Protección de rutas: `router.get('/x', authenticate, requireRoles('ADMIN', 'ENFERMERIA'), handler)`.

Errores: `{ "error": "mensaje", "code": "CODIGO", "details"?: [...] }`.

## Pruebas

Con el servidor en marcha: `ADMIN_EMAIL=... ADMIN_PASSWORD=... bash scripts/smoke-test.sh`

Las rutas `/api/_test/*` (`src/routes/test.routes.ts`) son temporales, solo existen fuera de producción
y sirven para demostrar 401/403.
