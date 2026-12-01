# 13. Retro lab, Arm and RISC-V

*Build order steps 19 and 20. Plan: [Retro lab](../plan/retro-lab.md), [Racks: rack 3](../plan/rack.md#rack-3--retro-lab-arm-and-risc-v), [Kubernetes](../plan/kubernetes.md#the-risc-v-lab-cluster).*

Rack 3 is your own small phone company and ISP, plus the Arm and RISC-V corner. It is isolated on purpose: Telnet and old SSL live here, so VLAN 200 never reaches the internet.

## Build order inside rack 3

1. **MDF and cabling.** Every room's cable lands on the LSA blocks at U40. Pair 1 is the analog extension, pair 2 is phone plus VDSL. Label every pair; jumpers decide which room gets which line.
2. **The exchange.** Asterisk with an E1 card plays the public network: it gives the PBX an E1 trunk with made-up numbers, a speaking clock and an echo test.
3. **The PBX.** Analog extensions to every room. Rotary and touch-tone phones, a fax and a door phone.
4. **The DSLAM.** A second PBX line per room goes into its PSTN side; its splitter adds VDSL2 and sends both out on pair 2. A splitter on each wall jack separates phone and modem.
5. **The lab ISP.** A Cisco 7206 ends every modem's PPPoE session and gets filtered internet from OPNsense on VLAN 201.
6. **Outside lines.** Two Grandstream HT813s plug their FXO ports into the OTE routers' phone ports and register to the exchange as SIP trunks. Every house phone gets a real outside line on 9.
7. **Matrix.** Asterisk sends missed calls, voicemail and door-phone rings to Hookshot, which posts them to a Phone room.
8. **Lab subscribers.** Jumper two DSLAM ports at the MDF to the two DrayTek Vigor 167 modems on the U37 shelf. In bridge mode, each modem passes PPPoE through to a NanoPi R76S running OpenWrt, which dials the 7206 with its own username and NATs its own LAN (VLAN 203 or 204 on the Catalyst). The UK Vigor 167 comes set for VLAN tag 101; change the tag or turn it off to match the DSLAM's service profile.
9. **The ISP's speed-test server.** The third NanoPi sits on VLAN 201 next to the 7206 with LibreSpeed and iperf3, so the subscribers can measure the lab ISP the way real customers do.

## Rules for the outside lines

- **Only the HT813s touch OTE.** Nothing else in the lab connects to a real line.
- **Lifeline.** If an HT813 loses power or the exchange, its relay connects the phone on its FXS port straight to the OTE line, so 112 always works. Test it.
- **Lock down the way out.** Only dial-plan contexts for house phones may reach the `9` prefix. Emergency numbers (112, 100, 166, 199, 108) go out directly. The internal operator is `0`, so it never clashes with 100.
- Check that your OTE plan gives each router's phone port its own number.

The full dial plan and hardware list are in the [plan](../plan/retro-lab.md#dial-plan).

## Arm and RISC-V

- **Arm:** the Ampere Altra Max server joins the **test** Talos cluster as a bare-metal arm64 worker with a taint. Stateless work only (builds, tests, caches); it has no Ceph link. See [chapter 5](05-kubernetes.md#6-the-test-cluster).
- **Arm lab:** four Minisforum MS-R1s in two dual 2U mounts (U33–36) as their own k0s cluster on VLAN 202, with 256 GB between them. See [chapter 5](05-kubernetes.md#8-the-arm-lab-cluster).
- **RISC-V:** four Jupiter 2 boards as their own k0s cluster on VLAN 202. See [chapter 5](05-kubernetes.md#7-the-risc-v-lab-cluster).
- Both lab clusters reach switch B through the lab 10G switch at U24: the MS-R1s on 10GBASE-T, the RISC-V boards on SFP+.
- Build every image for amd64, arm64 and riscv64 in CI, so one tag works in every cluster.

Next: [14. Side quests](14-side-quests.md)
