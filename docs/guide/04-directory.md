# 4. Directory and sign-in

*Build order step 4. Plan: [Specs: Directory and sign-in](../plan/specs.md#directory-and-sign-in), [Encryption](../plan/encryption.md).*

One account per person, everywhere. **Samba Active Directory** is the directory: it is the only open-source way to give Windows real domain logins, and it speaks LDAP and Kerberos to everything else. **Authentik** reads the same accounts for web sign-in, so a password change anywhere is a password change everywhere.

## Why the directory is not in Kubernetes

Everything that only *reads* the directory (Authentik, FreeRADIUS) runs in Kubernetes. The domain controllers themselves do not: if the cluster is down, you still need to log in to Proxmox, the switches and the iDRACs to fix it. So:

| DC | Runs on | Address |
| --- | --- | --- |
| dc1 | Proxmox VM on the production cluster | 10.10.10.31 |
| dc2 | Proxmox VM on a different node (HA keep-apart rule) | 10.10.10.32 |
| dc3 | VM on the R330 bench, outside both clusters | 10.10.10.33 |

## Part A: the domain controllers

### 1. The first DC

Debian 13 VM: 2 vCPU, 4 GB, 32 GB disk, VLAN 10. Debian's Samba packages support the AD DC role; Rocky's do not.

1. Set the name and a static address, and make sure the name resolves to it:

```
hostnamectl set-hostname dc1
echo "10.10.10.31 dc1.ad.example.gr dc1" >> /etc/hosts
```

2. **Time first.** Kerberos fails if clocks drift by more than five minutes. Install chrony, point dc1 at the GNSS stratum 1 clock (or the OPNsense pair until it exists), and let Samba sign time for Windows clients. In `/etc/chrony/chrony.conf`:

```
server ntp1.int.example.gr iburst prefer   # the GNSS stratum 1 clock; use OPNsense until it exists
allow 10.0.0.0/8
ntpsigndsocket /var/lib/samba/ntp_signd
```

3. Install Samba and provision the domain:

```
apt install samba-ad-dc krb5-user winbind smbclient ldb-tools
rm -f /etc/samba/smb.conf
samba-tool domain provision \
  --realm=AD.EXAMPLE.GR --domain=HOME \
  --server-role=dc --dns-backend=SAMBA_INTERNAL --use-rfc2307
cp /var/lib/samba/private/krb5.conf /etc/krb5.conf
systemctl disable --now smbd nmbd winbind
systemctl unmask samba-ad-dc
systemctl enable --now samba-ad-dc
```

4. In `/etc/samba/smb.conf`, under `[global]`, send other DNS queries to OPNsense: `dns forwarder = 10.10.10.1`. Point dc1's own resolver at itself.

5. Test:

```
host -t SRV _ldap._tcp.ad.example.gr
host -t SRV _kerberos._udp.ad.example.gr
kinit administrator && klist
```

### 2. dc2 and dc3

Same VM build, then join instead of provisioning:

```
samba-tool domain join ad.example.gr DC -U administrator \
  --dns-backend=SAMBA_INTERNAL --option='idmap_ldb:use rfc2307 = yes'
```

- **SYSVOL does not replicate in Samba.** Make Group Policy changes only on dc1 (it holds the PDC emulator role) and copy SYSVOL to dc2 and dc3 with a one-way rsync job every few minutes. Copy dc1's `idmap.ldb` to the others once, as the Samba wiki describes, so file ownership matches.
- Check replication with `samba-tool drs showrepl` on each DC.

### 3. DNS for the house

In OPNsense Unbound, add a **domain override** for `ad.example.gr` pointing at all three DCs. Every computer keeps using OPNsense for DNS, and AD names and SRV records still resolve.

### 4. LDAPS certificates

The R330 cert bench gets each DC a Let's Encrypt certificate for its own name and `ad.example.gr` ([chapter 6](06-encryption.md)), and Semaphore installs it. In `smb.conf`:

```
tls enabled  = yes
tls keyfile  = /var/lib/samba/private/tls/key.pem
tls certfile = /var/lib/samba/private/tls/cert.pem
tls cafile   = /var/lib/samba/private/tls/chain.pem
```

Check with `openssl s_client -connect dc1.ad.example.gr:636 -servername dc1.ad.example.gr`: no warnings.

### 5. Structure

```
samba-tool ou create "OU=People,DC=ad,DC=example,DC=gr"
samba-tool ou create "OU=Service,DC=ad,DC=example,DC=gr"
samba-tool ou create "OU=Computers-Home,DC=ad,DC=example,DC=gr"
for g in infra-admins linux-admins linux-users pve-admins family guests-vpn; do samba-tool group add $g; done
samba-tool user create anna --userou="OU=People" --given-name=Anna --mail-address=anna@example.gr
```

Service accounts (`svc-authentik`, `svc-proxmox`, `svc-opnsense`, `svc-radius`) live in `OU=Service`, with long random passwords that never expire. Give `svc-authentik` the right to reset passwords on `OU=People` so password writeback works.

### 6. Backups

- PBS backs up the DC VMs nightly. **Never restore an old DC snapshot into a running domain**: it causes USN rollback. To recover, remove the dead DC (`samba-tool domain demote --remove-other-dead-server=dc2`) and join a fresh one.
- Keep a domain backup too, for the day all three are gone:

```
samba-tool domain backup online --server=dc1.ad.example.gr \
  --targetdir=/var/backups/samba -U administrator
```

## Part B: what signs in where

### Authentik (web apps)

1. **Directory › Federation and social login › Create › LDAP source**: server `ldaps://dc1.ad.example.gr` (add dc2), bind as `svc-authentik`, base DN `DC=ad,DC=example,DC=gr`, the Active Directory property mappings, sync users and groups.
2. Turn on **password writeback**, so a password changed in Authentik lands in AD. AD only accepts password changes over LDAPS.
3. For each web app, an OIDC (or SAML) provider and an application, with access bound to an AD group. Grafana, Argo CD, Gitea, Harbor, Immich, OpenCloud, Paperless, Vaultwarden, Open WebUI, NetBox, Coder and Matrix (through MAS) all sign in this way.

### Proxmox VE, PBS and PDM

```
pveum realm add ad --type ad --domain ad.example.gr \
  --server1 dc1.ad.example.gr --server2 dc2.ad.example.gr --mode ldaps --verify 1 \
  --bind-dn "CN=svc-proxmox,OU=Service,DC=ad,DC=example,DC=gr" --password 'from-vaultwarden' \
  --sync-defaults-options "scope=both,enable-new=1"
pveum realm sync ad
pveum acl modify / --groups pve-admins-ad --roles Administrator
```

Synced groups get the realm as a suffix (`pve-admins-ad`). Add TOTP for admins. PBS and PDM have the same Active Directory realm type in their web UI.

### OPNsense

**System › Access › Servers › Add**: type LDAP, SSL/TLS on port 636 to the DCs, bind as `svc-opnsense`, synchronise groups, create users automatically. Then pick the server under **System › Settings › Administration** and give the `infra-admins` group admin rights. Keep the local `root` as break-glass.

### iDRACs

**iDRAC Settings › Users › Directory Services › Microsoft Active Directory**, standard schema, with `infra-admins` as the Administrator role group. Needs iDRAC Enterprise, which the plan buys. OME can push the same settings to every iDRAC.

### Switches and lab routers

FreeRADIUS runs in Kubernetes and checks passwords against AD over LDAPS. Point switch A and B, the management switches, the Catalyst and the Cisco lab routers at it for admin logins, with a local fallback account.

### Linux servers and PCs

```
# Debian and Ubuntu
apt install realmd sssd sssd-tools adcli krb5-user
# Rocky
dnf install realmd sssd adcli oddjob oddjob-mkhomedir

realm join -U administrator ad.example.gr
realm permit -g linux-users linux-admins
echo '%linux-admins ALL=(ALL:ALL) ALL' > /etc/sudoers.d/ad-admins
```

- In `/etc/sssd/sssd.conf` set `use_fully_qualified_names = False` and `fallback_homedir = /home/%u`.
- Create home folders at first login: `pam-auth-update --enable mkhomedir` (Debian/Ubuntu) or `authselect select sssd with-mkhomedir --force && systemctl enable --now oddjobd` (Rocky).
- SSSD caches logins, so a laptop works away from home.
- Servers keep SSH keys as a second way in.

### Windows PCs

- **Windows Pro, Enterprise or Education only.** Home cannot join a domain.
- With DNS from OPNsense, join from **Settings › System › About › Domain or workgroup**, or:

```
Add-Computer -DomainName ad.example.gr -Restart
```

- Move the computer to `OU=Computers-Home` and manage it with Group Policy from the RSAT tools on one Windows PC.
- Keep one local admin account, with a password from Vaultwarden.

### The Mac

- **XCreds** (open source, from Twocanoes) replaces the login window: you sign in through Authentik with your AD password, and it creates the local account and keeps its password in step. Check Twocanoes' current licence terms for home use.
- Create an OIDC provider in Authentik for XCreds and deploy its settings as a configuration profile.
- Apple's own Active Directory binding still works, but Apple is phasing it out, so do not build on it.

### Kubernetes API

`kubectl` signs in with OIDC through Authentik (kubelogin), and AD groups map to RBAC roles. Talos keeps its own certificate-based API, by design. Set this up in [chapter 5](05-kubernetes.md).

### Later: family Wi-Fi

WPA3-Enterprise through FreeRADIUS gives each person their own Wi-Fi login instead of one shared password.

## Break-glass

Every server, switch, iDRAC, firewall and computer keeps **one local admin account**. Long random passwords, in Vaultwarden and on paper in the safe. Test one of them every few months.

## Check it works

- Log in to a Linux server, Proxmox, OPNsense and an iDRAC with the same AD account.
- Change the password in Authentik; the new one works on a Windows PC and Proxmox.
- Shut down dc1: logins still work through dc2 and dc3.
- `chronyc tracking` on every DC shows less than a second of offset.

Next: [5. Kubernetes](05-kubernetes.md)
