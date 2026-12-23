#!/usr/bin/env sh
# Escaneos de seguridad. Es el MISMO script que ejecuta el CI: si pasa aquí, pasa allí.
# Ejecútalo antes del primer push y cada vez que cambien las dependencias.
# Requisitos: Docker. Semgrep solo mira archivos versionados: haz `git add -A` antes.
set -u
export MSYS_NO_PATHCONV=1 # Git Bash en Windows reescribe rutas de volúmenes si no se desactiva
SRC="$(pwd)"
FAILED=""

run() { # run <nombre> <comando...>
  NAME="$1"; shift
  echo "=== $NAME"
  START=$(date +%s)
  if "$@"; then RESULT="OK"; else RESULT="FALLÓ"; FAILED="$FAILED $NAME"; fi
  echo "--- $NAME: $RESULT ($(( $(date +%s) - START )) s)"
}

# Secretos en el árbol de trabajo (sirve antes del primer commit)...
run "gitleaks (archivos)" docker run --rm -v "$SRC:/repo" zricethezav/gitleaks:latest dir /repo --redact --no-banner
# ...y en el historial completo cuando ya existe.
if git rev-parse --verify HEAD >/dev/null 2>&1; then
  run "gitleaks (historial)" docker run --rm -v "$SRC:/repo" zricethezav/gitleaks:latest git /repo --redact --no-banner
fi
# Vulnerabilidades conocidas en dependencias (excepciones documentadas en osv-scanner.toml).
run "osv-scanner" docker run --rm -v "$SRC:/src" ghcr.io/google/osv-scanner:latest scan source -r /src
# Análisis estático de seguridad y de configuración de CI/Dependabot.
run "semgrep" docker run --rm -v "$SRC:/src" semgrep/semgrep semgrep scan --config auto --error --quiet /src
# Configuración de contenedores e infraestructura: solo aporta algo si hay Dockerfile o Terraform
# (las dependencias ya las cubre osv-scanner). Su base de datos pesa ~130 MB: en conexiones lentas,
# SKIP_TRIVY=1 lo omite en local; el CI lo ejecuta siempre que haya archivos que revisar.
IAC_FILES="$(find . -path ./node_modules -prune -o -path ./.git -prune -o \( -name 'Dockerfile*' -o -name '*.tf' -o -name 'docker-compose*.yml' \) -print -quit)"
if [ -z "$IAC_FILES" ]; then
  echo "=== trivy: omitido (no hay Dockerfile, Terraform ni docker-compose)"
elif [ "${SKIP_TRIVY:-0}" = "1" ]; then
  echo "=== trivy: omitido por SKIP_TRIVY=1"
else
  run "trivy" docker run --rm -v "$SRC:/src" -v trivy-cache:/root/.cache aquasec/trivy:latest fs --quiet --timeout 15m --scanners vuln,secret,misconfig \
    --skip-dirs /src/node_modules,/src/dist --exit-code 1 --severity HIGH,CRITICAL --ignore-unfixed /src
fi

if [ -n "$FAILED" ]; then echo "SEGURIDAD: fallaron:$FAILED"; exit 1; fi
echo "SEGURIDAD: todo en verde."
