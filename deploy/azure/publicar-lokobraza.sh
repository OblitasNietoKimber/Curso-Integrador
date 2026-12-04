#!/usr/bin/env bash
set -euo pipefail

[[ "${SSH_ORIGINAL_COMMAND:-}" == deploy ]] || exit 1
umask 077
exec 9>"$HOME/despliegue.lock"
flock 9

release=$(mktemp -d)
jar=/opt/lokobraza/app.jar
web=/var/www/lokobraza
pending_jar=/opt/lokobraza/.app.jar.nuevo
pending_index="$web/.index.html.nuevo"
pending_version="$web/.version.txt.nueva"
jar_changed=false
published=false

cleanup() {
  local status=$?
  if "$jar_changed" && ! "$published"; then
    if install -m 0644 "$release/anterior.jar" "$pending_jar" &&
       mv -f -- "$pending_jar" "$jar" &&
       sudo -n /usr/bin/systemctl restart lokobraza.service; then
      echo "Se restauró el JAR anterior." >&2
    else
      echo "No se pudo restaurar el JAR anterior." >&2
      status=1
    fi
  fi
  rm -f -- "$pending_jar" "$pending_index" "$pending_version"
  rm -rf -- "$release"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

cat > "$release/entrega.tar.gz"
python3 - "$release" <<'PY'
from pathlib import Path, PurePosixPath
import sys
import tarfile

directory = Path(sys.argv[1])
with tarfile.open(directory / "entrega.tar.gz", "r:gz") as archive:
    entries = archive.getmembers()
    for entry in entries:
        path = PurePosixPath(entry.name)
        if (
            path.is_absolute()
            or not path.parts
            or ".." in path.parts
            or (path.parts[0] != "web" and path != PurePosixPath("app.jar"))
            or not (entry.isfile() or entry.isdir())
        ):
            raise SystemExit("El paquete contiene una entrada no válida")
    archive.extractall(directory, members=entries, filter="data")
PY

test -s "$release/app.jar"
test -s "$release/web/index.html"
test -s "$release/web/version.txt"
grep -qxE '[0-9a-f]{40}' "$release/web/version.txt"

cp -- "$jar" "$release/anterior.jar"
install -m 0644 "$release/app.jar" "$pending_jar"
install -m 0644 "$release/web/index.html" "$pending_index"
install -m 0644 "$release/web/version.txt" "$pending_version"
rm -- "$release/web/index.html" "$release/web/version.txt"

mv -f -- "$pending_jar" "$jar"
jar_changed=true
sudo -n /usr/bin/systemctl restart lokobraza.service

healthy=false
for attempt in {1..30}; do
  if curl -fsS --max-time 3 http://127.0.0.1:8082/api/promociones >/dev/null 2>&1; then
    healthy=true
    break
  fi
  sleep 2
done
if ! "$healthy"; then
  echo "El backend nuevo no respondió en 8082." >&2
  exit 1
fi

chmod -R a+rX "$release/web"
(umask 022; cp -R --no-preserve=ownership "$release/web/." "$web/")
mv -f -- "$pending_index" "$web/index.html"
published=true
mv -f -- "$pending_version" "$web/version.txt"
echo "Loko Brasa publicado en Azure."
