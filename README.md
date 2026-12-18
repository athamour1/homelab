# Homelab datacenter plan

A full plan and build guide for a home datacenter: six racks, a 5-node Proxmox cluster on a separate 5-host Ceph cluster, Talos Kubernetes, a petabyte of bulk storage, two HGX B300 GPU servers, a retro telco lab, a blade chassis and a legacy and carrier lab, Hetzner ingress, two remote backup sites and a roof full of side quests.

| | AI setup on | AI setup off |
| --- | --- | --- |
| One-time cost (prices checked December 2026) | € 1,882,849 | € 745,509 |
| Recurring per month (estimate) | € 5,181 | € 2,014 |
| The building in the field and its rooms, one-time (separate list) | € 755,029 | € 738,879 |
| RAM, racks 1 and 2 | 11.2 TB | 5.2 TB |
| GPU memory | 4.66 TB | 48 GB |
| Ceph usable (3× replica) | ~51 TB | ~51 TB |
| Bulk HDD storage | 1.44 PB raw, ~1.12 PB usable | Same |

"AI setup" is the switch at the top of the interactive plan: it adds or removes the two GPU servers and everything that exists only for them.

## The racks

![The three racks drawn to scale with real front photos: rack 1 production, rack 2 GPU, storage and test, rack 3 retro lab](docs/img/racks-photos.jpg)

Rack 1 (production), rack 2 (GPU, storage, test) and rack 3 (retro lab), drawn to scale with real front photos. Racks 4 to 6 in the rack bay (blade chassis, telecom 2, legacy and SDN core) are on the same page. This is the **Photos** view of the Rack page in the [interactive plan](site/README.md); [Racks](docs/plan/rack.md) lists every device by position. Photo sources are in [`site/img/racks/CREDITS.md`](site/img/racks/CREDITS.md). The 3D view's models (the office, the building's furniture, speakers and consoles) and the music from its speakers are credited in [`site/models/CREDITS.txt`](site/models/CREDITS.txt); the PC case, the mouse, the music room's desk and its screens are licensed for non-commercial use only.

## What is in this repo

| Folder | What |
| --- | --- |
| [`docs/guide/`](docs/guide/README.md) | **The build guide**: how to build it, step by step, in order |
| [`docs/plan/`](docs/plan/README.md) | **The plan** as Markdown, one page per tab of the interactive plan, exported from `site/` |
| [`docs/img/`](docs/img) | The diagrams and rack elevations, exported from `site/` |
| [`site/`](site/README.md) | **The interactive plan**: the original page with editable bill of materials, draggable diagrams, calculators and the AI switch |
| [`tools/`](tools/export_plan.py) | `export_plan.py` regenerates `docs/plan/` and `docs/img/` from `site/`; `gate_config.py` writes the password gate for GitHub Pages |
| [`.github/workflows/`](.github/workflows/pages.yml) | Publishes `site/` on GitHub Pages behind a password |

## Rules the design follows

- Ceph never spans sites. All five Ceph hosts are in rack 1, so the CRUSH failure domain is *host*.
- ISP → OPNsense → HAProxy. Everyday traffic leaves straight through the two OTE lines and stays in Greece. Only published services come in, from Hetzner, through two WireGuard tunnels.
- Every Kubernetes change lands on the test cluster first.
- One account everywhere: Samba AD is the directory, Authentik does web sign-in.
- No self-signed certificate in a browser, and every link that carries data is encrypted, except NFS media for now and the retro lab.
- Every server has two power supplies on two feeds, two UPS and two phases.

## Build order

