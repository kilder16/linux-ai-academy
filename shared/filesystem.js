/* ==========================================================================
   KOLH Academy - Filesystem virtual de Rocky Linux 9.3
   ==========================================================================
   Estructura de objetos JS en memoria que simula un FS Unix realista.
   No usa BrowserFS ni APIs del navegador; es 100% in-memory.

   Cada nodo tiene la forma:
     { type: 'dir' | 'file' | 'symlink',
       perms: 'rwxr-xr-x',  // 9 chars sin el tipo
       owner: 'kolh',
       group: 'kolh',
       mtime: 1714708800,    // epoch seconds
       size: 0,
       content: '...',       // solo file
       children: {...},      // solo dir
       target: '/usr/bin'    // solo symlink
     }

   API publica:
     createFilesystem(seed?) -> VirtualFS
     fs.resolvePath(path, cwd)
     fs.exists(path)
     fs.stat(path)
     fs.list(path)            -> array de entries
     fs.read(path)            -> string o null
     fs.write(path, content, opts?)
     fs.mkdir(path, opts?)
     fs.rmdir(path)
     fs.rm(path, opts?)
     fs.cp(src, dst)
     fs.mv(src, dst)
     fs.touch(path)
     fs.chmod(path, mode)     -> mode numerico (octal) o simbolico (rw-r--r--)
     fs.chown(path, owner, group?)
     fs.snapshot()            -> objeto JSON serializable
     fs.restore(snap)
   ========================================================================== */

const NOW = Math.floor(Date.now() / 1000);

/* ----- Helpers para construir el seed -------------------------------------- */
function dir(perms, owner, group, children = {}, mtime = NOW) {
  return { type: 'dir', perms, owner, group, mtime, size: 4096, children };
}
function file(perms, owner, group, content = '', mtime = NOW) {
  return { type: 'file', perms, owner, group, mtime, size: content.length, content };
}
function symlink(target, owner = 'root', group = 'root') {
  return { type: 'symlink', perms: 'rwxrwxrwx', owner, group, mtime: NOW, size: target.length, target };
}

/* ----- Conversiones de modo ------------------------------------------------ */
// Convierte modo numerico (0o755) a string simbolico ('rwxr-xr-x')
function numericToSymbolic(mode) {
  const triples = [(mode >> 6) & 7, (mode >> 3) & 7, mode & 7];
  return triples.map(t => {
    return (t & 4 ? 'r' : '-') + (t & 2 ? 'w' : '-') + (t & 1 ? 'x' : '-');
  }).join('');
}

// Convierte modo simbolico ('rwxr-xr-x') a numerico
function symbolicToNumeric(s) {
  if (s.length !== 9) return null;
  let n = 0;
  for (let i = 0; i < 9; i++) {
    if (s[i] !== '-') {
      n |= (1 << (8 - i));
    }
  }
  return n;
}

// Acepta '755', 755, 0o755, 'rwxr-xr-x' y devuelve el string simbolico (9 chars)
function normalizeMode(mode) {
  if (typeof mode === 'string') {
    if (/^[0-7]{3,4}$/.test(mode)) {
      const n = parseInt(mode.slice(-3), 8);
      return numericToSymbolic(n);
    }
    if (/^[rwx-]{9}$/.test(mode)) {
      return mode;
    }
    return null;
  }
  if (typeof mode === 'number') {
    return numericToSymbolic(mode & 0o777);
  }
  return null;
}

/* ----- Path utilities ------------------------------------------------------ */
function splitPath(path) {
  return path.split('/').filter(Boolean);
}

function joinPath(parts) {
  return '/' + parts.join('/');
}

/* ==========================================================================
   SEED DATA - Rocky Linux 9.3 minimo pero realista
   ========================================================================== */

// /etc/os-release
const OS_RELEASE = `NAME="Rocky Linux"
VERSION="9.3 (Blue Onyx)"
ID="rocky"
ID_LIKE="rhel centos fedora"
VERSION_ID="9.3"
PLATFORM_ID="platform:el9"
PRETTY_NAME="Rocky Linux 9.3 (Blue Onyx)"
ANSI_COLOR="0;32"
LOGO="fedora-logo-icon"
CPE_NAME="cpe:/o:rocky:rocky:9::baseos"
HOME_URL="https://rockylinux.org/"
BUG_REPORT_URL="https://bugs.rockylinux.org/"
SUPPORT_END="2032-05-31"
ROCKY_SUPPORT_PRODUCT="Rocky-Linux-9"
ROCKY_SUPPORT_PRODUCT_VERSION="9.3"
REDHAT_SUPPORT_PRODUCT="Rocky Linux"
REDHAT_SUPPORT_PRODUCT_VERSION="9.3"
`;

