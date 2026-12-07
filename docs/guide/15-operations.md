# 15. Operations

Runbooks for after the build. Keep them short, keep them current, and print the power and break-glass pages.

## Every change

1. Change the config in Git (Gitea), never on a live system.
2. Argo CD or Semaphore applies it to the **test cluster** first.
3. Watch it for a day. Then promote to production.
4. If you did anything by hand, write it into this guide.

## Upgrades, in this order

| Layer | How | Watch out |
| --- | --- | --- |
| Firmware | OME on the R330, one server at a time | iDRAC first, then BIOS, NICs and drives |
| OPNsense | Backup node first, fail over, then the other | Test the WireGuard tunnels after each node |
| Proxmox | One node at a time: migrate VMs off, upgrade, reboot | Read the release notes for Ceph client changes |
| Ceph | `ceph orch upgrade start --ceph-version <version>` | **Only after Proxmox ships a matching client.** Set nothing else while it runs |
| Talos | `talosctl upgrade` node by node, test cluster first | Use the saved Image Factory schematic, or extensions disappear |
| Kubernetes | `talosctl upgrade-k8s` | Check deprecated APIs first |
| Apps | Renovate opens pull requests; merge to test, then production | |
| KServe, llm-d, Kueue | Pinned versions, GPU test namespace first | Alpha and beta APIs: read the release notes for resource changes |
| CrowdSec rules | Hub updates on all four HAProxies | New WAF rules start in detection mode for a week |

## When something fails

| Failure | What happens by itself | What you do |
| --- | --- | --- |
| A Proxmox node | HA restarts control-plane VMs and DCs elsewhere; pods move after about 5 minutes | For a long outage, taint the node `node.kubernetes.io/out-of-service` so single-replica pods with RBD volumes move |
| A Ceph host | Ceph serves from the other copies and starts healing after `mon_osd_down_out_interval` | For planned work, `ceph osd set noout` first and unset after |
| A disk in Ceph | The OSD goes out and the data heals | `ceph orch osd rm <id> --replace`, swap the drive, cephadm recreates it |
| A disk in the bulk pool | A hot spare takes over | `zpool replace`, then return the spare |
| An OTE line | Gateway group moves traffic; Hetzner health checks drop that tunnel | Call OTE |
| The active OPNsense | CARP moves to the other node | Check the tunnels came up on the new master |
| A domain controller | The other two keep serving | Demote it and join a fresh DC; never restore an old DC snapshot |
| The grid | Battery, then generator; rack 2 sheds load | Watch the generator start; check fuel |
| Authentik | Web sign-in stops; AD logins on computers, Proxmox and OPNsense still work | Break-glass kubeconfig from Vaultwarden to fix it |

## Monthly checklist

- [ ] `ceph -s` is `HEALTH_OK` and data is under the 35 TB fill limit.
- [ ] ZFS scrub finished with no errors.
- [ ] PBS verify jobs green on all three sites.
- [ ] One test restore ([chapter 9](09-backups.md)).
- [ ] No certificate under 30 days.
- [ ] Renovate pull requests reviewed.
- [ ] Security Onion: no unreviewed high-severity alerts.
- [ ] WAF: blocked requests reviewed for false positives; CrowdSec decisions in step on all four HAProxies.
- [ ] Trivy Operator and Kyverno Policy Reporter: no new critical findings; DefectDojo triaged.
- [ ] Extension, skill and plugin repos: pending merge requests scanned and reviewed.
- [ ] Pull one PDU plug ([chapter 11](11-power.md)).

## Adding a person

1. `samba-tool user create` in `OU=People`, add to the right groups (`family`, `guests-vpn`).
2. Authentik syncs them; every app that checks those groups lets them in.
3. Matrix account through MAS, a Vaultwarden invite, NetBird if they are outside the house.
4. Their phone: Element X, Immich, OpenCloud, Vaultwarden, ntfy.

## Removing a person

Disable the AD account first (`samba-tool user disable`). Everything that checks AD or Authentik stops them at once. Then remove their devices from NetBird and revoke their LiteLLM key.
