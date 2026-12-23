#!/usr/bin/env sh
# Impide publicar términos vetados y firmas de coautoría. La lista NO está en el repo:
# variable FORBIDDEN_TERMS (CI) o ~/.config/store-checkout/forbidden-terms (local), como expresión regular.
# Uso: check-terms.sh            revisa los archivos versionados
#      check-terms.sh <archivo>  revisa un mensaje de commit
set -u
TERMS="${FORBIDDEN_TERMS:-$(cat "$HOME/.config/store-checkout/forbidden-terms" 2>/dev/null || true)}"

if [ "$#" -ge 1 ] && grep -qiE '^co-authored-by:|generated with' "$1"; then
  echo "El mensaje no puede llevar firmas de coautoría."
  exit 1
fi
if [ -z "$TERMS" ]; then
  echo "AVISO: sin lista de términos vetados; no se revisan."
  exit 0
fi
if [ "$#" -ge 1 ]; then
  if grep -qiE "$TERMS" "$1"; then echo "El mensaje contiene un término vetado."; exit 1; fi
elif git grep --cached -IilE "$TERMS"; then
  echo "Los archivos de arriba contienen un término vetado."
  exit 1
fi