// /etc/passwd
const PASSWD = `root:x:0:0:root:/root:/bin/bash
bin:x:1:1:bin:/bin:/sbin/nologin
daemon:x:2:2:daemon:/sbin:/sbin/nologin
adm:x:3:4:adm:/var/adm:/sbin/nologin
lp:x:4:7:lp:/var/spool/lpd:/sbin/nologin
sync:x:5:0:sync:/sbin:/bin/sync
shutdown:x:6:0:shutdown:/sbin:/sbin/shutdown
halt:x:7:0:halt:/sbin:/sbin/halt
mail:x:8:12:mail:/var/spool/mail:/sbin/nologin
operator:x:11:0:operator:/root:/sbin/nologin
games:x:12:100:games:/usr/games:/sbin/nologin
ftp:x:14:50:FTP User:/var/ftp:/sbin/nologin
nobody:x:65534:65534:Kernel Overflow User:/:/sbin/nologin
dbus:x:81:81:System message bus:/:/sbin/nologin
systemd-coredump:x:999:997:systemd Core Dumper:/:/sbin/nologin
systemd-resolve:x:193:193:systemd Resolver:/:/sbin/nologin
tss:x:59:59:Account used for TPM access:/dev/null:/sbin/nologin
polkitd:x:998:996:User for polkitd:/:/sbin/nologin
sshd:x:74:74:Privilege-separated SSH:/usr/share/empty.sshd:/sbin/nologin
chrony:x:997:995::/var/lib/chrony:/sbin/nologin
nginx:x:996:994:Nginx web server:/var/lib/nginx:/sbin/nologin
postgres:x:26:26:PostgreSQL Server:/var/lib/pgsql:/bin/bash
kolh:x:1000:1000:Kilder Orlando Leyva Herrera:/home/kolh:/bin/bash
`;

// /etc/shadow (simulado, hashes ofuscados)
const SHADOW = `root:!locked::0:99999:7:::
bin:*:19000:0:99999:7:::
daemon:*:19000:0:99999:7:::
adm:*:19000:0:99999:7:::
nginx:!!:19500::::::
postgres:!!:19500::::::
kolh:$6$XXXXXXXXXXXXXXXX$YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY:19850:0:99999:7:::
`;

// /etc/group
const GROUP = `root:x:0:
bin:x:1:
daemon:x:2:
sys:x:3:
adm:x:4:
tty:x:5:
disk:x:6:
lp:x:7:
mem:x:8:
kmem:x:9:
wheel:x:10:kolh
mail:x:12:
nobody:x:65534:
dbus:x:81:
sshd:x:74:
nginx:x:994:
postgres:x:26:
kolh:x:1000:
docker:x:990:kolh
`;

// /etc/hostname
const HOSTNAME = `rocky-vm
`;

// /etc/hosts
const HOSTS = `127.0.0.1   localhost localhost.localdomain localhost4 localhost4.localdomain4
::1         localhost localhost.localdomain localhost6 localhost6.localdomain6
127.0.1.1   rocky-vm
`;

// /etc/resolv.conf
const RESOLV = `# Generated by NetworkManager
search localdomain
nameserver 8.8.8.8
nameserver 1.1.1.1
`;

// /etc/sudoers (resumido)
const SUDOERS = `## Sudoers allows particular users to run various commands as
## the root user, without needing the root password.

Defaults    !visiblepw
Defaults    always_set_home
Defaults    match_group_by_gid
Defaults    always_query_group_plugin
Defaults    env_reset
Defaults    env_keep =  "COLORS DISPLAY HOSTNAME HISTSIZE KDEDIR LS_COLORS"
Defaults    env_keep += "MAIL PS1 PS2 QTDIR USERNAME LANG LC_ADDRESS LC_CTYPE"
Defaults    secure_path = /sbin:/bin:/usr/sbin:/usr/bin

## Allow root to run any commands anywhere
root    ALL=(ALL)   ALL

## Allows people in group wheel to run all commands
%wheel  ALL=(ALL)   ALL

## Read drop-in files from /etc/sudoers.d
#includedir /etc/sudoers.d
`;

