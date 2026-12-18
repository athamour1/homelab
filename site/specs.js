// Specs page: operating systems, Ceph pools, Proxmox on Ceph, Talos Kubernetes, platform services,
// the full app list, the HGX B300 GPU servers (with how to use them), the media node and the bulk storage server.
const STACK = {
  key: 'stack-v6', w: 1140, h: 660, label: 'Software stack: apps on the platform, on Talos, on Proxmox and the GPU servers, on Ceph',
  labelOff: 'Software stack: apps on the platform, on Talos, on Proxmox and the media node, on Ceph',
  nodes: [
    { id: 'apps', off: { sub: 'Media, files, photos, home, development, family tools' }, x: 100, y: 20, w: 440, h: 70, title: 'Apps', sub: 'Media, files, photos, home, AI, development, family tools', color: 'remote' },
    { id: 'plat', x: 100, y: 150, w: 440, h: 80, title: 'Platform services', sub: 'Cilium, NGINX Gateway Fabric, cert-manager, Rook, Argo CD, Harbor, NeuVector, Kyverno, Authentik, monitoring', color: 'mgmt' },
    { id: 'talos', x: 100, y: 300, w: 440, h: 70, title: 'Talos Linux 1.14 · Kubernetes', sub: '3 control-plane VMs and 10 worker VMs to start', color: 'compute' },
    { id: 'gpu', off: { title: 'Media node · rack 2', sub: '2 × RTX PRO 4000 Blackwell SFF for video. Bare-metal Talos worker' }, x: 680, y: 290, w: 420, h: 90, title: 'GPU servers ×2 and media node · rack 2', sub: '2 × HGX B300: 16 GPUs, 4.6 TB of GPU memory. Media node with 2 × RTX PRO 4000 for video. Bare-metal Talos workers', color: 'gen' },
    { id: 'pve', x: 100, y: 440, w: 440, h: 70, title: 'Proxmox VE 9.2 · 5 × R7515', sub: 'Talos VMs, Home Assistant OS, Wi-Fi controller', color: 'compute' },
    { id: 'ceph', x: 100, y: 570, w: 440, h: 70, title: 'Ceph Tentacle · cephadm on Rocky Linux 10', sub: '5 × R730xd, 80 SAS SSD', color: 'storage' },
    { id: 'test', x: 680, y: 20, w: 420, h: 90, title: 'Test cluster · rack 2', sub: '5 × R730 Proxmox with 256 GB each, the same layout as production, with its own Talos cluster. Managed by the same PDM', color: 'compute' },
    { id: 'bulk', x: 680, y: 570, w: 420, h: 70, title: 'Bulk storage · rack 2', sub: 'About 1 PB of ZFS on 72 × 20 TB: NFS media share and PBS datastore', color: 'bat' },
  ],
  edges: [
    { a: 'apps', b: 'plat', plane: 'mgmt', both: false, label: 'deployed by Argo CD' },
    { a: 'plat', b: 'talos', plane: 'compute', both: false },
    { a: 'talos', b: 'pve', plane: 'compute', both: false, label: 'runs as VMs' },
    { a: 'gpu', b: 'talos', plane: 'gen', label: 'join as GPU workers' },
    { a: 'pve', b: 'ceph', plane: 'storage', label: 'RBD: VM disks' },
    { a: 'talos', b: 'ceph', plane: 'storage', label: 'Rook CSI' },
    { a: 'talos', b: 'bulk', plane: 'dc', label: 'NFS media' },
    { a: 'pve', b: 'bulk', plane: 'dc', label: 'PBS backups' },
    { a: 'plat', b: 'test', plane: 'mgmt', both: false, label: 'every change lands here first' },
  ],
};

