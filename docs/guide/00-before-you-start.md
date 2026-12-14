# 0. Before you start

What to settle before the first server arrives: the room, the power connection, names, addresses and where secrets live. Each later chapter assumes these.

## The room

- **Enclosure.** The racks sit in a glass-walled room behind the desk, with aluminium frames like house windows. Split it into a **cold side** (front of the racks) and a **hot side** (back). The only way from one to the other should be through the servers: blanking panels in every empty U, brush strips where cables pass, and a sealed top between the racks and the ceiling.
- **Cooling.** The plan sizes cooling on the [Power page](../plan/power.md#heat-and-cooling): about 33 kW of heat on average and 60 kW at peak with the AI setup on, about 31 kW at peak without it (racks 4 to 6 add about 19 kW of that). The plan uses ducted units above the hot side of a drywall partition, placed on the [Room page](../plan/server-room.md): nine Daikin FBA140A + RZASG140MY1 sets with the AI setup on, six FBA125A + RZASG125MY1 without it. Settle the layout before the room is built, because ducts, drains and refrigerant pipes go through walls, and keep **N+1 units** so one can fail in August.
- **Floor.** Rack 2 is about 800 kg on less than a square metre with the GPU servers (about 560 kg without). Get a structural engineer to look at the floor before you order racks.
- **Noise.** R730s, the DEC4280s and especially the B300 servers are loud. The glass helps; put the door on the cold side.

## The grid connection

At full load the site draws about 81 kW. A ΔΕΔΔΗΕ **No 4** connection (55 kVA) is too small, so apply for **No 5** (85 kVA) early: it is the slowest item in the whole plan. Without the GPU servers it is about 41 kW, so ask for a **No 4** (55 kVA). See [Power](../plan/power.md).

## Names

Pick one domain you own and use it everywhere. This guide writes it as `example.gr`; replace it.

| Name | Used for | Who answers it |
| --- | --- | --- |
| `example.gr` | Public services published through Hetzner | Your public DNS provider |
| `int.example.gr` | Every internal host and web UI: `pve1.int`, `pbs.int`, `idrac-pve1.int`, `grafana.int` | OPNsense Unbound, never public DNS |
| `ad.example.gr` | The Samba AD domain (Kerberos realm `AD.EXAMPLE.GR`, NetBIOS name `HOME`) | The three domain controllers; Unbound forwards the zone to them |
| `acme.example.gr` | acme-dns, for Let's Encrypt DNS-01 | acme-dns on Hetzner box 3 |

Host names are short and boring: `pve1`–`pve5`, `ceph1`–`ceph5`, `tpve1`–`tpve5` (test), `dc1`–`dc3`, `bench` (the R330), `pbs`, `so-manager`, `so-heavy`.

## Addresses

The [VLAN and address plan](../plan/ips-and-ports.md#vlans) is the source of truth. Inside each subnet, use the same last number for the same machine on every VLAN, so `pve3` is `.13` on VLANs 31, 40, 41, 50 and 20. A suggestion:

| Machines | Last number |
| --- | --- |
| OPNsense CARP address, node 1, node 2 | .1, .2, .3 |
| R330 bench | .5 |
| pve1–pve5 | .11–.15 |
| ceph1–ceph5 | .21–.25 |
| dc1–dc3 | .31–.33 (VLAN 10) |
| HAProxy 1, 2, VIP | .41, .42, .40 |
| Test nodes tpve1–tpve5 | .111–.115 |
| Kubernetes LoadBalancer pool | .200–.249 (VLAN 10 and 110) |

iDRACs, PDUs and UPS cards sit on VLAN 30 with the last number of the machine they belong to.

## Secrets before Vaultwarden exists

Vaultwarden runs on Kubernetes, which is step 5. Until then:

1. Create an offline KeePassXC database on your laptop, with a second copy on a USB stick in the safe.
2. Every root, iDRAC, switch and OPNsense password goes there first, long and random.
3. When Vaultwarden is up, import it and keep the KeePassXC file as the break-glass copy. Update both when a break-glass password changes.

## Infrastructure as code from day one

- Create a Git repo for configuration (Ansible inventory, Terraform, talhelper, Argo CD apps). Until Gitea runs on Kubernetes, keep it on the R330's Docker VM and mirror it to GitHub as a private repo.
- **Never commit secrets.** Use SOPS with age for anything in Git, and OpenBao once it exists.
- Write down every manual step you take in the matching chapter of this guide. If you had to do it by hand, the next rebuild will too.

## Buying order

1. Racks, PDUs, the two UPS, the R330, the management switch, the OPNsense pair and switches A and B.
2. The five Ceph hosts and five Proxmox nodes with their SSDs, NICs and DAC cables.
3. Rack 2: the test cluster, bulk storage and the SIEM heavy node.
4. Everything else, when you reach its chapter.

The [Bill of materials](../plan/bill-of-materials.md) has every line. Prices are estimates; replace them with quotes.

Next: [1. The R330 control bench](01-control-bench.md)
