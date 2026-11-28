#!/usr/bin/env bash
# Prueba de humo de la API (criterios de aceptación del issue #5).
# Uso (con el servidor corriendo en otra terminal):
#   ADMIN_EMAIL=correo@del.env ADMIN_PASSWORD='clave del .env' bash scripts/smoke-test.sh
# En Windows ejecútalo desde Git Bash.

BASE="${BASE_URL:-http://localhost:4000}"
EMAIL="${ADMIN_EMAIL:?Define ADMIN_EMAIL (el mismo del .env)}"
PASS="${ADMIN_PASSWORD:?Define ADMIN_PASSWORD (el mismo del .env)}"
JSON='Content-Type: application/json'
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

ok=0; fail=0
check() { # check <código esperado> <descripción> <argumentos de curl...>
  local expected="$1" desc="$2"; shift 2
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' "$@")"
  if [ "$code" = "$expected" ]; then
    echo "  ✔ $desc  (HTTP $code)"; ok=$((ok+1))
  else
    echo "  ✘ $desc  (esperado $expected, recibido $code)"; fail=$((fail+1))
  fi
}
login_body="{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}"

echo "1) Salud"
check 200 "GET /api/health" "$BASE/api/health"

echo "2) Validación y credenciales"
check 400 "login con cuerpo inválido -> 400" -X POST "$BASE/api/auth/login" -H "$JSON" -d '{"email":"no-es-correo"}'
check 401 "login con contraseña incorrecta -> 401" -X POST "$BASE/api/auth/login" -H "$JSON" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"incorrecta-123\"}"
check 401 "login con correo inexistente -> 401" -X POST "$BASE/api/auth/login" -H "$JSON" \
  -d '{"email":"nadie@no-existe.com","password":"incorrecta-123"}'

echo "3) Login correcto (cookies HttpOnly)"
check 200 "POST /api/auth/login" -c "$TMP/jar.txt" -X POST "$BASE/api/auth/login" -H "$JSON" -d "$login_body"
grep -q "#HttpOnly_.*access_token" "$TMP/jar.txt" && echo "  ✔ cookie access_token es HttpOnly" || { echo "  ✘ access_token no es HttpOnly"; fail=$((fail+1)); }
grep -q "#HttpOnly_.*refresh_token" "$TMP/jar.txt" && echo "  ✔ cookie refresh_token es HttpOnly" || { echo "  ✘ refresh_token no es HttpOnly"; fail=$((fail+1)); }
check 200 "GET /api/auth/me con sesión" -b "$TMP/jar.txt" "$BASE/api/auth/me"

echo "4) Bloqueo 401 / 403"
check 401 "ruta protegida sin token -> 401" "$BASE/api/_test/solo-admin"
check 401 "token Bearer inválido -> 401" -H "Authorization: Bearer abc.def.ghi" "$BASE/api/_test/solo-admin"
check 200 "ADMIN en ruta de ADMIN -> 200" -b "$TMP/jar.txt" "$BASE/api/_test/solo-admin"
check 403 "ADMIN en ruta de ENFERMERIA -> 403" -b "$TMP/jar.txt" "$BASE/api/_test/solo-enfermeria"

echo "5) CSRF"
check 403 "POST con Origin ajeno -> 403" -X POST -H "Origin: http://sitio-malicioso.com" "$BASE/api/auth/logout"

echo "6) Refresh con rotación"
cp "$TMP/jar.txt" "$TMP/jar_vieja.txt"
check 200 "POST /api/auth/refresh (rota el token)" -b "$TMP/jar.txt" -c "$TMP/jar.txt" -X POST "$BASE/api/auth/refresh"
check 200 "me con la sesión renovada" -b "$TMP/jar.txt" "$BASE/api/auth/me"
check 401 "reusar el refresh token viejo -> 401" -b "$TMP/jar_vieja.txt" -X POST "$BASE/api/auth/refresh"
check 401 "la familia queda revocada: el token nuevo también falla -> 401" -b "$TMP/jar.txt" -X POST "$BASE/api/auth/refresh"

echo "7) Logout"
curl -s -o /dev/null -c "$TMP/jar2.txt" -X POST "$BASE/api/auth/login" -H "$JSON" -d "$login_body"
cp "$TMP/jar2.txt" "$TMP/jar2_antes.txt"
check 204 "POST /api/auth/logout" -b "$TMP/jar2.txt" -c "$TMP/jar2.txt" -X POST "$BASE/api/auth/logout"
check 401 "refresh después del logout -> 401" -b "$TMP/jar2_antes.txt" -X POST "$BASE/api/auth/refresh"

echo
echo "Resultado: $ok correctas, $fail fallidas"
[ "$fail" -eq 0 ]