// GPU servers section, shown with the AI setup on.
function gpuSectionHTML() {
  return `
    <h2>GPU servers (rack 2)</h2>
    <p class="note">NVIDIA HGX B300 is the newest 8-GPU server you can still cool with air. HGX Rubin NVL8 servers ship from late 2026, but only liquid-cooled, which needs a coolant loop and an outdoor dry cooler.</p>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Part</th><th>Pick</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Servers', '2 × 8U HGX B300, air-cooled (Supermicro AS-8126GS-NB3RT class)', '950 mm deep, 119 kg each'],
        ['GPUs', '8 × B300 SXM per server, 288 GB HBM3e each', '2.3 TB per server, 4.6 TB in total'],
        ['Inside a server', 'NVLink 5 through NVSwitch, 1.8 TB/s per GPU', 'The eight GPUs share memory at full speed, so one big model runs on one server without a PCIe bottleneck'],
        ['CPU and RAM', 'Dual AMD EPYC 9005, 3 TB DDR5 per server (24 × 128 GB)', 'More system memory than GPU memory, for loading models and spilling context'],
        ['Between servers', 'Eight ConnectX-8 SuperNICs at 800G, cabled rail to rail', 'RoCE, no switch. Used when a job spans all 16 GPUs: training, or splitting prompt and answer work across the servers'],
        ['Other network', 'Dual-port NIC in a PCIe slot, 40 GbE to switch A and switch B', 'Same VLANs as the Kubernetes workers. Check the card links at 40 GbE with QSFP+ cables'],
        ['Disks', '8 × 7.68 TB E1.S NVMe per server', 'Model cache, so loading a model never waits on Ceph or NFS'],
        ['Power', '6 × 6.6 kW PSUs each (3+3), on three-phase 63 A PDUs E and F', 'Up to about 14.5 kW per server; grid only, no battery'],
        ['Cooling', 'Front to back, from the cold side through the partition into the hot side, where the ducted units take the heat', 'About 14.5 kW of heat per server at full load'],
        ['OS', 'Talos Linux on bare metal with Fabric Manager', 'Both join the production cluster as GPU workers, tainted so only GPU workloads land there'],
        ['Video', 'None on the B300', 'Data-centre GPUs have no NVENC encoder, so the media node does all encoding'],
        ['Media node', '2U Talos worker, 2 × RTX PRO 4000 Blackwell SFF (24 GB, 70 W)', 'Four NVENC engines with AV1 for Jellyfin and Tdarr; professional cards have no session limit'],
      ])}</tbody>
    </table></div>

    <h3 class="sub">What runs where</h3>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Server</th><th>GPUs</th><th>Runs</th><th>Why</th></tr></thead>
      <tbody>${rows([
        ['Server 1', 'All 8', 'One big model in vLLM: DeepSeek or Kimi class, around 0.7 to 1 trillion parameters, at 8-bit or 4-bit', 'Planning and hard coding for every user. At 8-bit, a 1-trillion-parameter model needs about 1 TB, which leaves over 1 TB for context'],
        ['Server 1, or', '4 + 4', 'Two big models at 4-bit, four GPUs each', 'Two model families side by side; each one serves fewer users at once'],
        ['Server 2', '4', 'Mid-size coding and chat models, 30 to 120 billion parameters, in vLLM', 'Fast sub-agents: searching, editing, summarising'],
        ['Server 2', '2', 'ComfyUI with image and video models', 'Its own GPUs, so it never slows the language models'],
        ['Server 2', '1', 'MIG slices: embeddings, reranker, Whisper, Ollama for trying models', 'Up to seven small jobs on one GPU, each with its own memory'],
        ['Server 2', '1', 'Spare: fine-tuning and experiments', 'Free a GPU here before touching server 1'],
      ])}</tbody>
    </table></div>
    <p class="note">LiteLLM sends each request to the right model by name, so agent tools only choose "big" or "small". When server 1 is down for maintenance, LiteLLM falls back to a mid-size model on server 2.</p>

    <h3 class="sub">How to use them</h3>
    <ol class="flow">
      <li><b>Build the image.</b> In the Talos Image Factory pick bare metal and the cluster's Talos version. Add nvidia-open-gpu-kernel-modules, nvidia-container-toolkit and nvidia-fabricmanager on the same driver version, plus AMD microcode. Save the schematic ID in Gitea; every upgrade of these servers uses it.</li>
      <li><b>Install and join.</b> Boot the ISO from the BMC's virtual media. Apply the worker config with a patch: install disk on the M.2 boot drive, your schematic as the installer image, kernel modules nvidia, nvidia_uvm, nvidia_drm, nvidia_modeset and ib_umad, label gpu=b300 and taint nvidia.com/gpu:NoSchedule. Talos installs, reboots and joins the cluster with the join token in the config.</li>
      <li><b>Check.</b> talosctl get extensions lists the three NVIDIA extensions. A test pod running nvidia-smi sees eight B300s, and Fabric Manager reports the NVLink fabric as ready.</li>
      <li><b>Cluster add-ons.</b> Install the GPU Operator with its driver and toolkit off, the Network Operator for the 800G rails, and a Kyverno policy that lets only approved namespaces tolerate the GPU taint. DaemonSets such as Cilium must tolerate it too; most already tolerate everything.</li>
      <li><b>Deploy an app.</b> Language models are KServe LLMInferenceService resources in Git: the model, the vLLM arguments and a pod template with the lines below; KServe and llm-d create the vLLM pods, the routing and the rollout. For ComfyUI and any other GPU app, put the same lines in its Helm values. Three things: the GPU limit, a toleration for the taint and a node selector. The toleration only lets the pod in; the selector and the GPU limit pull it there.</li>
    </ol>
    <pre class="codeblock">resources:
  limits:
    nvidia.com/gpu: 8      # how many GPUs; 1 for ComfyUI
tolerations:
  - key: nvidia.com/gpu
    operator: Exists
    effect: NoSchedule
nodeSelector:
  gpu: b300                # gpu: media for Jellyfin and Tdarr</pre>
    <ol class="flow" start="6">
      <li><b>One endpoint.</b> LiteLLM sits in front of the llm-d inference gateway and gives every person their own key and limits. Open WebUI is the chat page, with Authentik sign-in. Coding agents use the LiteLLM address as their OpenAI-compatible endpoint. Friends reach it through NetBird.</li>
      <li><b>Measure.</b> Before you rely on it, run the same benchmark (vllm bench serve, for example) against your cloud provider and your servers. Compare tokens per second per user and time to first token.</li>
    </ol>

    <h3 class="sub">How many people it serves</h3>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Measure</th><th>What it means</th><th>Rough figure</th></tr></thead>
      <tbody>${rows([
        ['Tokens per second, per user', 'How fast the answer streams', 'Above about 20 feels comfortable to read; cloud services are often 30 to 100'],
        ['Time to first token', 'How long before the answer starts', 'Under a second or two feels instant'],
        ['Requests at the same moment', 'vLLM batches them on one model', 'Roughly 100 per big model on a B300 server at a comfortable speed'],
        ['People', 'Most of the time people read and type', 'A few hundred casual users or a few dozen heavy agent users across both servers. Twelve friends, two of them heavy, is a light load'],
      ])}</tbody>
    </table></div>
    <p class="note">The figures in this table are estimates, not measurements. Speed depends on the model, the precision, prompt length and how many agents run at once.</p>

`;
}

// Media node section, shown with the AI setup off.
function mediaSectionHTML() {
  return `
    <h2>Media node (rack 2)</h2>
    <p class="note">The AI setup is off, so the GPU servers are left out. Switch it on at the top of the page to see them. Rack 2 keeps 16U free for them.</p>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Part</th><th>Pick</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Server', '2U Talos worker, AMD EPYC 4005 class, 128 GB DDR5', 'Bare metal, joins the production cluster with label gpu=media'],
        ['GPUs', '2 × RTX PRO 4000 Blackwell SFF (24 GB, 70 W)', 'Four NVENC engines with AV1; professional cards have no session limit'],
        ['Runs', 'Jellyfin, Tdarr, Immich machine learning, Whisper and Piper', 'Time-slicing lets them share the two cards'],
        ['Network', '2 × 10 GbE to switch A and switch B', 'NFS media on VLAN 22'],
        ['Power', 'PDUs C and D on phase L3', 'Shuts down on battery with the rest of rack 2'],
      ])}</tbody>
    </table></div>

`;
}

let diagStack = null;