| Step | What | Guide |
| --- | --- | --- |
| 0 | Room, grid connection, names, addresses, secrets | [Before you start](docs/guide/00-before-you-start.md) |
| 1 | R330 control bench: PDM, Semaphore, OpenManage | [Control bench](docs/guide/01-control-bench.md) |
| 2 | OPNsense HA pair, switches, every VLAN | [Network](docs/guide/02-network.md) |
| 3 | Ceph (5 hosts) and Proxmox (5 nodes) | [Ceph and Proxmox](docs/guide/03-ceph-and-proxmox.md) |
| 4 | Samba AD, Authentik, logins on every server and PC | [Directory and sign-in](docs/guide/04-directory.md) |
| 5–6 | Production and test Talos clusters, the RISC-V and Arm k0s lab clusters | [Kubernetes](docs/guide/05-kubernetes.md) |
| 7 | Let's Encrypt everywhere, encryption on every link | [Encryption](docs/guide/06-encryption.md) |
| 8, 17 | Hetzner ingress, NetBird, the parents' and friend's sites | [Ingress and remote sites](docs/guide/07-ingress-and-remote-sites.md) |
| 9–14 | Family cloud, Matrix and mail, smart home, media and bulk storage, game cache, developer platform | [Services](docs/guide/08-services.md) |
| – | PBS, Velero, off-site copies, restore tests | [Backups](docs/guide/09-backups.md) |
| 15 | Security Onion | [Security monitoring](docs/guide/10-siem.md) |
| 16 | UPS on day one, then solar, battery and generator | [Power](docs/guide/11-power.md) |
| 18 | Two HGX B300 servers | [Local AI](docs/guide/12-local-ai.md) |
| 19–20 | Retro telco lab, Arm and RISC-V | [Retro lab](docs/guide/13-retro-lab.md) |
| – | Racks 4 to 6: blade chassis, telecom 2, legacy and SDN core | [Racks 4 to 6](docs/guide/16-racks-4-to-6.md) |
| – | Weather, seismograph, ham shack, observatory, drone | [Side quests](docs/guide/14-side-quests.md) |
| – | Upgrades, failures, checklists | [Operations](docs/guide/15-operations.md) |

## Open the interactive plan

```
cd site
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `site/index.html` straight from disk works too. Your edits to the bill of materials and diagram layouts are saved in your browser only.

## Publish it on GitHub Pages

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes `site/` on GitHub Pages on every push to `main`, or by hand from the Actions tab. The published copy asks for a password first. Set it up once:

1. **Settings → Pages → Build and deployment → Source:** GitHub Actions. On a private repository, Pages needs a paid GitHub plan (Pro, Team or Enterprise).
2. **Settings → Secrets and variables → Actions → New repository secret:** `SITE_PASSWORD`, the password to open the plan. The workflow stops rather than publish without it.

The workflow stores only a PBKDF2 hash of the password, in `gate-config.js` ([`tools/gate_config.py`](tools/gate_config.py)). The page checks what you type against it, and **Remember on this device** skips the question next time. To change the password, change the secret and run the workflow again.

The gate works in the browser only. It hides the page, but the files behind it stay public: anyone who knows an address such as `data.js` can still fetch it. Opening the plan locally, or anywhere else it is copied, needs no password.

## Keep the docs in step

`site/` is the source of truth for the plan. After changing it:

```
pip install playwright && playwright install chromium
python3 tools/export_plan.py
```

This rewrites `docs/plan/` and `docs/img/`. The guide in `docs/guide/` is written by hand.

## Open decisions

- **UPS layout:** two UPS, one per phase (the current plan), or one.
- **Switch redundancy:** switch A carries all storage; pairing A and B with VLT removes that single point of failure.
- **Cooling:** where the ducted units, grilles, racks and doors go in the glass-walled room ([Room page](docs/plan/server-room.md)), settled before the room is built.
- **GPU purchase:** about three quarters of the whole cost. Get quotes; you can start with one server.
- **Grid connection:** about 81 kW at full load with the AI setup, so ΔΕΔΔΗΕ No 5 (85 kVA) before the GPU servers, with little headroom. About 41 kW without it: No 4 (55 kVA).
- **Floor:** a structural engineer for rack 2.

Prices are estimates and have not been checked against live listings. Replace them with quotes before you buy.
