// Encryption page: publicly trusted certificates on every internal web UI, who issues and renews them,
// and how every link that carries data is encrypted, with the few exceptions.
const TLSD = {
  key: 'tls-v1', w: 1440, h: 700, label: 'Certificates: Let’s Encrypt through acme-dns, the clients that renew, and where the certificates end up',
  zones: [{ x: 10, y: 10, w: 1420, h: 140, label: 'Internet' }],
  nodes: [
    { id: 'le', x: 30, y: 45, w: 220, h: 80, title: 'Let’s Encrypt', sub: 'Public CA. Trusted by every browser and phone', color: 'wan' },
    { id: 'adns', x: 320, y: 45, w: 1100, h: 80, title: 'acme-dns · on the third Hetzner box', sub: 'Answers the DNS-01 checks for int.<your domain>. Each client has its own account and can change only its own TXT record', color: 'remote' },
    { id: 'own', x: 30, y: 230, w: 220, h: 110, title: 'Built-in private CAs', sub: 'Kubernetes, etcd, Talos API, CloudNativePG. Machine to machine only; never seen in a browser', color: 'ink' },
    { id: 'cm', x: 320, y: 230, w: 210, h: 110, title: 'cert-manager', sub: 'Both Talos clusters. Wildcard *.int for the Gateway, names for published services', color: 'compute' },
    { id: 'pve', x: 560, y: 230, w: 210, h: 110, title: 'Proxmox, PBS, PDM', sub: 'Built-in ACME client with the acme-dns plugin. One certificate per host', color: 'vsw' },
    { id: 'opn', x: 800, y: 230, w: 210, h: 110, title: 'OPNsense HA pair', sub: 'os-acme-client with acme-dns. Web UI certificate on both nodes', color: 'core' },
    { id: 'bench', x: 1040, y: 230, w: 210, h: 110, title: 'R330 cert bench', sub: 'lego in the Docker VM. Semaphore deploys each renewal', color: 'mgmt' },
    { id: 'bao', x: 30, y: 430, w: 220, h: 100, title: 'OpenBao internal CA', sub: 'Client certificates, which Let’s Encrypt no longer issues', color: 'siem' },
    { id: 'gw', x: 320, y: 430, w: 210, h: 100, title: 'Gateway and apps', sub: 'NGINX Gateway Fabric; apps that speak TLS get their own', color: 'compute' },
    { id: 'ceph', x: 800, y: 430, w: 210, h: 100, title: 'Ceph dashboard and RGW', sub: 'cephadm reloads them after Semaphore pushes the files', color: 'storage' },
    { id: 'bmc', x: 1040, y: 430, w: 180, h: 100, title: 'iDRACs and BMCs', sub: 'racadm or Redfish upload, RSA keys', color: 'mgmt' },
    { id: 'proxy', x: 1250, y: 430, w: 170, h: 100, title: 'Caddy proxy', sub: 'On the R330 Docker VM, for UIs that cannot renew', color: 'mgmt' },
    { id: 'mtls', x: 30, y: 600, w: 220, h: 80, title: 'Internal mTLS', sub: 'Syslog over TLS, NFS over mTLS later', color: 'siem' },
    { id: 'appl', x: 1180, y: 600, w: 240, h: 80, title: 'Appliances', sub: 'UPS cards, PDUs, NVR, inverter, switches', color: 'rack' },
  ],
  edges: [
    { a: 'le', b: 'adns', plane: 'edge', label: 'DNS-01 lookups', both: false },
    { a: 'cm', b: 'adns', plane: 'edge', label: 'TXT', both: false },
    { a: 'pve', b: 'adns', plane: 'edge', label: 'TXT', both: false },
    { a: 'opn', b: 'adns', plane: 'edge', label: 'TXT', both: false },
    { a: 'bench', b: 'adns', plane: 'edge', label: 'TXT', both: false },
    { a: 'cm', b: 'gw', plane: 'uplink', label: 'Secrets', both: false },
    { a: 'bench', b: 'ceph', plane: 'uplink', label: 'Semaphore', both: false },
    { a: 'bench', b: 'bmc', plane: 'uplink', label: 'Semaphore', both: false },
    { a: 'bench', b: 'proxy', plane: 'uplink', label: 'acme-dns', both: false },
    { a: 'proxy', b: 'appl', plane: 'mgmt', label: 'VLAN 30 only', both: false },
    { a: 'bao', b: 'mtls', plane: 'siem', label: 'client certs', both: false },
  ],
};

let diagTls = null;

