# Dify Workflow Generator — Design Document

**Date:** 2026-04-07  
**Status:** Approved

---

## Problem Statement

Building Dify workflows manually requires understanding the DSL format, knowing all node types and their configuration fields, and translating high-level intent into a precise YAML structure. This is error-prone and time-consuming, especially for complex multi-agent workflows with branching logic, iterations, and parallel paths.

This project builds an engineering methodology that allows a developer to describe a workflow in natural language and automatically receive a valid, importable Dify workflow YAML configuration.

---

## Solution Overview

A Claude Code skill (`/dify-workflow`) that orchestrates a 4-agent pipeline:

```
Natural language description
         ↓
  /dify-workflow skill
         ↓
┌─────────────────────────────────────┐
│  Agent 1: Intent Analyst            │
│  Natural language → intent.json     │
├─────────────────────────────────────┤
│  Agent 2: Workflow Architect        │
│  intent.json → design.json          │
├─────────────────────────────────────┤
│  Agent 3: DSL Generator             │
│  design.json → workflow.yaml        │
├─────────────────────────────────────┤
│  Agent 4: Validator                 │
│  workflow.yaml → validated output   │
└─────────────────────────────────────┘
         ↓
  output/{name}.yaml (importable)
```

---

## Architecture

### Skill Entry Point (`plugins/dify-workflow/skill.md`)

The skill is the orchestrator. It:

1. Receives the user's natural language description
2. Creates a timestamped session directory for inter-agent communication
3. Invokes 4 agents sequentially, passing outputs as file paths
4. Runs a machine schema validator between stages 3 and 4
5. Implements retry logic (max 3 attempts) if validation fails
6. Delivers the final YAML to `output/`

### Agent 1: Intent Analyst

**Input:** Natural language description  
**Output:** `session/{ts}/intent.json`  
**Tools:** AskUserQuestion (for clarification), Read, Write  
**Prompt:** `plugins/dify-workflow/prompts/intent-analyst.md`

Produces a structured JSON capturing: workflow name, trigger type (workflow/advanced-chat), input variables, component list with roles and data dependencies, output format, constraints, and pattern hints.

### Agent 2: Workflow Architect

**Input:** `intent.json` + `dify-knowledge/patterns.md` + `dify-knowledge/nodes.md`  
**Output:** `session/{ts}/design.json`  
**Tools:** Read, Write  
**Prompt:** `plugins/dify-workflow/prompts/architect.md`

Produces a node graph with semantic IDs, exact positions, data flow mappings (which node outputs connect to which node inputs), and edge definitions including branch handles.

### Agent 3: DSL Generator

**Input:** `design.json` + `dify-knowledge/dsl-schema.md` + `dify-knowledge/nodes.md` + `dify-knowledge/examples/rag-basic.yaml`  
**Output:** `session/{ts}/workflow.yaml`  
**Tools:** Read, Write  
**Prompt:** `plugins/dify-workflow/prompts/dsl-generator.md`

Translates the design into a complete, valid Dify YAML. Uses the knowledge base as grounding to ensure all required fields are present and correctly formatted.

### Agent 4: Validator

**Input:** `workflow.yaml` + `schema-errors.json` (machine validator output) + DSL knowledge base  
**Output:** `session/{ts}/validation-report.md` + `output/{name}.yaml`  
**Tools:** Read, Edit, Write, Bash  
**Prompt:** `plugins/dify-workflow/prompts/validator.md`

Runs structural validation, auto-fixes common issues (missing positionAbsolute, wrong edge fields, incorrect selected values), and produces a report distinguishing fixed issues from manual actions required.

---

## Communication Mechanism

Agents communicate through the file system via a shared session directory:

```
plugins/dify-workflow/session/{YYYYMMDD_HHMMSS}/
├── intent.json         # Agent 1 output → Agent 2 input
├── design.json         # Agent 2 output → Agent 3 input
├── workflow.yaml       # Agent 3 output → Agent 4 input
├── schema-errors.json  # Machine validator output → Agent 4 input
└── validation-report.md # Agent 4 output → user review
```

The skill (main thread) reads each output file before invoking the next agent, serving as a synchronization point and allowing retry logic to be applied at each stage boundary.

---

## Knowledge Base

The `dify-knowledge/` directory is the core knowledge substrate that grounds all agents in accurate Dify DSL facts:

| File                            | Purpose                                                       |
| ------------------------------- | ------------------------------------------------------------- |
| `nodes.md`                      | All 13 node types with exact YAML field specs                 |
| `dsl-schema.md`                 | Top-level structure, node/edge common fields, variable syntax |
| `patterns.md`                   | 5 workflow patterns with node recipes                         |
| `examples/rag-basic.yaml`       | Working RAG workflow (4 nodes, verified importable)           |
| `examples/parallel-branch.yaml` | Working parallel branch workflow (verified importable)        |
| `examples/agent-loop.yaml`      | Agent loop pattern placeholder                                |

**Maintenance:** When Dify releases updates that change the DSL format, only the knowledge base files need updating. Agent prompts and the skill orchestrator are format-agnostic.

---

## Validation Strategy

Two-layer validation:

1. **Machine layer** (`validate-schema.js`): Structural checks — required fields, node type validity, edge source/target references, start/end node counts. Fast and deterministic.

2. **LLM layer** (Agent 4): Semantic checks — variable reference correctness, data flow consistency, auto-fixing common issues. Produces a human-readable report.

Retry: If LLM validation finds non-manual errors, Agent 3 is re-invoked with the error list as additional context. Maximum 3 total attempts.

---

## Supported Workflow Patterns

1. **Basic RAG Q&A** — start → knowledge-retrieval → llm → end
2. **Question Classification + Routing** — question-classifier with multiple branches
3. **Agent Loop** — iteration over tool calls with synthesis
4. **Parallel Branch + Aggregation** — multiple parallel nodes → variable-aggregator
5. **Conditional Routing with Fallback** — if-else with two outcome paths

---

## Verification

End-to-end test command:

```
/dify-workflow 帮我做一个 RAG 问答工作流，用户输入问题，从知识库检索后用 GPT-4o 回答
```

Success criteria:

- All 4 agents complete without errors
- `output/rag-*.yaml` is created
- `node validate-schema.js output/rag-*.yaml` returns `"valid": true`
- File imports successfully into Dify (Studio → Import DSL)

---

## Future Upgrade Path (MCP Server)

The current design (Skill + file-based communication) is Phase 1. Phase 2 would expose the same pipeline as an MCP server:

- `analyze_requirements(description)` → intent JSON
- `design_workflow(intent)` → node graph
- `generate_dsl(design)` → YAML string
- `validate_dsl(yaml)` → validation result
- `deploy_workflow(yaml)` → Dify API call (when API access is available)

The knowledge base format and agent prompt structure are already designed to be MCP-compatible. The migration path requires wrapping each agent as a tool function, not rewriting the logic.
