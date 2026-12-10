// Projects page: every setup in the plan as its own project in build order, plus extreme and stupid ideas
// that reuse the hardware. Filter by kind, sort by build order, stupidity, effort or cost.
// kind: core | extreme | stupid. effort and stupid: 1-5. eur: one-time extra €, eurYear: yearly extra €.
function projectsData() {
  return [
    // In the plan, in build order
    { kind: 'core', title: 'R330 control bench', tag: 'The first box you power on', what: 'Proxmox on the R330 with a PDM VM and a Docker VM. Semaphore runs Terraform and Ansible, OpenManage Enterprise watches every iDRAC, and every other server gets installed from here through its iDRAC.', uses: 'R330, management switch', effort: 2, stupid: 1, page: 'specs' },
    { kind: 'core', title: 'OPNsense and the network', tag: 'Every VLAN, both OTE lines', what: 'The DEC4280 HA pair, switches A and B, the management switch and every VLAN. Everyday traffic leaves through the OTE lines and stays in Greece.', uses: 'Rack 1: DEC4280 ×2, S4048-ON ×2, CRS326', effort: 3, stupid: 1, page: 'net' },
    { kind: 'core', title: 'Ceph and Proxmox', tag: 'The core of rack 1', what: 'Five Ceph hosts with 80 SAS SSDs and five Proxmox nodes with 512 GB RAM each. Ceph never leaves the building.', uses: 'Rack 1: R730xd ×5, R7515 ×5', effort: 4, stupid: 1, page: 'rack' },
    { kind: 'core', title: 'Directory and sign-in', tag: 'One account for everything', what: 'Samba AD with three domain controllers. Windows PCs join the domain, Linux uses SSSD, the Mac uses XCreds, and Authentik, Proxmox, OPNsense, the iDRACs and the switches all check the same accounts.', uses: 'Proxmox VMs, the R330, Authentik, FreeRADIUS', effort: 3, stupid: 1, page: 'specs' },
    { kind: 'core', title: 'Production Kubernetes', tag: ai('16 Talos nodes', '14 Talos nodes'), what: 'Talos with Cilium, Gateway API, cert-manager, Rook, Argo CD, Harbor, Kyverno, NeuVector, Tetragon, Trivy Operator, Authentik and monitoring with traces and profiles. gVisor and Kata sandboxes for untrusted code. Everything else runs on it.', uses: ai('Proxmox VMs, the media node and both GPU servers', 'Proxmox VMs and the media node'), effort: 5, stupid: 1, page: 'k8s' },
    { kind: 'core', title: 'Test cluster', tag: 'Every change lands here first', what: 'Five R730s with 256 GB each and their own Proxmox and Talos clusters, the same shape as production, plus the Arm worker.', uses: 'Rack 2: R730 ×5; rack 3: Ampere server', effort: 3, stupid: 1, page: 'k8s' },
    { kind: 'core', title: 'Encryption everywhere', tag: 'No self-signed certificates', what: 'Let’s Encrypt through acme-dns for every web UI, WireGuard between Kubernetes nodes, Ceph secure mode and encrypted off-site backups.', uses: 'cert-manager, Proxmox ACME, the R330 cert bench, a Hetzner box', effort: 3, stupid: 1, page: 'tls' },
    { kind: 'core', title: 'Ingress at Hetzner', tag: 'Published services, behind a WAF', what: 'Two HAProxy servers at Hetzner, one WireGuard tunnel per OTE line to OPNsense. The house never exposes a port. CrowdSec blocklists and rate limits on all four HAProxies, and a CrowdSec AppSec WAF on the home pair, where TLS ends.', uses: 'Hetzner AX42 ×2, HAProxy pair at home', effort: 3, stupid: 1, page: 'sites' },
    { kind: 'core', title: 'Family cloud', tag: 'Off Google and iCloud', what: 'OpenCloud, Immich, Paperless-ngx, Vaultwarden and Collabora with single sign-on through Authentik.', uses: 'Production Kubernetes, Ceph', effort: 2, stupid: 1, page: 'specs' },
    { kind: 'core', title: 'Chat, mail and social', tag: 'Off WhatsApp, Gmail and Instagram', what: 'Matrix with Element for chat and calls, bridges to WhatsApp, Telegram, Messenger, Instagram, Signal and the Meshtastic mesh, Stalwart for mail, calendars and contacts, and a small fediverse server. Viber has no bridge.', uses: 'Production Kubernetes, Hetzner HAProxy and a mail relay', effort: 4, stupid: 1, page: 'specs' },
    { kind: 'core', title: 'Smart home', tag: 'Local first, no clouds', what: 'Home Assistant, Zigbee2MQTT, ESPHome and Frigate, with the Wi-Fi 7 mesh and 64 wired cameras across the property on their own VLAN.', uses: 'Production Kubernetes, Wi-Fi and CCTV PoE switches', effort: 2, stupid: 1, page: 'net' },
    { kind: 'core', title: 'Media and bulk storage', tag: 'One petabyte', what: '72 × 20 TB in ZFS for the media library and the PBS datastore, and the media node with two RTX PRO 4000 cards for Jellyfin, Tdarr and Immich.', uses: 'Rack 2: bulk head, 60-bay JBOD, tape autoloader, media node', effort: 3, stupid: 2, page: 'specs' },
    { kind: 'core', title: 'Game download cache', tag: 'Download once, install everywhere', what: 'LANCache in Kubernetes caches Steam, Epic, Battle.net and Windows Update on the bulk pool, and SteamPrefill fills it at night.', uses: 'Production Kubernetes, bulk storage, OPNsense DNS', effort: 1, stupid: 1, page: 'specs' },
    { kind: 'core', title: 'Offline library', tag: 'The internet, kept at home', what: 'Kiwix with Wikipedia and Stack Overflow, offline maps of Greece, ArchiveBox for bookmarks and Tube Archivist for YouTube. Works from the bunker with the internet down.', uses: 'Production Kubernetes, bulk storage', effort: 1, stupid: 2, page: 'specs' },
    { kind: 'core', title: 'Developer platform', tag: 'Your own GitHub', what: 'Gitea with Actions runners, Harbor, Renovate, SonarQube, Dependency-Track and Coder workspaces on the big-RAM nodes; vcluster per pull request, Argo previews and canary rollouts, Backstage on top.', uses: 'Production Kubernetes, the test cluster', effort: 3, stupid: 1, page: 'specs' },
    { kind: 'core', title: 'Supply-chain gate', tag: 'Nothing runs unscanned', what: 'Package proxies for npm, PyPI, Go and apt; app plugins pinned, scanned and baked into images; ' + ai('approved Claude Code plugins, agent skills and MCP servers only; ', '') + 'every finding in DefectDojo.', uses: 'Gitea Actions, Harbor, Nexus OSS, DefectDojo' + ai(', ToolHive', ''), effort: 3, stupid: 1, page: 'specs' },
    { kind: 'core', title: 'Security Onion SIEM', tag: 'See everything on the wire', what: 'A heavy node fed by mirror ports on both switches, plus logs from every device, Kubernetes and the home computers.', uses: 'Rack 2: SIEM heavy node', effort: 4, stupid: 1, page: 'siem' },
    { kind: 'core', title: 'Power island', tag: 'Grid, sun, battery, diesel', what: 'Two UPS on day one; then 13.5 kWp of solar on the roof, a 12 kW hybrid inverter, 10 kWh of LiFePO4 and a 15 kVA generator.', uses: 'Power page', effort: 4, stupid: 2, page: 'power' },
    { kind: 'core', title: 'Solar field and big battery', tag: '74 kWp and 215 kWh', what: '120 panels in east–west rows on the 500 m² field, two 30 kW inverters and a 215 kWh battery by the house, all on the main board with zero export; in a power cut it runs the whole site. ' + ai('About 43 % of the year’s electricity, 56 % with the building’s roof array.', 'About 91 % of the year’s electricity, 98 % with the building’s roof array.'), uses: 'Power page', effort: 4, stupid: 1, page: 'power' },
    { kind: 'core', title: 'Family and friends sites', tag: 'Three houses, one network', what: 'NetBird to the parents’ and the friend’s houses, with a PBS chain: home to parents, parents to friend.', uses: 'NetBird on a Hetzner box, PBS at each site', effort: 2, stupid: 1, page: 'sites' },
    { kind: 'core', ai: 'on', title: 'Local AI', tag: 'Two HGX B300 servers', what: 'vLLM through KServe and llm-d, Open WebUI, LiteLLM, ComfyUI and embeddings for the family and your coding agents, on 16 B300 GPUs. Guardrails on every answer, Langfuse traces, and only approved skills and MCP servers.', uses: 'Rack 2: GPU servers', effort: 5, stupid: 3, page: 'specs' },
    { kind: 'core', title: 'Retro telco lab', tag: 'Your own phone company and ISP', what: 'Asterisk exchange, a real PBX, an MDF, a DSLAM and a Cisco 7206 BRAS: analog phones and VDSL in every room, real outside calls through the OTE lines, and missed calls in Matrix.', uses: 'Rack 3', effort: 4, stupid: 3, page: 'retro' },
    { kind: 'core', title: 'Arm and RISC-V corner', tag: 'Three CPU architectures', what: 'An Ampere Altra Max as the Arm worker in the test cluster, four MS-R1s as the Arm lab k0s cluster with 256 GB, and four RISC-V boards as their own k0s cluster.', uses: 'Rack 3: Ampere server, MS-R1 ×4, Jupiter 2 ×4', effort: 3, stupid: 2, page: 'k8s' },

    // Side quests: in the plan, on their own page
    { kind: 'side', title: 'Weather station', tag: 'Research grade, on the roof', what: 'Davis Vantage Pro2 Plus with the 24-hour fan shield, a cloud sensor, a sky quality meter, a lightning detector and air-quality and radiation sensors. WeeWX reads it all locally.', uses: 'Weather mast, Home Assistant, Prometheus', effort: 2, stupid: 1, page: 'side' },
    { kind: 'side', title: 'Earthquake watch', tag: 'This is Greece', what: 'A Raspberry Shake RS4D on the ground-floor slab. Strong shaking sets Ceph noout, pauses scrubs and sends an ntfy alert; the data also feeds ShakeNet.', uses: 'Raspberry Shake, Prometheus, ntfy', effort: 2, stupid: 1, page: 'side' },
    { kind: 'side', title: 'Ham shack', tag: 'Your SV licence, fully used', what: 'An ANAN-G2 open-source SDR for HF, an IC-9700 for satellites, a hexbeam and satellite Yagis on rotators. Operate from anywhere through NetBird.', uses: 'Radio mast, the radio shack', effort: 4, stupid: 1, page: 'side' },
    { kind: 'side', title: 'Satellites, planes and ships', tag: 'Receive everything', what: 'A SatNOGS station on the shared az/el rotator, Meteor-M weather images, ADS-B and AIS feeds, and the hydrogen line of the Milky Way.', uses: 'Roof cabinet SDRs and Pi 5 boards', effort: 3, stupid: 2, page: 'side' },
    { kind: 'side', title: 'Meshtastic exit node', tag: 'Three houses, one mesh', what: 'An Ethernet MQTT gateway on the mast and gateways at the parents’ and the friend’s, joined through your own broker and bridged into Matrix with mmrelay. Plus a LoRaWAN gateway with ChirpStack.', uses: 'Mosquitto, NetBird, Home Assistant', effort: 2, stupid: 1, page: 'side' },
    { kind: 'side', title: 'GNSS base and stratum 1 time', tag: 'Centimetres and microseconds', what: 'A ZED-F9P base station serves RTK corrections to the drone and a PPS signal that makes chrony a stratum 1 clock for the whole network.', uses: 'Radio mast, RTKLIB, chrony', effort: 3, stupid: 1, page: 'side' },
    { kind: 'side', title: 'Automated observatory', tag: 'A dome that runs itself', what: 'NexDome 2.2 m with motors, a 10Micron GM1000 HPS EP, a 130 mm refractor and a cooled mono camera. Ekos opens, images and closes by itself; Siril stacks on the cluster.', uses: 'Roof, INDI, KStars and Ekos, bulk storage', effort: 5, stupid: 2, page: 'side' },
    { kind: 'side', title: 'Drone with a roof dock', tag: 'Waiting on the HCAA', what: 'An ArduPilot drone with RTK landing and a dock that charges it. Automated flights need HCAA approval first, especially near Megara airfield (LGMG).', uses: 'Drone dock, GNSS base, Frigate', effort: 4, stupid: 3, page: 'side' },

    // Extreme: serious, just far more than a house needs
    { kind: 'extreme', title: 'Your own ASN and IPv6', tag: 'Become a tiny ISP', what: 'Get an AS number and a /48 of IPv6 through a sponsoring LIR. Run BGP with BIRD on the Hetzner boxes, announce your prefix there and route it home through the tunnels. Every device gets your own public addresses.', uses: 'Hetzner boxes, OPNsense', effort: 4, stupid: 2, eurYear: 120 },
    { kind: 'extreme', title: 'IPv6-only house', tag: 'Turn IPv4 off', what: 'Every VLAN IPv6-only, with NAT64 and DNS64 on OPNsense for the IPv4 internet. Find out which of your devices still cannot cope.', uses: 'OPNsense; best with your own /48', effort: 3, stupid: 3, needs: 'Your own ASN and IPv6' },
    { kind: 'extreme', title: 'Chaos Friday', tag: 'Break it on purpose', what: 'Every Friday at 11:00 a scheduled job powers off a random Proxmox node through its iDRAC, and Chaos Mesh kills pods and adds latency. Test cluster first, then production when it passes.', uses: 'Semaphore, Redfish, Chaos Mesh', effort: 3, stupid: 3 },
    { kind: 'extreme', title: 'Blackout drill', tag: 'Pull the main breaker', what: 'Run the whole site on battery and generator for a weekend. Check the shutdown order, the generator start, the solar charging and what the family notices.', uses: 'Power island, NUT', effort: 2, stupid: 3, eur: 50 },
    { kind: 'extreme', title: 'Doomsday library', tag: 'The internet, offline', what: 'Kiwix with all of Wikipedia (Greek included), Stack Exchange, Project Gutenberg, the OpenStreetMap planet and Linux distribution mirrors on the bulk pool. Works with the internet down.', uses: 'Bulk storage, Kubernetes', effort: 2, stupid: 2 },
    { kind: 'extreme', title: 'Your own world map', tag: 'Planet import on 512 GB of RAM', what: 'Import the full OpenStreetMap planet into PostGIS on a big-RAM node, render your own tiles and run OSRM or Valhalla routing for Greece.', uses: 'A production node, Ceph, bulk storage', effort: 4, stupid: 3 },
    { kind: 'extreme', title: 'A year of full packet capture', tag: 'Every packet, kept', what: 'Security Onion keeps full PCAP; day-old captures move to a dataset on the bulk pool. A year of the house’s traffic is a few hundred TB.', uses: 'SIEM heavy node, bulk storage', effort: 3, stupid: 3 },
    { kind: 'extreme', title: 'Heat the house with the rack', tag: ai('Up to 34 kW of free heat', 'About 13 kW of free heat'), what: ai('Put an air-to-water heat pump in the hot side and send the heat into a water tank for hot water and underfloor heating.', 'Run the rack exhaust through a heat-pump water heater for the house’s hot water.') + ' Summer heat goes outside as before.', uses: ai('The hot side, an air-to-water heat pump, a plumber', 'Rack exhaust, a heat-pump water heater'), effort: 5, stupid: 3, quote: true },
    { kind: 'extreme', ai: 'on', title: 'Train a Greek model from scratch', tag: 'Your own LLM', what: 'Train a model of about a billion parameters on Greek text (Wikipedia, public-domain books, public documents) on all 16 B300s, then fine-tune a big open model for the family.', uses: 'GPU servers, bulk storage', effort: 5, stupid: 3 },
    { kind: 'extreme', ai: 'on', title: 'The biggest open model there is', tag: '4.6 TB of HBM', what: 'Run the largest open-weights model of the moment across both servers: tensor parallel inside each, pipeline parallel over the eight 800G links.', uses: 'GPU servers', effort: 4, stupid: 2 },
    { kind: 'extreme', title: 'AI on-call engineer', tag: 'It gets paged first', what: 'An agent with read-only kubectl, Proxmox and Prometheus access answers every alert, finds the cause and drafts the incident note. You approve any fix.', uses: ai('Local AI on the B300s', 'A small model on the media node’s GPUs'), effort: 3, stupid: 2 },
    { kind: 'extreme', title: 'Render farm of everything', tag: 'Every CPU in the house', what: 'Blender with Flamenco across every idle CPU and GPU: the R730s, the MS-R1s, the Ampere server and, for laughs, the RISC-V boards.', uses: 'All three racks', effort: 2, stupid: 3 },

    // Stupid: no good reason at all
    { kind: 'stupid', title: 'KubeDOOM', tag: 'Every demon is a pod', what: 'Kill Kubernetes pods by shooting them in Doom. Test cluster only. Bonus level: run it on the RISC-V cluster.', uses: 'Test cluster', effort: 1, stupid: 4 },
    { kind: 'stupid', title: 'The payphone deploys to production', tag: 'Insert coin to release', what: 'Drop a coin in the payphone and dial 777. Asterisk calls the Argo CD webhook and promotes the tested commit to production. No coin, no release.', uses: 'Payphone, Asterisk, Argo CD', effort: 3, stupid: 5 },
    { kind: 'stupid', title: 'Rotary-phone 2FA', tag: 'Dial 1 to approve', what: 'Signing in to OPNsense or Proxmox makes the hallway rotary phone ring; you dial 1 to approve. Authentik calls Asterisk through a webhook.', uses: 'Authentik, Asterisk, a rotary phone', effort: 3, stupid: 5 },
    { kind: 'stupid', title: 'Alerts by fax', tag: 'HEALTH_ERR on paper', what: 'Alertmanager sends every alert to the fax machine through Asterisk. Critical alerts get a cover page. The hallway fills with curling paper during an incident.', uses: 'Fax machine, Asterisk, Alertmanager', effort: 2, stupid: 5, eur: 20 },
    { kind: 'stupid', title: 'Dial-a-model', tag: 'Pick up, dial 7, talk', what: 'Any house phone, dial 7: Whisper listens, a local model answers, Piper speaks it in Greek. Grandparent-proof AI.', uses: ai('Asterisk, local AI on the B300s', 'Asterisk, a small model on the media node'), effort: 3, stupid: 4 },
    { kind: 'stupid', title: 'Speaking clock for the datacenter', tag: 'Dial 104', what: 'A voice reads out Ceph health, solar output, battery charge and the rack temperature, in the voice of an old speaking clock.', uses: 'Asterisk, Piper, Prometheus', effort: 2, stupid: 4 },
    { kind: 'stupid', title: 'Music on hold from metrics', tag: 'Hear the cluster', what: 'Hold music generated live from the cluster: IOPS sets the tempo, temperature the key, errors add a cymbal crash.', uses: 'Asterisk, Prometheus, a small synth script', effort: 3, stupid: 5 },
    { kind: 'stupid', title: 'kubectl over dial-up', tag: '56K to Kubernetes', what: 'Dial the lab ISP with the Courier, get PPP from the AS5300, reach the cluster API and time how long kubectl get pods -A takes.', uses: 'Courier modem, Cisco AS5300, a laptop', effort: 2, stupid: 5 },
    { kind: 'stupid', title: 'An LLM on the Pentium III', tag: 'Windows 98 does AI', what: 'Build a tiny llama2.c model for Windows 98, as EXO Labs did on a Pentium II. Hook it to the BBS so callers can chat with the AI sysop.', uses: 'Retro PC, BBS', effort: 2, stupid: 5 },
    { kind: 'stupid', title: 'The full internet table in the 7206', tag: 'Make a 2003 router suffer', what: 'Take a full BGP table from your Hetzner sessions and feed it to the 7206VXR. Watch its memory and CPU while it converges.', uses: 'Cisco 7206, BIRD', effort: 3, stupid: 5, eur: 50, needs: 'Your own ASN and IPv6' },
    { kind: 'stupid', title: 'The mainframe makes coffee', tag: 'Submit JCL, get espresso', what: 'A batch job on MVS 3.8j under Hercules publishes to MQTT; Home Assistant switches on the coffee machine. Submit it from the VT220.', uses: 'Hercules on the Arm lab, VT220, a smart plug', effort: 3, stupid: 5, eur: 20 },
    { kind: 'stupid', title: 'Your own TV channel', tag: 'Teletext for the homelab', what: 'A DVB-T modulator on the house coax broadcasts a status channel to every TV: Grafana boards in rotation and teletext pages with Ceph health. Cable only, no antenna.', uses: 'DVB-T modulator, house coax', effort: 3, stupid: 4, eur: 300 },
    { kind: 'stupid', title: 'Oil-cooled server', tag: 'A server in an aquarium', what: 'Sink a spare R730 in a tank of mineral oil with a pump and a radiator. Never for production; the oil creeps up every cable.', uses: 'A spare server, an aquarium', effort: 3, stupid: 5, eur: 300 },
    { kind: 'stupid', title: 'Tomatoes from the rack', tag: 'Winter greenhouse', what: 'Duct the rack exhaust into a small greenhouse and let Home Assistant run the fans. Tomatoes in January.', uses: 'Rack exhaust, Home Assistant', effort: 3, stupid: 4, eur: 400 },
    { kind: 'stupid', title: 'Blinkenlights rack door', tag: 'One pixel per placement group', what: 'An LED matrix on the rack door shows every Ceph PG, red when unhealthy. The iDRAC identify light blinks on any node with an alert.', uses: 'ESP32, LED matrix, Redfish', effort: 2, stupid: 3, eur: 150 },
    { kind: 'stupid', title: 'Ethernet over barbed wire', tag: 'To the garden shed', what: 'Push 10BASE-T down a barbed-wire fence to the shed and see how far it links.', uses: 'A fence, two media converters', effort: 2, stupid: 5, eur: 30 },
    { kind: 'stupid', title: 'The 1996 internet', tag: 'Gopher, Finger and a homepage', what: 'Gopher and Finger servers, the BBS by telnet through Hetzner, and this plan served from the Sun under Solaris 10, behind a modern certificate.', uses: 'Sun Fire V240, BBS, Hetzner HAProxy', effort: 1, stupid: 3 },
    // Για μαλάκες: stupidity off the scale (6)
    { kind: 'malakes', title: 'Floppy RAID 6 for Proxmox', tag: 'About 14 MB of enterprise storage', what: 'Twelve USB floppy drives in an mdadm RAID 6, formatted and added to the Proxmox cluster as a storage. Store this plan on it. Pull a floppy during a rebuild for the full experience.', uses: 'USB hub, 12 floppy drives, an Arm lab node', effort: 2, stupid: 6, eur: 220 },
    { kind: 'malakes', title: 'Floppy orchestra', tag: 'The RAID becomes a band', what: 'When the floppy RAID dies, wire the drives to an Arduino with Moppy and play the Windows 95 startup sound, then Zorba’s dance, on twelve stepper motors.', uses: 'The dead floppy RAID, an Arduino', effort: 2, stupid: 6, eur: 20, needs: 'Floppy RAID 6 for Proxmox' },
    { kind: 'malakes', title: 'Proxmox inception', tag: 'How deep until it is a Pentium III?', what: 'Proxmox in a VM in Proxmox in a VM, nested level after level, running the same benchmark at each depth until the R730 is slower than the retro PC. Plot the curve in Grafana.', uses: 'One production node', effort: 2, stupid: 6 },
    { kind: 'malakes', title: 'etcd over 56K', tag: 'Quorum at modem speed', what: 'Put one controller of the RISC-V cluster on the far side of the Courier modem, over PPP through the AS5300. Count the leader elections per hour.', uses: 'RISC-V cluster, Courier, Cisco AS5300', effort: 3, stupid: 6 },
    { kind: 'malakes', title: 'The longest traceroute in Greece', tag: 'One ping, every network', what: 'Route a single ping from a room’s VDSL modem through PPPoE, the 7206, OPNsense, WireGuard to Hetzner, NetBird to the parents’ house and back by dial-up. Frame the traceroute.', uses: 'Every network in the plan', effort: 3, stupid: 6 },
    { kind: 'malakes', title: 'Store files in ping packets', tag: 'Your data lives in flight', what: 'pingfs keeps a file only as ICMP packets bouncing between home and Hetzner. No disk at all. A reboot of either end deletes it.', uses: 'An Arm lab node, a Hetzner box', effort: 2, stupid: 6 },
    { kind: 'malakes', title: 'DNS by voice', tag: 'Dial 105, say a name', what: 'Say a domain name into any house phone; Whisper hears it, Unbound resolves it and Piper reads back the IP address, digit by digit.', uses: 'Asterisk, Whisper, Piper, Unbound', effort: 2, stupid: 6 },
    { kind: 'malakes', title: 'The most expensive Minesweeper in Greece', tag: ai('€550,000 of GPUs', '512 GB of RAM'), what: ai('A Windows 98 VM in KubeVirt on a B300 server, playing Minesweeper. Windows 98 cannot use a single one of its eight GPUs.', 'A Windows 98 VM on a 512 GB RAM node, playing Minesweeper. Windows 98 struggles past 512 MB.'), uses: ai('A GPU server, KubeVirt', 'A production node, KubeVirt'), effort: 2, stupid: 6 },
    { kind: 'malakes', title: 'SRE for the toilet', tag: '99.9% flush availability', what: 'A flow sensor on the cistern feeds Prometheus. Set an SLO, track the error budget and send burn-rate alerts by fax.', uses: 'ESPHome flow sensor, Prometheus, the fax', effort: 2, stupid: 6, eur: 30 },
    { kind: 'malakes', title: 'Cat-driven autoscaling', tag: 'Scale to zero when the cat sleeps', what: 'Every time Frigate sees the cat, KEDA adds a replica to a deployment. No cat, no pods.', uses: 'Frigate, KEDA, a cat', effort: 2, stupid: 6 },
    { kind: 'malakes', title: 'Human Raft', tag: 'Consensus at the dinner table', what: 'A key-value store where every vote is a family member pressing 1 on a house phone. Leader election happens at dinner; whoever does not answer is a failed node.', uses: 'Asterisk, every phone in the house', effort: 3, stupid: 6 },
    { kind: 'malakes', title: 'ΚΕΠ for the firewall', tag: 'Αίτηση σε τρία αντίγραφα', what: 'Every OPNsense rule change needs a faxed form with a rubber stamp. Paperless OCRs it, rejects it if the stamp is missing, and Ansible applies it after five working days.', uses: 'Fax, Paperless-ngx, Semaphore, a rubber stamp', effort: 3, stupid: 6, eur: 15 },
    { kind: 'malakes', title: 'Guest Wi-Fi exam', tag: 'Pass the CKA, get online', what: 'The guest captive portal asks three Kubernetes questions. Wrong answers get the password read out by the speaking clock, very slowly.', uses: 'OPNsense captive portal, Asterisk', effort: 2, stupid: 6 },
    { kind: 'malakes', title: 'Every commit rings the doorbell', tag: 'Force-push rings three times', what: 'A Gitea webhook calls the door phone on extension 500 for every commit. The family learns your working hours.', uses: 'Gitea, Asterisk, the door phone', effort: 1, stupid: 6 },
    { kind: 'malakes', title: 'Grafana in Greek units', tag: 'Latency in «έρχομαι σε 5 λεπτά»', what: 'Power in kettles, storage in DVDs, rack heat in summer afternoons in Athens, and latency in units of «έρχομαι σε 5 λεπτά».', uses: 'Grafana', effort: 1, stupid: 6 },
    { kind: 'malakes', title: 'GitOps on the VT220', tag: 'No copy and paste', what: 'Every Kubernetes manifest is typed by hand on the 1983 terminal into ed. Argo CD only syncs what was typed there.', uses: 'VT220, Cisco 2511, Gitea', effort: 3, stupid: 6 },
    { kind: 'malakes', title: 'QR-code air gap', tag: 'A few bytes a second', what: 'The retro PC’s screen shows QR codes and a webcam on a Pi reads them. A one-way network link you can watch.', uses: 'Retro PC, a webcam, an Arm lab node', effort: 2, stupid: 6, eur: 30 },
    { kind: 'malakes', title: 'The fridge node', tag: 'topology.kubernetes.io/zone=fridge', what: 'A Raspberry Pi in a sealed box in the kitchen fridge joins the Arm lab cluster as its coldest node. Ice-cream-critical pods get a node affinity for it.', uses: 'A spare Pi, the fridge', effort: 1, stupid: 6, eur: 80 },
    { kind: 'malakes', title: 'Pi to 100 trillion digits', tag: 'Fill the petabyte with π', what: 'y-cruncher on a 512 GB RAM node with the bulk pool as swap space. It takes months and the world record is far higher. Print the last digit.', uses: 'A production node, bulk storage', effort: 3, stupid: 6 },
    { kind: 'malakes', title: 'Datacenter speedrun', tag: 'Any% and 100%', what: 'Wipe every server and rebuild the whole site from bare metal with Semaphore, timed on a speedrun clock. Secretly the best disaster-recovery test you will ever run.', uses: 'Everything', effort: 4, stupid: 6 },
    { kind: 'malakes', title: 'R730 fan choir', tag: 'Ten servers, one song', what: 'Play a tune on the fan speeds of ten R730s through IPMI. Only ever raise the fans above Dell’s curve, never lower them.', uses: 'iDRACs, a script', effort: 2, stupid: 6 },
    { kind: 'stupid', title: 'The big red button', tag: 'Emergency stop for the house', what: 'An industrial mushroom button under a flip cover. Hold it for five seconds and the site shuts down in order: Kubernetes, VMs, Ceph, network.', uses: 'ESPHome, NUT, Semaphore', effort: 2, stupid: 3, eur: 60 },
  ].filter(p => !p.ai || (p.ai === 'on') === AI_ON);
}

