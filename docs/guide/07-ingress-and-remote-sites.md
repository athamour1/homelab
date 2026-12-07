# 7. Ingress at Hetzner and the remote sites

*Build order steps 8 and 17. Plan: [Remote sites](../plan/remote-sites.md), [Logical network](../plan/logical-network.md), [Specs: Publishing chat and mail from home](../plan/specs.md#publishing-chat-and-mail-from-home).*

The house never opens a port. Everyday traffic goes straight out through the OTE lines. **Only published services come in**, through two Hetzner servers and one WireGuard tunnel per OTE line. TLS ends at home, so certificates and keys never leave the house.

## Part A: Hetzner

### What to order

| Box | Role |
| --- | --- |
| hz1, hz2 (AX42, 10G uplink) | Public HAProxy pair with a keepalived VIP; each ends one WireGuard tunnel from home |
| hz3 (AX42, 10G uplink) | NetBird server, acme-dns, the outbound mail relay |
| vSwitch | One private VLAN joining all three, plus a public /29 for the HAProxy VIP. MTU 1400 |

Confirm in Robot that the AX42 can take the 10G add-on before ordering. **Traffic is metered** on 10G servers: 20 TB out per month included, then about €1 per TB.

### Every box

- Debian 13, SSH keys only, unattended security upgrades, chrony.
- **nftables with default drop.** There is no Robot firewall with the 10G uplink, so the host firewall is all you have. Allow SSH only from your two OTE addresses and NetBird.
- vSwitch VLAN interface with MTU 1400 and a private address (`10.250.0.1`, `.2`, `.3`).

### The VIP

keepalived with VRRP over the vSwitch moves an address from the public /29 between hz1 and hz2 in seconds. Everything public points at that address.

### WireGuard to home

| Tunnel | Hetzner end | Home end | Rides |
| --- | --- | --- | --- |
| wg1 | hz1, `10.254.1.2/30` | OPNsense, `10.254.1.1/30` | OTE line 1 |
| wg2 | hz2, `10.254.2.2/30` | OPNsense, `10.254.2.1/30` | OTE line 2 |

On OPNsense:

1. One WireGuard instance per tunnel, with **Depend on (CARP)** set to the WAN CARP address of its line, so only the master runs it. Test a failover: some versions start tunnels on the backup after a config sync.
2. A **static route** to each Hetzner server's public address through its own line's gateway, so each tunnel always rides its own line.
3. Firewall rules on the tunnel interfaces: allow only the home HAProxy ports from the tunnel networks.

### Two paths home

Home HAProxy listens on two addresses: `10.10.10.40` (reached through wg1) and `10.10.10.44` (through wg2).

- hz1 routes `.40` into wg1 and `.44` to hz2 over the vSwitch; hz2 does the opposite.
- Each box masquerades traffic it forwards into its own tunnel (`oifname "wg2" masquerade` on hz2), so replies always come back through the tunnel they went in on.

Then each Hetzner HAProxy spreads connections over both paths:

```
frontend public_tls
    bind <VIP>:443
    mode tcp
    tcp-request inspect-delay 5s
    tcp-request content accept if { req_ssl_hello_type 1 }
    default_backend home_tls

backend home_tls
    mode tcp
    balance leastconn
    server line1 10.10.10.40:443 send-proxy-v2 check
    server line2 10.10.10.44:443 send-proxy-v2 check
```

Home HAProxy binds with `accept-proxy`, so it sees the real visitor address, and passes TLS to the Kubernetes Gateway (published web names go through the WAF first, below). If a line or a Hetzner box fails, the health checks drop that path and the other carries everything. One connection always uses one line.

Mail and Matrix calls need more than port 443: mail ports through HAProxy with the PROXY protocol, and LiveKit's UDP range through nftables. The plan's [publishing section](../plan/specs.md#publishing-chat-and-mail-from-home) lists them.

### Protection at the edge: all four HAProxies

The Hetzner pair only sees encrypted bytes, so it cannot run a WAF. It filters by address and connection instead:

- **CrowdSec** on hz1 and hz2 with the **nftables firewall bouncer**. It drops addresses on the community blocklist and every address your own WAF or SIEM bans, before HAProxy sees them. Run one CrowdSec engine per box, and share decisions through a CrowdSec LAPI at home so all four boxes block the same addresses.
- **Stick tables** limit connections per address:

```
frontend public_tls
    stick-table type ip size 1m expire 10m store conn_cur,conn_rate(10s)
    tcp-request connection track-sc0 src
    tcp-request connection reject if { sc0_conn_cur gt 50 } || { sc0_conn_rate gt 100 }
    timeout client 30s
```

Tune the numbers from real traffic: Matrix clients and Immich uploads keep many connections open.

### The WAF on the home pair

Home HAProxy is where TLS can end without keys leaving the house, so the WAF lives there:

1. **Certificates.** The home HAProxies need the public web names. cert-manager keeps issuing them; a small job pushes them to both hosts through the HAProxy Data Plane API. HAProxy 3.2 and later can fetch them itself with its built-in ACME client instead.
2. **Split the frontend.** Pick by SNI name: published web names go to an `mode http` frontend that ends TLS; everything else (internal names, mail, anything not HTTP) stays in TCP passthrough to the Gateway as before.
3. **CrowdSec AppSec.** Install CrowdSec on both home HAProxies with the AppSec component (the OWASP Core Rule Set plus CrowdSec's virtual patches for new CVEs) and the **CrowdSec HAProxy SPOA bouncer**. HAProxy asks the bouncer about every request through SPOE and blocks or lets it through.
4. **Re-encrypt.** The HTTP frontend sets `X-Forwarded-For` and opens a new TLS connection to the Gateway, verifying its certificate (`ssl verify required ca-file ...`).
5. **Detection mode first.** Log only for a few weeks. The Core Rule Set flags normal Matrix, Immich uploads, OpenCloud WebDAV and Collabora traffic; add per-app exclusions, then switch to blocking.
6. **Logs.** WAF events to Loki and the SIEM. A ban there reaches all four boxes through the shared decisions.

Check the current CrowdSec AppSec and SPOA bouncer docs for the exact config; they change often.

## Part B: NetBird and the remote sites

### NetBird server on hz3

- Self-host NetBird (management, signal, relay and dashboard) with Authentik as its identity provider. Authentik needs a public name for this, published through the HAProxy pair.
- Family and friends sign in with their AD account. ACL groups let them reach only the private HAProxy frontend.
- A **routing peer** on the Hetzner HAProxy pair forwards into the same path home.

### Parents and friend

| Site | Hardware | Role |
| --- | --- | --- |
| Parents | x86 mini router with 2 NICs, 4-bay NAS (4 × 8 TB) | NetBird routing peer; PBS pulling from home |
| Friend | Same | NetBird routing peer; PBS pulling from the parents |

Backups go **peer to peer** between the houses, inside Greece, and use the Hetzner relay only if a direct connection fails. Ceph never leaves home; the NAS boxes hold backups only.

### The PBS chain

On the parents' PBS:

```
proxmox-backup-manager remote create home \
  --host pbs.int.example.gr --auth-id sync@pbs --password '<from Vaultwarden>'
proxmox-backup-manager sync-job create pull-home \
  --store offsite --remote home --remote-store main --schedule daily
```

The friend's PBS does the same against the parents'. Backups are encrypted on the Proxmox side ([chapter 6](06-encryption.md)), so the remote boxes only ever hold ciphertext. Only the PBS dataset goes off-site; the parents' NAS cannot hold the media library.

## Check it works

- From a phone on mobile data, a published service opens with a valid certificate, and home HAProxy logs the phone's real address.
- Pull OTE line 1: the service keeps working through line 2. Power off hz1: the VIP moves to hz2.
- `nmap` from outside against your OTE addresses shows nothing open.
- A request with `?id=1' OR '1'='1` to a published app shows up as a WAF event (detection mode) or gets a 403 (blocking), and the address appears in `cscli decisions list` on all four HAProxies.
- Opening 200 connections at once from one address gets refused at Hetzner.
- A NetBird client at the parents' reaches only what its group allows.
- Restore one VM from the friend's PBS.

Next: [8. Services](08-services.md)
