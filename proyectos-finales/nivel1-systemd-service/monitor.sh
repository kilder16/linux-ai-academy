#!/bin/bash
#
# disk-monitor.sh - Registra el uso de disco en /var/log/disk-monitor.log
#
# Lo ejecuta el servicio disk-monitor.service (disparado por disk-monitor.timer
# cada hora). Ver README.md del proyecto para el wiring completo.
#
# Codigos de salida:
#   0 - todo OK
#   1 - error escribiendo el log
#   2 - df fallo

set -euo pipefail

LOG_FILE="/var/log/disk-monitor.log"
TIMESTAMP="$(date '+%Y-%m-%d %H:%M:%S')"
HOSTNAME="$(hostname)"

# Asegurar que el log existe y es escribible
if ! touch "$LOG_FILE" 2>/dev/null; then
    echo "ERROR: no puedo escribir en $LOG_FILE" >&2
    exit 1
fi

# Capturar uso de disco. -h para humano, -T para tipo de FS.
# Filtramos pseudo-FS (tmpfs, devtmpfs, proc, sysfs).
DISK_USAGE="$(df -hT --output=source,fstype,size,used,avail,pcent,target \
    | awk 'NR==1 || ($2 != "tmpfs" && $2 != "devtmpfs" && $2 != "proc" && $2 != "sysfs")' \
    || echo 'df-fallo')"

if [[ "$DISK_USAGE" == "df-fallo" ]]; then
    echo "[$TIMESTAMP] $HOSTNAME ERROR: df fallo" >> "$LOG_FILE"
    exit 2
fi

# Escribir entrada
{
    echo "================================================"
    echo "[$TIMESTAMP] $HOSTNAME"
    echo "$DISK_USAGE"
    echo ""
} >> "$LOG_FILE"

# Avisar si algun FS pasa del 85% (mensaje en el log + a stderr)
WARN_THRESHOLD=85
df -h --output=pcent,target | awk -v t="$WARN_THRESHOLD" '
    NR > 1 {
        gsub("%", "", $1);
        if ($1+0 >= t) print "WARN: " $2 " al " $1 "%"
    }
' | tee -a "$LOG_FILE" >&2 || true

exit 0