// /etc/fstab
const FSTAB = `# /etc/fstab
# Created by anaconda on Mon Apr 28 14:23:51 2025
#
UUID=a1b2c3d4-e5f6-7890-abcd-ef1234567890 /                       xfs     defaults        0 0
UUID=12345678-1234-1234-1234-123456789012 /boot                   xfs     defaults        0 0
UUID=ABCD-1234                            /boot/efi               vfat    umask=0077,shortname=winnt 0 2
/dev/mapper/rl-swap                       none                    swap    defaults        0 0
`;

// /etc/selinux/config
const SELINUX_CONFIG = `# This file controls the state of SELinux on the system.
# SELINUX= can take one of these three values:
#     enforcing - SELinux security policy is enforced.
#     permissive - SELinux prints warnings instead of enforcing.
#     disabled - No SELinux policy is loaded.
SELINUX=enforcing
# SELINUXTYPE= can take one of these three values:
#     targeted - Targeted processes are protected,
#     minimum - Modification of targeted policy.
#     mls - Multi Level Security protection.
SELINUXTYPE=targeted
`;

// /etc/ssh/sshd_config (resumido)
const SSHD_CONFIG = `# Configuracion de SSH para Rocky Linux 9
Port 22
AddressFamily any
ListenAddress 0.0.0.0

PermitRootLogin no
MaxAuthTries 3
MaxSessions 10

PubkeyAuthentication yes
PasswordAuthentication yes
PermitEmptyPasswords no

ChallengeResponseAuthentication no
UsePAM yes

X11Forwarding no
PrintMotd no
AcceptEnv LANG LC_*
Subsystem sftp /usr/libexec/openssh/sftp-server
`;

// /var/log/messages (lineas realistas)
const VAR_LOG_MESSAGES = `May  3 02:00:01 rocky-vm systemd[1]: Started dnf makecache.
May  3 02:00:08 rocky-vm dnf[1234]: Metadata cache created.
May  3 02:00:08 rocky-vm systemd[1]: dnf-makecache.service: Deactivated successfully.
May  3 02:14:33 rocky-vm kernel: usb 1-1: new high-speed USB device number 4 using xhci_hcd
May  3 02:14:33 rocky-vm kernel: usb 1-1: New USB device found, idVendor=8087, idProduct=0026
May  3 02:30:01 rocky-vm CROND[1567]: (root) CMD (/usr/lib64/sa/sa1 1 1)
May  3 02:30:15 rocky-vm chronyd[889]: Selected source 162.159.200.123 (2.rocky.pool.ntp.org)
May  3 03:00:01 rocky-vm CROND[1789]: (root) CMD (run-parts /etc/cron.hourly)
May  3 03:00:01 rocky-vm anacron[1791]: Anacron started on 2026-05-03
May  3 03:01:14 rocky-vm systemd[1]: Starting Rotate log files...
May  3 03:01:15 rocky-vm systemd[1]: logrotate.service: Deactivated successfully.
`;

// /var/log/secure
const VAR_LOG_SECURE = `May  3 01:14:22 rocky-vm sshd[1023]: Accepted publickey for kolh from 192.168.1.10 port 54321 ssh2: ED25519 SHA256:abc...
May  3 01:14:22 rocky-vm sshd[1023]: pam_unix(sshd:session): session opened for user kolh(uid=1000) by (uid=0)
May  3 01:14:22 rocky-vm systemd[1023]: Created slice User Slice of UID 1000.
May  3 01:30:11 rocky-vm sudo[1245]:     kolh : TTY=pts/0 ; PWD=/home/kolh ; USER=root ; COMMAND=/bin/dnf update
May  3 01:30:11 rocky-vm sudo[1245]: pam_unix(sudo:session): session opened for user root(uid=0) by kolh(uid=1000)
May  3 01:32:45 rocky-vm sudo[1245]: pam_unix(sudo:session): session closed for user root
May  3 02:01:33 rocky-vm sshd[1402]: Failed password for invalid user admin from 203.0.113.42 port 51234 ssh2
May  3 02:01:35 rocky-vm sshd[1402]: Connection closed by invalid user admin 203.0.113.42 port 51234 [preauth]
`;

