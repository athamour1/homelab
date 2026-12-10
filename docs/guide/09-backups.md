# 9. Backups

*Plan: [Remote sites](../plan/remote-sites.md), [Specs](../plan/specs.md), [Encryption](../plan/encryption.md).*

Ceph keeps three copies, but three copies of a deleted file is still a deleted file. Backups go to **Proxmox Backup Server** at home first, then off-site to the parents' and the friend's houses. Ceph never replicates off-site: it can only mirror to another Ceph cluster, and Ceph never spans sites.

## What goes where

| What | Tool | First copy | Off-site |
| --- | --- | --- | --- |
| Proxmox VMs (both clusters), DCs, Home Assistant, the SIEM manager | PBS | `bulk/pbs` on the bulk head | Parents' PBS pulls daily, friend's PBS pulls from the parents' |
| The R330's VMs | PBS | Same | Same |
| Kubernetes objects and volumes | Velero with Kopia | An RGW bucket | Nightly copy of the bucket to the parents' NAS |
| PostgreSQL (every CloudNativePG cluster) | CloudNativePG backups and WAL archiving | An RGW bucket | With the bucket copy |
| Samba AD | `samba-tool domain backup` | PBS, nightly | With PBS |
| Talos and talhelper config, Argo CD apps, Ansible | Git | Gitea | GitHub private mirror |
| Switch and OPNsense configs | Semaphore job, OPNsense's own config history | Gitea | GitHub private mirror |
| PBS datastore, again | PBS tape backup to the LTO-9 autoloader | Weekly media set in the loader | Monthly set to the parents' safe, offline |
| Immich photos, Paperless documents, Vaultwarden export | Yearly burn to M-DISC BDXL (100 GB, write-once), encrypted with `age` | One disc set at home | Second set at the friend's house |
| Media library | None by design | ZFS RAIDZ2 | None: the parents' NAS cannot hold a petabyte. Re-rip or re-download |

## Rules

- **Encrypt on the client.** Proxmox encrypts backups with a key before they leave the node, so the remote PBS boxes only hold ciphertext. The key lives in OpenBao and **on paper in the safe**. Without it, every backup is useless.
- **Pull, don't push.** Remote PBS boxes pull from home with a sync user that can only read. A compromised home cannot delete the off-site copies.
- **Prune and verify.** Keep about 7 daily, 4 weekly and 6 monthly. Run PBS verify jobs weekly and garbage collection after prune.
- **Tape is the offline copy.** In PBS, add the autoloader as a tape changer, make a media pool with weekly and monthly sets, and a tape backup job for the datastore. Tapes are written with the same client-side encryption, so the key on paper restores them too. Swap the monthly set out by hand and keep two sets at the parents'.
- **M-DISC once a year.** After New Year, burn the past year's photos and documents plus a fresh Vaultwarden export, encrypted with `age`, to M-DISC from the desk workstation. Burn two sets, check each disc with a read-back, label them by year and keep one set at the friend's house. The `age` key goes on the same paper as the PBS key.
- **Until the bulk storage exists** (step 12), back up to a temporary PBS VM on the R330 with a USB disk, and move the datastore later.

## Test restores

A backup you have not restored is a hope. Put these on the calendar:

| How often | Test |
| --- | --- |
| Monthly | Restore one VM from the home PBS to the test cluster and boot it |
| Monthly | Restore one Kubernetes app (namespace and volume) with Velero on the test cluster |
| Quarterly | Restore a VM from the **friend's** PBS, the far end of the chain |
| Quarterly | Restore a VM from a **tape** taken back from the parents' safe |
| Yearly | Restore a CloudNativePG database to a point in time |
| Yearly | Rebuild a DC from the domain backup in an isolated VLAN |
| Yearly | Read back an old M-DISC set and open a few photos with the paper key |

Next: [10. Security monitoring](10-siem.md)