function rows(list) {
  return list.filter(Boolean).map(r => '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('');
}

function appTable(title, list) {
  return `<h3 class="sub">${esc(title)}</h3>
    <div class="scroll"><table class="stack apps">
      <thead><tr><th>Service</th><th>What for</th><th>Runs on</th><th>Data</th><th>When</th></tr></thead>
      <tbody>${list.filter(Boolean).map(([svc, what, where, data, when]) =>
        `<tr><td><b>${esc(svc)}</b></td><td>${esc(what)}</td><td>${esc(where)}</td><td>${esc(data)}</td><td><span class="when ${when.toLowerCase()}">${esc(when)}</span></td></tr>`).join('')}</tbody>
    </table></div>`;
}

function initSpecs() {
  const host = document.getElementById('specs');
  host.innerHTML = `
    <h2>Software specs and services</h2>
    <p class="note">What runs where, from the Ceph hosts up to the apps. Versions are current as of November 2026. "When" is a suggested order: Start for the first build, Next once the platform is stable, Later when you want it. ${DRAG_NOTE}</p>
    <div id="stack-diagram"></div>
    <div class="tools"><button type="button" id="stack-reset">Reset layout</button></div>

    <h2>Picks at a glance</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Layer</th><th>Pick</th><th>Why</th></tr></thead>
      <tbody>${rows([
        ['Ceph host OS', 'Rocky Linux 10, Ceph deployed with cephadm', 'Ceph prefers container installs through cephadm. Rocky 10 is a tested container host for Tentacle and Umbrella, and Umbrella’s image is built on it.'],
        ['Ceph release', 'Tentacle (20.2)', 'Squid reaches end of life in 2026, so start on Tentacle.'],
        ['Hypervisor', 'Proxmox VE 9.2 or newer', 'VM disks on the Ceph cluster as external RBD storage.'],
        ['Kubernetes OS', 'Talos Linux 1.14', ai('Immutable, API-managed. VMs on Proxmox plus the GPU servers and the media node on bare metal.', 'Immutable, API-managed. VMs on Proxmox plus the media node on bare metal.')],
        ['Network in Kubernetes', 'Cilium with LB-IPAM and L2 announcements', 'Network policies, kube-proxy replacement, LoadBalancer IPs on VLAN 10.'],
        ['Ingress', 'Gateway API with NGINX Gateway Fabric', 'ingress-nginx was retired in March 2026; Gateway API is the replacement.'],
        ['Persistent volumes', 'Rook in external mode, ceph-csi', 'RBD for RWO, CephFS for RWX, RGW buckets for S3.'],
        ['GitOps', 'Argo CD', 'Everything in Git, deployed from Gitea.'],
        ['Registry', 'Harbor', 'Proxy cache, Trivy scans, signatures.'],
        ['Security', 'NeuVector and Kyverno', 'Runtime protection and admission policies.'],
        ['Directory', 'Samba Active Directory, three domain controllers', 'Real Windows domain logins, plus LDAP and Kerberos for Linux, the Mac, Proxmox, OPNsense and the iDRACs.'],
        ['Single sign-on', 'Authentik, reading users from Samba AD', 'One login for every web app, with the same password as your computer.'],
        ['Backups', 'PBS for VMs, Velero for Kubernetes', 'Local first, then the parents’ and friend’s sites.'],
        ['Files', 'OpenCloud, or Nextcloud for more apps', 'OpenCloud is the 2025 fork of ownCloud Infinite Scale.'],
        ['Home automation', 'Home Assistant OS as a Proxmox VM', 'Add-ons, backups and updates work as designed.'],
        AI_ON && ['Local AI', 'vLLM and Ollama behind LiteLLM and Open WebUI', 'Runs on two HGX B300 servers: 16 GPUs, 4.6 TB of GPU memory. Big model on server 1, small models and ComfyUI on server 2.'],
        ['Security monitoring', 'Security Onion 3 with Elastic Agent on servers and home computers', 'SIEM, network intrusion detection and packet capture. See the SIEM page.'],
      ])}</tbody>
    </table></div>

    <h2>Ceph hosts: operating system</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Option</th><th>For</th><th>Against</th></tr></thead>
      <tbody>${rows([
        ['cephadm on Rocky Linux 10 (pick)', 'Ceph’s preferred install. Tested as a container host for Tentacle from 20.2.2 and for Umbrella. Supported to 2035. Dashboard, RGW, CephFS and NFS all managed by the orchestrator.', 'A second OS family next to Proxmox (Debian).'],
        ['cephadm on Ubuntu 24.04 LTS', 'Same cephadm benefits on a familiar distribution.', 'Tested for Tentacle only from 20.2.5.'],
        ['Proxmox VE as a storage-only cluster', 'Same tools and kernel as the compute cluster; PDM can list it.', 'Ceph releases arrive on Proxmox’s schedule, and you run a hypervisor that hosts no VMs.'],
      ])}</tbody>
    </table></div>
    <ul class="flow">
      <li>Put the Ceph public network on VLAN 20 and the cluster network on VLAN 21. Run five monitors and three managers.</li>
      <li>One OSD per SSD, BlueStore. Turn on the PG autoscaler. Keep the cluster under about 35 TB of data so it can heal after losing a host.</li>
      <li>Use the cephadm ingress service (HAProxy and keepalived) in front of two RGW gateways.</li>
    </ul>

    <h2>Ceph pools</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Pool</th><th>Type</th><th>Used by</th><th>Copies</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['vm-disks', 'RBD', 'Proxmox VM disks', '3', 'Its own cephx user, limited to this pool'],
        ['k8s-rbd', 'RBD', 'Kubernetes RWO volumes: databases, app data', '3', 'Default StorageClass'],
        ['cephfs', 'CephFS', 'Kubernetes RWX volumes: shared app data, photos', '3', 'Two MDS: one active, one standby'],
        ['RGW buckets', 'S3', 'Harbor, Loki, Velero, CloudNativePG backups', '3', 'Buckets claimed from Kubernetes with ObjectBucketClaims'],
      ])}</tbody>
    </table></div>

    <h2>Proxmox VM disks on Ceph</h2>
    <ul class="flow">
      <li>Add the vm-disks pool as external RBD storage, with the monitor addresses on VLAN 20 and a cephx user that only reaches that pool. Proxmox 9 requires the keyring option on external RBD storages.</li>
      <li>Disk settings: VirtIO SCSI single, IO thread on, discard on, SSD emulation on, cache none. Discard lets Ceph reclaim space when guests delete data.</li>
      <li>Proxmox's Ceph client must match the cluster. Upgrade the Ceph hosts only after Proxmox ships a matching client.</li>
      <li>Every Proxmox node carries VLAN 20 on port 1, so VM disk traffic never touches switch B.</li>
      <li>Use HA affinity rules to keep the three Talos control-plane VMs on three different nodes.</li>
      <li>Back up VMs to the PBS datastore on the bulk storage server. The parents' PBS pulls a copy, and the friend's PBS pulls from the parents'.</li>
    </ul>

    <h2>Kubernetes on Talos</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Role</th><th>Count</th><th>vCPU</th><th>RAM</th><th>Disk</th><th>Networks</th></tr></thead>
      <tbody>${rows([
        ['Control plane', '3 VMs, one each on nodes 1–3', '4', '16 GB', '100 GB on vm-disks', 'VLAN 10'],
        ['Worker', '10 VMs to start, two per node', '16', '128 GB', '200 GB on vm-disks', 'VLAN 10, 20 (Ceph), 22 (NFS)'],
        AI_ON && ['GPU worker', '2, the HGX B300 servers on bare metal', '2 × EPYC 9005 each', '3 TB', '8 × 7.68 TB NVMe for models', 'VLAN 10, 20, 22; 8 × 800G between them'],
        ['Media worker', '1, the media node on bare metal', 'EPYC 4005 class', '128 GB', '2 × NVMe', 'VLAN 10, 22'],
      ])}</tbody>
    </table></div>
    <ul class="flow">
      <li>Room to grow to about 20 workers of 128 GB and still survive losing a Proxmox node.</li>
      <li>Build images in the Talos Image Factory. VMs get the QEMU guest agent extension. ${ai('The B300 servers get nvidia-open-gpu-kernel-modules, nvidia-container-toolkit and nvidia-fabricmanager, all on one driver version, plus AMD microcode. The media node gets the first two.', 'The media node gets nvidia-open-gpu-kernel-modules and nvidia-container-toolkit on one driver version.')} Blackwell needs NVIDIA's open kernel modules.</li>
      <li data-ai="on">The B300 servers need Fabric Manager and its NVLink Subnet Manager running before CUDA can start. Load ib_umad next to the nvidia modules. In Talos 1.14 the subnet manager crashed until an extensions fix in October 2026 (siderolabs/extensions issue 1283), so use an extensions build that includes it.</li>
      <li>Manage the cluster with talosctl and a config generator such as talhelper, kept in Git. Omni is Sidero's optional manager.</li>
      <li>The home HAProxy pair forwards to the Gateway's LoadBalancer address on VLAN 10. Internal traffic passes through and TLS ends at the Gateway. Published web names are the exception: HAProxy ends their TLS, runs the WAF, then opens a new TLS connection to the Gateway with X-Forwarded-For set.</li>
    </ul>

    <h2>Platform services</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Need</th><th>Pick</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Pod network', 'Cilium', 'kube-proxy replacement, network policies, Hubble to see flows, WireGuard encryption between nodes'],
        ['LoadBalancer addresses', 'Cilium LB-IPAM, L2 announcements', 'Addresses on VLAN 10 for the Gateway and any TCP services'],
        ['Ingress', 'NGINX Gateway Fabric', 'Gateway API: Gateway, HTTPRoute, TLSRoute'],
        ['Certificates', 'cert-manager and trust-manager', 'Let’s Encrypt DNS-01 through acme-dns: wildcard *.int for the Gateway, public names for published services. The Encryption page covers the rest'],
        ['DNS records', 'external-dns', 'Public names at your DNS provider; home names in OPNsense Unbound'],
        ['Storage', 'Rook (external cluster) and ceph-csi', 'StorageClasses for RBD and CephFS, buckets on RGW'],
        ['Snapshots', 'snapshot-controller', 'VolumeSnapshotClasses for RBD and CephFS'],
        ['Backups', 'Velero with Kopia', 'To an RGW bucket; nightly copy of that bucket to the parents’ NAS'],
        ['GitOps', 'Argo CD', 'App-of-apps from Gitea; Renovate keeps versions current'],
        ['Secrets', 'External Secrets Operator and OpenBao', 'OpenBao is the open-source fork of Vault'],
        ['Registry', 'Harbor', 'Proxy cache for Docker Hub, ghcr.io and quay.io; Trivy scans; storage on RGW'],
        ['Admission policy', 'Kyverno', 'Pod Security baseline, images only from Harbor, signatures checked'],
        ['Runtime security', 'NeuVector', 'Network segmentation, process and file rules, CVE scanning'],
        ['Single sign-on', 'Authentik, with Samba AD as its LDAP source', 'OIDC for Grafana, Argo CD, Harbor, Gitea, Jenkins, PDM and the apps. Password writeback keeps one password everywhere'],
        ['RADIUS', 'FreeRADIUS', 'Switch, router and later Wi-Fi logins checked against Samba AD'],
        ['Databases', 'CloudNativePG', 'PostgreSQL for the apps, with backups to RGW'],
        ['Cache', 'Valkey', 'Redis-compatible, BSD-licensed'],
        ['Metrics and alerts', 'kube-prometheus-stack', 'Plus exporters for Ceph, Proxmox, OPNsense and SNMP for switches, UPS and PDUs'],
        ['Logs', 'Loki and Grafana Alloy', 'Logs stored in RGW'],
        ['Notifications', 'ntfy', 'Alertmanager and apps push to your phone'],
        ['GPUs', 'NVIDIA GPU Operator, with its driver and toolkit turned off', ai('Talos ships the driver. The operator adds the device plugin, the MIG manager and the DCGM exporter for GPU metrics. Whole GPUs for big models; MIG cuts a B300 into up to seven isolated parts for small ones', 'Talos ships the driver. The operator adds the device plugin and the DCGM exporter for the media node’s two cards; time-slicing lets Jellyfin, Tdarr and Immich share them')],
        AI_ON && ['GPU networking', 'NVIDIA Network Operator, RDMA shared device plugin', 'Gives vLLM and NCCL pods the eight 800G rails between the two B300 servers'],
        AI_ON && ['LLM serving', 'KServe with llm-d', 'One LLMInferenceService per model in Git, so Argo CD deploys models like any app; canary rollouts swap the big model without downtime. llm-d’s inference gateway (Gateway API Inference Extension) routes each request to the vLLM pod that already holds its prefix in cache, and can split prefill and decode. The APIs are still alpha or beta: pin versions and upgrade on the test namespace first'],
        AI_ON && ['GPU queues', 'Kueue', 'Fair-share queues and quotas per namespace, so a fine-tuning job never starves the chat models'],
        ['Housekeeping', 'metrics-server, Reloader, descheduler', 'Restart pods on config changes, rebalance after node maintenance'],
        ['Sandboxed pods', 'gVisor and Kata Containers RuntimeClasses', 'Talos system extensions. Untrusted code (ComfyUI nodes, Open WebUI tools, agent sandboxes, CI jobs from forks) runs on its own kernel, not the host’s. Kyverno forces the RuntimeClass in those namespaces'],
        ['Runtime enforcement', 'Tetragon', 'eBPF from the Cilium team: kills a process that reads secrets it should not or opens an unexpected connection, and sends the events to the SIEM. NeuVector stays for segmentation and CVEs'],
        ['Continuous scanning', 'Trivy Operator', 'Scans what is running, not only what was pushed: CVEs, RBAC, misconfigurations, exposed secrets, CIS checks. Reports as Kubernetes resources and Prometheus metrics'],
        ['Policy reports', 'Kyverno Policy Reporter', 'A UI and alerts for what Kyverno blocked or warned about'],
        ['Audit log', 'Kubernetes API audit policy on Talos', 'Who changed what, shipped by Alloy to Loki and the SIEM'],
        ['Access', 'Pomerium (or Teleport Community)', 'Identity-aware access through Authentik to kubectl, SSH, databases and admin UIs, with session logs; nothing admin is exposed without it'],
        ['Traces and profiles', 'Tempo, Pyroscope and Beyla', 'Completes the Grafana stack: traces, continuous profiling and eBPF auto-instrumentation without code changes'],
      ])}</tbody>
    </table></div>

    <h2>Directory and sign-in</h2>
    <p class="note">One account per person, everywhere: Samba Active Directory is the directory, the only open-source way to give Windows real domain logins, and it speaks LDAP and Kerberos to everything else. Authentik reads the same accounts for web sign-in, so a password change anywhere is a password change everywhere.</p>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Where you sign in</th><th>How it checks you</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Domain controllers', 'Samba AD, three DCs', 'dc1 and dc2 as Proxmox VMs on different nodes (HA keep-apart rule), dc3 on the R330. The domain is ad.<your domain>, with its own DNS; OPNsense Unbound forwards that zone to the DCs'],
        ['Web apps', 'Authentik, LDAP source on the DCs with password writeback', 'OIDC or SAML for Grafana, Argo CD, Gitea, Harbor, Immich, OpenCloud, Paperless, Vaultwarden, Open WebUI, NetBox, Coder and Matrix. AD groups decide who gets in'],
        ['Kubernetes API', 'kubectl with OIDC through Authentik', 'AD groups map to RBAC roles. Talos itself keeps its own certificates, by design'],
        ['Proxmox VE, PBS, PDM', 'Active Directory realm, groups synced', 'AD groups map to Proxmox roles; TOTP on top for admins'],
        ['OPNsense', 'LDAP server (LDAPS to the DCs), groups imported', 'Admins by AD group'],
        ['iDRACs and BMCs', 'Active Directory, standard schema', 'Needs iDRAC Enterprise, which the plan already buys'],
        ['Switches and lab routers', 'RADIUS: FreeRADIUS on Kubernetes, checking AD', 'Switch A and B, the management switches, the Catalyst and the Cisco lab gear'],
        ['Linux servers', 'SSSD joined to the domain', 'Ceph hosts, the R330, the bulk head and the SIEM. sudo by AD group; SSH keys stay as a second way in'],
        ['Stalwart, Jellyfin, OpenBao', 'LDAP straight to the DCs', 'Mail and Jellyfin logins use the same password'],
        ['NetBird', 'OIDC through Authentik', 'Family and friends sign in to the VPN with their account'],
        ['Family Wi-Fi (later)', 'WPA3-Enterprise through FreeRADIUS', 'Each person’s own account instead of one shared Wi-Fi password'],
      ])}</tbody>
    </table></div>
    <h3 class="sub">Home computers</h3>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Computer</th><th>How it logs in</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Windows', 'Joined to the Samba AD domain', 'Needs Windows Pro or better: Home cannot join a domain. Group Policy from the RSAT tools works against Samba'],
        ['Linux', 'realmd and SSSD, Kerberos', 'Logins are cached, so a laptop works away from home'],
        ['The Mac', 'XCreds with Authentik', 'Open source; it replaces the login window, signs in through Authentik and keeps the local Mac password in step. Apple’s Active Directory binding still works but is on its way out'],
      ])}</tbody>
    </table></div>
    <ul class="flow">
      <li><b>Time matters.</b> Kerberos fails if clocks drift by more than five minutes. The DCs take time from the GNSS stratum 1 clock and every computer takes it from the DCs.</li>
      <li><b>LDAPS certificates.</b> The R330 cert bench gives each DC a Let’s Encrypt certificate for its name and the domain name.</li>
      <li><b>Break-glass.</b> Every server, switch, iDRAC and computer keeps one local admin account. Long random passwords, in Vaultwarden and on paper in a safe.</li>
      <li><b>Backups.</b> samba-tool domain backup runs every night to PBS. Restore one DC and the others replicate from it.</li>
    </ul>

    <h2>Apps</h2>
    <p class="note">"Runs on" is Kubernetes unless it says otherwise. Use the media tools for media you own or have the rights to.</p>
    ${appTable('Media', [
      ['Jellyfin', 'Watch your library at home and away', 'Media node, NVENC on an RTX PRO 4000', 'Config on RBD, media on NFS', 'Start'],
      ['Radarr, Sonarr, Lidarr', 'Organise and rename movies, series and music', 'Kubernetes', 'Config on RBD, media on NFS', 'Start'],
      ['Prowlarr, Bazarr', 'Sources for the above; subtitles', 'Kubernetes', 'RBD', 'Start'],
      ['Jellyseerr', 'Family asks for a movie or series', 'Kubernetes', 'RBD', 'Start'],
      ['qBittorrent, SABnzbd', 'Download clients', 'Kubernetes, traffic through a VPN', 'NFS', 'Start'],
      ['Tdarr', 'Re-encode the library to HEVC or AV1', 'Workers on the media node (NVENC)', 'NFS', 'Next'],
      ['Audiobookshelf, Navidrome', 'Audiobooks, podcasts and music streaming', 'Kubernetes', 'NFS', 'Later'],
    ])}
    ${appTable('Files, photos and documents', [
      ['OpenCloud (or Nextcloud)', 'Files, sharing, desktop and phone sync', 'Kubernetes', 'CephFS or RGW', 'Start'],
      ['Collabora Online', 'Edit office documents in the browser', 'Kubernetes', 'None', 'Next'],
      ['Immich', 'Phone photo backup with face and object search', 'Kubernetes, machine learning on the media node', 'Photos on CephFS, PostgreSQL', 'Start'],
      ['Paperless-ngx', 'Scan, OCR and search paperwork', 'Kubernetes', 'CephFS, PostgreSQL', 'Next'],
      ['Vaultwarden', 'Family password manager', 'Kubernetes', 'PostgreSQL', 'Start'],
    ])}
    ${appTable('Home', [
      ['Home Assistant OS', 'Home automation hub', 'Proxmox VM with HA', 'vm-disks', 'Start'],
      ['Mosquitto', 'MQTT broker', 'Home Assistant add-on', 'In the VM', 'Start'],
      ['Zigbee2MQTT', 'Zigbee devices', 'Home Assistant add-on, PoE network coordinator on the IoT VLAN', 'In the VM', 'Start'],
      ['ESPHome', 'Your own sensors and relays', 'Home Assistant add-on', 'In the VM', 'Next'],
      ['Frigate', 'Camera recording and person detection', 'The NVR host, VLAN 60 only', 'NVR disks', 'Start'],
      ['Whisper and Piper', 'Local voice for Home Assistant', ai('GPU server 2, one MIG slice, Wyoming protocol', 'Media node, time-sliced, Wyoming protocol'), 'RBD', 'Later'],
      ['Wi-Fi controller', 'Mesh access points and SSIDs', 'Proxmox VM on VLAN 79', 'vm-disks', 'Start'],
    ])}
    ${appTable('Messaging and calls', [
      ['Matrix: Element Server Suite Community', 'Family and friends chat, groups, voice and video calls, end-to-end encrypted. Synapse, Matrix Authentication Service, Element Web, Element Admin and Element Call from one Helm chart', 'Kubernetes; federation and calls published through Hetzner', 'PostgreSQL, media on RGW', 'Start'],
      ['Matrix sign-in through Authentik', 'One family account for chat and every other service', 'Matrix Authentication Service with Authentik as its upstream', 'PostgreSQL', 'Start'],
      ['Element X, FluffyChat', 'Phone and desktop apps', 'Your devices', 'None', 'Start'],
      ['Bridge: mautrix-whatsapp', 'WhatsApp chats and groups in Element. Logs in as a linked device, like WhatsApp Web; your phone keeps the account', 'Kubernetes', 'PostgreSQL', 'Next'],
      ['Bridge: mautrix-telegram', 'Telegram chats, groups and channels', 'Kubernetes', 'PostgreSQL', 'Next'],
      ['Bridge: mautrix-meta', 'Facebook Messenger and Instagram direct messages. Chats only: the Facebook and Instagram feeds and posts do not bridge', 'Kubernetes, one instance per network', 'PostgreSQL', 'Next'],
      ['Bridge: mautrix-signal', 'Signal, as a linked device', 'Kubernetes', 'PostgreSQL', 'Next'],
      ['Bridge: mautrix-gmessages', 'SMS and RCS through Google Messages on an Android phone', 'Kubernetes', 'PostgreSQL', 'Later'],
      ['Bridges: Discord, Slack, LinkedIn, X', 'The rest of the mautrix family, if you use them', 'Kubernetes', 'PostgreSQL', 'Later'],
      ['Bridge: mmrelay (Meshtastic)', 'A Matrix room and a Meshtastic channel become one conversation: messages from the radio mesh appear in Element and the other way round', 'Kubernetes, talking to the exit node on the mast over TCP', 'RBD', 'Next'],
      ['Phone room: Hookshot', 'Missed calls, voicemail and door-phone rings from the Asterisk exchange post into a Matrix room. Hookshot rooms stay unencrypted', 'Kubernetes; Asterisk sends webhooks', 'Matrix room state', 'Next'],
      ['Matrix to phone calls: matrix-sip-bridge', 'Answer the house phone line from Element. Experimental: incoming calls only so far', 'Kubernetes, SIP to the exchange on VLAN 200', 'PostgreSQL', 'Later'],
      ['Viber: no bridge', 'There is no maintained open-source Viber bridge, and Viber offers no API for personal chats. Viber stays on the phone until the family moves to Matrix', '–', '–', 'Later'],
      ['Meowlnir or Draupnir', 'Spam and abuse protection once you federate', 'Kubernetes', 'PostgreSQL', 'Later'],
    ])}
    ${appTable('Mail, calendar and contacts', [
      ['Stalwart', 'Your own mail, calendars, contacts and file shares: JMAP, IMAP, SMTP, CalDAV, CardDAV and WebDAV in one server, with spam filtering, DKIM, DMARC and MTA-STS built in', 'Kubernetes; mail ports through the Hetzner HAProxy', 'PostgreSQL, messages on RGW', 'Next'],
      ['Outbound mail relay', 'Sends mail from a Hetzner address with a matching reverse DNS name, so it is not treated as home-ISP spam', 'Stalwart in relay mode on a Hetzner box', 'Queue only', 'Next'],
      ['Roundcube', 'Webmail', 'Kubernetes', 'PostgreSQL', 'Next'],
    ])}
    ${appTable('Social and publishing', [
      ['GoToSocial', 'A small fediverse server for the family: follow and be followed from Mastodon without an account on someone else’s server', 'Kubernetes', 'PostgreSQL, media on RGW', 'Later'],
      ['Bluesky PDS', 'Keep your Bluesky account and posts on your own server', 'Kubernetes', 'RBD', 'Later'],
      ['Pixelfed', 'Share family photos without Instagram', 'Kubernetes', 'PostgreSQL, media on RGW', 'Later'],
      ['PeerTube', 'Your own video channel, federated', 'Kubernetes; transcoding on the media node', 'PostgreSQL, video on RGW', 'Later'],
      ['Umami', 'Privacy-friendly visitor statistics for your websites, no cookies', 'Kubernetes', 'PostgreSQL', 'Later'],
    ])}
    ${appTable('Everyday privacy', [
      ['SearXNG', ai('Private web search for everyone; Open WebUI uses it too', 'Private web search for everyone'), 'Kubernetes', 'None', 'Start'],
      ['LibreTranslate', 'Greek and English translation without sending text to Google', 'Kubernetes', 'None', 'Next'],
      ['Home Assistant Voice', 'Voice control in each room instead of Alexa or Google speakers', 'Voice satellites, with Whisper and Piper above', 'In the VM', 'Next'],
      ['ntfy as a UnifiedPush server', 'Push notifications for Android apps that support it, without Google’s servers', 'Kubernetes (the ntfy already in the plan)', 'RBD', 'Next'],
      ['OwnTracks', 'Family location sharing, only with people who agree to it, kept at home', 'Kubernetes', 'RBD', 'Later'],
      ['Docmost', 'Wiki and notes for the house and your projects, instead of Notion', 'Kubernetes', 'PostgreSQL', 'Later'],
      ['DocuSeal', 'Sign PDFs without DocuSign', 'Kubernetes', 'PostgreSQL', 'Later'],
      ['PrivateBin', 'Share a snippet or secret that expires', 'Kubernetes', 'RBD', 'Later'],
    ])}
    ${AI_ON ? appTable('Local AI', [
      ['vLLM', 'Fast serving with batching, many users at once', 'Server 1: the big model on all eight GPUs. Server 2: mid-size models. Each one a KServe LLMInferenceService behind the llm-d gateway', 'Local NVMe', 'Start'],
      ['Ollama', 'Try a new open model with one command', 'GPU server 2, one GPU or a MIG slice', 'Local NVMe', 'Start'],
      ['Open WebUI', 'Chat interface for the family, with SSO', 'Kubernetes', 'PostgreSQL', 'Start'],
      ['LiteLLM', 'One OpenAI-compatible endpoint: model names like big and small, a key and limits per person', 'Kubernetes', 'PostgreSQL', 'Start'],
      ['Coding agents', 'Kilo Code or a similar agent in your editor, pointed at LiteLLM', 'Your computers; friends over NetBird', 'None', 'Next'],
      ['Text Embeddings Inference', 'Embeddings and reranking for chatting with documents', 'GPU server 2, one MIG slice', 'None', 'Later'],
      ['Qdrant', 'Vector database for chatting with your documents', 'Kubernetes', 'RBD', 'Later'],
      ['ComfyUI', 'Image and video generation; agents can call its API. Custom nodes are pinned and scanned in CI and baked into the image; the Manager cannot install at runtime, safetensors models only', 'GPU server 2, one or two whole GPUs, gVisor, no internet egress', 'NFS', 'Next'],
      ['Langfuse', 'Traces every prompt and tool call, cost per person, scores and evaluations', 'Kubernetes; LiteLLM sends it every call', 'PostgreSQL, ClickHouse, RGW', 'Next'],
      ['Guardrails: Llama Guard or NeMo Guardrails', 'Checks prompts and answers for the family and friends: unsafe content, prompt injection, leaked secrets', 'GPU server 2, one MIG slice, called by LiteLLM', 'None', 'Next'],
      ['garak and promptfoo', 'Nightly red-team of your own models, guardrails and LiteLLM setup; results to DefectDojo', 'Kubernetes CronJob', 'RGW', 'Later'],
      ['LMCache', 'Keeps the KV cache of long agent sessions in the GPU servers’ 3 TB of system RAM, so context is not computed again', 'Inside the vLLM pods', 'Server RAM', 'Next'],
      ['JupyterHub and MLflow', 'Notebooks with a MIG slice through Authentik; experiment and model tracking', 'Kubernetes, GPU server 2 for GPU profiles', 'RBD, PostgreSQL, RGW', 'Later'],
      ['KubeRay with Unsloth or Axolotl', 'LoRA fine-tunes of your own models: your docs, Greek, your code style', 'GPU servers through Kueue, when the chat models allow', 'RGW', 'Later'],
      ['KTransformers or llama.cpp on CPU', 'A second giant MoE model mostly in system RAM when the GPUs are busy. Slow, but it runs', 'GPU server 2, CPU and RAM', 'Local NVMe', 'Later'],
      ['Perplexica', 'A private Perplexity: SearXNG plus the big model, answers with sources', 'Kubernetes', 'RBD', 'Next'],
      ['OpenHands or agent-sandbox', 'Autonomous coding agents in gVisor pods that open pull requests in Gitea', 'Kubernetes, gVisor, egress only to Gitea, Harbor and the package proxies', 'RBD', 'Later'],
      ['ToolHive', 'Approved MCP servers only: a registry, one pod per server, a gateway behind Authentik with per-tool rules and audit logs. Claude Code is locked to it with managed settings', 'Kubernetes operator', 'None', 'Next'],
      ['LLM Matrix bot', 'Ask the local models from any family room in Element', 'Kubernetes, through LiteLLM', 'PostgreSQL', 'Later'],
    ]) : ''}
    ${appTable('Security and supply chain', [
      ['Package proxies: Nexus OSS (or Verdaccio and devpi)', 'Every npm, PyPI, Go, Maven and apt fetch goes through you, cached, scanned and blockable. CI and dev pods get no other way out', 'Kubernetes', 'RGW', 'Next'],
      ['WAF: CrowdSec AppSec', 'Checks every request to a published web service against the OWASP Core Rule Set and CrowdSec’s virtual patches for new CVEs. Run in detection mode for a few weeks and add exclusions for Matrix, Immich uploads, OpenCloud WebDAV and Collabora before blocking. Mail and Element Call’s UDP bypass it: it only understands HTTP', 'Home HAProxy pair, CrowdSec SPOA bouncer; CrowdSec engine on the same hosts', 'Logs to Loki and the SIEM', 'Next'],
      ['DefectDojo', 'One list of findings from Trivy, SonarQube, Dependency-Track, the skill scanners and the red-team jobs', 'Kubernetes', 'PostgreSQL', 'Later'],
      AI_ON && ['Skill and plugin gate', 'Approved Claude Code plugins and agent skills live in a Gitea marketplace repo. A merge request runs SkillSpector and GuardDog, then a person approves. Claude Code only trusts that marketplace through managed settings; Hermes and OpenCode read skills from the same repo', 'Gitea Actions', 'Gitea', 'Next'],
      ['Extension images', 'Plugins for ComfyUI, Open WebUI, Grafana and the other web apps are pinned in Git, scanned in CI and baked into images in Harbor. In-app installs off, read-only filesystems, no internet egress', 'Gitea Actions, Harbor', 'Harbor', 'Next'],
      ['Chaos Mesh', 'Kills pods, cuts networks and fills disks on purpose to prove failover works', 'Test cluster only', 'None', 'Later'],
    ])}
    ${appTable('Games', [
      ['LANCache (monolithic)', 'Caches Steam, Epic, Battle.net, EA, Riot and Windows Update downloads: a game downloads once from the internet, then at LAN speed for every other computer', 'Kubernetes, a LoadBalancer address on VLAN 10', '20 TB dataset on the bulk pool over NFS', 'Next'],
      ['Cache DNS', 'OPNsense Unbound points the game CDNs at the cache, using the uklans cache-domains list', 'OPNsense', 'None', 'Next'],
      ['SteamPrefill', 'Downloads your Steam library into the cache at night, so new updates are already there', 'Kubernetes CronJob', 'None', 'Later'],
      ['Agones', 'Game servers as Kubernetes resources: Minecraft, Valheim and others for friends over NetBird', 'Kubernetes', 'RBD', 'Later'],
    ])}
    ${appTable('Offline and archives', [
      ['Kiwix', 'Offline Wikipedia, Stack Overflow, manuals and more; works from the bunker with the internet down' + (AI_ON ? ', and Open WebUI can search it' : ''), 'Kubernetes', 'ZIM files on NFS', 'Later'],
      ['OpenStreetMap tile server', 'Offline maps of Greece for phones and the house dashboards', 'Kubernetes', 'PostgreSQL, tiles on RBD', 'Later'],
      ['ArchiveBox', 'Saves a copy of every page you bookmark, in case it disappears', 'Kubernetes', 'NFS', 'Later'],
      ['Tube Archivist', 'Keeps the YouTube channels you care about, searchable', 'Kubernetes', 'NFS, Elasticsearch', 'Later'],
    ])}
    ${appTable('Development', [
      ['Gitea (or Forgejo)', 'Git hosting, packages, Actions CI', 'Kubernetes', 'RBD, PostgreSQL', 'Start'],
      ['Gitea Actions runners', 'CI jobs in pods', 'Kubernetes', 'None', 'Start'],
      ['Jenkins', 'Pipelines you already have; agents as pods', 'Kubernetes, Kubernetes plugin', 'RBD', 'Next'],
      ['Renovate', 'Pull requests for new chart and image versions', 'Kubernetes CronJob', 'None', 'Start'],
      ['SonarQube Community Build', 'Code quality and security findings', 'Kubernetes', 'PostgreSQL', 'Next'],
      ['Dependency-Track', 'SBOM inventory and CVE tracking', 'Kubernetes', 'PostgreSQL', 'Later'],
      ['Coder', 'Remote dev workspaces on the big-RAM nodes', 'Kubernetes', 'RBD', 'Later'],
      ['vcluster', 'A throwaway virtual cluster per developer or pull request: cluster-admin inside, nothing outside', 'Test cluster, 2 to 8 GB each', 'RBD', 'Next'],
      ['Argo CD PR previews and Argo Rollouts', 'Every pull request gets its own preview; production deploys as a canary and rolls back on bad metrics', 'Kubernetes', 'None', 'Next'],
      ['Backstage', 'Developer portal: catalog of every service, templates for new ones, links to Gitea, Argo CD and Grafana', 'Kubernetes', 'PostgreSQL', 'Later'],
      ['GlitchTip (or Sentry)', 'Error tracking for your own apps. Sentry wants about 32 GB', 'Kubernetes', 'PostgreSQL', 'Later'],
      ['Build caches in RAM', 'bazel-remote, sccache and Attic for Nix on tmpfs, so CI rebuilds in seconds', 'Kubernetes, next to the runners', 'RAM, RGW behind it', 'Later'],
      ['Data playground', 'Redpanda or Kafka (Strimzi), NATS, Temporal, ClickHouse and Memgraph for knowledge graphs', 'Kubernetes', 'RBD', 'Later'],
    ])}
    ${appTable('Operations and family', [
      ['Homepage', 'One dashboard with every service', 'Kubernetes', 'None', 'Start'],
      ['Uptime Kuma or Gatus', 'Status checks and a status page', 'Kubernetes', 'RBD', 'Start'],
      ['NetBox', 'Document racks, cables, VLANs and addresses', 'Kubernetes', 'PostgreSQL', 'Next'],
      ['Mealie, Actual Budget, FreshRSS, Karakeep', 'Recipes, budget, news feeds, bookmarks', 'Kubernetes', 'RBD', 'Later'],
    ])}

    <h2>Publishing chat and mail from home</h2>
    <ul class="flow">
      <li><b>Matrix federation.</b> A .well-known delegation on your domain points other servers at matrix.&lt;your domain&gt; on port 443, so federation goes through the Hetzner HAProxy like every other published service. No port 8448.</li>
      <li><b>Calls need UDP.</b> Element Call’s media server wants UDP, and HAProxy forwards only TCP. The Hetzner boxes forward its UDP port through the WireGuard tunnel with nftables; the TCP fallback goes through HAProxy.</li>
      <li><b>Mail in.</b> HAProxy passes ports 25, 465, 587 and 993 straight through to Stalwart with the PROXY protocol, so Stalwart sees the real sender address.</li>
      <li><b>Mail out.</b> A Stalwart relay on a Hetzner box sends from its own address, with reverse DNS set in Robot. Hetzner blocks ports 25 and 465 on its Cloud servers; the AX boxes are dedicated servers, but test port 25 before you move your domain.</li>
      <li><b>Bridges.</b> Each bridge logs in as you, so WhatsApp, Meta and the others see a linked device. Every bridged chat becomes a Matrix room, so WhatsApp, Telegram, Messenger, Instagram, Signal and the Meshtastic mesh all land in the same Element inbox. Messages are decrypted on your own server, and a service can still ban an account it does not like.</li>
    </ul>

    <h2>Test cluster (rack 2)</h2>
    <p class="note">A second Proxmox cluster with the same layout as production, on the older R730s, so a change that works on test works on production.</p>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Part</th><th>Pick</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Nodes', '5 × R730, 256 GB RAM each, same NICs', 'Same network, Proxmox and Talos layout as production. Older Intel CPUs, so measure performance on production'],
        ['Proxmox', 'Its own cluster, own corosync on VLAN 140 and 141', 'A test cluster problem never touches production quorum'],
        ['Management', 'Proxmox Datacenter Manager on the R330', 'Both clusters in one view. PDM can move VMs between them if the VMs use the x86-64-v3 CPU type: test is Intel, production is AMD'],
        ['Storage', 'Pools test-vm-disks and test-k8s-rbd on the production Ceph, with quotas', 'Separate cephx users; set quotas so tests cannot fill production. Start with 4 TB each'],
        ['Kubernetes', 'Talos, same shape: 3 control-plane VMs and 5 workers, plus a bare-metal Arm worker in rack 3', 'Own Argo CD Application set pointed at the test overlay. The Kubernetes page draws both clusters'],
        ['Network', 'VLAN 110 services, 131 management, 150 migration', 'No route from VLAN 110 to the production VLANs 10–19'],
        ['Power', 'PDUs C and D on L3, no UPS', 'Shuts down on battery; nothing on it should need to survive an outage'],
      ])}</tbody>
    </table></div>
    <h3 class="sub">How a change flows</h3>
    <ol class="flow">
      <li>Renovate or you open a pull request in Gitea: a new chart version, a Talos or Kubernetes upgrade, a new app.</li>
      <li>It merges to the test overlay first. Argo CD syncs the test cluster.</li>
      <li>Checks run: Argo CD health, Gatus probes, NeuVector and Kyverno reports, a Velero restore test.</li>
      <li>You promote the same commit to the production overlay. Talos and Kubernetes upgrades follow the same order: test cluster first, production a few days later.</li>
    </ol>

    ${AI_ON ? gpuSectionHTML() : mediaSectionHTML()}
    <h2>Bulk storage (rack 2)</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Part</th><th>Pick</th><th>Notes</th></tr></thead>
      <tbody>${rows([
        ['Head', '2U, 12 × 3.5" bays (R730xd LFF class), 256 GB RAM', 'Runs ZFS and Proxmox Backup Server'],
        ['Expansion', '4U, 60-bay SAS JBOD on an external HBA', 'Staggered spin-up so 72 drives do not start at once'],
        ['Disks', '72 × 20 TB: seven RAIDZ2 groups of ten, two hot spares', 'About 1.12 PB after parity, roughly 1 PiB'],
        ['Layout', 'One pool, two datasets: media (NFS) and the PBS datastore', 'Only the PBS dataset is copied off-site; the parents\u2019 NAS cannot hold a petabyte'],
        ['Network', '2 × 10 GbE to switch A, VLAN 22', 'Enough for media streams and nightly backups'],
        ['Tape', 'LTO-9 autoloader, 2U, 16 slots, on a second SAS HBA', 'PBS writes the datastore to tape weekly; a monthly set goes to the parents\u2019 safe, offline'],
        ['M-DISC', 'USB BDXL burner at the desk, 100 GB write-once discs', 'Once a year the photos, documents and a Vaultwarden export, encrypted, in two copies: home and the friend\u2019s house'],
        ['Power', 'About 1 kW', 'Roughly 9 W per drive plus the head and JBOD'],
      ])}</tbody>
    </table></div>

    ${checksHTML('Concept check', [
      ['changed', 'One account everywhere.', 'Samba AD with three domain controllers is the directory; Authentik, Proxmox, OPNsense, the iDRACs, switches, servers and home computers all check it.'],
      ['check', 'Windows Home cannot join.', 'Domain logins need Windows Pro, Enterprise or Education on each PC.'],
      ['check', 'The directory stays out of Kubernetes.', 'If the cluster is down you still need to log in to fix it, so the DCs are VMs plus one on the R330. Everything that only reads the directory runs in Kubernetes.'],
      ['changed', 'Game downloads come from home.', 'LANCache in Kubernetes keeps Steam and the other launchers’ downloads on the bulk pool.'],
      ['changed', 'Matrix, mail and more open-source replacements.', 'Element Server Suite Community for chat and calls, bridges to WhatsApp, Telegram, Messenger, Instagram, Signal and the Meshtastic mesh, Stalwart for mail, calendars and contacts, plus fediverse, search, translation, voice and push services that replace big-tech ones.'],
      ['check', 'Viber cannot be bridged.', 'No maintained open-source bridge exists, so Viber is the one app that stays separate.'],
      ['check', 'ESS Community is for non-commercial use.', 'Element sizes it for communities of up to about 100 users, which suits a family and friends. Synapse alone, or Tuwunel, are the routes past that.'],
      ['changed', 'Ingress through Gateway API.', 'ingress-nginx was retired in March 2026 and gets no more security fixes. NGINX Gateway Fabric implements Gateway API, so routes are written as HTTPRoutes.'],
      ['changed', 'Rack 2 added.', ai('Rack 1 has two free U. Rack 2 holds the test cluster, both GPU servers, the media node and the 1 PB bulk storage.', 'Rack 1 has two free U. Rack 2 holds the test cluster, the media node, the SIEM heavy node and the 1 PB bulk storage, with 16U kept free for GPU servers.')],
      AI_ON && ['changed', 'GPU servers are now HGX B300.', 'Sixteen B300s with NVLink inside each server replace the sixteen PCIe RTX PRO 6000 cards: three times the GPU memory, and big models no longer cross PCIe between cards.'],
      ['changed', 'A media node for video.', ai('The B300 has no video encoder. Jellyfin and Tdarr move to a small Talos worker with two RTX PRO 4000 SFF cards.', 'Jellyfin and Tdarr run on a small Talos worker with two RTX PRO 4000 SFF cards.')],
      AI_ON && ['check', 'Fabric Manager on Talos.', 'HGX systems need Fabric Manager and its NVLink Subnet Manager, which Talos ships as the nvidia-fabricmanager extension. A 1.14 build had a subnet manager crash, fixed in October 2026. Test on one server before you rely on it.'],
      ['check', 'Test pools share production Ceph.', 'That keeps the test cluster identical to production, but heavy test load still uses the same SSDs. If tests start to slow production, give the test nodes six SSDs each and their own Ceph.'],
      ['changed', 'Local backups first.', 'PBS now sits on the bulk storage server, so restores are fast. The parents’ and friend’s PBS keep the off-site copies.'],
      ['changed', 'M-DISC for what cannot be replaced.', 'Photos and documents also go on write-once discs once a year. A third kind of medium that no software can wipe, kept at the friend\u2019s house.'],
      ['changed', 'A tape tier.', 'An LTO-9 autoloader under the SIEM node takes the PBS datastore to tape. Tapes on a shelf cannot be reached by ransomware or a stolen admin login, which the online off-site copies can.'],
      AI_ON && ['check', 'GPU server price.', 'Configured HGX B300 servers were priced at about $551,000 to 600,000 each in late 2026, with lead times of up to several months. The BoM uses €550,000 each, about three quarters of the whole plan. Get quotes, and set the qty to 1 to start with one.'],
      AI_ON && ['check', 'Power and cooling for the GPUs.', 'Both servers at full load draw about 29 kW and turn it into heat. They get two 63 A three-phase circuits, the room gets nine 14 kW ducted units behind a drywall partition, and the grid connection must grow. See the power page.'],
      ['check', 'Home Assistant stays out of Kubernetes.', 'Its add-ons, backups and updates are built for Home Assistant OS. Use a network Zigbee coordinator so the VM can move between nodes.'],
      ['check', 'Frigate stays on the NVR.', 'The cameras live on VLAN 60 with no route to the lab. Frigate on the NVR keeps it that way.'],
      ['ok', 'No separate object store.', 'Ceph RGW provides the S3 buckets for Harbor, Loki, Velero and database backups.'],
    ])}`;

  diagStack = makeDiagram(document.getElementById('stack-diagram'), aiCfg(STACK));
  document.getElementById('stack-reset').addEventListener('click', () => diagStack.reset());
}

VIEW_INITS.push(initSpecs);
