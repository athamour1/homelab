# 5. Kubernetes

*Build order steps 5 and 6. Plan: [Kubernetes](../plan/kubernetes.md), [Specs: Kubernetes on Talos](../plan/specs.md#kubernetes-on-talos), [Platform services](../plan/specs.md#platform-services).*

Four clusters:

| Cluster | OS | Nodes | API address |
| --- | --- | --- | --- |
| Production | Talos 1.14 | 3 control-plane VMs, 10 worker VMs, media-1, gpu-1, gpu-2 | Talos VIP on VLAN 10 |
| Test | Talos 1.14 | 3 control-plane VMs, 5 worker VMs, the Arm server | Talos VIP on VLAN 110 |
| RISC-V lab | k0s | 4 Jupiter 2 boards, each controller and worker | k0s load-balanced VIP on VLAN 202 |
| Arm lab | k0s | 4 Minisforum MS-R1s: 3 controller and worker, 1 worker | k0s load-balanced VIP on VLAN 202 |

**Every change lands on the test cluster first.** If rack 2 is ready, build the test cluster before production and rehearse every step there.

## Addresses used below

| Node | Address |
| --- | --- |
| Production API VIP | 10.10.10.50 |
| cp-1 to cp-3 | 10.10.10.51–53 |
| w-01 to w-10 | 10.10.10.61–70 |
| gpu-1, gpu-2, media-1 | 10.10.10.81, .82, .85 |
| LoadBalancer pool | 10.10.10.200–249 |

## 1. Images

Build the images in the **Talos Image Factory**, one schematic per kind of node:

| Nodes | Extensions |
| --- | --- |
| VMs | `siderolabs/qemu-guest-agent` |
| gpu-1, gpu-2 | AMD microcode, NVIDIA open GPU kernel modules, NVIDIA container toolkit, NVIDIA Fabric Manager, all from the same driver branch |
| media-1 | AMD microcode, NVIDIA open GPU kernel modules, NVIDIA container toolkit |
| Arm server | The generic arm64 image, no extensions |

Blackwell needs NVIDIA's **open** kernel modules. On the B300s, Fabric Manager and its NVLink Subnet Manager must run before CUDA starts, and `ib_umad` must load next to the NVIDIA modules. Use an extensions build that includes the October 2026 subnet-manager fix (siderolabs/extensions issue 1283).

## 2. The VMs

Create them with Terraform (the `bpg/proxmox` provider) from the repo on the R330:

| Role | vCPU | RAM | Disk | NICs |
| --- | --- | --- | --- | --- |
| Control plane | 4 | 16 GB | 100 GB on `vm-disks` | VLAN 10 |
| Worker | 16 | 128 GB | 200 GB on `vm-disks` | VLAN 10, VLAN 20 (Ceph), VLAN 22 (NFS) |

- CPU type `host`, QEMU guest agent on, boot from the factory ISO.
- One control plane on each of nodes 1–3 with a keep-apart HA rule. Workers are pinned two per node and are not HA.

## 3. Talos config with talhelper

Keep `talconfig.yaml` in Git and secrets encrypted with SOPS. The important parts:

```yaml
clusterName: prod
talosVersion: v1.14.0
endpoint: https://10.10.10.50:6443
allowSchedulingOnControlPlanes: false
patches:
  - |-
    cluster:
      network:
        cni:
          name: none
      proxy:
        disabled: true
      apiServer:
        extraArgs:
          oidc-issuer-url: https://auth.int.example.gr/application/o/kubernetes/
          oidc-client-id: kubernetes
          oidc-username-claim: email
          oidc-groups-claim: groups
nodes:
  - hostname: cp-1
    ipAddress: 10.10.10.51
    controlPlane: true
    installDisk: /dev/sda
    networkInterfaces:
      - deviceSelector: { physical: true }
        addresses: [10.10.10.51/24]
        routes: [{ network: 0.0.0.0/0, gateway: 10.10.10.1 }]
        vip: { ip: 10.10.10.50 }
  - hostname: gpu-1
    ipAddress: 10.10.10.81
    controlPlane: false
    nodeLabels: { gpu: b300 }
    nodeTaints: { nvidia.com/gpu: "true:NoSchedule" }
  # ...the rest
```

Then:

```
talhelper gensecret > talsecret.sops.yaml && sops -e -i talsecret.sops.yaml
talhelper genconfig
talosctl apply-config --insecure -n 10.10.10.51 -f clusterconfig/prod-cp-1.yaml   # each node
talosctl bootstrap -n 10.10.10.51 -e 10.10.10.51                                  # once
talosctl kubeconfig -n 10.10.10.51 -e 10.10.10.51
```

The admin kubeconfig and `talosconfig` are **break-glass**: Vaultwarden and KeePassXC, not your laptop's home folder.

## 4. Cilium

Nodes stay `NotReady` until there is a CNI. Install Cilium with the values Talos needs, plus kube-proxy replacement, L2 announcements and WireGuard between nodes:

```
helm install cilium cilium/cilium -n kube-system \
  --set ipam.mode=kubernetes \
  --set kubeProxyReplacement=true \
  --set k8sServiceHost=localhost --set k8sServicePort=7445 \
  --set securityContext.capabilities.ciliumAgent="{CHOWN,KILL,NET_ADMIN,NET_RAW,IPC_LOCK,SYS_ADMIN,SYS_RESOURCE,DAC_OVERRIDE,FOWNER,SETGID,SETUID}" \
  --set securityContext.capabilities.cleanCiliumState="{NET_ADMIN,SYS_ADMIN,SYS_RESOURCE}" \
  --set cgroup.autoMount.enabled=false --set cgroup.hostRoot=/sys/fs/cgroup \
  --set l2announcements.enabled=true --set externalIPs.enabled=true \
  --set encryption.enabled=true --set encryption.type=wireguard \
  --set hubble.relay.enabled=true --set hubble.ui.enabled=true
```

Then the address pool and where to announce it (only on the VLAN 10 interface, never on the Ceph or NFS ones):

```yaml
apiVersion: cilium.io/v2          # v2alpha1 on older Cilium releases
kind: CiliumLoadBalancerIPPool
metadata: { name: vlan10 }
spec:
  blocks: [{ start: 10.10.10.200, stop: 10.10.10.249 }]
---
apiVersion: cilium.io/v2alpha1
kind: CiliumL2AnnouncementPolicy
metadata: { name: vlan10 }
spec:
  interfaces: ["^ens18$"]         # the VLAN 10 NIC; check with talosctl get links
  loadBalancerIPs: true
```

## 5. Argo CD and everything else

Install Argo CD with Helm, then hand it an app-of-apps from the config repo (Gitea later, the GitHub mirror until then). From here on **nothing is installed by hand**. Order the apps with sync waves:

| Wave | Apps |
| --- | --- |
| 0 | Gateway API CRDs, snapshot-controller, cert-manager, trust-manager |
| 1 | Rook (external mode) and ceph-csi, NGINX Gateway Fabric with the `*.int` wildcard Gateway, external-dns |
| 2 | OpenBao, External Secrets Operator, CloudNativePG, Valkey |
| 3 | Authentik, FreeRADIUS, kube-prometheus-stack, Loki and Alloy, ntfy |
| 4 | Harbor, Kyverno and Policy Reporter, NeuVector, Tetragon, Trivy Operator, Velero, metrics-server, Reloader, descheduler, Tempo, Pyroscope and Beyla, Pomerium |
| 5 | NVIDIA GPU Operator (driver and toolkit off) and Network Operator, KServe with llm-d, Kueue |
| 6 | The apps ([chapter 8](08-services.md)) |

### Sandboxes and the audit log

- **gVisor and Kata.** Add the `gvisor` and `kata-containers` system extensions to the worker schematic, then create a `RuntimeClass` for each. A Kyverno policy sets `runtimeClassName: gvisor` on every pod in the untrusted namespaces: ComfyUI, Open WebUI tools, agent sandboxes and CI jobs from forks. Test each app there first; some need Kata instead.
- **API audit log.** Add an audit policy to the Talos control-plane config (`cluster.apiServer.auditPolicy`) and let Alloy ship the log to Loki and the SIEM.

### Rook in external mode

On a Ceph host, run Rook's `create-external-cluster-resources.py` for the `k8s-rbd` pool, the `cephfs` filesystem and the RGW endpoint. It creates restricted cephx users for Kubernetes and prints the values to import. Import them with Rook's `import-external-cluster.sh`, then install the `rook-ceph` and `rook-ceph-cluster` charts with the cluster in external mode. Make `k8s-rbd` the default StorageClass. With Ceph secure mode on ([chapter 6](06-encryption.md)), add `ms_mode=secure` to the RBD map options.

### Signing in with kubectl

Create an OIDC provider and application `kubernetes` in Authentik, then bind AD groups to roles:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata: { name: infra-admins }
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: cluster-admin }
subjects: [{ apiGroup: rbac.authorization.k8s.io, kind: Group, name: infra-admins }]
```

Everyone uses `kubectl oidc-login` (kubelogin). The talosctl kubeconfig stays break-glass, for when Authentik is down.

## 6. The test cluster

The same repo and the same steps on the test Proxmox cluster, with VLAN 110 and its own VIP. The Arm server joins as a bare-metal worker with a taint so only multi-arch, stateless work lands there. It has no Ceph link. OPNsense lets VLAN 110 reach only Gitea and Harbor in production. The plan's [How a change flows](../plan/specs.md#how-a-change-flows) describes the promotion from test to production.

## 7. The RISC-V lab cluster

1. Install Ubuntu on the four Jupiter 2 boards, each with its 1 TB NVMe, on VLAN 202. Connect each board's 10G SFP+ port to the lab 10G switch with a DAC cable.
2. **Build k0s from source** on one board (there are no riscv64 release binaries yet) and keep the binary in Gitea.
3. In `k0sctl.yaml`, all four hosts are `controller+worker` with no taints, the binary uploaded from the R330, `ETCD_UNSUPPORTED_ARCH=riscv64` in every host's environment, and control-plane load balancing (keepalived) with a VIP on VLAN 202.
4. Run `k0sctl apply` from the tools VM or Semaphore. It stays out of Argo CD.
5. Storage is the local-path provisioner on the NVMe. Back up etcd with `k0s backup`.
6. Build images with `docker buildx` for amd64, arm64 and riscv64 and push them to Harbor, so one tag works in every cluster.

## 8. The Arm lab cluster

Four Minisforum MS-R1s (CIX P1, 12 Arm cores, 64 GB ECC, 2× 10GbE each) in two dual 2U mounts in rack 3. They replace the 20 Raspberry Pi blades: 256 GB instead of 160 GB, on 10 GbE.

1. **Firmware first.** Update the UEFI firmware, turn on **ECC** (it costs one eighth of the memory, leaving about 56 GB per node) and set the boot order to the NVMe.
2. **OS.** Install the Debian image Minisforum publishes, with CIX's kernel, on the 2 TB NVMe. Support for the CIX P1 in the mainline kernel is still arriving, so stay on the vendor kernel until it lands.
3. **Network.** One 10GbE port each to the lab 10G switch, VLAN 202, static addresses. The second port stays free.
4. In `k0sctl.yaml`: `al-1` to `al-3` are `controller+worker` with no taints, `al-4` is a `worker`, and control-plane load balancing puts a VIP on VLAN 202. k0s publishes arm64 release binaries, so no build from source.
5. Run `k0sctl apply` from Semaphore, like the RISC-V cluster. It stays out of Argo CD.
6. Storage is the local-path provisioner on the NVMe. Back up etcd with `k0s backup`.
7. **Later: Talos.** The MS-R1 boots UEFI and is Arm SystemReady certified, so Talos' generic arm64 image may boot once its kernel covers the chip. Try it on `al-4` first, as a worker joining nothing.

## Check it works

- `talosctl health` passes on both Talos clusters; `cilium status` is all green and `cilium encrypt status` shows WireGuard.
- A test Service of type LoadBalancer gets an address from the pool and answers from a laptop on VLAN 70.
- A PVC on `k8s-rbd` and one on CephFS bind and survive a pod restart on another node.
- `kubectl get nodes` works through kubelogin with your AD account.
- A pod in an untrusted namespace runs under gVisor (`dmesg` inside it shows the gVisor kernel), and Tetragon logs a test `cat /etc/shadow` in any pod.
- Shut down one Proxmox node: the control plane keeps answering and pods move within about five minutes. See the plan's [When a Proxmox node fails](../plan/kubernetes.md#when-a-proxmox-node-fails).

Next: [6. Encryption everywhere](06-encryption.md)
