# 14. Side quests

*Plan: [Side quests](../plan/side-quests.md).*

The roof, the radio shack and the sky. Each quest reaches the racks the same way: the **roof cabinet** joins the house **only by fibre** to switch B, on **VLAN 80**, and OPNsense lets it send MQTT, Prometheus and INDI traffic to the cluster plus chosen feeds out.

## Suggested order

| Order | Quest | Why then |
| --- | --- | --- |
| 1 | **GNSS base and time** (ZED-F9P) | Its PPS signal makes chrony a stratum 1 clock for OPNsense, Proxmox, Talos and the domain controllers. Kerberos and logs both get better |
| 2 | **Weather station** | WeeWX into Home Assistant and Prometheus. The observatory and drone need its wind and rain readings |
| 3 | **Earthquake watch** (Raspberry Shake RS4D) | Strong shaking sets Ceph `noout`, pauses scrubs and sends an ntfy alert |
| 4 | **Mesh radio** | Meshtastic exit node on the mast, gateways at the parents' and friend's, mmrelay into Matrix |
| 5 | **Ham shack** | ANAN-G2, IC-9700, rotators. Your SV licence covers it |
| 6 | **Satellites, planes and ships** | SatNOGS, readsb and tar1090, AIS-catcher, the hydrogen line |
| 7 | **Observatory** | NexDome, the GM1000 mount, INDI and the Ekos Scheduler. Needs the weather station first |
| 8 | **Drone** | Last: it needs an HCAA authorisation before the dock may fly on its own |

## Rules that apply

- **Roof first.** A structural engineer checks the roof for the dome, pier and masts; the building permit office checks the mast height.
- **Lightning.** Masts bond to the building earth; every coax and PoE line gets a surge arrester; the roof reaches the racks only by fibre.
- **Mesh radio.** In the EU, 868 MHz Meshtastic is limited to 27 dBm ERP between 869.4 and 869.65 MHz and 10% airtime. Under your SV licence you may run it on amateur bands with more power, but only unencrypted.
- **Drone.** If the house is near Megara airfield (LGMG), the DAGR map will show a restricted zone. An automated dock flying on its own needs a Specific-category authorisation from the HCAA either way. Until then, fly by hand in a free zone.
- **Quiet radio.** Keep antennas away from the server room; ferrites on every cable in the shack.

## A night in the observatory

The plan's [step-by-step night](../plan/side-quests.md#a-night-in-the-observatory) is the acceptance test: the Ekos Scheduler opens the dome only when the weather is safe, closes it when the weather turns, and a rain sensor wired straight to the dome closes it even if the PC has crashed. Test that last part with a watering can before the first real night.

Next: [15. Operations](15-operations.md)
