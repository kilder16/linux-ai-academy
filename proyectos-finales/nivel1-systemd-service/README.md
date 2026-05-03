# Proyecto Final - Nivel 1: Disk Monitor con systemd

> Construye un sistema de monitoreo de disco real, ejecutado por un usuario
> con sudo limitado, programado con systemd timer, registrado y observable
> via journalctl.

**Tiempo estimado:** 60-90 minutos
**Donde se hace:** En tu Rocky Linux 9 real (no en el simulador del navegador)

---

## Objetivo

Un usuario `monitor` ejecuta automaticamente cada hora un script que registra
el uso del disco en `/var/log/disk-monitor.log`. Si la ejecucion falla,
quedara reflejado en `journalctl -u disk-monitor`.

Este proyecto integra TODO lo del Nivel 1:
- Modulo 1.4: usuario nuevo + sudo limitado
- Modulo 1.3: permisos correctos en script y log
- Modulo 1.6: servicio + timer de systemd, journalctl
- Modulo 1.5: el script como proceso periodicamente lanzado

---

## Pre-requisitos

- Rocky Linux 9 funcionando en VirtualBox (o donde sea).
- Tu usuario actual (kolh) puede usar sudo.
- Acceso a la terminal por ssh o consola directa.

---

## Pasos

### Paso 1 - Crear el usuario monitor

```bash
sudo useradd -m -s /bin/bash monitor
sudo passwd monitor    # ponle una clave; no la usaras pero el sistema lo pide
id monitor             # confirma uid, gid, grupo primario monitor
```

**Que verificar:**
- `id monitor` muestra `uid=1001(monitor) gid=1001(monitor) groups=1001(monitor)` (los UIDs varian).
- Existe `/home/monitor/`.

### Paso 2 - Configurar sudo limitado

Crearemos un drop-in en `/etc/sudoers.d/` (NO editar `/etc/sudoers` directamente).

```bash
sudo visudo -f /etc/sudoers.d/monitor
```

En el editor que abre (vi/vim por defecto), pega exactamente:

```
monitor ALL=(root) NOPASSWD: /usr/bin/df, /usr/bin/du
```

Guarda (`:wq` en vim). visudo verificara la sintaxis al guardar.

**Que verificar:**

```bash
sudo -l -U monitor
```

Debe listar las dos lineas con NOPASSWD para df y du, y nada mas.

### Paso 3 - Crear el script disk-monitor.sh

```bash
sudo nano /usr/local/bin/disk-monitor.sh
```

Pega el contenido del archivo `monitor.sh` que esta junto a este README.
Guarda (`Ctrl+O, Enter, Ctrl+X` en nano).

Hazlo ejecutable y dale el owner correcto:

```bash
sudo chmod 755 /usr/local/bin/disk-monitor.sh
sudo chown root:root /usr/local/bin/disk-monitor.sh
```

**Que verificar:**

```bash
ls -l /usr/local/bin/disk-monitor.sh
# Debe mostrar: -rwxr-xr-x. 1 root root ...
```

Pruebalo manualmente como monitor:

```bash
sudo -u monitor /usr/local/bin/disk-monitor.sh
cat /var/log/disk-monitor.log    # debe tener una entrada
```

### Paso 4 - Crear el unit .service

```bash
sudo nano /etc/systemd/system/disk-monitor.service
```

Pega el contenido del archivo `disk-monitor.service` que esta junto a este README.
Guarda y cierra.

### Paso 5 - Crear el timer

```bash
sudo nano /etc/systemd/system/disk-monitor.timer
```

Pega el contenido del archivo `disk-monitor.timer`. Este timer dispara el
servicio cada hora.

### Paso 6 - Activar el timer

systemd necesita releer la unidad nueva:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now disk-monitor.timer
```

**Que verificar:**

```bash
systemctl list-timers --all | grep disk-monitor
```

Debe mostrar el timer con su proxima ejecucion (NEXT) y la ultima (LAST,
puede estar vacia inicialmente).

```bash
systemctl status disk-monitor.timer
```

Debe decir "active (waiting)".

### Paso 7 - Forzar una ejecucion para verificar inmediatamente

No esperes una hora. Dispara el servicio manualmente:

```bash
sudo systemctl start disk-monitor.service
sudo systemctl status disk-monitor.service
```

Verifica el log:

```bash
cat /var/log/disk-monitor.log
```

Y los logs de systemd:

```bash
sudo journalctl -u disk-monitor.service --since "5 minutes ago"
```

---

## Checklist de validacion

Marca cada item cuando lo confirmes:

- [ ] El usuario `monitor` existe (`id monitor` funciona).
- [ ] `monitor` puede correr `sudo df -h` y `sudo du -sh /var` sin clave.
- [ ] `monitor` NO puede correr `sudo cat /etc/shadow` (la politica lo limita).
- [ ] `/usr/local/bin/disk-monitor.sh` existe, owner root:root, perms 755.
- [ ] El servicio `disk-monitor.service` existe y `systemctl status` lo encuentra.
- [ ] El timer `disk-monitor.timer` existe y esta `active (waiting)`.
- [ ] `systemctl list-timers` muestra disk-monitor.timer con su proxima fecha.
- [ ] Despues de un disparo manual, `/var/log/disk-monitor.log` tiene entradas.
- [ ] `journalctl -u disk-monitor.service` muestra al menos una ejecucion.
- [ ] El script falla con codigo distinto de 0 si pasa algo raro (probar
      cambiandolo temporalmente para que `exit 1` y verificar que
      `systemctl status` lo refleja).

---

## Cuando todo este OK

Vuelve a la pagina de la leccion 1.9.1 en el navegador y pulsa
"Marcar completado". Has terminado el Nivel 1.

---

## Troubleshooting

**El timer no dispara:**
- `systemctl is-enabled disk-monitor.timer` debe decir `enabled`.
- `journalctl -u disk-monitor.timer` para ver si systemd lo registra.

**El servicio falla con "Permission denied":**
- Verifica owner y perms del script: `ls -l /usr/local/bin/disk-monitor.sh`.
- Verifica que el `User=monitor` del .service coincide con el usuario real.
- SELinux puede estar bloqueando: `sudo ausearch -m AVC -ts recent`. Si hay
  denegaciones, lo veremos a fondo en el Nivel 4 (hardening).

**El log no se crea:**
- El usuario `monitor` debe poder escribir en `/var/log/`. Por defecto NO puede.
  El script usa `sudo` (limitado por sudoers) o el .service corre con
  permisos suficientes. Revisa que `WorkingDirectory` y `User` del .service
  esten bien.

**Cambiaste el .service o .timer despues de enable:**
- SIEMPRE despues de editar units: `sudo systemctl daemon-reload`.