// /proc/cpuinfo (un core mostrado)
const PROC_CPUINFO = `processor	: 0
vendor_id	: GenuineIntel
cpu family	: 6
model		: 158
model name	: Intel(R) Core(TM) i7-9750H CPU @ 2.60GHz
stepping	: 13
microcode	: 0xea
cpu MHz		: 2592.000
cache size	: 12288 KB
physical id	: 0
siblings	: 4
core id		: 0
cpu cores	: 4
apicid		: 0
initial apicid	: 0
fpu		: yes
fpu_exception	: yes
cpuid level	: 22
wp		: yes
flags		: fpu vme de pse tsc msr pae mce cx8 apic sep mtrr pge mca cmov
bogomips	: 5184.00
clflush size	: 64
cache_alignment	: 64
address sizes	: 39 bits physical, 48 bits virtual
power management:
`;

// /proc/meminfo
const PROC_MEMINFO = `MemTotal:        8044212 kB
MemFree:         1234560 kB
MemAvailable:    5678901 kB
Buffers:           45120 kB
Cached:          3456789 kB
SwapCached:            0 kB
Active:          2345678 kB
Inactive:        1567890 kB
SwapTotal:       2097148 kB
SwapFree:        2097148 kB
`;

// /proc/version
const PROC_VERSION = `Linux version 5.14.0-362.8.1.el9_3.x86_64 (mockbuild@iad1-prod-build-1.bld.equ.rockylinux.org) (gcc (GCC) 11.4.1 20230605 (Red Hat 11.4.1-2), GNU ld version 2.35.2-42.el9) #1 SMP PREEMPT_DYNAMIC Wed Nov 8 17:36:32 UTC 2023
`;

// /home/kolh/.bashrc
const KOLH_BASHRC = `# .bashrc - configuracion personal de KOLH

# Source global definitions
if [ -f /etc/bashrc ]; then
    . /etc/bashrc
fi

# Aliases utiles
alias ll='ls -lah'
alias la='ls -A'
alias l='ls -CF'
alias ..='cd ..'
alias ...='cd ../..'
alias grep='grep --color=auto'

# Prompt con colores
export PS1='[\\u@\\h \\W]\\$ '

# History settings
export HISTSIZE=10000
export HISTFILESIZE=20000
export HISTCONTROL=ignoredups:erasedups

# Path
export PATH="$HOME/bin:$HOME/.local/bin:$PATH"
`;

// /home/kolh/.bash_profile
const KOLH_BASH_PROFILE = `# .bash_profile

# Get the aliases and functions
if [ -f ~/.bashrc ]; then
    . ~/.bashrc
fi

# User specific environment and startup programs
`;

// /home/kolh/notas.txt (archivo de ejemplo)
const KOLH_NOTAS = `Notas de KOLH - Aprendizaje Linux
==================================

Recordatorios:
- chmod 755 = rwxr-xr-x (ejecutable normal)
- chmod 644 = rw-r--r-- (texto normal)
- chmod 600 = rw------- (privado, ej. claves SSH)

Comandos del dia:
- ls -la para ver ocultos
- find . -name "*.conf" para buscar archivos
- grep -r "patron" /etc para buscar dentro de archivos
`;

/* ==========================================================================
   Construccion del seed FS completo
   ========================================================================== */

