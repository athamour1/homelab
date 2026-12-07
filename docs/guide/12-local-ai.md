# 12. Local AI

*Build order step 18. AI setup only. Plan: [Specs: GPU servers](../plan/specs.md#gpu-servers-rack-2), [Kubernetes](../plan/kubernetes.md), [Power](../plan/power.md).*

Two air-cooled **HGX B300** servers: 16 GPUs and 4.6 TB of GPU memory, as bare-metal Talos workers in the production cluster. Server 1 runs one big model on all eight GPUs; server 2 runs mid-size models, ComfyUI and small jobs on MIG slices.

## Before you order

They are roughly three quarters of the whole plan's cost, so each of these is a go or no-go:

- [ ] Quotes for two configured servers (2026 reports: $400,000 to 550,000 each). The BoM quantity is editable; you can start with one.
- [ ] ΔΕΔΔΗΕ **No 5** grid connection approved ([chapter 11](11-power.md)).
- [ ] Two three-phase 63 A circuits for PDUs E and F.
- [ ] Cooling for about 29 kW from the pair at full load: the six ducted units and the drywall partition on the [Room page](../plan/server-room.md) are in and tested.
- [ ] A structural engineer has signed off the floor for about 800 kg in rack 2, and you have a server lift for the 119 kg chassis.
- [ ] Rack 2 is 1200 mm deep.

## Install

The plan's [How to use them](../plan/specs.md#how-to-use-them) has the full sequence. In short:

1. **Image:** a bare-metal Talos Image Factory schematic with the NVIDIA open kernel modules, container toolkit and Fabric Manager on one driver version, plus AMD microcode. Save the schematic ID in Gitea; every upgrade uses it.
2. **Join:** boot the ISO from the BMC, apply a worker config patch with the install disk, the schematic, the kernel modules (`nvidia`, `nvidia_uvm`, `nvidia_drm`, `nvidia_modeset`, `ib_umad`), the label `gpu=b300` and the taint `nvidia.com/gpu:NoSchedule`.
3. **Check:** `talosctl get extensions` lists the NVIDIA extensions; a pod running `nvidia-smi` sees eight B300s; Fabric Manager reports the NVLink fabric ready.
4. **Add-ons:** the GPU Operator with its driver and toolkit **off** (Talos ships them), the Network Operator for the eight 800G rails, and a Kyverno policy so only approved namespaces may tolerate the GPU taint.
5. **Serving:** **KServe with llm-d** for the language models, and **Kueue** for GPU quotas and queues. Pin both versions: their LLM APIs are still alpha or beta, so upgrade in the GPU test namespace first. Check that NGINX Gateway Fabric supports the Gateway API Inference Extension; if not, run Envoy Gateway or kgateway just for inference.

## Serve

| Piece | Where | Notes |
| --- | --- | --- |
| vLLM, big model | Server 1, all 8 GPUs | 0.7 to 1 trillion parameters at 8-bit or 4-bit. A KServe `LLMInferenceService` |
| vLLM, mid-size models | Server 2, 4 GPUs | Coding and chat sub-agents. One `LLMInferenceService` each |
| llm-d inference gateway | Kubernetes | Sends each request to the vLLM pod that already holds its prefix in cache |
| LMCache | Inside the vLLM pods | Keeps long agent sessions' KV cache in the servers' 3 TB of system RAM |
| ComfyUI | Server 2, 2 GPUs | Image and video, never slows the language models. Pinned, scanned nodes baked into the image; gVisor; no internet egress; safetensors models only |
| Embeddings, reranker, Whisper, Ollama, guardrails | Server 2, MIG slices of 1 GPU | |
| LiteLLM | Kubernetes | One OpenAI-compatible endpoint in front of the llm-d gateway; models named `big` and `small`; a key and limits per person; falls back from `big` to `small` when server 1 is down |
| Open WebUI | Kubernetes | Chat for the family, Authentik sign-in, SearXNG for web search. Users cannot add Tools; admins load approved ones |
| Langfuse | Kubernetes | Traces every prompt and tool call from LiteLLM, cost per person |

Each language model is an `LLMInferenceService` in Git; its pod template carries the three GPU settings and KServe creates the pods, routing and rollouts. Every other GPU app's Helm values set them directly: a GPU limit, a toleration for the taint and a node selector (`gpu: b300`). The toleration only lets the pod in; the selector and the limit pull it there.

## Keep it safe

- **Guardrails.** Llama Guard or NeMo Guardrails on a MIG slice, called by LiteLLM on every prompt and answer.
- **Approved extensions only.** Claude Code plugins and agent skills come from a Gitea marketplace repo; a merge request runs SkillSpector and GuardDog, then a person approves. Claude Code's managed settings allow only that marketplace (`strictKnownMarketplaces`) and only the ToolHive gateway as an MCP server (`allowedMcpServers` with `allowManagedMcpServersOnly`). Hermes and OpenCode read skills from the same repo; they have no lock, so check their configs from time to time.
- **MCP servers** run in **ToolHive**: one pod per approved server, a gateway behind Authentik with per-tool rules and audit logs. Its gateway serves every tool to anyone who reaches it unless you configure access, so set that up first.
- **Red-team nightly** with garak and promptfoo against your own models and LiteLLM setup.

## Later

JupyterHub and MLflow with MIG profiles; KubeRay with Unsloth or Axolotl for LoRA fine-tunes through Kueue; KTransformers or llama.cpp for a second giant model in system RAM; Perplexica; OpenHands or agent-sandbox in gVisor pods that open pull requests; an LLM bot in Matrix.

## Measure

Before you rely on it, run the same benchmark (`vllm bench serve`, for example) against a cloud provider and your servers. Compare tokens per second per user and time to first token. The plan's capacity figures are estimates, not measurements.

Next: [13. Retro lab, Arm and RISC-V](13-retro-lab.md)
