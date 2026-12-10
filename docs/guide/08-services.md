# 8. Services

*Build order steps 9 to 14. Plan: [Specs: Apps](../plan/specs.md#apps), [Projects](../plan/projects.md).*

Every app in the [plan's app tables](../plan/specs.md#apps) has a **When**: *Start* for the first build, *Next* once the platform is stable, *Later* when you want it. Roll them out in that order, test cluster first.

## The pattern for every app

Each app is one folder in the config repo and one Argo CD Application. Before you call it done, it has all of these:

| Piece | How |
| --- | --- |
| Namespace and network policy | Default deny; allow the Gateway, its database and what it really calls |
| Database | Its own CloudNativePG cluster (or database), TLS on, backups to RGW |
| Storage | `k8s-rbd` for single-writer data, CephFS for shared data, an RGW bucket (ObjectBucketClaim) for S3 |
| Secrets | In OpenBao, pulled by External Secrets. Nothing secret in Git |
| Sign-in | An Authentik provider and application, access by AD group |
| Name and certificate | An HTTPRoute on the `*.int.example.gr` Gateway. Published apps also get a public name and a route through Hetzner |
| Backups | Velero schedule; for databases, CloudNativePG's own backups too |
| Monitoring | ServiceMonitor or blackbox probe, an Uptime Kuma check, a Homepage tile |
| Images | From Harbor's proxy cache, allowed by Kyverno |
| Plugins and extensions | Pinned in Git, scanned in CI and baked into the image; in-app installs off, read-only filesystem where the app allows it |
| Untrusted code | Apps that run other people's code (ComfyUI nodes, Open WebUI tools, agents) run under gVisor with no internet egress |
| Published apps | Added to the WAF on the home HAProxies, with any Core Rule Set exclusions they need ([chapter 7](07-ingress-and-remote-sites.md)) |

## Wave 1: the platform's own users (Start)

1. **Vaultwarden** first, then import the KeePassXC database. Keep the KeePassXC file as the break-glass copy.
2. **Gitea** with Actions runners. Move the config repo from the R330 into Gitea, point Argo CD at it, and add **Renovate**.
3. **Homepage** and **Uptime Kuma** (or Gatus).
4. **SearXNG**.

## Wave 2: family cloud (step 9)

- **OpenCloud** (or Nextcloud), **Immich** (machine learning on the media node), **Vaultwarden** already done, **Paperless-ngx** and **Collabora** next.
- Every family member signs in with their AD account. Install the phone apps and turn on photo backup.

## Wave 3: chat, mail and social (step 10)

- **Matrix:** Element Server Suite Community from its Helm chart (Synapse, Matrix Authentication Service, Element Web, Element Admin and Element Call). MAS uses Authentik upstream. ESS Community is licensed for non-commercial use and about 100 users, which fits a family.
- **Federation** through a `.well-known` delegation on port 443, so it goes through Hetzner like everything else.
- **Bridges** next: mautrix-whatsapp, -telegram, -meta (Messenger and Instagram direct messages only), -signal, and mmrelay to the Meshtastic mesh. The WhatsApp and Signal bridges log in as linked devices; your phone keeps the account. **Viber has no bridge.**
- **Mail:** Stalwart at home, mail ports through the Hetzner HAProxy with the PROXY protocol, and outbound mail through Stalwart in relay mode on hz3 with a matching reverse DNS name. Publish MX, SPF, DKIM, DMARC and MTA-STS records. Test port 25 out from Hetzner before you rely on it.
- **Social** (Later): GoToSocial, Bluesky PDS, Pixelfed, PeerTube.

## Wave 4: smart home (step 11)

- **Home Assistant OS** as a Proxmox VM with HA, on VLAN 72 for devices and reachable from family (70). Mosquitto, Zigbee2MQTT and ESPHome as add-ons, with a PoE Zigbee coordinator on the IoT VLAN.
- **Frigate** on the NVR host, VLAN 60 only. 64 cameras: detect on the 640 × 360 substreams at 5 frames a second (up to 320 a second) with two dual Edge TPU Corals, decode them on the Arc A380, and record the main streams as they come. RAID-Z2 over 8 × 20 TB keeps about five weeks.
- **Wi-Fi controller** as a Proxmox VM on VLAN 79.
- Prefer devices that work locally (Zigbee, Matter, ESPHome). Cloud-only devices go on the family network, not IoT.

## Wave 5: media and bulk storage (step 12)

### The pool

The bulk head runs Proxmox Backup Server and ZFS. 72 × 20 TB in **seven RAIDZ2 groups of ten plus two hot spares**, about 1.12 PB usable. Use `/dev/disk/by-id` names, and make sure the JBOD spins drives up in stages.

```
ls /dev/disk/by-id/ | grep -v part | grep wwn- > disks.txt   # check: 72 lines
args=""
for g in 0 1 2 3 4 5 6; do
  args="$args raidz2 $(sed -n "$((g*10+1)),$((g*10+10))p" disks.txt | sed 's|^|/dev/disk/by-id/|' | tr '\n' ' ')"
done
zpool create -o ashift=12 -O compression=lz4 -O atime=off bulk $args \
  spare $(sed -n 71,72p disks.txt | sed 's|^|/dev/disk/by-id/|' | tr '\n' ' ')

zfs create -o recordsize=1M bulk/media
zfs create -o recordsize=1M -o quota=20T bulk/lancache
zfs create bulk/pbs
```

- `bulk/pbs` becomes the PBS datastore. Only it is copied off-site.
- Export `bulk/media` and `bulk/lancache` over NFS to VLAN 22 only. This is one of the two unencrypted links in the plan, which is why VLAN 22 is never routed.
- Schedule a monthly scrub and alert on any error.

### The apps

Jellyfin on the media node with NVENC, the *arr apps, Jellyseerr and the download clients behind a VPN. Tdarr next, Audiobookshelf and Navidrome later.

## Wave 6: game download cache (step 13)

1. **LANCache monolithic** as a Deployment with a LoadBalancer address on VLAN 10 (ports 80 and 443), its cache on `bulk/lancache` over NFS, `CACHE_DISK_SIZE` just under the 20 TB quota.
2. **DNS:** generate Unbound files with the uklans `cache-domains` scripts, pointing every game CDN at the cache address, and drop them into `/usr/local/etc/unbound.opnsense.d/` on both OPNsense nodes.
3. **Firewall:** allow family (VLAN 70) to reach the cache address.
4. **SteamPrefill** as a nightly CronJob, so updates are cached before anyone plays.
5. Later: **Agones** for game servers (Minecraft, Valheim) that friends reach over NetBird.

It caches HTTP downloads only. HTTPS downloads pass through uncached.

## Wave 7: developer platform (step 14)

Gitea is already running. Add Jenkins, SonarQube and Dependency-Track as you need them, and **Coder** workspaces on the big-RAM workers. Build multi-arch images (amd64, arm64, riscv64) in CI and push them to Harbor.

- **vcluster** on the test cluster: a throwaway virtual cluster per developer or pull request, cluster-admin inside and nothing outside.
- **Argo CD PR previews** (the pull request generator) and **Argo Rollouts**, so production deploys as a canary and rolls back on bad metrics.
- Later: **Backstage** as the portal over all of it, **GlitchTip** for errors, RAM build caches (bazel-remote, sccache, Attic) next to the runners, and a data playground (Redpanda, NATS, Temporal, ClickHouse, Memgraph).

## Wave 8: security and supply chain

1. **Package proxies.** Nexus OSS (or Verdaccio and devpi) for npm, PyPI, Go, Maven and apt. Point every runner and dev pod at it and block their direct internet access, so every package is cached, scanned and blockable.
2. **Extension images.** One repo per app with plugins (ComfyUI, Open WebUI, Grafana): the approved list pinned to versions or commits, a Gitea Actions job that scans it (Semgrep, Bandit, GuardDog, Trivy; ModelScan for model files) and builds the image into Harbor.
3. **Skill and plugin gate** for AI clients ([chapter 12](12-local-ai.md)).
4. Later: **DefectDojo** collects findings from Trivy, SonarQube, Dependency-Track, the scanners and the AI red-team jobs; **Chaos Mesh** on the test cluster breaks things on purpose.

## Wave 9: offline and archives (Later)

**Kiwix** with Wikipedia, Stack Overflow and manuals, an **OpenStreetMap tile server** for Greece, **ArchiveBox** for bookmarks and **Tube Archivist** for YouTube channels. ZIM files, archives and videos live on the bulk pool over NFS.

## Check it works

- Every app in the Start column opens with your AD account and a valid certificate.
- Delete a test app's namespace, then restore it with Velero and its database with CloudNativePG.
- Download a Steam game on one PC, then on a second: the second runs at LAN speed.
- A message from WhatsApp appears in Element, and a reply goes back.
- A CI job that runs `pip install` straight from PyPI fails; through the package proxy it works.

Next: [9. Backups](09-backups.md)