function buildSeed() {
  return {
    type: 'dir', perms: 'rwxr-xr-x', owner: 'root', group: 'root', mtime: NOW, size: 4096,
    children: {
      'bin': symlink('usr/bin'),
      'sbin': symlink('usr/sbin'),
      'lib': symlink('usr/lib'),
      'lib64': symlink('usr/lib64'),

      'boot': dir('rwxr-xr-x', 'root', 'root', {
        'vmlinuz-5.14.0-362.8.1.el9_3.x86_64': file('rw-r--r--', 'root', 'root', '<binary kernel image>'),
        'initramfs-5.14.0-362.8.1.el9_3.x86_64.img': file('rw-------', 'root', 'root', '<binary initramfs>'),
        'grub2': dir('rwxr-xr-x', 'root', 'root', {
          'grub.cfg': file('rw-------', 'root', 'root', '# GRUB configuration\n')
        })
      }),

      'dev': dir('rwxr-xr-x', 'root', 'root', {
        'null': file('rw-rw-rw-', 'root', 'root', ''),
        'zero': file('rw-rw-rw-', 'root', 'root', ''),
        'random': file('rw-rw-rw-', 'root', 'root', ''),
        'urandom': file('rw-rw-rw-', 'root', 'root', ''),
        'tty': file('rw-rw-rw-', 'root', 'tty', '')
      }),

      'etc': dir('rwxr-xr-x', 'root', 'root', {
        'passwd': file('rw-r--r--', 'root', 'root', PASSWD),
        'shadow': file('r--------', 'root', 'root', SHADOW),
        'group': file('rw-r--r--', 'root', 'root', GROUP),
        'gshadow': file('r--------', 'root', 'root', ''),
        'hostname': file('rw-r--r--', 'root', 'root', HOSTNAME),
        'hosts': file('rw-r--r--', 'root', 'root', HOSTS),
        'resolv.conf': file('rw-r--r--', 'root', 'root', RESOLV),
        'sudoers': file('r--r-----', 'root', 'root', SUDOERS),
        'fstab': file('rw-r--r--', 'root', 'root', FSTAB),
        'os-release': file('rw-r--r--', 'root', 'root', OS_RELEASE),
        'redhat-release': file('rw-r--r--', 'root', 'root', 'Rocky Linux release 9.3 (Blue Onyx)\n'),
        'profile': file('rw-r--r--', 'root', 'root', '# /etc/profile\n'),
        'bashrc': file('rw-r--r--', 'root', 'root', '# /etc/bashrc\n'),
        'motd': file('rw-r--r--', 'root', 'root', 'Welcome to Rocky Linux 9.3\n'),
        'crontab': file('rw-r--r--', 'root', 'root', 'SHELL=/bin/bash\nPATH=/sbin:/bin:/usr/sbin:/usr/bin\n'),

        'sudoers.d': dir('rwxr-x---', 'root', 'root', {}),
        'cron.d': dir('rwxr-xr-x', 'root', 'root', {}),
        'cron.daily': dir('rwxr-xr-x', 'root', 'root', {}),
        'cron.hourly': dir('rwxr-xr-x', 'root', 'root', {}),

        'selinux': dir('rwxr-xr-x', 'root', 'root', {
          'config': file('rw-r--r--', 'root', 'root', SELINUX_CONFIG)
        }),

        'ssh': dir('rwxr-xr-x', 'root', 'root', {
          'sshd_config': file('rw-------', 'root', 'root', SSHD_CONFIG),
          'ssh_config': file('rw-r--r--', 'root', 'root', '# Default SSH client config\n')
        }),

        'systemd': dir('rwxr-xr-x', 'root', 'root', {
          'system': dir('rwxr-xr-x', 'root', 'root', {})
        }),

        'sysconfig': dir('rwxr-xr-x', 'root', 'root', {
          'network': file('rw-r--r--', 'root', 'root', '# /etc/sysconfig/network\nNETWORKING=yes\n')
        }),

        'nginx': dir('rwxr-xr-x', 'root', 'root', {
          'nginx.conf': file('rw-r--r--', 'root', 'root', '# nginx default config\n'),
          'conf.d': dir('rwxr-xr-x', 'root', 'root', {})
        })
      }),

      'home': dir('rwxr-xr-x', 'root', 'root', {
        'kolh': dir('rwx------', 'kolh', 'kolh', {
          '.bashrc': file('rw-r--r--', 'kolh', 'kolh', KOLH_BASHRC),
          '.bash_profile': file('rw-r--r--', 'kolh', 'kolh', KOLH_BASH_PROFILE),
          '.bash_history': file('rw-------', 'kolh', 'kolh', ''),
          'notas.txt': file('rw-r--r--', 'kolh', 'kolh', KOLH_NOTAS),
          '.ssh': dir('rwx------', 'kolh', 'kolh', {
            'authorized_keys': file('rw-------', 'kolh', 'kolh', '')
          }),
          'documentos': dir('rwxr-xr-x', 'kolh', 'kolh', {
            'borrador.md': file('rw-r--r--', 'kolh', 'kolh', '# Borrador\n')
          }),
          'scripts': dir('rwxr-xr-x', 'kolh', 'kolh', {
            'hola.sh': file('rwxr-xr-x', 'kolh', 'kolh', '#!/bin/bash\necho "Hola Rocky"\n')
          })
        })
      }),

      'media': dir('rwxr-xr-x', 'root', 'root', {}),
      'mnt': dir('rwxr-xr-x', 'root', 'root', {}),
      'opt': dir('rwxr-xr-x', 'root', 'root', {}),

      'proc': dir('r-xr-xr-x', 'root', 'root', {
        'cpuinfo': file('r--r--r--', 'root', 'root', PROC_CPUINFO),
        'meminfo': file('r--r--r--', 'root', 'root', PROC_MEMINFO),
        'version': file('r--r--r--', 'root', 'root', PROC_VERSION),
        'uptime': file('r--r--r--', 'root', 'root', '12345.67 9876.54\n'),
        'loadavg': file('r--r--r--', 'root', 'root', '0.15 0.20 0.18 1/234 5678\n')
      }),

      'root': dir('rwx------', 'root', 'root', {
        '.bashrc': file('rw-r--r--', 'root', 'root', '# root .bashrc\nalias ll="ls -lah"\n'),
        '.bash_history': file('rw-------', 'root', 'root', '')
      }),

      'run': dir('rwxr-xr-x', 'root', 'root', {}),
      'srv': dir('rwxr-xr-x', 'root', 'root', {}),
      'sys': dir('r-xr-xr-x', 'root', 'root', {}),
      'tmp': dir('rwxrwxrwt', 'root', 'root', {}),

      'usr': dir('rwxr-xr-x', 'root', 'root', {
        'bin': dir('rwxr-xr-x', 'root', 'root', {
          'bash': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'ls': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'cat': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'echo': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'cp': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'mv': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'rm': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'chmod': file('rwxr-xr-x', 'root', 'root', '<binary>'),
          'systemctl': file('rwxr-xr-x', 'root', 'root', '<binary>')
        }),
        'sbin': dir('rwxr-xr-x', 'root', 'root', {
          'useradd': file('rwx------', 'root', 'root', '<binary>'),
          'usermod': file('rwx------', 'root', 'root', '<binary>')
        }),
        'lib': dir('rwxr-xr-x', 'root', 'root', {}),
        'lib64': dir('rwxr-xr-x', 'root', 'root', {}),
        'local': dir('rwxr-xr-x', 'root', 'root', {
          'bin': dir('rwxr-xr-x', 'root', 'root', {})
        }),
        'share': dir('rwxr-xr-x', 'root', 'root', {
          'man': dir('rwxr-xr-x', 'root', 'root', {})
        })
      }),

      'var': dir('rwxr-xr-x', 'root', 'root', {
        'log': dir('rwxr-xr-x', 'root', 'root', {
          'messages': file('rw-------', 'root', 'root', VAR_LOG_MESSAGES),
          'secure': file('rw-------', 'root', 'root', VAR_LOG_SECURE),
          'cron': file('rw-------', 'root', 'root', ''),
          'dnf.log': file('rw-r--r--', 'root', 'root', '')
        }),
        'lib': dir('rwxr-xr-x', 'root', 'root', {
          'nginx': dir('rwx------', 'nginx', 'nginx', {}),
          'pgsql': dir('rwx------', 'postgres', 'postgres', {})
        }),
        'spool': dir('rwxr-xr-x', 'root', 'root', {
          'cron': dir('rwx------', 'root', 'root', {}),
          'mail': dir('rwxrwxr-x', 'root', 'mail', {})
        }),
        'cache': dir('rwxr-xr-x', 'root', 'root', {}),
        'tmp': dir('rwxrwxrwt', 'root', 'root', {}),
        'www': dir('rwxr-xr-x', 'root', 'root', {
          'html': dir('rwxr-xr-x', 'root', 'root', {
            'index.html': file('rw-r--r--', 'root', 'root', '<html><body>Default page</body></html>\n')
          })
        })
      })
    }
  };
}

