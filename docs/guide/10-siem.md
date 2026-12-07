# 10. Security monitoring

*Build order step 15. Plan: [SIEM](../plan/siem.md).*

**Security Onion 3** watches the traffic through OPNsense and collects logs from every device, both Kubernetes clusters and the home computers. Start on 3.x: 2.4 reached end of life in October 2026.

## The pieces

| Node | Runs on | Role |
| --- | --- | --- |
| Manager | Proxmox VM: 16 vCPU, 64 GB, 1 TB on `vm-disks`, VLAN 33 | Web console, Fleet server, detections. Proxmox HA restarts it elsewhere |
| Heavy node | The 2U EPYC box in rack 2, U35 | Suricata, Zeek, Strelka, packet capture and Elasticsearch on 8 × 7.68 TB NVMe |

## Steps

1. Install the **manager** from the Security Onion ISO as a distributed deployment, then the **heavy node** and join it to the manager. Management on VLAN 33.
2. **Mirror ports on switch B:**
   - Session 1: all four OPNsense ports (both LACP pairs) to a 40G port cabled to the heavy node's sniffing NIC. This sees every routed packet, including the WAN VLANs.
   - Session 2: both HAProxy ports, the Wi-Fi and CCTV switch uplinks and the rack 3 uplink to a second 40G port.
   - Do **not** mirror switch A or corosync: huge volumes, little security value.
3. **Elastic Agent** from Security Onion's Fleet on every server and home computer (Windows, Linux, the Mac), with Elastic Defend and osquery. Agents reach only the Fleet and ingest ports on VLAN 33.
4. **Kubernetes:** a Vector DaemonSet for the API audit log, plus Cilium Hubble flows and Tetragon process events.
5. **Syslog** from OPNsense, switches, Proxmox, PBS, Authentik and the DCs, over TLS on port 6514 where the device supports it.
6. Give the web UI its `int` name and certificate from the R330 cert bench. Agents keep Security Onion's own CA.
7. **Alerts:** high severity only, to ntfy and mail, so they stay worth reading.

## Detections to start with

- A new device appears on any network.
- An IoT device or camera tries to reach the internet.
- A home computer runs an unsigned binary from a download or temp folder.
- A shell in a container, or a pod reaching outside its network policy.
- A new cluster-admin binding, Proxmox API token or OPNsense admin login.
- Ten failed logins on Authentik or NetBird from one address.

## What it cannot see

The plan encrypts almost everything ([chapter 6](06-encryption.md)). Zeek still logs every TLS handshake (names, certificates, fingerprints) but not content, and pod traffic between nodes shows up only as WireGuard. Inside the clusters, **Hubble and Tetragon are the main source**.

## Next: CrowdSec and the WAF

CrowdSec on OPNsense and all four HAProxies: the nftables bouncer on the Hetzner pair, the AppSec WAF and SPOA bouncer on the home pair ([chapter 7](07-ingress-and-remote-sites.md)). Send WAF events to Loki and here, and let a ban from either side reach every box. Add two detections: many WAF hits from one address, and any WAF hit on a sign-in page.

## Later

Shuffle driving the OPNsense API to block an address from an alert. **Do not** run Wazuh's agent alongside Elastic Agent.

Next: [11. Power](11-power.md)
