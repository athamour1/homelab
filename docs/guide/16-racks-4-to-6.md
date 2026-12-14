# 16. Racks 4 to 6: blade chassis, telecom 2, legacy and SDN core

*Not part of the numbered build order: build it after rack 3. Plan: [Racks: racks 4 to 6](../plan/rack.md), [Building: the rack bay](../plan/building.md).*

Three more racks in the rack bay, west of rack 1, side by side with the others. They are the hardware-first part of the lab: a blade chassis, the access networks rack 3 does not have, and the pre-IP enterprise world next to a modern carrier core. None of it is needed by the family services, so power it on when you play.

## Rack 4: the Dell M1000e

1. **Cabinet and power first.** 800 × 1200 mm. The chassis takes up to six 2.7 kW supplies: run the three-phase 32 A circuit and PDUs I and J before the chassis arrives, and use a lift.
2. **Fabrics.** Fabric A: the two M6348 modules uplink 10G to switch A. Fabrics B and C: the four Fibre Channel modules go to the Brocade 6505 and on to the NetApp FAS2750.
3. **Check the quote.** The blades have InfiniBand mezzanine cards, but the chassis has Fibre Channel modules in B and C. Ask the seller for an InfiniBand module or swap the mezzanine.
4. **Management.** Give the chassis management controller and the 16 iDRACs an address on VLAN 30. The R7615 with the DPU and FPGA cards is a normal server beside them.
5. **The old iron.** Bottom to top: a DEC AlphaServer DS10L (1999), an IBM pSeries 650 (2002) and an HP rp3440 (2004), then the gaming server and a DL380p Gen8. Power the loud ones only when you play, and give each a serial console on the Opengear.
6. **Gaming and old GPUs.** The gaming server (RTX 4090) and the Gigabyte G292-Z46 with eight Tesla V100 join a Kubernetes cluster as bare-metal workers, tainted so only their own pods land on them. Install the NVIDIA GPU Operator. Games run as containers (Sunshine and Moonlight, the Wolf project does this), or as a Windows VM on VFIO through KubeVirt: one GPU does one mode at a time, so decide per boot. Anti-cheat games often refuse VMs.

The chassis and its blades are the quote, not bought: lines X1 and X2 of the bill of materials sit at quantity 0 until you include them.

## Rack 5: telecom 2

1. **Time and consoles.** The Meinberg LANTIME and the Opengear console server first. Everything else in racks 4 to 6 reads its clock from the first and its console from the second.
2. **Fibre.** OLT, fibre panel, 1:8 splitter, then the ONTs on the shelf. Measure with a power meter before you blame the OLT. Buy the PON optics with it.
3. **ISDN.** The Avaya IP Office has BRI cards for the S0 buses of the ISDN phones and a PRI to the Asterisk exchange in rack 3. You are the network: there is nobody to ask for a line.
4. **Leased line.** The two ADTRAN routers back to back on an E1: serial, Frame Relay and X.25 labs.
5. **Dial-up.** Order of work: the Cisco VG224 and the telephone panel (24 analog lines from the Asterisk exchange), the Total Control chassis with their PRI cards, then the Cisco 3640 behind them, the PIX failover pair and the two Cobalt RaQ servers. Dial in from the Courier modems on the desk and the BBS box in the same rack.

## Rack 6: legacy enterprise and the SDN core

1. **UPS and the 6509 first.** It is the heaviest thing in the building after the chassis: put it at the bottom, above the UPS units, and power it only when you play.
2. **IBM i and Token Ring.** The Power S1014 runs IBM i; 5250 sessions come over Ethernet from an emulator (no twinax). The IBM licence does not come with the box. Token Ring parts are rare: do not wait for them to start.
3. **The switch timeline.** The old switches (3Com hub to Arista 7050QX) manage over a 48-port line card on the 6509. Give each a VLAN 200 address and a console; most do not speak SSH, so telnet from the console server.
4. **Carrier core and SDN.** The Juniper MX80 does BGP and MPLS toward the lab ISP. The Edgecore runs SONiC and is controlled from ONOS or OpenDaylight on the M1000e blades.

## Not done yet

Racks 4 to 6 are on the Power, Room and IPAM pages: management ports on the Huawei S5720 in rack 5 (VLAN 200, 10.200.0.60 to .111, uplink to switch B port 1/1/42). Their heat, about 19 kW at peak (the M1000e, the old GPU server and the dial-up shelf are most of it), is in the cooling sizing: six 12.5 kW units without the B300 servers, nine 14 kW with them. The Network page's diagram does not show them yet.