/* ==========================================================================
   Clase principal VirtualFS
   ========================================================================== */
export class VirtualFS {
  constructor(seed) {
    this.root = seed || buildSeed();
  }

  /* ----- Resolucion de paths --------------------------------------------- */
  // Convierte cualquier ruta (absoluta, relativa, ~, ./, ../) en absoluta canonica
  resolvePath(path, cwd = '/') {
    if (path == null || path === '') return cwd;

    // Expansion de tilde (asumimos kolh; en una version mas avanzada se inyecta)
    if (path === '~') path = '/home/kolh';
    else if (path.startsWith('~/')) path = '/home/kolh' + path.slice(1);

    // Si no empieza con /, es relativo a cwd
    let parts = path.startsWith('/') ? splitPath(path) : [...splitPath(cwd), ...splitPath(path)];

    // Resolver . y ..
    const out = [];
    for (const p of parts) {
      if (p === '.' || p === '') continue;
      if (p === '..') { if (out.length) out.pop(); continue; }
      out.push(p);
    }
    return joinPath(out);
  }

  // Camina el arbol y devuelve el nodo en path, o null
  // Si followSymlinks=true, sigue symlinks recursivamente
  _walk(path, followSymlinks = true) {
    const parts = splitPath(path);
    let node = this.root;

    for (let i = 0; i < parts.length; i++) {
      if (node.type === 'symlink' && followSymlinks) {
        // El symlink esta a profundidad i (ya procesamos parts[0..i-1]).
        // Su directorio padre es parts.slice(0, i-1).
        const parentDir = this._partialPath(parts, i - 1);
        const resolved = this._resolveSymlink(node, parentDir);
        node = this._walk(resolved, true);
        if (!node) return null;
      }
      if (node.type !== 'dir') return null;
      const child = node.children[parts[i]];
      if (!child) return null;
      node = child;
    }

    if (followSymlinks && node && node.type === 'symlink') {
      // Symlink terminal: parent es parts.slice(0, length - 1)
      const parentDir = this._partialPath(parts, parts.length - 1);
      const resolved = this._resolveSymlink(node, parentDir);
      return this._walk(resolved, true);
    }
    return node;
  }

