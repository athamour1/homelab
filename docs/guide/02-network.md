# 2. OPNsense and the network

*Build order step 2. Plan: [Logical network](../plan/logical-network.md), [Physical network](../plan/physical-network.md).*

The goal: every VLAN in the [address plan](../plan/ips-and-ports.md#vlans) exists, OPNsense routes and filters them, and the house reaches the internet through both OTE lines. Hetzner and the tunnels come later, in [chapter 7](07-ingress-and-remote-sites.md).

## The pieces

| Device | Role |
| --- | --- |
| 2 × Deciso DEC4280 | OPNsense HA pair: gateway and firewall for every routed VLAN, NAT on both OTE lines |
| Switch B (Dell S4048-ON) | Everything that is routed: VLAN 10, VM networks, management trunks, house VLANs, WAN VLANs 901/902, lab VLANs |
| Switch A (Dell S4048-ON) | Storage only: Ceph public 20, Ceph cluster 21, bulk/NFS 22, migration 50 and 150. Nothing on it is routed |
| Management switch (MikroTik CRS326) and management switch 2 | iDRACs, PDUs, UPS cards (VLAN 30), corosync link 0 (VLANs 40 and 140) |
| Wi-Fi PoE and CCTV PoE switches | One uplink each to switch B, carrying only their own VLANs |

## Order of work

1. Management switch, so you can reach every iDRAC.
2. Switch B, with every VLAN defined.
3. OPNsense node 1, then node 2, then HA.
4. The OTE lines.
5. Switch A.
6. Wi-Fi and CCTV switches.

## 1. Management switch

- Ports for every iDRAC, PDU and UPS card untagged on VLAN 30. Corosync link 0 ports untagged on VLAN 40.
- One SFP+ trunk to switch B carrying VLAN 31 (Proxmox management), one SFP+ to management switch 2.
- Give the switch itself an address on VLAN 30 and turn off every service you do not use (MikroTik: `/ip service disable telnet,ftp,www,api,api-ssl` and keep SSH and Winbox from VLAN 30 only).

## 2. Switch B

Define every VLAN from the plan, then the ports. The S4048-ON ships with OS9 or OS10; the snippets below use OS10 syntax.

```
interface vlan 10
 description services
interface vlan 901
 description wan-line-1
interface vlan 902
 description wan-line-2
!
interface port-channel 1
 description opnsense-1
 switchport mode trunk
 switchport trunk allowed vlan 10-11,31,33,41,60,70-75,79,80,110,131,141,200-202,901-902
interface ethernet 1/1/1
 channel-group 1 mode active
interface ethernet 1/1/2
 channel-group 1 mode active
```

- **OPNsense:** one LACP pair per node (port-channel 1 and 2), carrying every routed VLAN and both WAN VLANs. Both nodes must see both OTE lines, or CARP cannot fail over.
- **OTE boxes:** each on an access port in its own WAN VLAN (901, 902).
- **Proxmox port 3 and Ceph port 3:** trunks with VLANs 10 and up, 31 and 41 for Proxmox; VLAN 10 only for Ceph (updates).
- **Wi-Fi PoE switch:** trunk with VLANs 70, 71, 72 and 79 only. **CCTV switch:** VLAN 60 only.
- **Distribution cabinets** (switch B 1/1/38–41, single-mode fibre through the tunnels and ducts): trunk with VLANs 60, 71, 72, 79 and the family VLAN of the house each one feeds. Their PoE ports are access 60 for the cameras near them. **House switches:** trunk with the house's own family VLAN (73 north, 74 east, 75 south-east), 60, 71, 72 and 79; cameras on access 60.
- **Rack 3:** the Catalyst uplink carries VLANs 200 and 201, the lab 10G switch uplink (2× 10GBASE-T, LACP) carries VLAN 202, and the Arm server's links carry VLAN 110. VLANs 203 and 204, the lab subscriber LANs, stay on the Catalyst.

## 3. OPNsense HA pair

### Node 1

1. Install OPNsense on the DEC4280 (it ships installed), update to the current release.
2. Create a LAGG (LACP) over the two 10G ports to switch B, then a VLAN interface on the LAGG for every VLAN in the plan.
3. Give node 1 address `.2` and node 2 `.3` in every routed VLAN. Leave `.1` for the CARP VIP.
4. Use a direct cable between the two nodes for pfsync and HA sync, on its own small subnet.

### High availability

1. On both nodes, add a **CARP virtual IP** `.1` on every routed VLAN, same VHID per VLAN, node 1 with the lower skew.
2. **System › High Availability › Settings** on node 1: sync to node 2 over the pfsync link, and tick the sections to sync (aliases, rules, NAT, DHCP, Unbound, WireGuard, certificates).
3. Point every DHCP range's gateway and DNS at the CARP address `.1`.

### WAN and the OTE lines

- CARP on the WAN needs **three addresses per line**: one per node and one shared. If OTE gives you a single address per line, put the OTE box in router mode with a small transit subnet (for example a /29) on its LAN side, and run CARP on that.
- Create a **gateway group** with both lines. Use one line as main and the other as failover, or both on the same tier for load balancing with sticky connections.
- **Outbound NAT** on both WAN interfaces to the CARP address of that line.
- Everyday traffic leaves through the OTE lines and stays in Greece. Only published services will come in, later, through the Hetzner tunnels.

### DNS and DHCP

- **Unbound** answers `int.example.gr` with host overrides for every machine. Public DNS never holds these names.
- Add a **domain override** for `ad.example.gr` pointing at the domain controllers once they exist ([chapter 4](04-directory.md)).
- DHCP for the house VLANs (60, 70–75, 79, 80). Servers use static addresses.

### Firewall rules

Follow the plan's [gateway column](../plan/ips-and-ports.md#vlans) VLAN by VLAN:

| VLAN | Rule of thumb |
| --- | --- |
| 30, 31, 131 | Reachable only from your admin devices |
| 60 CCTV, 72 IoT, 200 retro lab | No internet; IoT reaches only DNS, NTP and Home Assistant |
| 71 Guest | Internet only, clients isolated on the access points |
| 70 Family (the building), 73–75 Family (one per house) | Internet, home services, IoT control, camera viewing. The family VLANs do not reach each other |
| 110 Test | No route to VLANs 10–19; only Gitea and Harbor for CI |
| 202 Lab compute | Package mirrors, Gitea and Harbor only |
| 20, 21, 22, 40, 41, 50 | Not routed at all: no interface on OPNsense |

Install the **mDNS repeater** between family (70) and IoT (72) so phones find TVs and speakers, and allow only the ports those devices use.

## 4. Switch A

- VLANs 20, 21, 22, 50 and 150 only. No VLAN interfaces, no route anywhere.
- Proxmox port 1 (Ceph public, 20) and port 2 (migration, 50); Ceph port 1 (public, 20) and port 2 (cluster, 21); bulk storage and the Kubernetes NFS clients on 22.
- **Jumbo frames are optional.** If you use them, set MTU 9216 on the switch ports and 9000 on the hosts for VLANs 20, 21 and 50, and check every path with `ping -M do -s 8972 <address>`.
- **Open decision:** switch A is a single point of failure for storage. Pairing switches A and B with VLT (one bond leg on each) removes it. Decide before you cable Ceph.

## Check it works

- From a laptop on each house VLAN: DHCP works, DNS answers `bench.int.example.gr`, and internet works only where the table says it should.
- Pull the active OPNsense node's power: the other takes over, and a running download continues or reconnects within seconds.
- Unplug OTE line 1: traffic moves to line 2.
- `traceroute` from VLAN 70 to a public address leaves through an OTE line, not Hetzner.

Next: [3. Ceph and Proxmox](03-ceph-and-proxmox.md)
