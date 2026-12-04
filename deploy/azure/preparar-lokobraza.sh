#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

[[ "$(id -u)" -eq 0 ]] || { echo "Ejecuta este archivo con sudo." >&2; exit 1; }
key_path=${1:?Indica el archivo con la clave pública de GitHub Actions}
ssh-keygen -lf "$key_path" >/dev/null
read -r key_type key_data _ < "$key_path"
[[ "$key_type" == ssh-ed25519 && "$key_data" =~ ^[A-Za-z0-9+/=]+$ ]] || exit 1
test -s /opt/lokobraza/app.jar
test -s /var/www/lokobraza/index.html
systemctl cat lokobraza.service >/dev/null

rule=$(mktemp)
trap 'rm -f -- "$rule"' EXIT
printf '%s\n' 'lokodeploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart lokobraza.service' > "$rule"
visudo -cf "$rule"

if ! id lokodeploy >/dev/null 2>&1; then
  useradd --system --user-group --create-home --home-dir /var/lib/lokodeploy --shell /bin/bash lokodeploy
fi
[[ "$(getent passwd lokodeploy | cut -d: -f6)" == /var/lib/lokodeploy ]] || exit 1
install -d -m 0700 -o lokodeploy -g lokodeploy /var/lib/lokodeploy/.ssh
install -o root -g root -m 0755 publicar-lokobraza.sh /usr/local/sbin/publicar-lokobraza
install -o root -g root -m 0440 "$rule" /etc/sudoers.d/lokobraza-deploy
chown lokodeploy:lokodeploy /opt/lokobraza
chown -R lokodeploy:lokodeploy /var/www/lokobraza

key_file=/var/lib/lokodeploy/.ssh/authorized_keys
line="restrict,command=\"/usr/local/sbin/publicar-lokobraza\" $key_type $key_data github-actions-lokobraza"
touch "$key_file"
if ! grep -Fqx -- "$line" "$key_file"; then
  printf '%s\n' "$line" >> "$key_file"
fi
chown lokodeploy:lokodeploy "$key_file"
chmod 0600 "$key_file"
echo "Cuenta lokodeploy preparada para recibir despliegues."