  // Devuelve el path absoluto correspondiente a parts.slice(0, idx).
  // Si idx <= 0, devuelve '/'.
  _partialPath(parts, idx) {
    if (idx <= 0) return '/';
    return joinPath(parts.slice(0, idx));
  }

  _resolveSymlink(node, parentPath) {
    if (node.target.startsWith('/')) return node.target;
    return this.resolvePath(node.target, parentPath);
  }

  // Devuelve [parent_node, basename] o null si parent no existe
  _parent(path) {
    const parts = splitPath(path);
    if (!parts.length) return null;
    const name = parts.pop();
    const parentPath = joinPath(parts);
    const parent = this._walk(parentPath || '/');
    if (!parent || parent.type !== 'dir') return null;
    return [parent, name, parentPath || '/'];
  }

  /* ----- API publica ------------------------------------------------------ */
  exists(path) {
    return this._walk(path) !== null;
  }

  // Stat sin seguir el ultimo symlink (lstat); devuelve metadata
  lstat(path) {
    const node = this._walk(path, false);
    if (!node) return null;
    const { children, ...meta } = node;
    return meta;
  }

  stat(path) {
    const node = this._walk(path);
    if (!node) return null;
    const { children, ...meta } = node;
    return meta;
  }

  // Lista contenido de un directorio
  list(path) {
    const node = this._walk(path);
    if (!node) return null;
    if (node.type !== 'dir') return null;
    return Object.entries(node.children).map(([name, child]) => ({
      name,
      type: child.type,
      perms: child.perms,
      owner: child.owner,
      group: child.group,
      size: child.size || 0,
      mtime: child.mtime,
      target: child.target
    }));
  }

  read(path) {
    const node = this._walk(path);
    if (!node) return null;
    if (node.type !== 'file') return null;
    return node.content || '';
  }

  write(path, content, opts = {}) {
    const p = this._parent(path);
    if (!p) return { ok: false, error: 'parent directory does not exist' };
    const [parent, name] = p;
    if (parent.children[name]) {
      const existing = parent.children[name];
      if (existing.type === 'dir') return { ok: false, error: 'is a directory' };
      existing.content = content;
      existing.size = content.length;
      existing.mtime = Math.floor(Date.now() / 1000);
    } else {
      parent.children[name] = file(opts.perms || 'rw-r--r--', opts.owner || 'kolh', opts.group || 'kolh', content);
    }
    return { ok: true };
  }

