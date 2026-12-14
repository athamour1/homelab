# 11. Power

*Build order step 16 (the UPS units on day one). Plan: [Power](../plan/power.md), [Racks](../plan/rack.md).*

Every server has two power supplies on two feeds: two PDUs, two UPS units and two phases. Either feed can carry the whole of rack 1.

## Day one: the two UPS

| Feed | UPS | Phase | PDU | Carries |
| --- | --- | --- | --- | --- |
| A | UPS A, 6 kVA online | L1 | PDU A | PSU 1 of every rack 1 server |
| B | UPS B, 6 kVA online | L2 | PDU B | PSU 2 of every rack 1 server |

1. UPS units at the bottom of rack 1 (they are the heaviest part). Network cards on VLAN 30.
2. **NUT:** a NUT server reads both UPS cards over SNMPv3; every Proxmox node, Ceph host and the R330 runs a NUT client.
3. **Shutdown order** when the battery runs low: Kubernetes workers (drain), Kubernetes control planes, other VMs, Proxmox nodes, Ceph (`ceph osd set noout` first, then the hosts), switches stay up, the R330 and OPNsense last.
4. **Start-up order** is the reverse: OPNsense, switches, Ceph (then `ceph osd unset noout`), Proxmox, the DCs, Kubernetes.

Write both orders as Semaphore playbooks and keep a printed copy by the rack.

## Later: the power island

```
grid ─► hybrid inverter ─► UPS A (L1) and UPS B (L2) ─► rack 1
          │      ▲
          │      ├── 13.5 kWp solar
          │      ├── 10 kWh LiFePO4
          │      └── 10 kVA generator (started by the inverter)
          └── L3 ─► PDUs C and D (rack 2, no UPS)
```

| State | What happens |
| --- | --- |
| Normal | Grid through the inverter; solar covers the load and charges the battery. Nothing is exported |
| Grid down | The inverter switches to the battery in milliseconds; the online UPS units hide the switch. About 3 hours at 2.7 kW |
| Battery low | The inverter starts the generator through a relay and charges from it |
| One feed fails | Every server runs on its other power supply |
| Inverter service | The manual bypass switch feeds both UPS units and PDU C from the grid |
| Rack 2 on battery | Test cluster, bulk storage and media node shut down after a few minutes; the SIEM heavy node stays on |
| GPU servers and rack 3 | Straight from the grid on their own circuits; they go off with it |

The plan's [calculators](../plan/power.md) size the battery runtime, solar, cooling and phase load. Rerun them with your real numbers before buying.

## Before you buy the GPU servers

- **Grid connection:** about 81 kW at full load. Apply to ΔΕΔΔΗΕ for a **No 5** (85 kVA) connection; No 4 (55 kVA) is too small.
- **Circuits:** PDUs E and F for the B300 servers are three-phase 63 A, each on its own grid circuit.
- **Cooling** for about 65 kW at peak: up to 34 kW in rack 2 and about 19 kW in racks 4 to 6 (nine ducted units, [Room page](../plan/server-room.md)), and a **structural engineer** for the floor.

## Drills

| How often | Drill |
| --- | --- |
| Monthly | Pull one PDU's plug: nothing in rack 1 goes down |
| Quarterly | Switch off the grid at the main breaker for 15 minutes: the battery carries rack 1, rack 2 sheds as planned |
| Twice a year | Let the battery run down to the generator start, with someone watching |
| Yearly | A full planned shutdown and start-up with the playbooks |

Next: [12. Local AI](12-local-ai.md)