const PROJ_KIND = {
  core: { label: 'In the plan', color: COL.compute },
  side: { label: 'Side quest', color: COL.pv },
  extreme: { label: 'Extreme', color: COL.wan },
  stupid: { label: 'Stupid', color: COL.remote },
  malakes: { label: 'Για μαλάκες', color: COL.siem },
};
const PROJ_PAGE = { side: 'Side quests', specs: 'Specs', net: 'Logical network', rack: 'Rack', k8s: 'Kubernetes', tls: 'Encryption', sites: 'Remote sites', siem: 'SIEM', power: 'Power', retro: 'Retro lab' };
let projFilter = 'all';
let projSort = 'order';

function projDots(n, label) {
  if (n > 5) return `<span class="pdots" aria-label="${label} off the scale" title="${label} off the scale">●●●●●<b>+ off the scale</b></span>`;
  return `<span class="pdots" aria-label="${label} ${n} of 5" title="${label} ${n} of 5">${'●'.repeat(n)}<i>${'●'.repeat(5 - n)}</i></span>`;
}

function projCost(p) {
  if (p.kind === 'core') return 'In the BoM';
  if (p.kind === 'side') return p.title === 'Drone with a roof dock' ? 'In the BoM, dock on quote' : 'In the BoM';
  if (p.quote) return 'Get a quote';
  const parts = [];
  if (p.eur) parts.push('about ' + eur(p.eur));
  if (p.eurYear) parts.push(eur(p.eurYear) + ' a year');
  return parts.length ? parts.join(' + ') : 'Nothing extra';
}

