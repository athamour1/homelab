// Kubernetes page: the two Talos clusters and the RISC-V and Arm k0s lab clusters drawn node by node, grouped by the machine each node runs on,
// with the node pools, how pods find their node and what happens when a Proxmox host fails.
const K8S_ROLES = {
  cp: { label: 'Control plane', size: '4 vCPU · 16 GB', color: COL.mgmt },
  w: { label: 'Worker', size: '16 vCPU · 128 GB', color: COL.compute },
  gpu: { label: 'GPU worker', size: '8 × B300 · 3 TB RAM', color: COL.gen },
  media: { label: 'Media worker', size: '2 × RTX PRO 4000 · 128 GB', color: COL.wifi },
  arm: { label: 'Arm worker', size: '128 Arm cores · 256 GB', color: COL.retro },
  rvc: { label: 'RISC-V controller + worker', size: '8 RISC-V cores · 32 GB', color: COL.remote },
  alc: { label: 'Arm lab controller + worker', size: '12 Arm cores · 64 GB', color: COL.backup },
  alw: { label: 'Arm lab worker', size: '12 Arm cores · 64 GB', color: COL.tunnel },
};

const K8S_CLUSTERS = [
  {
    name: 'Production cluster',
    meta: 'Talos 1.14. VMs on the production Proxmox cluster in rack 1, bare-metal workers in rack 2. API on a Talos VIP on VLAN 10.',
    hosts: [
      { label: 'Proxmox node 1', nodes: [['cp-1', 'cp'], ['w-01', 'w'], ['w-02', 'w']] },
      { label: 'Proxmox node 2', nodes: [['cp-2', 'cp'], ['w-03', 'w'], ['w-04', 'w']] },
      { label: 'Proxmox node 3', nodes: [['cp-3', 'cp'], ['w-05', 'w'], ['w-06', 'w']] },
      { label: 'Proxmox node 4', nodes: [['w-07', 'w'], ['w-08', 'w']] },
      { label: 'Proxmox node 5', nodes: [['w-09', 'w'], ['w-10', 'w']] },
      { label: 'Bare metal · rack 2', metal: true, nodes: [['gpu-1', 'gpu', 'on'], ['gpu-2', 'gpu', 'on'], ['media-1', 'media']] },
    ],
  },
  {
    name: 'Test cluster',
    meta: 'Talos 1.14. VMs on the test Proxmox cluster in rack 2, one bare-metal Arm worker in rack 3. API on a Talos VIP on VLAN 110.',
    hosts: [
      { label: 'Test node 1', nodes: [['tcp-1', 'cp'], ['tw-1', 'w']] },
      { label: 'Test node 2', nodes: [['tcp-2', 'cp'], ['tw-2', 'w']] },
      { label: 'Test node 3', nodes: [['tcp-3', 'cp'], ['tw-3', 'w']] },
      { label: 'Test node 4', nodes: [['tw-4', 'w']] },
      { label: 'Test node 5', nodes: [['tw-5', 'w']] },
      { label: 'Bare metal · rack 3', metal: true, nodes: [['arm-1', 'arm']] },
    ],
  },
  {
    name: 'RISC-V lab cluster',
    meta: 'k0s built from source for riscv64, on four Milk-V Jupiter 2 boards in rack 3. Every board is a controller that also runs pods. API on a virtual IP on VLAN 202.',
    hosts: [
      { label: 'Board 1 · rack 3', metal: true, nodes: [['rv-1', 'rvc']] },
      { label: 'Board 2 · rack 3', metal: true, nodes: [['rv-2', 'rvc']] },
      { label: 'Board 3 · rack 3', metal: true, nodes: [['rv-3', 'rvc']] },
      { label: 'Board 4 · rack 3', metal: true, nodes: [['rv-4', 'rvc']] },
    ],
  },
  {
    name: 'Arm lab cluster',
    meta: 'k0s on four Minisforum MS-R1 mini PCs in rack 3: 12 Arm cores and 64 GB ECC each, 10 GbE. Three are controllers that also run pods, the fourth is a worker. API on a virtual IP on VLAN 202.',
    hosts: [
      { label: 'MS-R1 1 · rack 3', metal: true, nodes: [['al-1', 'alc']] },
      { label: 'MS-R1 2 · rack 3', metal: true, nodes: [['al-2', 'alc']] },
      { label: 'MS-R1 3 · rack 3', metal: true, nodes: [['al-3', 'alc']] },
      { label: 'MS-R1 4 · rack 3', metal: true, nodes: [['al-4', 'alw']] },
    ],
  },
];

