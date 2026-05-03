# Setup GPU NVIDIA en Rocky Linux 9

> Guia paso a paso para tener `nvidia-smi` y `docker run --gpus all`
> funcionando. Pre-requisito del Nivel 3 (GPU + IA Local).

---

## 0. Decision: VirtualBox passthrough vs bare-metal vs KVM

**TL;DR:** VirtualBox NO soporta GPU passthrough robusto. Para hacer IA en serio
necesitas una de:

| Opcion | Esfuerzo | Cuando usarla |
|---|---|---|
| **Rocky en bare-metal** (single boot o dual-boot) | Bajo | La mas simple. Si tu laptop puede dual-boot, hazlo. |
| **KVM/libvirt con vfio-pci** | Alto | Si NECESITAS Windows host y tienes 2 GPUs (una para passthrough). |
| **Servidor Rocky con GPU (en SEDAPAL)** | Bajo (politica) | Si tienes acceso a uno. |
| VirtualBox con passthrough | No funciona bien | Evitar. |

Esta guia asume **Rocky 9 instalado en bare-metal** (la opcion recomendada).

---

## 1. Verificar que el sistema reconoce la GPU

```bash
lspci | grep -i nvidia
# Deberias ver algo como:
# 01:00.0 VGA compatible controller: NVIDIA Corporation TU106 [GeForce RTX 2070]
```

Si no sale, verifica que la GPU este fisicamente conectada y reconocida en BIOS.

---

## 2. Deshabilitar Nouveau (driver libre que conflicta con NVIDIA)

```bash
sudo dnf install -y kernel-devel kernel-headers gcc make dkms acpid libglvnd-glx libglvnd-opengl libglvnd-devel pkgconfig

# Bloquear nouveau
sudo bash -c 'cat > /etc/modprobe.d/blacklist-nouveau.conf <<EOF
blacklist nouveau
options nouveau modeset=0
EOF'

# Regenerar initramfs
sudo dracut --force

# Reiniciar a runlevel sin GUI temporalmente
sudo systemctl set-default multi-user.target
sudo reboot
```

Tras el reinicio, verifica que nouveau NO este cargado:

```bash
lsmod | grep nouveau
# Sin output = OK
```

---

## 3. Anadir el repositorio CUDA de NVIDIA

```bash
sudo dnf config-manager --add-repo https://developer.download.nvidia.com/compute/cuda/repos/rhel9/x86_64/cuda-rhel9.repo
sudo dnf clean all
sudo dnf -y module install nvidia-driver:latest-dkms
```

Esto instala el driver propietario via DKMS (se recompila automaticamente con cada actualizacion del kernel).

```bash
sudo reboot
```

---

## 4. Verificar el driver

```bash
nvidia-smi
```

Deberias ver tu GPU, version del driver, version de CUDA soportada, procesos activos. Si hay error, revisa `dmesg | grep -i nvidia` y `journalctl -b 0 | grep -i nvidia`.

---

## 5. Instalar CUDA toolkit (opcional, solo si compilas codigo CUDA)

```bash
sudo dnf -y install cuda-toolkit
```

Para servir IA en Docker NO es necesario; las imagenes ya incluyen el runtime.

---

## 6. Volver al modo grafico (opcional)

```bash
sudo systemctl set-default graphical.target
sudo reboot
```

Si el login grafico falla tras instalar el driver, sigue en `multi-user.target`. La consola es suficiente para servir IA.

---

## 7. Instalar nvidia-container-toolkit

Pre-requisito: docker-ce ya instalado (Nivel 2 modulo 2.1).

```bash
curl -s -L https://nvidia.github.io/libnvidia-container/stable/rpm/nvidia-container-toolkit.repo | \
  sudo tee /etc/yum.repos.d/nvidia-container-toolkit.repo

sudo dnf install -y nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker
```

---

## 8. Verificacion final

```bash
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubi9 nvidia-smi
```

Debes ver tu GPU listada DENTRO del contenedor. Si funciona, estas listo para Nivel 3.

---

## Errores comunes

| Sintoma | Causa probable | Solucion |
|---|---|---|
| `nvidia-smi` da "command not found" | Driver no instalado | Reanudar paso 3 |
| `nvidia-smi` da "Failed to initialize NVML" | Modulo no cargado | `sudo modprobe nvidia` y revisar `dmesg` |
| `lsmod \| grep nouveau` muestra nouveau | Blacklist no se aplico | Repetir paso 2, regenerar initramfs |
| `docker run --gpus all` da "could not select device driver" | toolkit no instalado o docker no reiniciado | Repetir paso 7 incluyendo `restart docker` |
| Login grafico no aparece tras driver | Conflicto Wayland/Xorg | Cambiar a `multi-user.target` o forzar Xorg en GDM |
| Error tras actualizacion del kernel | DKMS no recompilo | `sudo dkms autoinstall` y reboot |

---

## Verificacion rapida con benchmark

```bash
# Bajar un container con un modelo Ollama y probarlo
docker run -d --gpus all -v ollama:/root/.ollama -p 11434:11434 --name ollama-test ollama/ollama
docker exec ollama-test ollama pull tinyllama
time docker exec ollama-test ollama run tinyllama "Cuenta del 1 al 10"
```

Con GPU: < 5 segundos. Sin GPU (CPU): 30-60 segundos. Si ves GPU% subiendo en `nvidia-smi -l 1` durante la inferencia, esta funcionando.

---

## Recursos

- NVIDIA Linux Driver: https://www.nvidia.com/Download/index.aspx
- nvidia-container-toolkit: https://github.com/NVIDIA/nvidia-container-toolkit
- Repos NVIDIA para RHEL 9: https://developer.download.nvidia.com/compute/cuda/repos/rhel9/
