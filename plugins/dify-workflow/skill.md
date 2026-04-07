---
name: dify-workflow
description: Generate a Dify workflow YAML file from a natural language description. Runs a 4-agent pipeline: intent analysis → architecture design → DSL generation → validation. Output is a ready-to-import Dify workflow YAML file.
trigger: /dify-workflow
---

# Dify Workflow Generator

Converts a natural language description into a valid, importable Dify workflow YAML file.

## How to Use

```
/dify-workflow <natural language description of the workflow you want>
```

Example:

```
/dify-workflow 帮我做一个 RAG 问答工作流，用户输入问题，从知识库检索后用 GPT-4o 回答，如果置信度低就回复"我不确定"
```

---

## Orchestration Logic

### Prerequisites Check

Before starting, verify the knowledge base exists:

```bash
ls "/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/nodes.md"
```

If the file is missing, stop and tell the user:

> "Knowledge base not found at `dify-knowledge/`. Please ensure the project is set up correctly."

### Setup Session Directory

```bash
SESSION_DIR="/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/session/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$SESSION_DIR"
echo "Session: $SESSION_DIR"
```

### Stage 1: Intent Analysis

Tell the user: "🔍 Stage 1/4: Analyzing your requirements..."

Spawn a subagent with this prompt (replace `{USER_DESCRIPTION}` and `{SESSION_DIR}` with actual values):

```
You are the Intent Analyst agent for a Dify workflow generator.

The user wants to build a Dify workflow with this description:
---
{USER_DESCRIPTION}
---

Your full instructions are in:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/intent-analyst.md

Read that file first, then follow the process described in it.

Session directory: {SESSION_DIR}
Write your output to: {SESSION_DIR}/intent.json
```

After the agent completes, verify `{SESSION_DIR}/intent.json` exists:

```bash
ls "{SESSION_DIR}/intent.json"
```

If missing, the agent failed — retry once with a more capable model.

### Stage 2: Workflow Architecture

Tell the user: "🏗️ Stage 2/4: Designing workflow architecture..."

Spawn a subagent with this prompt:

```
You are the Workflow Architect agent for a Dify workflow generator.

Your full instructions are in:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/architect.md

Read that file first, then follow the process.

Input: {SESSION_DIR}/intent.json
Knowledge base root: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/

Write your output to: {SESSION_DIR}/design.json
```

Verify `{SESSION_DIR}/design.json` exists after completion.

### Stage 3: DSL Generation

Tell the user: "⚙️ Stage 3/4: Generating Dify YAML..."

Spawn a subagent with this prompt:

```
You are the DSL Generator agent for a Dify workflow generator.

Your full instructions are in:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/dsl-generator.md

Read that file first, then follow the process.

Input: {SESSION_DIR}/design.json
Knowledge base root: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/
Reference example: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/examples/rag-basic.yaml

Write your output to: {SESSION_DIR}/workflow.yaml
```

Verify `{SESSION_DIR}/workflow.yaml` exists after completion.

### Stage 4: Validation

Tell the user: "✅ Stage 4/4: Validating and finalizing..."

First, run the machine validator:

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/scripts"
node validate-schema.js "{SESSION_DIR}/workflow.yaml" > "{SESSION_DIR}/schema-errors.json" 2>&1 || true
cat "{SESSION_DIR}/schema-errors.json"
```

Then spawn a validator subagent:

```
You are the Validator agent for a Dify workflow generator.

Your full instructions are in:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/validator.md

Read that file first, then follow the process.

Input YAML: {SESSION_DIR}/workflow.yaml
Schema validation output: {SESSION_DIR}/schema-errors.json
Knowledge base: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/
Output directory: /Users/raozhiheng/Desktop/project/dify assisant/output/

Write:
1. Validation report → {SESSION_DIR}/validation-report.md
2. Final YAML → /Users/raozhiheng/Desktop/project/dify assisant/output/{workflow-name}.yaml
```

### Retry Logic

If the validation report shows FAILED status with non-manual errors:

1. Read `{SESSION_DIR}/validation-report.md`
2. Re-run Stage 3 with this additional context appended:
   > "Previous generation attempt had these issues: {error list from report}. Fix all of these."
3. Re-run Stage 4
4. Maximum 3 total attempts (including the first)

### Completion Message

After successful validation, tell the user:

```
✅ Workflow generated successfully!

📄 Output: output/{workflow-name}.yaml

To import into Dify:
1. Open your Dify workspace → Studio
2. Create App → Import DSL file
3. Select: output/{workflow-name}.yaml
4. Review validation report for any manual steps needed:
   session/{timestamp}/validation-report.md
```

---

## File Locations

| Purpose            | Path                                               |
| ------------------ | -------------------------------------------------- |
| Agent prompts      | `plugins/dify-workflow/prompts/`                   |
| Knowledge base     | `dify-knowledge/`                                  |
| Validation script  | `plugins/dify-workflow/scripts/validate-schema.js` |
| Session temp files | `plugins/dify-workflow/session/{timestamp}/`       |
| Final output       | `output/{workflow-name}.yaml`                      |