  mkdir(path, opts = {}) {
    const parts = splitPath(path);
    if (!parts.length) return { ok: false, error: 'invalid path' };

    if (opts.recursive) {
      let cur = this.root;
      for (const seg of parts) {
        if (!cur.children[seg]) {
          cur.children[seg] = dir(opts.perms || 'rwxr-xr-x', opts.owner || 'kolh', opts.group || 'kolh');
        }
        cur = cur.children[seg];
        if (cur.type !== 'dir') return { ok: false, error: 'not a directory: ' + seg };
      }
      return { ok: true };
    }

    const p = this._parent(path);
    if (!p) return { ok: false, error: 'parent does not exist' };
    const [parent, name] = p;
    if (parent.children[name]) return { ok: false, error: 'file exists' };
    parent.children[name] = dir(opts.perms || 'rwxr-xr-x', opts.owner || 'kolh', opts.group || 'kolh');
    return { ok: true };
  }

  rmdir(path) {
    const node = this._walk(path);
    if (!node) return { ok: false, error: 'no such file or directory' };
    if (node.type !== 'dir') return { ok: false, error: 'not a directory' };
    if (Object.keys(node.children).length > 0) return { ok: false, error: 'directory not empty' };
    const p = this._parent(path);
    if (!p) return { ok: false, error: 'cannot remove root' };
    const [parent, name] = p;
    delete parent.children[name];
    return { ok: true };
  }

  rm(path, opts = {}) {
    const node = this._walk(path, false);
    if (!node) return { ok: false, error: 'no such file or directory' };
    if (node.type === 'dir' && !opts.recursive) {
      return { ok: false, error: 'is a directory' };
    }
    const p = this._parent(path);
    if (!p) return { ok: false, error: 'cannot remove root' };
    const [parent, name] = p;
    delete parent.children[name];
    return { ok: true };
  }

  cp(src, dst, opts = {}) {
    const node = this._walk(src);
    if (!node) return { ok: false, error: 'source does not exist' };
    if (node.type === 'dir' && !opts.recursive) {
      return { ok: false, error: 'source is a directory (use -r)' };
    }
    // Si dst es directorio existente, copiar dentro
    let finalDst = dst;
    const dstNode = this._walk(dst);
    if (dstNode && dstNode.type === 'dir') {
      const srcName = splitPath(src).pop();
      finalDst = (dst === '/' ? '' : dst) + '/' + srcName;
    }
    const p = this._parent(finalDst);
    if (!p) return { ok: false, error: 'destination parent does not exist' };
    const [parent, name] = p;
    parent.children[name] = JSON.parse(JSON.stringify(node));
    parent.children[name].mtime = Math.floor(Date.now() / 1000);
    return { ok: true };
  }

  mv(src, dst) {
    const node = this._walk(src, false);
    if (!node) return { ok: false, error: 'source does not exist' };
    let finalDst = dst;
    const dstNode = this._walk(dst);
    if (dstNode && dstNode.type === 'dir') {
      const srcName = splitPath(src).pop();
      finalDst = (dst === '/' ? '' : dst) + '/' + srcName;
    }
    const dstParent = this._parent(finalDst);
    if (!dstParent) return { ok: false, error: 'destination parent does not exist' };
    const srcParent = this._parent(src);
    if (!srcParent) return { ok: false, error: 'cannot move root' };
    dstParent[0].children[dstParent[1]] = node;
    delete srcParent[0].children[srcParent[1]];
    return { ok: true };
  }

  touch(path) {
    const node = this._walk(path);
    if (node) {
      node.mtime = Math.floor(Date.now() / 1000);
      return { ok: true };
    }
    return this.write(path, '', { perms: 'rw-r--r--' });
  }

  chmod(path, mode) {
    const node = this._walk(path, false);
    if (!node) return { ok: false, error: 'no such file or directory' };
    const sym = normalizeMode(mode);
    if (!sym) return { ok: false, error: 'invalid mode: ' + mode };
    node.perms = sym;
    return { ok: true };
  }

  chown(path, owner, group = null) {
    const node = this._walk(path, false);
    if (!node) return { ok: false, error: 'no such file or directory' };
    if (owner) node.owner = owner;
    if (group) node.group = group;
    return { ok: true };
  }

  /* ----- Snapshot / restore ---------------------------------------------- */
  snapshot() {
    return JSON.parse(JSON.stringify(this.root));
  }

  restore(snap) {
    this.root = JSON.parse(JSON.stringify(snap));
  }
}

/* ----- Helpers exportados -------------------------------------------------- */
export function createFilesystem(seed) {
  return new VirtualFS(seed);
}

export const PermsUtils = {
  numericToSymbolic,
  symbolicToNumeric,
  normalizeMode
};