function renderProjects() {
  const all = projectsData();
  let list = all.map((p, i) => ({ ...p, i })).filter(p => projFilter === 'all' || p.kind === projFilter);
  const cost = p => (p.kind === 'core' || p.kind === 'side') ? 0 : (p.quote ? 1e9 : (p.eur || 0) + (p.eurYear || 0));
  if (projSort === 'stupid') list.sort((a, b) => b.stupid - a.stupid || a.i - b.i);
  if (projSort === 'effort') list.sort((a, b) => a.effort - b.effort || a.i - b.i);
  if (projSort === 'cost') list.sort((a, b) => cost(a) - cost(b) || a.i - b.i);
  let step = 0;
  const steps = new Map(all.filter(p => p.kind === 'core').map(p => [p.title, ++step]));
  document.getElementById('proj-grid').innerHTML = list.map(p => {
    const k = PROJ_KIND[p.kind];
    return `<article class="pcard" style="--c:${k.color}">
      <div class="phead"><span class="pkind"${p.kind === 'malakes' ? ' lang="el"' : ''}>${esc(k.label)}${p.kind === 'core' ? ' · step ' + steps.get(p.title) : ''}</span></div>
      <h3>${esc(p.title)}</h3>
      <p class="ptag">${esc(p.tag)}</p>
      <p>${esc(p.what)}</p>
      <dl>
        <dt>Uses</dt><dd>${esc(p.uses)}</dd>
        ${p.needs ? `<dt>Needs</dt><dd>${esc(p.needs)}</dd>` : ''}
        <dt>Effort</dt><dd>${projDots(p.effort, 'Effort')}</dd>
        <dt>Stupidity</dt><dd>${projDots(p.stupid, 'Stupidity')}</dd>
        <dt>Extra cost</dt><dd>${esc(projCost(p))}</dd>
      </dl>
      ${p.page ? `<a class="plink" href="#${p.page}">${esc(PROJ_PAGE[p.page])} page →</a>` : ''}
    </article>`;
  }).join('');
  document.querySelectorAll('#proj-filter button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === projFilter)));
}

function initProjects() {
  const host = document.getElementById('projects');
  const all = projectsData();
  const count = k => all.filter(p => p.kind === k).length;
  const extras = all.filter(p => p.kind !== 'core' && p.kind !== 'side');
  const once = extras.reduce((t, p) => t + (p.eur || 0), 0);
  const year = extras.reduce((t, p) => t + (p.eurYear || 0), 0);
  const top = all.find(p => p.title === 'ΚΕΠ for the firewall');
  host.innerHTML = `
    <h2>Projects</h2>
    <p class="note">Every setup in the plan as its own project, in the order you would build it, then the side quests, then ideas that go much further than a house needs, ideas with no good reason at all, and ideas with stupidity off the scale. Extra costs are rough estimates and are not in the bill of materials.</p>
    <div class="cards">
      <div class="card"><div class="k">In the plan</div><div class="v">${count('core')}</div><div class="s">In build order, each linked to its page</div></div>
      <div class="card"><div class="k">Side quests</div><div class="v">${count('side')}</div><div class="s">In the plan, on the Side quests page</div></div>
      <div class="card"><div class="k">Extreme</div><div class="v">${count('extreme')}</div><div class="s">Serious, just far too much</div></div>
      <div class="card"><div class="k">Stupid</div><div class="v">${count('stupid')}</div><div class="s">No good reason at all</div></div>
      <div class="card"><div class="k" lang="el">Για μαλάκες</div><div class="v">${count('malakes')}</div><div class="s">Stupidity off the scale. Start with: ${esc(top.title)}</div></div>
      <div class="card"><div class="k">Every extra idea</div><div class="v">${eur(once)}</div><div class="s">Once, plus ${eur(year)} a year and a plumber’s quote</div></div>
    </div>
    <div class="ptools">
      <div id="proj-filter" class="pchips" role="group" aria-label="Show">
        <button type="button" data-f="all">All</button>
        <button type="button" data-f="core">In the plan</button>
        <button type="button" data-f="side">Side quests</button>
        <button type="button" data-f="extreme">Extreme</button>
        <button type="button" data-f="stupid">Stupid</button>
        <button type="button" data-f="malakes">Για μαλάκες</button>
      </div>
      <label class="psort">Sort <select id="proj-sort">
        <option value="order">Build order</option>
        <option value="stupid">Most stupid first</option>
        <option value="effort">Least effort first</option>
        <option value="cost">Cheapest first</option>
      </select></label>
    </div>
    <div id="proj-grid" class="pgrid"></div>`;
  document.getElementById('proj-sort').value = projSort;
  document.getElementById('proj-filter').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    projFilter = b.dataset.f;
    renderProjects();
  });
  document.getElementById('proj-sort').addEventListener('change', e => { projSort = e.target.value; renderProjects(); });
  renderProjects();
}

VIEW_INITS.push(initProjects);
