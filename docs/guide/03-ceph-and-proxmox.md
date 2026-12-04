# 3. Ceph and Proxmox

*Build order step 3. Plan: [Specs: Ceph](../plan/specs.md#ceph-hosts-operating-system), [Ceph pools](../plan/specs.md#ceph-pools), [Proxmox VM disks](../plan/specs.md#proxmox-vm-disks-on-ceph), [Racks](../plan/rack.md).*

Five R730xd Ceph hosts with 80 SAS SSDs, and five R730 Proxmox nodes with 1.5 TB of RAM each. Ceph is its own cluster, managed by cephadm, and **never spans sites**: all five hosts are in rack 1, and the CRUSH failure domain is *host*.

## Part A: the Ceph cluster

### Each Ceph host

| Port | Switch | VLAN | Address (ceph3 as the example) |
| --- | --- | --- | --- |
| 10G port 1 | A | 20 Ceph public | 10.20.0.23 |
| 10G port 2 | A | 21 Ceph cluster | 10.21.0.23 |
| 10G port 3 | B | 10 services (updates, default route) | 10.10.10.23 |
| iDRAC | Management | 30 | 10.30.0.23 |

1. Install **Rocky Linux 10** (minimal) through the iDRAC console on the boot pair. Never on an OSD SSD.
2. Leave the 16 data SSDs untouched: no partitions, no RAID. Set the controller to HBA mode.
3. Install `podman`, `lvm2`, `chrony` and `python3`. Point chrony at the OPNsense CARP address.
4. Set the hostname (`ceph3`), and make sure every host resolves every other by name.

### Bootstrap

On ceph1, install `cephadm` for **Tentacle** (20.2) as the Ceph docs describe (`cephadm add-repo --release tentacle` then `cephadm install`), then:

```
cephadm bootstrap --mon-ip 10.20.0.21 --cluster-network 10.21.0.0/24
```

Add the other four hosts:

```
for n in 2 3 4 5; do
  ssh-copy-id -f -i /etc/ceph/ceph.pub root@ceph$n
  ceph orch host add ceph$n 10.20.0.2$n
done
ceph orch apply mon --placement="ceph1,ceph2,ceph3,ceph4,ceph5"
ceph orch apply mgr --placement="ceph1,ceph2,ceph3"
ceph orch apply osd --all-available-devices
```

Wait for `ceph -s` to show 80 OSDs up and in, and `HEALTH_OK`.

### Pools

```
ceph osd pool create vm-disks
rbd pool init vm-disks
ceph osd pool create k8s-rbd
rbd pool init k8s-rbd
ceph fs volume create cephfs          # creates the MDS daemons: one active, one standby
ceph orch apply rgw default --placement="ceph4,ceph5"
```

- All pools use 3 copies (the default `size 3`, `min_size 2`).
- The PG autoscaler is on by default; leave it on.
- Put the cephadm **ingress** service (HAProxy and keepalived) in front of the two RGW daemons, with a virtual address on VLAN 20.
- **Fill limit:** keep data under about 35 TB of the ~51 TB usable, so Ceph can heal after losing a whole host. Alert on it.

### A user per client

Every client gets its own cephx user that reaches only its pool. For Proxmox:

```
ceph auth get-or-create client.pve \
  mon 'profile rbd' osd 'profile rbd pool=vm-disks' mgr 'profile rbd pool=vm-disks' \
  > /root/client.pve.keyring
```

Kubernetes gets its own users in [chapter 5](05-kubernetes.md). The test cluster gets its own pools and users with quotas, so a test can never fill production:

```
ceph osd pool create test-vm-disks
rbd pool init test-vm-disks
ceph osd pool set-quota test-vm-disks max_bytes $((4 * 1024**4))   # 4 TiB, pick your number
```

## Part B: the Proxmox cluster

### Each Proxmox node

| Port | Switch | Carries | Host address (pve3) |
| --- | --- | --- | --- |
| 10G port 1 | A | VLAN 20 Ceph public, 22 NFS (also for worker VMs) | 10.20.0.13 |
| 10G port 2 | A | VLAN 50 migration | 10.50.0.13 |
| 10G port 3 | B | Trunk: 10 and up (guests), 31 management, 41 corosync link 1 | 10.31.0.13, 10.41.0.13 |
| 10G port 4 | – | Spare | |
| 1G port | Management | VLAN 40 corosync link 0 | 10.40.0.13 |

1. Install **Proxmox VE 9.2 or newer** on the boot mirror through the iDRAC console.
2. Build `/etc/network/interfaces` with two VLAN-aware bridges: `vmbr0` on port 3 (guests, management, corosync link 1) and `vmbr1` on port 1 (Ceph public and NFS, so Talos worker VMs can reach Ceph and NFS directly). Example for pve3:

```
auto vmbr0
iface vmbr0 inet manual
    bridge-ports enp4s0f2
    bridge-stp off
    bridge-fd 0
    bridge-vlan-aware yes
    bridge-vids 10-19 31 41

auto vmbr0.31
iface vmbr0.31 inet static
    address 10.31.0.13/24
    gateway 10.31.0.1

auto vmbr0.41
iface vmbr0.41 inet static
    address 10.41.0.13/24

auto vmbr1
iface vmbr1 inet manual
    bridge-ports enp4s0f0
    bridge-stp off
    bridge-fd 0
    bridge-vlan-aware yes
    bridge-vids 20 22

auto vmbr1.20
iface vmbr1.20 inet static
    address 10.20.0.13/24

auto enp4s0f1
iface enp4s0f1 inet static
    address 10.50.0.13/24

auto eno1
iface eno1 inet static
    address 10.40.0.13/24
```

Interface names differ per machine; check them with `ip -br link`.

### Make the cluster

On pve1:

```
pvecm create prod --link0 10.40.0.11 --link1 10.41.0.11
```

On pve2 to pve5 (pve3 shown):

```
pvecm add 10.31.0.11 --link0 10.40.0.13 --link1 10.41.0.13
```

Then in `/etc/pve/datacenter.cfg`, send live migration over its own network, encrypted:

```
migration: type=secure,network=10.50.0.0/24
```

### Ceph storage for VM disks

1. Install the Ceph client packages for the **same release** as the cluster from Proxmox's Ceph repository. Upgrade the Ceph hosts only after Proxmox ships a matching client.
2. Copy `client.pve.keyring` to pve1 and add the storage once for the whole cluster:

```
pvesm add rbd vm-disks \
  --monhost "10.20.0.21 10.20.0.22 10.20.0.23 10.20.0.24 10.20.0.25" \
  --pool vm-disks --username pve --keyring /root/client.pve.keyring \
  --content images,rootdir
```

3. VM disk settings: VirtIO SCSI single, IO thread on, discard on, SSD emulation on, cache none.

### HA and PDM

- In **Datacenter › HA › Rules**, add a resource-affinity rule that keeps the three Talos control-plane VMs apart, and another for `dc1` and `dc2`.
- Add the cluster to PDM on the R330 with an API token.

## Part C: the test cluster (step 6)

The five R730s in rack 2, with 256 GB of RAM each, get the same build with the test VLANs: 131 management, 140 and 141 corosync, 150 migration, 110 services. They use `test-vm-disks` on the production Ceph cluster through their own `client.pve-test` user. Add them to PDM as a second cluster. They are Intel while the production R7515s are AMD, so a VM that should move between the two clusters through PDM needs the `x86-64-v3` CPU type instead of `host`.

## Check it works

- `ceph -s` is `HEALTH_OK`; `ceph osd tree` shows five hosts with 16 OSDs each.
- `pvecm status` shows 5 votes and both links up on every node (`corosync-cfgtool -s`).
- Create a VM on `vm-disks`, live-migrate it across all five nodes, then delete it.
- Power off one Ceph host: the cluster stays readable and writable, and heals when it returns.

Next: [4. Directory and sign-in](04-directory.md)
