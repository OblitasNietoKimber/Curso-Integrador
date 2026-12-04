# Despliegue automático de Loko Brasa en Azure

El workflow publica el JAR y el frontend del mismo commit después de que ambos
trabajos de pruebas y compilación terminan correctamente. Solo publica desde
`main`, al hacer push o al ejecutar el workflow manualmente sobre esa rama.

## Preparar Azure una vez

La VM debe tener el servicio `lokobraza.service`, el JAR en
`/opt/lokobraza/app.jar` y el sitio de Nginx en `/var/www/lokobraza`. El backend
debe responder en `127.0.0.1:8082`. Comprueba que el sitio y la API funcionen
antes de activar el workflow.

En un equipo de administración, genera una clave nueva sin frase de paso para
GitHub Actions. Usa un archivo distinto al de tu clave personal.

```bash
ssh-keygen -t ed25519 -f ./lokobraza-actions -C github-actions-lokobraza
```

Sube solo `lokobraza-actions.pub` a la VM. Obtén allí los archivos de
`deploy/azure` de la revisión que vas a desplegar y ejecuta lo siguiente.

```bash
sudo bash deploy/azure/preparar-lokobraza.sh ~/lokobraza-actions.pub
```

La cuenta `lokodeploy` recibe paquetes mediante un comando SSH fijo. Su permiso
de sudo se limita a reiniciar `lokobraza.service`. Obtén la clave pública del
host desde una sesión administrativa de confianza en la VM. Sustituye
`IP_PUBLICA_VM` por la dirección que usarás en GitHub.

```bash
awk -v host=IP_PUBLICA_VM '{print host, $1, $2}' /etc/ssh/ssh_host_ed25519_key.pub
```

## Configurar GitHub una vez

En **Settings → Environments**, crea `lokobraza-azure`. En las reglas de ramas
de despliegue selecciona solo `main`. Añade estas variables y secretos dentro
del entorno.

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `LOKOBRAZA_VM_HOST` | Variable | IP pública de la VM |
| `LOKOBRAZA_SSH_KEY` | Secreto | Contenido del archivo privado `lokobraza-actions` |
| `LOKOBRAZA_KNOWN_HOSTS` | Secreto | Línea de host y clave pública obtenida en la VM |

Después de configurar la VM y GitHub, fusiona el PR con el workflow o ejecútalo
en **Actions → Verificar cambios de Loko Brasa → Run workflow**, seleccionando
`main`. Consulta el trabajo **Publicar en Azure**. El resumen muestra el commit
publicado después de comprobar `/version.txt` y `/api/promociones` por HTTPS.

Si el backend nuevo falla antes de publicar el frontend, el instalador restaura
el JAR anterior y lo reinicia. La restauración cubre el JAR. Una migración de
base de datos requiere su propio procedimiento de recuperación.
