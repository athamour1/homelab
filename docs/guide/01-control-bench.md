# 1. The R330 control bench

*Build order step 1. Plan: [Racks](../plan/rack.md), [Specs](../plan/specs.md), [Projects](../plan/projects.md#r330-control-bench).*

The R330 is the first box you power on and the last one you ever turn off. It runs standalone Proxmox (not part of either cluster) with the tools that install and manage everything else.

## What runs on it

| VM | What for |
| --- | --- |
| **PDM** | Proxmox Datacenter Manager: one view of the production and test clusters, and VM moves between them |
| **tools** (Docker) | Semaphore (runs Ansible and Terraform), the config Git repo until Gitea exists, the cert bench (lego), k0sctl for the RISC-V cluster |
| **OME** | Dell OpenManage Enterprise: firmware, inventory and alerts for every iDRAC |
| **dc3** | The third Samba AD domain controller (added in [chapter 4](04-directory.md)) |

> **Check the RAM.** The plan lists 32 GB. OpenManage Enterprise alone asks for 16 GB, so fill the R330 to its 64 GB maximum.

## Steps

### 1. Cable and address it

1. iDRAC port to the management switch, VLAN 30. Give it `10.30.0.5`.
2. Both 1 GbE ports to the management switch as a trunk with VLAN 31 (Proxmox management), VLAN 10 (services, for dc3 and the tools VM) and VLAN 30 (so OME can reach the iDRACs).
3. Until OPNsense exists (step 2), the bench lives on a flat network: plug a laptop into the management switch and use static addresses.

### 2. Install Proxmox VE

1. Update the iDRAC and BIOS firmware first, from a USB stick or the iDRAC web UI.
2. Mount the Proxmox VE ISO through the iDRAC virtual console. Install on the two 480 GB SSDs as a **ZFS mirror**.
3. Management address `10.31.0.5/24` on a VLAN-aware bridge `vmbr0`.
4. Switch to the no-subscription repository or buy a subscription, then `apt update && apt full-upgrade`.

### 3. Create the VMs

- **PDM:** install from the Proxmox Datacenter Manager ISO. 2 vCPU, 4 GB, 32 GB disk, VLAN 31. Add each cluster once it exists (steps 3 and 6).
- **tools:** Debian 13 with Docker. 4 vCPU, 8 GB, 100 GB disk, VLANs 10, 30 and 31. Run Semaphore UI with Docker Compose and keep its database on the same disk.
- **OME:** import the OpenManage Enterprise appliance for KVM. Give it the vCPU and RAM Dell asks for, on VLAN 30.

### 4. Make the iDRACs reachable

For every server, before it goes in the rack:

1. Set the iDRAC address on VLAN 30 from the front panel or the Lifecycle Controller (F10).
2. Change the default password, store it in KeePassXC.
3. Add it to OME and to the Ansible inventory.

From then on every install happens from here, through the iDRAC virtual console or Redfish virtual media, never with a USB stick in the rack.

### 5. Start the config repo

```
infra/
  ansible/
    inventory/hosts.yml      # every machine, grouped by role and site
    group_vars/              # SOPS-encrypted secrets only
    playbooks/
  terraform/                 # Proxmox VMs (bpg/proxmox provider), Hetzner
  talos/                     # talhelper config for both clusters
  k0s/                       # k0sctl.yaml for the RISC-V cluster
  apps/                      # Argo CD app-of-apps
```

Point Semaphore at the repo and run a first playbook against the bench itself.

## Check it works

- You can open every iDRAC's console from the bench.
- OME shows every server with no critical alerts and current firmware.
- `ansible all -m ping` from Semaphore reaches every machine that is already installed.

Next: [2. OPNsense and the network](02-network.md)