function initTls() {
  const host = document.getElementById('tls');
  const tr = list => list.filter(Boolean).map(([link, enc, how, state]) =>
    `<tr><td><b>${esc(link)}</b></td><td>${esc(enc)}</td><td>${esc(how)}</td><td><span class="when ${state === 'Exception' ? 'later' : state === 'Default' ? 'start' : 'next'}">${esc(state)}</span></td></tr>`).join('');
  host.innerHTML = `
    <h2>Certificates and encryption</h2>
    <p class="note">Two rules. Every name you open in a browser, phone or app shows a publicly trusted Let’s Encrypt certificate, so nothing asks you to accept a self-signed one. Every link that carries data is encrypted, with two named exceptions. Private CAs remain only where the software brings its own for machine-to-machine traffic. ${DRAG_NOTE}</p>
    <div class="cards">
      <div class="card"><div class="k">Certificate warnings</div><div class="v">None</div><div class="s">Every web UI has a Let’s Encrypt certificate for its int name</div></div>
      <div class="card"><div class="k">Renewal</div><div class="v">Automatic</div><div class="s">90-day certificates today, 64 days from February 2027 and 45 days from February 2028</div></div>
      <div class="card"><div class="k">Unencrypted links</div><div class="v">2 exceptions</div><div class="s">NFS media on VLAN 22 until Talos can do NFS over TLS, and the retro lab</div></div>
    </div>
    <div id="tls-diagram"></div>
    <div class="tools"><button type="button" id="tls-reset">Reset layout</button></div>
    ${legendHTML([['ACME DNS-01', COL.edge], ['Certificate deployed', COL.uplink], ['Proxied, management VLAN', COL.mgmt], ['Internal CA', COL.siem]])}

    <h2>Names and DNS</h2>
    <ul class="flow">
      <li><b>One internal zone.</b> Everything lives under int.&lt;your domain&gt;: pve1.int, pbs.int, idrac-pve1.int, grafana.int. OPNsense Unbound answers these names with internal addresses; public DNS never holds an address for them.</li>
      <li><b>DNS-01 only.</b> Let’s Encrypt never connects to the house. It checks a TXT record, so nothing internal is exposed.</li>
      <li><b>acme-dns keeps the tokens small.</b> Public DNS holds one CNAME per name, _acme-challenge.pve1.int pointing to that name’s acme-dns account. A Proxmox node or the OPNsense pair can only change its own record, never your zone. acme-dns runs as a container on the NetBird box at Hetzner.</li>
      <li><b>Names become public.</b> Every certificate is published in the Certificate Transparency logs, so the names (not the addresses) are visible. Infrastructure uses one certificate per host; apps share the Gateway’s wildcard *.int, so app names stay private.</li>
      <li><b>Watch the expiry.</b> The Prometheus blackbox exporter probes every HTTPS name daily. ntfy alerts when a certificate has less than 14 days left or the chain is wrong.</li>
    </ul>

    <h2>Who renews what</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Where</th><th>Client</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Kubernetes Gateway and apps', 'cert-manager, ACME issuer with acme-dns', 'Wildcard *.int on the Gateway, plus public names for services published through Hetzner. trust-manager puts the OpenBao CA into pods that need it'],
        ['Proxmox nodes, test nodes', 'Built-in ACME, acme-dns plugin', 'One certificate per node for the web UI and API. Proxmox keeps its own cluster CA for node-to-node calls'],
        ['PBS and PDM', 'Built-in ACME', 'PBS clients then verify the server by name, not a pinned fingerprint'],
        ['OPNsense', 'os-acme-client plugin', 'Web UI on both nodes and the CARP address name'],
        ['Ceph dashboard and RGW', 'R330 cert bench', 'Semaphore uploads the files with cephadm and reconfigures the services'],
        ['iDRACs and BMCs', 'R330 cert bench', 'RSA 2048 keys. racadm sslkeyupload and sslcertupload, then the iDRAC restarts its web server. Update iDRAC firmware first; older firmware is fussy about chains'],
        ['Samba AD domain controllers', 'R330 cert bench', 'LDAPS certificate for each DC’s name and the domain name; Semaphore reloads Samba'],
        ['Security Onion', 'R330 cert bench', 'Its web UI gets the int name. Agents keep Security Onion’s own CA'],
        ['UPS cards, PDUs, NVR, inverter, switch UIs', 'Caddy on the R330 Docker VM', 'Caddy holds the certificate (ups-a.int and so on) and forwards to the device’s own HTTPS. The devices accept connections only from Caddy and Prometheus'],
        ['NetBird and Hetzner HAProxy', 'Their own ACME clients', 'Public services, as before'],
        ['Home HAProxy (WAF)', 'cert-manager, pushed through the HAProxy Data Plane API (or HAProxy’s own ACME client)', 'The public web names, so HAProxy can end TLS and run the WAF. Keys stay at home'],
      ])}</tbody>
    </table></div>

    <h2>Encryption on every link</h2>
    <div class="scroll"><table class="stack apps">
      <thead><tr><th>Link</th><th>Encryption</th><th>How</th><th>State</th></tr></thead>
      <tbody>${tr([
        ['Browser to any web UI', 'TLS, Let’s Encrypt', 'Gateway, Proxmox, PBS, PDM, OPNsense, Ceph, iDRACs and Caddy all present certificates for their int names', 'Turn on'],
        ['Pod to pod across nodes', 'WireGuard, by Cilium', 'encryption.type=wireguard in both Talos clusters. Pods on the same node never leave the host', 'Turn on'],
        ['Node to node', 'WireGuard node encryption, by Cilium', 'encryption.nodeEncryption=true. Cilium leaves control-plane nodes out; their traffic is TLS anyway', 'Turn on'],
        ['Kubernetes API, etcd, kubelet, Talos API', 'TLS, the cluster’s own CAs', 'Talos sets it up', 'Default'],
        ['Home HAProxy to Gateway', 'TLS, re-encrypted', 'After the WAF has read a published request, HAProxy opens a new TLS connection to the Gateway and verifies its certificate', 'Turn on'],
        ['Gateway to app pods', 'Inside WireGuard', 'Apps that speak TLS themselves get a cert-manager certificate and the Gateway verifies it', 'Turn on'],
        ['Apps to PostgreSQL', 'TLS, CloudNativePG CA', 'Apps connect with sslmode=verify-full', 'Default'],
        ['Ceph daemons and clients', 'msgr2 secure mode', 'ms_cluster_mode, ms_service_mode and ms_client_mode set to secure. ceph-csi and CephFS mounts use ms_mode=secure; Proxmox VMs use librbd', 'Turn on'],
        ['Apps to RGW (S3)', 'TLS, Let’s Encrypt', 'Harbor, Velero and Loki use https://s3.int', 'Turn on'],
        ['Proxmox corosync', 'AES-256 in knet', 'Proxmox sets secauth on. Check with corosync-cmapctl totem.crypto_cipher', 'Default'],
        ['Proxmox live migration', 'SSH tunnel', 'Keep migration type secure; do not switch to insecure for speed', 'Default'],
        ['Proxmox to PBS, PBS to off-site', 'TLS, plus client-side encryption', 'Encrypt backups with a key, so the parents’ and friend’s PBS only hold ciphertext. Keep the key in OpenBao and on paper', 'Turn on'],
        ['Bulk storage NFS to Talos', 'None for now', 'NFS over TLS needs the tlshd helper on every client. Until Talos ships it, VLAN 22 stays unrouted and only the media apps and the game cache mount it', 'Exception'],
        ['iDRACs and BMCs', 'HTTPS, Redfish over TLS', 'IPMI over LAN off', 'Turn on'],
        ['Switches', 'SSH, SNMPv3 with privacy', 'HTTP, Telnet and SNMP v2c off', 'Turn on'],
        ['UPS, PDUs, NVR, inverter', 'HTTPS through Caddy, SNMPv3', 'Each device reachable only from Caddy and Prometheus on VLAN 30', 'Turn on'],
        ['Logs to the SIEM', 'TLS', 'Elastic Agent uses TLS. Devices that support it send syslog over TLS on port 6514 with OpenBao certificates', 'Turn on'],
        ['Home to Hetzner and remote sites', 'WireGuard, NetBird', 'Already in the plan', 'Default'],
        ['Retro lab', 'None', 'Telnet and old SSL by design. VLAN 200 stays isolated', 'Exception'],
      ])}</tbody>
    </table></div>

    ${checksHTML('Concept check', [
      ['changed', 'Every internal web UI gets a public certificate.', 'Let’s Encrypt through DNS-01 and acme-dns, renewed by cert-manager, the Proxmox ACME client, OPNsense and the R330 cert bench. No self-signed certificates in a browser.'],
      ['changed', 'Everything that carries data is encrypted.', 'Cilium WireGuard in both Talos clusters, Ceph msgr2 secure mode, TLS to RGW and PostgreSQL, encrypted backups off-site, SSH and SNMPv3 for network gear.'],
      ['check', 'Ceph secure mode costs CPU.', 'The Ceph hosts have 8-core E5-2620 v4 CPUs with AES-NI. Run rados bench before and after turning it on. If they fall short, faster CPUs are a cheap swap on the R730xd.'],
      ['check', 'The SIEM sees less.', 'Zeek still logs every TLS handshake (names, certificates, fingerprints) but not the content. Pod traffic between nodes shows up only as WireGuard, so Hubble and Tetragon become the main source inside the clusters.'],
      ['check', 'Client certificates come from OpenBao.', 'Let’s Encrypt certificates stopped carrying client authentication in 2026, so mTLS uses the internal CA.'],
      ['check', 'NFS media is the open gap.', 'Move it to NFS over TLS once Talos offers tlshd, or to CephFS with secure mode if the media library ever fits on Ceph.'],
      ['ok', 'Already encrypted by default.', 'Corosync, Proxmox migration, Kubernetes and Talos APIs, the WireGuard tunnels and NetBird need no changes.'],
    ])}`;

  diagTls = makeDiagram(document.getElementById('tls-diagram'), TLSD);
  document.getElementById('tls-reset').addEventListener('click', () => diagTls.reset());
}

VIEW_INITS.push(initTls);
