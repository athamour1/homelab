# 6. Encryption everywhere

*Build order step 7. Plan: [Encryption](../plan/encryption.md).*

Two rules:

1. **No self-signed certificate in a browser.** Every name you open shows a publicly trusted Let's Encrypt certificate for its `int.example.gr` name.
2. **Every link that carries data is encrypted**, with two named exceptions: NFS media on VLAN 22 (until Talos can do NFS over TLS) and the retro lab.

Let's Encrypt never connects to the house. Everything uses **DNS-01** through **acme-dns**, so public DNS holds one CNAME per name and no internal addresses.

## 1. acme-dns on Hetzner box 3

acme-dns runs as a container on the NetBird box at Hetzner (the box itself is set up in [chapter 7](07-ingress-and-remote-sites.md)).

1. Delegate a subzone to it at your DNS provider:

```
acme.example.gr.       NS   ns-acme.example.gr.
ns-acme.example.gr.    A    <public address of Hetzner box 3>
```

2. Run acme-dns with `domain = "acme.example.gr"`, its API on HTTPS, and registration allowed only from your home and the Hetzner boxes.
3. Register **one account per name** that needs a certificate. Each registration returns a username, password and subdomain:

```
curl -s -X POST https://acme.example.gr/register
```

4. At your public DNS provider, add the CNAME once per name:

```
_acme-challenge.pve1.int.example.gr.  CNAME  <subdomain>.acme.example.gr.
```

A Proxmox node or the OPNsense pair can then change only its own TXT record, never your zone. Store the account details in OpenBao (Vaultwarden until it exists).

> **Names become public.** Every certificate goes into the Certificate Transparency logs, so host names (not addresses) are visible. Infrastructure uses one certificate per host; apps share the Gateway's wildcard `*.int.example.gr`, so app names stay private.

## 2. Who renews what

| Where | Client | How |
| --- | --- | --- |
| Kubernetes Gateway and apps | cert-manager | ACME issuer with the acme-dns solver (below) |
| Proxmox nodes, test nodes | Built-in ACME | `acmedns` DNS plugin, one certificate per node |
| PBS and PDM | Built-in ACME | Same plugin |
| OPNsense | os-acme-client plugin | Both nodes and the CARP name |
| Ceph dashboard and RGW, iDRACs, Samba DCs, Security Onion | The R330 cert bench | lego in a Semaphore job, then the deploy step for each device |
| UPS cards, PDUs, NVR, inverter, switch UIs | Caddy on the R330 tools VM | Caddy holds the certificate and forwards to the device |
| Home HAProxy (WAF) | cert-manager, pushed through the HAProxy Data Plane API | The public web names, so HAProxy can end TLS for the WAF ([chapter 7](07-ingress-and-remote-sites.md)). Or HAProxy's own ACME client in 3.2 and later |

### Proxmox, PBS and PDM

```
cat > /root/acmedns.conf <<'EOF'
ACMEDNS_BASE_URL=https://acme.example.gr
ACMEDNS_USERNAME=<username>
ACMEDNS_PASSWORD=<password>
ACMEDNS_SUBDOMAIN=<subdomain>
EOF
pvenode acme account register default you@example.gr
pvenode acme plugin add dns acmedns --api acmedns --data /root/acmedns.conf
pvenode config set --acmedomain0 pve1.int.example.gr,plugin=acmedns
pvenode acme cert order
rm /root/acmedns.conf
```

Repeat per node with its own acme-dns account. Proxmox renews by itself and keeps its own cluster CA for node-to-node calls.

### cert-manager

```yaml
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata: { name: letsencrypt }
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: you@example.gr
    privateKeySecretRef: { name: letsencrypt-account }
    solvers:
      - dns01:
          acmeDNS:
            host: https://acme.example.gr
            accountSecretRef: { name: acme-dns, key: acmedns.json }
```

`acmedns.json` maps each domain to its acme-dns account. The Gateway gets one `Certificate` for `*.int.example.gr`; services published through Hetzner get their public names. trust-manager puts the OpenBao CA into pods that need it for internal mTLS (Let's Encrypt certificates no longer carry client authentication).

### The R330 cert bench

A Semaphore job per device kind: lego gets the certificate through acme-dns, then:

- **Ceph:** `ceph dashboard set-ssl-certificate -i cert.pem` and `ceph dashboard set-ssl-certificate-key -i key.pem`, then restart the dashboard module; RGW gets its certificate through its service spec.
- **iDRACs:** RSA 2048 keys, `racadm sslkeyupload` and `racadm sslcertupload`, then the iDRAC restarts its web server. Update iDRAC firmware first; older firmware is fussy about chains.
- **Samba DCs:** copy to `/var/lib/samba/private/tls/` and restart Samba.
- **Security Onion:** its web UI gets its `int` name. Agents keep Security Onion's own CA.

Run the jobs weekly; they renew only what is close to expiry. Certificate lifetimes shrink to 64 days in February 2027 and 45 days in February 2028, so nothing may depend on a human.

## 3. Encrypt every link

| Link | Turn on |
| --- | --- |
| Pods and nodes | Cilium WireGuard (`encryption.type=wireguard`, and `encryption.nodeEncryption=true`) in both Talos clusters |
| Ceph | msgr2 secure mode: `ceph config set global ms_cluster_mode secure`, then `ms_service_mode` and `ms_client_mode`. ceph-csi and CephFS mounts use `ms_mode=secure` |
| Home HAProxy to the Gateway | After the WAF reads a published request, a new TLS connection to the Gateway with `ssl verify required` |
| Apps to RGW | `https://s3.int.example.gr` with a real certificate |
| Apps to PostgreSQL | CloudNativePG's TLS, `sslmode=verify-full` |
| Proxmox to PBS and off-site | Client-side backup encryption with a key kept in OpenBao and on paper |
| Switches | SSH and SNMPv3 with privacy; HTTP, Telnet and SNMP v2c off |
| iDRACs | HTTPS and Redfish only; IPMI over LAN off |
| Logs to the SIEM | Elastic Agent over TLS; syslog over TLS on 6514 where devices support it |

Already encrypted by default: corosync (knet with AES-256), Proxmox migration (`type=secure`), the Kubernetes and Talos APIs, the WireGuard tunnels and NetBird.

> **Ceph secure mode costs CPU.** The Ceph hosts have E5-2620 v4 CPUs with AES-NI. Run `rados bench` before and after turning it on. If they fall short, faster CPUs are a cheap swap on the R730xd.

## 4. Watch the expiry

The Prometheus blackbox exporter probes every HTTPS name daily. ntfy alerts when a certificate has less than 14 days left or its chain is wrong.

## Check it works

- Open every web UI in the plan from a family laptop: no warning anywhere.
- `ceph config get mon ms_cluster_mode` says `secure`, and `rados bench` is still fast enough.
- `cilium encrypt status` shows WireGuard on every node.
- A PBS backup restored at the parents' house without the key fails; with the key it works.

Next: [7. Ingress at Hetzner and the remote sites](07-ingress-and-remote-sites.md)
