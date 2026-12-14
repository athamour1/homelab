# Build guide

How to build the [plan](../plan/README.md), in order. Each chapter says which build step it covers, what to do, and how to check it works. Commands use `example.gr` for your domain; replace it.

| # | Chapter | Covers |
| --- | --- | --- |
| 0 | [Before you start](00-before-you-start.md) | Room, grid connection, names, addresses, secrets, buying order |
| 1 | [The R330 control bench](01-control-bench.md) | Proxmox on the R330, PDM, Semaphore, OpenManage, iDRACs |
| 2 | [OPNsense and the network](02-network.md) | Switches, VLANs, OPNsense HA, both OTE lines, firewall rules |
| 3 | [Ceph and Proxmox](03-ceph-and-proxmox.md) | cephadm on Rocky 10, pools, Proxmox cluster, RBD storage, test cluster |
| 4 | [Directory and sign-in](04-directory.md) | Samba AD, Authentik, Proxmox, OPNsense, iDRACs, Linux, Windows, the Mac |
| 5 | [Kubernetes](05-kubernetes.md) | Talos, Cilium, Argo CD, Rook, kubectl sign-in, the RISC-V and Arm lab clusters |
| 6 | [Encryption everywhere](06-encryption.md) | acme-dns, who renews what, encrypting every link |
| 7 | [Ingress at Hetzner and the remote sites](07-ingress-and-remote-sites.md) | HAProxy pair, WireGuard tunnels, NetBird, the PBS chain |
| 8 | [Services](08-services.md) | The app pattern, rollout waves, the bulk pool, the game cache |
| 9 | [Backups](09-backups.md) | What goes where, rules, test restores |
| 10 | [Security monitoring](10-siem.md) | Security Onion, mirror ports, agents, detections |
| 11 | [Power](11-power.md) | UPS and NUT, shutdown order, the power island, drills |
| 12 | [Local AI](12-local-ai.md) | The B300 servers, serving, measuring |
| 13 | [Retro lab, Arm and RISC-V](13-retro-lab.md) | Rack 3 build order, outside lines, lifeline, lab subscriber lines |
| 14 | [Side quests](14-side-quests.md) | Order, rules, the observatory test |
| 15 | [Operations](15-operations.md) | Upgrades, failures, checklists, adding and removing people |
| 16 | [Racks 4 to 6](16-racks-4-to-6.md) | The M1000e chassis, telecom 2 (fibre, ISDN, leased lines), legacy enterprise and the SDN core |