function k8sClusterHTML(c) {
  const hosts = c.hosts.map(h => {
    const nodes = h.nodes.filter(([, , a]) => !a || (a === 'on') === AI_ON);
    if (!nodes.length) return '';
    return `<div class="khost${h.metal ? ' metal' : ''}"><h4>${esc(h.label)}</h4>${nodes.map(([n, r]) => {
      const role = K8S_ROLES[r];
      return `<div class="knode" style="--c:${role.color}"><b>${esc(n)}</b>${esc(role.label)}<br><span class="sz">${esc(role.size)}</span></div>`;
    }).join('')}</div>`;
  }).join('');
  const count = c.hosts.reduce((t, h) => t + h.nodes.filter(([, , a]) => !a || (a === 'on') === AI_ON).length, 0);
  return `<div class="kcluster"><h3>${esc(c.name)} · ${count} nodes</h3><p class="meta">${esc(c.meta)}</p><div class="kgrid">${hosts}</div></div>`;
}

function initK8s() {
  const host = document.getElementById('k8s');
  const legend = Object.entries(K8S_ROLES).filter(([r]) => r !== 'gpu' || AI_ON)
    .map(([, v]) => `<span style="--c:${v.color}">${esc(v.label)}</span>`).join('');
  host.innerHTML = `
    <h2>Kubernetes clusters</h2>
    <p class="note">Two Talos clusters and two small k0s lab clusters, RISC-V and Arm, drawn node by node and grouped by the machine each node runs on. In the Talos clusters, control planes and general workers are VMs and the special nodes run on bare metal. The lab clusters are four machines each, on their own.</p>
    <div class="cards">
      <div class="card"><div class="k">Production cluster</div><div class="v">${ai('16 nodes', '14 nodes')}</div><div class="s">${ai('3 control plane, 10 workers, the media node and 2 GPU servers', '3 control plane, 10 workers and the media node')}</div></div>
      <div class="card"><div class="k">Test cluster</div><div class="v">9 nodes</div><div class="s">3 control plane, 5 workers and the Arm worker in rack 3</div></div>
      <div class="card"><div class="k">RISC-V lab cluster</div><div class="v">4 nodes</div><div class="s">k0s on four Jupiter 2 boards, each one a controller that also runs pods</div></div>
      <div class="card"><div class="k">Arm lab cluster</div><div class="v">4 nodes</div><div class="s">k0s on four MS-R1s: 48 Arm cores and 256 GB</div></div>
      <div class="card"><div class="k">Special nodes</div><div class="v">${ai('4', '2')}</div><div class="s">${ai('2 GPU servers, the media node and the Arm worker', 'The media node and the Arm worker')}</div></div>
      <div class="card"><div class="k">Worker RAM</div><div class="v">${ai('7.4 TB', '1.4 TB')}</div><div class="s">Production: 10 workers 1.28 TB, media node 128 GB${ai(', GPU servers 6 TB')}. Test: 896 GB. RISC-V: 128 GB. Arm lab: 256 GB</div></div>
    </div>
    <div class="klegend">${legend}</div>
    ${K8S_CLUSTERS.map(k8sClusterHTML).join('')}

    <h2>Node pools</h2>
    <div class="scroll"><table class="stack">
      <thead><tr><th>Pool</th><th>Cluster</th><th>Nodes</th><th>Label</th><th>Taint</th><th>Runs there</th></tr></thead>
      <tbody>${rows([
        ['Control plane', 'Both Talos', '3 VMs each', 'node-role.kubernetes.io/control-plane', 'NoSchedule (Talos default)', 'etcd, the API server, scheduler and controllers. No apps'],
        ['General workers', 'Production', '10 VMs, two per Proxmox node', 'topology.kubernetes.io/zone = its Proxmox node', 'None', 'Every app without special needs'],
        AI_ON && ['GPU', 'Production', '2 HGX B300 servers', 'gpu=b300', 'nvidia.com/gpu:NoSchedule', 'vLLM through KServe and llm-d, Ollama, ComfyUI, embeddings, guardrails, Whisper; Kueue queues the jobs'],
        ['Media', 'Production', 'The media node', 'gpu=media', 'nvidia.com/gpu:NoSchedule', ai('Jellyfin, Tdarr, Immich machine learning', 'Jellyfin, Tdarr, Immich machine learning, Whisper')],
        ['Test workers', 'Test', '5 VMs, one per test node', 'topology.kubernetes.io/zone = its test node', 'None', 'The same apps as production, from the test overlay'],
        ['Arm', 'Test', 'The Ampere server in rack 3', 'kubernetes.io/arch=arm64 (set by Kubernetes)', 'arch=arm64:NoSchedule', 'Native arm64 CI builds and multi-arch image tests'],
        ['Arm lab', 'Arm lab', '4 MS-R1s: 3 controller + worker, 1 worker', 'kubernetes.io/arch=arm64 (set by Kubernetes)', 'None: every node is Arm', 'Big-memory arm64 work: Gitea Actions runners, Hercules, emulators, BGP labs'],
        ['RISC-V', 'RISC-V lab', '4 boards, all controller + worker', 'kubernetes.io/arch=riscv64 (set by Kubernetes)', 'None: every node is RISC-V', 'riscv64 builds, ports of your own apps, benchmarks against Arm and x86'],
      ])}</tbody>
    </table></div>

    <h2>How a pod finds its node</h2>
    <ol class="flow">
      <li><b>Ordinary apps.</b> They land on the general workers. A topology spread constraint on the zone label puts replicas on different Proxmox nodes, not just different VMs.</li>
      <li><b>Untrusted code.</b> In the namespaces that run other people’s code (ComfyUI nodes, Open WebUI tools, agent sandboxes, CI from forks) Kyverno sets runtimeClassName: gvisor, so the pod gets its own kernel. Kata is the fallback for apps gVisor cannot run.</li>
      ${ai('<li><b>GPU apps.</b> A GPU limit, a toleration for nvidia.com/gpu and the node selector gpu: b300. Video apps use gpu: media instead.</li>', '<li><b>Video apps.</b> A GPU limit, a toleration for nvidia.com/gpu and the node selector gpu: media.</li>')}
      <li><b>Arm jobs.</b> A toleration for arch=arm64 and the node selector kubernetes.io/arch: arm64. The image must include an arm64 build; Harbor keeps both architectures under one tag.</li>
      <li><b>Control planes.</b> Nothing else runs there. Talos keeps the taint on.</li>
    </ol>

    <h2>The RISC-V lab cluster</h2>
    <ul class="flow">
      <li><b>Why its own cluster.</b> Talos has no RISC-V build, and the Talos clusters run agents on every node (networking, storage, monitoring) that mostly have no riscv64 images. A RISC-V node there would never become Ready. On its own, it can break without touching anything else.</li>
      <li><b>k0s.</b> k0s compiles for RISC-V but publishes no riscv64 release binaries yet, so build it once on a board and keep the binary in Gitea. etcd refuses to start on riscv64 unless ETCD_UNSUPPORTED_ARCH=riscv64 is set, so set it on all four boards.</li>
      <li><b>Shape.</b> All four boards are controller+worker with no taint, so etcd has four members. That survives one board failing, the same as three members would: an even count adds no tolerance, only one more member to agree. Back up etcd with k0s backup.</li>
      <li><b>API address.</b> k0s control plane load balancing puts a virtual IP on VLAN 202 that moves between the boards, so kubectl and the nodes keep working when one is down.</li>
      <li><b>Managed from the R330.</b> A k0sctl config in Git, run from the Docker VM or as a Semaphore task. It stays out of the production Argo CD.</li>
      <li><b>Storage.</b> Each board gets a 1 TB NVMe in its M.2 slot for the local-path provisioner and the image cache. No Ceph.</li>
      <li><b>Images.</b> Expect to build many yourself. Build with docker buildx for amd64, arm64 and riscv64 and push them to Harbor, so the same tag works in all three clusters.</li>
      <li><b>Network.</b> VLAN 202 through the lab 10G switch, on the boards’ own SFP+ ports. OPNsense lets it reach only the package mirrors, Gitea and Harbor.</li>
    </ul>

    <h2>The Arm lab cluster</h2>
    <ul class="flow">
      <li><b>Why.</b> Four Minisforum MS-R1s replace the 20 Raspberry Pi blades: 48 Arm cores and 256 GB of ECC memory in 4U on 10 GbE, where the 20 Pis had 160 GB on 1 GbE. With the RAM shortage, Pis with lots of memory stopped being cheap.</li>
      <li><b>Why k0s and not Talos, for now.</b> The MS-R1 boots UEFI and is Arm SystemReady certified, so Talos’ generic arm64 image may well boot. But support for its CIX P1 chip in the mainline kernel is still arriving. Start with the Debian image Minisforum ships and k0s, the same tools as the RISC-V cluster. Try Talos on node 4 once its kernel covers the chip.</li>
      <li><b>Shape.</b> Three controllers that also run pods and one worker, so etcd has three members and survives one node failing. k0s control plane load balancing puts the API on a virtual IP on VLAN 202.</li>
      <li><b>ECC on.</b> It costs one eighth of the memory, so each node keeps about 56 GB. Worth it for a cluster that runs for months.</li>
      <li><b>Storage.</b> A 2 TB NVMe in each for the local-path provisioner and the image cache. No Ceph link; keep state in Gitea, Harbor and the bulk storage.</li>
      <li><b>Network.</b> One 10GbE port each to the lab 10G switch on VLAN 202, the second port free. Same OPNsense rules as the RISC-V cluster.</li>
      <li><b>Managed from the R330.</b> Its own k0sctl config in Git, run from Semaphore, outside the production Argo CD.</li>
    </ul>

    <h2>When a Proxmox node fails</h2>
    <ul class="flow">
      <li>Control-plane VMs are Proxmox HA resources with a keep-apart rule. etcd keeps working with 2 of 3, and the lost one restarts on another node after a couple of minutes.</li>
      <li>Workers are pinned two per node and are not HA. Kubernetes moves their pods after its default 5-minute wait, which you can shorten per app.</li>
      <li>The other four nodes keep about 20% spare RAM and CPU to take those pods.</li>
      <li>A single-replica app with an RBD volume waits for the node to return. For a long outage, mark the node with the node.kubernetes.io/out-of-service taint and it moves.</li>
    </ul>

    ${checksHTML('Concept check', [
      ['changed', 'Arm worker added to the test cluster.', 'An Ampere Altra Max server in rack 3 joins the test cluster as a bare-metal arm64 node. Talos runs on UEFI Arm servers with its generic arm64 image.'],
      ['check', 'Multi-arch images.', 'A pod only runs on the Arm node if its image has an arm64 build. Build both architectures in CI and push multi-arch manifests to Harbor.'],
      ['check', 'The Arm runner needs two holes.', 'VLAN 110 has no route to production. For CI builds on the Arm node, let it reach only Gitea and Harbor through OPNsense.'],
      ['check', 'The Arm node has no Ceph link.', 'It only reaches the test services VLAN, so keep it to stateless work: builds, tests and caches. The taint keeps everything else off it.'],
      AI_ON && ['check', 'GPU nodes exist only in production.', 'Test GPU changes in their own namespace on production, limited to one GPU, before rolling them out.'],
      ['changed', 'An Arm lab cluster replaces the Pi blades.', 'Four MS-R1s with 64 GB each give 256 GB of Arm in 4U on 10 GbE, as a fourth, separate k0s cluster.'],
      ['check', 'The MS-R1 kernel.', 'CIX P1 support in the mainline kernel is still arriving. Stay on the vendor kernel until it lands, and test Talos on one node before moving the cluster.'],
      ['changed', 'RISC-V gets its own cluster.', 'The four Jupiter 2 boards run k0s as a third cluster instead of joining Talos, which builds for x86 and arm64 only.'],
      ['check', 'Expect missing images.', 'Many charts have no riscv64 image yet. Start with your own small apps, and build what is missing into Harbor.'],
      ['check', 'Four etcd members.', 'Quorum is 3 of 4, so one board can fail; two down stops the API. Three controllers plus one worker would tolerate the same. Keep etcd backups on the bulk storage.'],
      ['ok', 'Same shape in both clusters.', 'Three control planes and the same worker size, so a change that works on test behaves the same on production.'],
    ])}`;
}

VIEW_INITS.push(initK8s);
