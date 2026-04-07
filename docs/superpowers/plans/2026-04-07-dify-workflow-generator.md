# Dify Workflow Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Claude Code skill (`/dify-workflow`) that converts natural language descriptions into valid, importable Dify workflow YAML files via a 4-agent pipeline.

**Architecture:** A `skill.md` orchestrates 4 sequential sub-agents: intent analyst → workflow architect → DSL generator → validator. Agents communicate through shared JSON/YAML files in a timestamped session directory. A local knowledge base (`dify-knowledge/`) provides DSL schema, node specs, and patterns as grounding context.

**Tech Stack:** Claude Code skills/agents, Markdown prompt files, Node.js + ajv (schema validation), Dify DSL v0.1.0 YAML format

---

## File Map

| File                                                        | Responsibility                                       |
| ----------------------------------------------------------- | ---------------------------------------------------- |
| `plugins/dify-workflow/skill.md`                            | Skill entry point — pipeline orchestration logic     |
| `plugins/dify-workflow/prompts/intent-analyst.md`           | Agent 1 prompt: natural language → structured intent |
| `plugins/dify-workflow/prompts/architect.md`                | Agent 2 prompt: intent → node graph design           |
| `plugins/dify-workflow/prompts/dsl-generator.md`            | Agent 3 prompt: node graph → Dify YAML               |
| `plugins/dify-workflow/prompts/validator.md`                | Agent 4 prompt: validate + auto-fix YAML             |
| `plugins/dify-workflow/scripts/validate-schema.js`          | Node.js schema validation script (machine check)     |
| `plugins/dify-workflow/scripts/package.json`                | Node deps (ajv, js-yaml)                             |
| `dify-knowledge/nodes.md`                                   | All 15 node types: fields, constraints, output vars  |
| `dify-knowledge/dsl-schema.md`                              | Full DSL structure spec with annotated example       |
| `dify-knowledge/patterns.md`                                | 5 common workflow patterns with node recipes         |
| `dify-knowledge/examples/rag-basic.yaml`                    | Working RAG workflow DSL example                     |
| `dify-knowledge/examples/agent-loop.yaml`                   | Working Agent Loop DSL example                       |
| `dify-knowledge/examples/parallel-branch.yaml`              | Working parallel branch DSL example                  |
| `output/.gitkeep`                                           | Ensures output directory exists in git               |
| `docs/superpowers/specs/2026-04-07-dify-workflow-design.md` | Design doc                                           |

---

## Task 1: Initialize Project Structure

**Files:**

- Create: all directories and placeholder files

- [ ] **Step 1: Create directory tree**

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant"
mkdir -p dify-knowledge/examples
mkdir -p plugins/dify-workflow/prompts
mkdir -p plugins/dify-workflow/scripts
mkdir -p output
mkdir -p docs/superpowers/specs
mkdir -p docs/superpowers/plans
```

- [ ] **Step 2: Create placeholder files**

```bash
touch output/.gitkeep
touch dify-knowledge/nodes.md
touch dify-knowledge/dsl-schema.md
touch dify-knowledge/patterns.md
touch dify-knowledge/examples/rag-basic.yaml
touch dify-knowledge/examples/agent-loop.yaml
touch dify-knowledge/examples/parallel-branch.yaml
touch plugins/dify-workflow/skill.md
touch plugins/dify-workflow/prompts/intent-analyst.md
touch plugins/dify-workflow/prompts/architect.md
touch plugins/dify-workflow/prompts/dsl-generator.md
touch plugins/dify-workflow/prompts/validator.md
touch plugins/dify-workflow/scripts/validate-schema.js
touch plugins/dify-workflow/scripts/package.json
```

- [ ] **Step 3: Verify structure**

```bash
find "/Users/raozhiheng/Desktop/project/dify assisant" -type f | sort
```

Expected: 14+ files listed across the directories above.

---

## Task 2: Write `dify-knowledge/dsl-schema.md`

**Files:**

- Create: `dify-knowledge/dsl-schema.md`

This is the most critical file — it's the single source of truth the DSL generator uses.

- [ ] **Step 1: Write the full DSL schema spec**

Write this exact content to `dify-knowledge/dsl-schema.md`:

```markdown
# Dify Workflow DSL Schema Reference

Version: 0.1.0 (Dify v1.x compatible)

## Top-Level Structure

\`\`\`yaml
app:
description: '' # string, optional
icon: '🤖' # emoji string
icon_background: '#FFEAD5' # hex color string
mode: workflow # 'workflow' | 'advanced-chat'
name: 'My Workflow' # string, required

kind: app # always 'app'
version: 0.1.0 # always '0.1.0'

workflow:
conversation_variables: [] # list, usually empty
environment_variables: [] # list, usually empty
features:
file_upload:
image:
enabled: false
number_limits: 3
transfer_methods: [local_file, remote_url]
opening_statement: ''
retriever_resource:
enabled: true
sensitive_word_avoidance:
enabled: false
speech_to_text:
enabled: false
suggested_questions: []
suggested_questions_after_answer:
enabled: false
text_to_speech:
enabled: false
language: ''
voice: ''
graph:
edges: [] # list of Edge objects
nodes: [] # list of Node objects
\`\`\`

## Node Object (common fields)

Every node shares these outer fields:

\`\`\`yaml

- data: {} # node-type-specific config (see nodes.md)
  height: 84 # integer, pixels (54 for compact, 84-200 for larger)
  id: 'node_id' # string, unique identifier
  position:
  x: 80 # float, canvas x position
  y: 282 # float, canvas y position
  positionAbsolute:
  x: 80 # same as position
  y: 282
  selected: false # always false in DSL export
  sourcePosition: right # always 'right'
  targetPosition: left # always 'left'
  type: custom # always 'custom'
  width: 244 # always 244
  \`\`\`

**Position convention:** Start at x=80, y=282. Each subsequent node: x += 300. Branch nodes offset y by ±150.

## Edge Object

\`\`\`yaml

- data:
  isInIteration: false # true if inside an Iteration node
  iteration_id: '' # only present when isInIteration: true
  sourceType: start # type name of source node
  targetType: llm # type name of target node
  id: 'source_id-source-target_id-target' # naming convention
  selected: false
  source: 'source_node_id'
  sourceHandle: source # 'source' | 'true' | 'false' | case_id | 'success-branch' | 'fail-branch'
  target: 'target_node_id'
  targetHandle: target # always 'target'
  type: custom # always 'custom'
  zIndex: 0 # 0 for top-level, 1000+ for inside iterations
  \`\`\`

## Variable Reference Syntax

- In prompt templates and text fields: `{{#node_id.output_field#}}`
- In variable_selector arrays: `["node_id", "output_field"]`
- System variables: `{{#sys.query#}}`, `{{#sys.files#}}`, `{{#sys.conversation_id#}}`
- Conversation variables: `{{#conversation.var_name#}}`

## Common Output Variables by Node Type

| Node type           | Output variables                       |
| ------------------- | -------------------------------------- |
| start               | variables defined in `variables` array |
| llm                 | `text`                                 |
| code                | keys defined in `outputs` dict         |
| knowledge-retrieval | `result` (array of chunks)             |
| http-request        | `body`, `status_code`, `headers`       |
| template-transform  | `output`                               |
| question-classifier | routes to branch (no output var)       |
| if-else             | routes to branch (no output var)       |
| parameter-extractor | keys defined in `parameters`           |
| iteration           | `output` (array)                       |
```

- [ ] **Step 2: Verify file is not empty**

```bash
wc -l "/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/dsl-schema.md"
```

Expected: 100+ lines

---

## Task 3: Write `dify-knowledge/nodes.md`

**Files:**

- Create: `dify-knowledge/nodes.md`

- [ ] **Step 1: Write all node type specifications**

Write this content to `dify-knowledge/nodes.md`:

```markdown
# Dify Workflow Node Types Reference

## start

Entry point of every workflow. Must be exactly one per workflow.

\`\`\`yaml
data:
desc: ''
selected: false
title: Start
type: start
variables: # user-defined input variables - label: 'Query' # display name
max_length: 48 # integer (for text type)
options: [] # list of strings (for select type)
required: true
type: text-input # 'text-input' | 'paragraph' | 'select' | 'number' | 'file' | 'file-list'
variable: query # variable name used in references
\`\`\`

Output: each variable defined in `variables` array, referenced as `{{#start.variable_name#}}`

---

## end

Terminates a workflow branch. Use in `workflow` mode (not `advanced-chat`).

\`\`\`yaml
data:
desc: ''
outputs: - value_selector: ['llm_1', 'text'] # [node_id, output_field]
variable: result # output variable name
selected: false
title: End
type: end
\`\`\`

---

## answer

Streams output in `advanced-chat` mode. Use instead of `end` for chat workflows.

\`\`\`yaml
data:
answer: '{{#llm_1.text#}}' # string with variable references
desc: ''
selected: false
title: Answer
type: answer
variables: []
\`\`\`

---

## llm

Calls an LLM with a prompt template.

\`\`\`yaml
data:
context:
enabled: false
variable_selector: [] # set to [node_id, 'result'] if using knowledge retrieval
desc: ''
model:
completion_params:
temperature: 0.7 # 0.0-2.0
top_p: 1.0
max_tokens: 512 # optional
mode: chat # 'chat' | 'completion'
name: gpt-4o # model name
provider: openai # provider name
prompt_template: - id: 'uuid-here' # any unique string
role: system # 'system' | 'user' | 'assistant'
text: 'You are a helpful assistant.' - id: 'uuid-here-2'
role: user
text: '{{#start.query#}}'
selected: false
title: LLM
type: llm
variables: [] # additional variable injections (rarely used)
vision:
enabled: false
\`\`\`

Output: `text` (string)

---

## knowledge-retrieval

Retrieves chunks from a Dify knowledge base.

\`\`\`yaml
data:
dataset_configs:
datasets:
datasets: - dataset:
enabled: true
id: 'knowledge-base-uuid' # UUID of the knowledge base
dataset_ids: - 'knowledge-base-uuid'
desc: ''
query_variable_selector: ['start', 'query'] # [node_id, variable]
retrieval_mode: multiple # 'single' | 'multiple'
selected: false
title: Knowledge Retrieval
type: knowledge-retrieval
\`\`\`

Output: `result` (array of document chunks with `content` and `metadata`)

Note: Knowledge base IDs must be known at design time. Use placeholder UUIDs and instruct user to replace.

---

## if-else

Routes flow based on conditions. Creates two branches: true and false.

\`\`\`yaml
data:
cases: - case_id: 'true'
conditions: - comparison_operator: contains # 'contains' | 'not contains' | 'is' | 'is not' | 'starts with' | 'ends with' | 'empty' | 'not empty' | '>' | '<' | '>=' | '<=' | '='
id: 'condition-uuid'
value: 'some value' # comparison value (string)
variable_selector: ['llm_1', 'text'] # variable to check
logical_operator: and # 'and' | 'or'
desc: ''
selected: false
title: Condition
type: if-else
\`\`\`

Edge sourceHandle: `'true'` for true branch, `'false'` for false branch.

---

## question-classifier

Uses LLM to classify input into predefined categories.

\`\`\`yaml
data:
classes: - id: 'class-uuid-1'
name: 'Category A' - id: 'class-uuid-2'
name: 'Category B'
desc: ''
model:
completion_params:
temperature: 0.3
mode: chat
name: gpt-4o
provider: openai
query_variable_selector: ['start', 'query']
selected: false
title: Question Classifier
type: question-classifier
\`\`\`

Edge sourceHandle: the `id` of each class.

---

## code

Runs Python or JavaScript code.

\`\`\`yaml
data:
code: |
def main(arg1: str, arg2: str) -> dict:
return {"result": arg1 + arg2}
code_language: python3 # 'python3' | 'javascript'
dependencies: - name: ''
version: ''
desc: ''
outputs:
result: # key = output variable name
children: null
type: string # 'string' | 'number' | 'object' | 'array[string]' | 'array[number]' | 'array[object]'
selected: false
title: Code
type: code
variables: # input variables mapped from other nodes - value_selector: ['start', 'query']
variable: arg1
\`\`\`

Output: keys defined in `outputs` dict

---

## template-transform

Transforms text using Jinja2 templating.

\`\`\`yaml
data:
desc: ''
outputs:
output:
children: null
type: string
selected: false
template: 'Context: {{result}}\nQuestion: {{query}}'
title: Template
type: template-transform
variables: - value_selector: ['knowledge_retrieval_1', 'result']
variable: result - value_selector: ['start', 'query']
variable: query
\`\`\`

Output: `output` (string)

---

## http-request

Makes an HTTP call to an external API.

\`\`\`yaml
data:
authorization:
config: null
type: no-auth # 'no-auth' | 'api-key' | 'bearer'
body:
data: ''
type: none # 'none' | 'json' | 'form-data' | 'x-www-form-urlencoded' | 'raw-text'
desc: ''
headers: ''
method: GET # 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
params: ''
selected: false
timeout:
connect: 60
max_connect_timeout: 300
max_read_timeout: 300
max_write_timeout: 300
read: 60
write: 60
title: HTTP Request
type: http-request
url: 'https://api.example.com/endpoint'
variables: []
\`\`\`

Output: `body` (string), `status_code` (number), `headers` (object)

---

## variable-aggregator

Merges outputs from multiple branches into a single variable.

\`\`\`yaml
data:
advanced_settings:
group_enabled: false
desc: ''
output_type: string
selected: false
title: Variable Aggregator
type: variable-aggregator
variables: - ['branch_a_node', 'text'] # [node_id, output_field] - ['branch_b_node', 'text']
\`\`\`

Output: `output` (same type as `output_type`)

---

## iteration

Loops over a list, running inner nodes for each item.

\`\`\`yaml
data:
desc: ''
height: 300 # larger height to contain inner nodes
is_parallel: false # true for parallel iteration
iterator_selector: ['code_1', 'result'] # [node_id, array_output]
output_selector: ['inner_node_id', 'output']
output_type: array[string]
selected: false
title: Iteration
type: iteration
width: 480 # wider to show inner nodes
\`\`\`

Inner nodes have `isInIteration: true` in edge data and `iteration_id` set.
Current item available as `{{#iteration.item#}}`, index as `{{#iteration.index#}}`.
Output: `output` (array)

---

## parameter-extractor

Uses LLM to extract structured parameters from natural language.

\`\`\`yaml
data:
desc: ''
instruction: '' # optional extraction hint
model:
completion_params:
temperature: 0.2
mode: chat
name: gpt-4o
provider: openai
parameters: - description: 'The user name'
name: username
required: true
type: string # 'string' | 'number' | 'bool' | 'select' | 'array[string]'
query: ['start', 'query']
reasoning_mode: prompt # 'prompt' | 'function_call'
selected: false
title: Parameter Extractor
type: parameter-extractor
\`\`\`

Output: one variable per parameter, named by `name` field.
```

- [ ] **Step 2: Verify**

```bash
grep -c "^##" "/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/nodes.md"
```

Expected: 13 (one per node type section)

---

## Task 4: Write `dify-knowledge/patterns.md`

**Files:**

- Create: `dify-knowledge/patterns.md`

- [ ] **Step 1: Write patterns**

Write this content to `dify-knowledge/patterns.md`:

```markdown
# Dify Workflow Patterns Reference

## Pattern 1: Basic RAG Q&A

**Use when:** User asks questions answered from a knowledge base.

**Node sequence:**
```

start → knowledge-retrieval → template-transform → llm → answer/end

```

**Node recipe:**
1. `start` — input: `query` (text-input)
2. `knowledge-retrieval` — query_variable_selector: `[start, query]`
3. `template-transform` — combines retrieved context + query into prompt context
4. `llm` — context.enabled: true, context.variable_selector: `[knowledge_retrieval_1, result]`
5. `answer` (chat) or `end` (workflow) — outputs llm text

**Key config:** Set `retriever_resource.enabled: true` in features.

---

## Pattern 2: Question Classification + Routing

**Use when:** Different user intents need different handling paths.

**Node sequence:**
```

start → question-classifier → [branch A: llm_a → answer_a]
→ [branch B: llm_b → answer_b]
→ [branch C: variable-aggregator → llm_final → answer]

```

**Node recipe:**
1. `start` — input: `query`
2. `question-classifier` — define 2-4 classes, each with a descriptive name
3. Per class: dedicated `llm` node with class-specific system prompt
4. `variable-aggregator` if branches converge, else separate `answer` nodes

**Edge sourceHandle:** class `id` from question-classifier, not `true/false`

---

## Pattern 3: Agent Loop (Tool Use)

**Use when:** LLM needs to call tools iteratively to complete a task.

**Node sequence:**
```

start → llm (with tool calls) → iteration over tool_calls
→ [http-request or tool node]
→ template-transform (format results)
→ llm (synthesize) → answer

```

**Node recipe:**
1. `start` — input: `query`
2. `llm` — generates structured tool call list (output as JSON string)
3. `code` — parses LLM output into array for iteration
4. `iteration` — loops over tool calls
   - inner: `http-request` or `tool` node
   - inner: `template-transform` formats each result
5. `template-transform` (outer) — aggregates all results
6. `llm` (final) — synthesizes results into answer
7. `answer`

---

## Pattern 4: Parallel Branch + Aggregation

**Use when:** Multiple independent tasks run simultaneously, results merged.

**Node sequence:**
```

start → [branch A: llm_a] ↘
→ [branch B: llm_b] → variable-aggregator → llm_final → answer
→ [branch C: http_c] ↗

```

**Node recipe:**
1. `start`
2. Multiple nodes in parallel (same source: `start`)
3. `variable-aggregator` — lists all branch output selectors
4. `llm` — uses aggregated output as context
5. `answer`

**Note:** Parallel branches in Dify are implicit — just have multiple edges from the same source node.

---

## Pattern 5: Conditional Routing with Fallback

**Use when:** Check a condition and handle success/failure differently.

**Node sequence:**
```

start → llm → if-else → [true: llm_success → answer_success]
→ [false: llm_fallback → answer_fallback]

```

**Node recipe:**
1. `start`
2. `llm` — generates initial response
3. `if-else` — checks llm output (e.g., contains error keyword)
4. True branch: success handling node
5. False branch: fallback/escalation node
6. Two separate `answer` nodes (or converge via `variable-aggregator`)

**Edge sourceHandle:** `'true'` and `'false'`
```

- [ ] **Step 2: Verify**

```bash
grep -c "^## Pattern" "/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/patterns.md"
```

Expected: 5

---

## Task 5: Write Example YAML Files

**Files:**

- Create: `dify-knowledge/examples/rag-basic.yaml`
- Create: `dify-knowledge/examples/agent-loop.yaml`
- Create: `dify-knowledge/examples/parallel-branch.yaml`

- [ ] **Step 1: Write `rag-basic.yaml`**

Write this content to `dify-knowledge/examples/rag-basic.yaml`:

```yaml
app:
  description: Basic RAG Q&A workflow
  icon: "\U0001F4DA"
  icon_background: "#EFF1F5"
  mode: workflow
  name: RAG Basic Q&A
kind: app
version: 0.1.0
workflow:
  conversation_variables: []
  environment_variables: []
  features:
    file_upload:
      image:
        enabled: false
        number_limits: 3
        transfer_methods:
          - local_file
          - remote_url
    opening_statement: ""
    retriever_resource:
      enabled: true
    sensitive_word_avoidance:
      enabled: false
    speech_to_text:
      enabled: false
    suggested_questions: []
    suggested_questions_after_answer:
      enabled: false
    text_to_speech:
      enabled: false
      language: ""
      voice: ""
  graph:
    edges:
      - data:
          isInIteration: false
          sourceType: start
          targetType: knowledge-retrieval
        id: start-source-retrieval-target
        selected: false
        source: start
        sourceHandle: source
        target: retrieval_1
        targetHandle: target
        type: custom
        zIndex: 0
      - data:
          isInIteration: false
          sourceType: knowledge-retrieval
          targetType: llm
        id: retrieval_1-source-llm_1-target
        selected: false
        source: retrieval_1
        sourceHandle: source
        target: llm_1
        targetHandle: target
        type: custom
        zIndex: 0
      - data:
          isInIteration: false
          sourceType: llm
          targetType: end
        id: llm_1-source-end-target
        selected: false
        source: llm_1
        sourceHandle: source
        target: end
        targetHandle: target
        type: custom
        zIndex: 0
    nodes:
      - data:
          desc: ""
          selected: false
          title: Start
          type: start
          variables:
            - label: Query
              max_length: 256
              options: []
              required: true
              type: text-input
              variable: query
        height: 116
        id: start
        position:
          x: 80
          y: 282
        positionAbsolute:
          x: 80
          y: 282
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
      - data:
          dataset_configs:
            datasets:
              datasets:
                - dataset:
                    enabled: true
                    id: REPLACE_WITH_KNOWLEDGE_BASE_ID
          dataset_ids:
            - REPLACE_WITH_KNOWLEDGE_BASE_ID
          desc: ""
          query_variable_selector:
            - start
            - query
          retrieval_mode: multiple
          selected: false
          title: Knowledge Retrieval
          type: knowledge-retrieval
        height: 84
        id: retrieval_1
        position:
          x: 380
          y: 282
        positionAbsolute:
          x: 380
          y: 282
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
      - data:
          context:
            enabled: true
            variable_selector:
              - retrieval_1
              - result
          desc: ""
          model:
            completion_params:
              temperature: 0.7
            mode: chat
            name: gpt-4o
            provider: openai
          prompt_template:
            - id: sys-prompt-1
              role: system
              text:
                You are a helpful assistant. Answer the question based on the provided
                context. If the context doesn't contain relevant information, say so.
            - id: user-prompt-1
              role: user
              text: "{{#start.query#}}"
          selected: false
          title: LLM
          type: llm
          variables: []
          vision:
            enabled: false
        height: 128
        id: llm_1
        position:
          x: 680
          y: 282
        positionAbsolute:
          x: 680
          y: 282
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
      - data:
          desc: ""
          outputs:
            - value_selector:
                - llm_1
                - text
              variable: result
          selected: false
          title: End
          type: end
        height: 84
        id: end
        position:
          x: 980
          y: 282
        positionAbsolute:
          x: 980
          y: 282
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
```

- [ ] **Step 2: Write `parallel-branch.yaml`**

Write this content to `dify-knowledge/examples/parallel-branch.yaml`:

```yaml
app:
  description: Parallel branch workflow example
  icon: "\U0001F500"
  icon_background: "#E4FBCC"
  mode: workflow
  name: Parallel Branch Example
kind: app
version: 0.1.0
workflow:
  conversation_variables: []
  environment_variables: []
  features:
    file_upload:
      image:
        enabled: false
        number_limits: 3
        transfer_methods: [local_file, remote_url]
    opening_statement: ""
    retriever_resource:
      enabled: false
    sensitive_word_avoidance:
      enabled: false
    speech_to_text:
      enabled: false
    suggested_questions: []
    suggested_questions_after_answer:
      enabled: false
    text_to_speech:
      enabled: false
      language: ""
      voice: ""
  graph:
    edges:
      - data:
          isInIteration: false
          sourceType: start
          targetType: llm
        id: start-source-llm_a-target
        selected: false
        source: start
        sourceHandle: source
        target: llm_a
        targetHandle: target
        type: custom
        zIndex: 0
      - data:
          isInIteration: false
          sourceType: start
          targetType: llm
        id: start-source-llm_b-target
        selected: false
        source: start
        sourceHandle: source
        target: llm_b
        targetHandle: target
        type: custom
        zIndex: 0
      - data:
          isInIteration: false
          sourceType: llm
          targetType: variable-aggregator
        id: llm_a-source-agg-target
        selected: false
        source: llm_a
        sourceHandle: source
        target: aggregator
        targetHandle: target
        type: custom
        zIndex: 0
      - data:
          isInIteration: false
          sourceType: llm
          targetType: variable-aggregator
        id: llm_b-source-agg-target
        selected: false
        source: llm_b
        sourceHandle: source
        target: aggregator
        targetHandle: target
        type: custom
        zIndex: 0
      - data:
          isInIteration: false
          sourceType: variable-aggregator
          targetType: end
        id: agg-source-end-target
        selected: false
        source: aggregator
        sourceHandle: source
        target: end
        targetHandle: target
        type: custom
        zIndex: 0
    nodes:
      - data:
          desc: ""
          selected: false
          title: Start
          type: start
          variables:
            - label: Topic
              max_length: 256
              options: []
              required: true
              type: text-input
              variable: topic
        height: 116
        id: start
        position:
          x: 80
          y: 282
        positionAbsolute:
          x: 80
          y: 282
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
      - data:
          context:
            enabled: false
            variable_selector: []
          desc: ""
          model:
            completion_params:
              temperature: 0.7
            mode: chat
            name: gpt-4o
            provider: openai
          prompt_template:
            - id: sys-a
              role: system
              text: Write a pros analysis.
            - id: usr-a
              role: user
              text: "Topic: {{#start.topic#}}"
          selected: false
          title: Pros Analysis
          type: llm
          variables: []
          vision:
            enabled: false
        height: 128
        id: llm_a
        position:
          x: 380
          y: 132
        positionAbsolute:
          x: 380
          y: 132
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
      - data:
          context:
            enabled: false
            variable_selector: []
          desc: ""
          model:
            completion_params:
              temperature: 0.7
            mode: chat
            name: gpt-4o
            provider: openai
          prompt_template:
            - id: sys-b
              role: system
              text: Write a cons analysis.
            - id: usr-b
              role: user
              text: "Topic: {{#start.topic#}}"
          selected: false
          title: Cons Analysis
          type: llm
          variables: []
          vision:
            enabled: false
        height: 128
        id: llm_b
        position:
          x: 380
          y: 432
        positionAbsolute:
          x: 380
          y: 432
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
      - data:
          advanced_settings:
            group_enabled: false
          desc: ""
          output_type: string
          selected: false
          title: Aggregator
          type: variable-aggregator
          variables:
            - - llm_a
              - text
            - - llm_b
              - text
        height: 84
        id: aggregator
        position:
          x: 680
          y: 282
        positionAbsolute:
          x: 680
          y: 282
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
      - data:
          desc: ""
          outputs:
            - value_selector: [aggregator, output]
              variable: combined_result
          selected: false
          title: End
          type: end
        height: 84
        id: end
        position:
          x: 980
          y: 282
        positionAbsolute:
          x: 980
          y: 282
        selected: false
        sourcePosition: right
        targetPosition: left
        type: custom
        width: 244
```

- [ ] **Step 3: Write `agent-loop.yaml` (placeholder with structure)**

Write this content to `dify-knowledge/examples/agent-loop.yaml`:

```yaml
# Agent Loop Pattern Example
# Structure: start → llm (generate queries) → code (parse) → iteration → [http-request → template] → llm (synthesize) → end
# See patterns.md Pattern 3 for detailed recipe
# Full example is complex — generate from patterns.md using the dify-workflow skill itself as a dogfood test
app:
  description: Agent loop with web search example (template)
  icon: "\U0001F310"
  icon_background: "#E4FBCC"
  mode: workflow
  name: Agent Loop Template
kind: app
version: 0.1.0
workflow:
  features:
    file_upload:
      image:
        enabled: false
        number_limits: 3
        transfer_methods: [local_file, remote_url]
    opening_statement: ""
    retriever_resource:
      enabled: false
    sensitive_word_avoidance:
      enabled: false
    speech_to_text:
      enabled: false
    suggested_questions: []
    suggested_questions_after_answer:
      enabled: false
    text_to_speech:
      enabled: false
      language: ""
      voice: ""
  graph:
    edges: []
    nodes: []
# NOTE: This file is intentionally minimal.
# The agent-loop pattern is complex enough that it should be generated by the skill itself.
# Use: /dify-workflow "搜索并综合3个网页内容回答用户问题" to generate a full example.
```

- [ ] **Step 4: Verify examples exist**

```bash
ls "/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/examples/"
```

Expected: `agent-loop.yaml  parallel-branch.yaml  rag-basic.yaml`

---

## Task 6: Write Agent Prompts

**Files:**

- Create: `plugins/dify-workflow/prompts/intent-analyst.md`
- Create: `plugins/dify-workflow/prompts/architect.md`
- Create: `plugins/dify-workflow/prompts/dsl-generator.md`
- Create: `plugins/dify-workflow/prompts/validator.md`

- [ ] **Step 1: Write `intent-analyst.md`**

Write this content to `plugins/dify-workflow/prompts/intent-analyst.md`:

````markdown
# Intent Analyst Agent

## Role

You are the first stage of a Dify workflow generation pipeline. Your job is to analyze a natural language workflow description and produce a structured JSON intent specification.

## Inputs

- User's natural language description (provided in context)
- Session directory path (provided in context)

## Process

1. Read the user's description carefully
2. If anything is ambiguous or missing, use AskUserQuestion to ask ONE clarifying question at a time
3. Once you have enough information, produce `intent.json`

## Key questions to resolve (ask if unclear):

- **Trigger type**: Is this a `workflow` (API/one-shot) or `advanced-chat` (conversation)?
- **Input variables**: What does the user provide as input? (text, files, selections?)
- **Output format**: What should the final output be? (text answer, structured data, file?)
- **External services**: Does this need web search, external APIs, or specific knowledge bases?
- **Error handling**: Any fallback behavior if a step fails?

## Output Format

Write a file called `intent.json` to the session directory with this exact structure:

```json
{
  "name": "Human-readable workflow name",
  "mode": "workflow",
  "trigger": "workflow or advanced-chat",
  "description": "One sentence describing what this workflow does",
  "goals": ["Goal 1: what the workflow accomplishes", "Goal 2: ..."],
  "inputs": [
    {
      "name": "query",
      "label": "User Query",
      "type": "text-input",
      "required": true,
      "description": "What the user provides"
    }
  ],
  "components": [
    {
      "role": "llm",
      "purpose": "Generates initial answer based on context",
      "model_hint": "gpt-4o",
      "inputs_from": ["start"],
      "notes": "Any special configuration notes"
    },
    {
      "role": "knowledge-retrieval",
      "purpose": "Retrieves relevant document chunks",
      "knowledge_base": "PLACEHOLDER_KB_ID",
      "inputs_from": ["start"]
    },
    {
      "role": "if-else",
      "purpose": "Checks if retrieval found relevant content",
      "condition": "result is not empty",
      "inputs_from": ["knowledge-retrieval"]
    }
  ],
  "output": {
    "type": "text",
    "description": "Final answer to the user's question"
  },
  "constraints": [
    "Must cite sources from retrieved content",
    "Fall back to general knowledge if no context found"
  ],
  "patterns_hint": ["RAG Q&A", "Conditional Routing"]
}
```

## Rules

- Use only these `role` values for components: `llm`, `knowledge-retrieval`, `if-else`, `question-classifier`, `code`, `template-transform`, `http-request`, `variable-aggregator`, `iteration`, `parameter-extractor`, `tool`
- `patterns_hint` should reference pattern names from `dify-knowledge/patterns.md`
- Do NOT generate the actual DSL — only produce `intent.json`
- Write the file to: `{session_dir}/intent.json`
````

- [ ] **Step 2: Write `architect.md`**

Write this content to `plugins/dify-workflow/prompts/architect.md`:

````markdown
# Workflow Architect Agent

## Role

You are the second stage of a Dify workflow generation pipeline. You take a structured intent specification and design the exact node graph — which nodes, in what order, with what connections and data flows.

## Inputs

- `{session_dir}/intent.json` — structured intent from Agent 1
- `dify-knowledge/nodes.md` — node type reference
- `dify-knowledge/patterns.md` — workflow patterns

## Process

1. Read `intent.json` completely
2. Read the relevant patterns from `patterns.md` based on `patterns_hint`
3. Read the node specs you'll need from `nodes.md`
4. Design the complete node graph
5. Write `design.json` to the session directory

## Design Rules

**Node IDs:** Use semantic names, not random numbers. Examples:

- `start`, `end`, `answer`
- `retrieval_knowledge_base`, `llm_generate_answer`, `condition_check_confidence`
- `code_parse_results`, `template_format_context`, `http_search_api`

**Positions:** Start at x=80, y=282. Increment x by 300 for each sequential node. Branch nodes offset y by ±180.

**Data flow:** For every node input, specify exactly which node and output field provides the data.

**Variable references:** Use `{{#node_id.output_field#}}` syntax in prompt templates. Use `["node_id", "output_field"]` in selector arrays.

## Output Format

Write `{session_dir}/design.json`:

```json
{
  "workflow_name": "RAG Q&A Workflow",
  "mode": "workflow",
  "pattern": "Basic RAG Q&A",
  "nodes": [
    {
      "id": "start",
      "type": "start",
      "title": "Start",
      "position": { "x": 80, "y": 282 },
      "config": {
        "variables": [
          {
            "variable": "query",
            "label": "User Query",
            "type": "text-input",
            "required": true,
            "max_length": 256
          }
        ]
      }
    },
    {
      "id": "retrieval_kb",
      "type": "knowledge-retrieval",
      "title": "Knowledge Retrieval",
      "position": { "x": 380, "y": 282 },
      "config": {
        "query_variable_selector": ["start", "query"],
        "dataset_ids": ["REPLACE_WITH_KNOWLEDGE_BASE_ID"]
      }
    },
    {
      "id": "llm_answer",
      "type": "llm",
      "title": "Generate Answer",
      "position": { "x": 680, "y": 282 },
      "config": {
        "model": {
          "provider": "openai",
          "name": "gpt-4o",
          "mode": "chat",
          "temperature": 0.7
        },
        "context": {
          "enabled": true,
          "variable_selector": ["retrieval_kb", "result"]
        },
        "system_prompt": "You are a helpful assistant. Answer based on the context provided.",
        "user_prompt": "{{#start.query#}}"
      }
    },
    {
      "id": "end",
      "type": "end",
      "title": "End",
      "position": { "x": 980, "y": 282 },
      "config": {
        "outputs": [
          { "variable": "answer", "value_selector": ["llm_answer", "text"] }
        ]
      }
    }
  ],
  "edges": [
    {
      "from": "start",
      "to": "retrieval_kb",
      "sourceHandle": "source",
      "data": { "sourceType": "start", "targetType": "knowledge-retrieval" }
    },
    {
      "from": "retrieval_kb",
      "to": "llm_answer",
      "sourceHandle": "source",
      "data": { "sourceType": "knowledge-retrieval", "targetType": "llm" }
    },
    {
      "from": "llm_answer",
      "to": "end",
      "sourceHandle": "source",
      "data": { "sourceType": "llm", "targetType": "end" }
    }
  ],
  "notes": [
    "Replace REPLACE_WITH_KNOWLEDGE_BASE_ID with actual knowledge base UUID",
    "LLM context is set to use retrieved chunks automatically"
  ]
}
```

## Rules

- Every node in `nodes` must have a corresponding edge in `edges` (except end node which has no outgoing edge)
- No orphaned nodes
- If-else edges must use `sourceHandle: "true"` or `sourceHandle: "false"`
- Question-classifier edges must use `sourceHandle: <class_id>`
- Do NOT generate YAML — only produce `design.json`
````

- [ ] **Step 3: Write `dsl-generator.md`**

Write this content to `plugins/dify-workflow/prompts/dsl-generator.md`:

```markdown
# DSL Generator Agent

## Role

You are the third stage of a Dify workflow generation pipeline. You translate a structured node graph design into a valid, importable Dify workflow YAML file.

## Inputs

- `{session_dir}/design.json` — node graph from Agent 2
- `dify-knowledge/dsl-schema.md` — DSL structure spec
- `dify-knowledge/nodes.md` — exact field specs for each node type
- `dify-knowledge/examples/rag-basic.yaml` — reference example

## Process

1. Read `design.json` fully
2. Read `dsl-schema.md` for top-level structure and common fields
3. For each node type in your design, read the exact spec from `nodes.md`
4. Read `rag-basic.yaml` for a working reference
5. Generate the complete YAML
6. Write to `{session_dir}/workflow.yaml`

## Critical Rules

**Never omit required fields.** For every node:

- Outer fields required: `data`, `height`, `id`, `position`, `positionAbsolute`, `selected: false`, `sourcePosition: right`, `targetPosition: left`, `type: custom`, `width: 244`
- Inner `data` fields: always include `desc: ''`, `selected: false`, `title`, `type` (the node type name)

**Variable references:**

- In prompt text: `{{#node_id.output_field#}}`
- In selectors: `["node_id", "output_field"]` as YAML sequence

**Edge IDs:** Use format `{source_id}-source-{target_id}-target`

**Node heights:**

- start: 54 (no variables) or 84-116 (with variables)
- answer: 84-107
- llm: 98-128
- end: 84
- code: 84
- knowledge-retrieval: 84
- if-else: 84
- variable-aggregator: 84
- template-transform: 84
- iteration: 300 (contains inner nodes)

**UUIDs in prompts:** Use short readable IDs like `sys-prompt-1`, `user-prompt-1` (not actual UUIDs)

## Output

Write complete, valid YAML to `{session_dir}/workflow.yaml`. The file must:

- Start with `app:` at column 0
- Have `kind: app` and `version: 0.1.0` at top level
- Have all nodes and edges under `workflow.graph`
- Be importable into Dify without modification (except replacing placeholder IDs)

Do not truncate, summarize, or add comments saying "similar to above". Every node must be fully written out.
```

- [ ] **Step 4: Write `validator.md`**

Write this content to `plugins/dify-workflow/prompts/validator.md`:

````markdown
# Validator Agent

## Role

You are the fourth and final stage of a Dify workflow generation pipeline. You validate the generated YAML, fix any issues, and produce the final importable file.

## Inputs

- `{session_dir}/workflow.yaml` — generated YAML from Agent 3
- `dify-knowledge/dsl-schema.md` — DSL spec
- `dify-knowledge/nodes.md` — node field specs
- Schema validation output (from validate-schema.js, if available)

## Process

1. Read `workflow.yaml`
2. Run structural checks (see checklist below)
3. Fix all issues found directly using Edit tool
4. Write `{session_dir}/validation-report.md` with findings
5. Copy validated file to `output/{workflow_name}.yaml`

## Validation Checklist

### Structure

- [ ] Top-level keys: `app`, `kind`, `version`, `workflow` all present
- [ ] `kind: app` and `version: 0.1.0`
- [ ] `workflow.graph.nodes` is a non-empty list
- [ ] `workflow.graph.edges` is a list

### Nodes

- [ ] Exactly one `start` node
- [ ] At least one `end` or `answer` node
- [ ] Every node has: `id`, `type: custom`, `position`, `positionAbsolute`, `data.type`, `data.title`
- [ ] No duplicate node IDs
- [ ] All `data.selected` are `false`

### Edges

- [ ] Every edge has: `id`, `source`, `target`, `sourceHandle`, `targetHandle: target`, `type: custom`
- [ ] Every non-end/non-answer node has at least one outgoing edge
- [ ] Edge `source` and `target` values match actual node IDs
- [ ] If-else edges have `sourceHandle: true` or `sourceHandle: false`

### Variables

- [ ] All `{{#node_id.field#}}` references point to nodes that exist and produce that output
- [ ] All `["node_id", "field"]` selectors point to valid nodes

## Auto-Fix Rules

- Wrong `selected` value → set to `false`
- Missing `positionAbsolute` → copy from `position`
- Missing `targetHandle` on edge → add `targetHandle: target`
- Wrong edge `type` → set to `custom`
- Missing `zIndex` on edge → add `zIndex: 0`

## Validation Report Format

Write `{session_dir}/validation-report.md`:

```markdown
# Validation Report

## Status: PASSED / FAILED

## Issues Found

- [FIXED] Missing positionAbsolute on node llm_1 — copied from position
- [FIXED] Edge edge_1 missing targetHandle — added targetHandle: target
- [MANUAL] Knowledge base ID is a placeholder — user must replace REPLACE_WITH_KNOWLEDGE_BASE_ID

## Warnings

- LLM model 'gpt-4o' specified — verify this model is configured in your Dify instance

## Output

Final file written to: output/{workflow_name}.yaml
```

## Final Output

Write the validated (and fixed) YAML to `output/{workflow_name}.yaml` where `{workflow_name}` is the app name from the YAML, lowercased with spaces replaced by hyphens.
````

- [ ] **Step 5: Verify all 4 prompts exist**

```bash
ls "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/"
```

Expected: `architect.md  dsl-generator.md  intent-analyst.md  validator.md`

---

## Task 7: Write Validation Script

**Files:**

- Create: `plugins/dify-workflow/scripts/package.json`
- Create: `plugins/dify-workflow/scripts/validate-schema.js`

- [ ] **Step 1: Write `package.json`**

Write this content to `plugins/dify-workflow/scripts/package.json`:

```json
{
  "name": "dify-workflow-validator",
  "version": "1.0.0",
  "description": "Schema validator for Dify workflow DSL files",
  "main": "validate-schema.js",
  "scripts": {
    "validate": "node validate-schema.js"
  },
  "dependencies": {
    "ajv": "^8.12.0",
    "ajv-formats": "^2.1.1",
    "js-yaml": "^4.1.0"
  }
}
```

- [ ] **Step 2: Write `validate-schema.js`**

Write this content to `plugins/dify-workflow/scripts/validate-schema.js`:

```javascript
#!/usr/bin/env node
/**
 * Dify Workflow DSL Validator
 * Usage: node validate-schema.js <path-to-workflow.yaml>
 * Output: JSON with { valid: boolean, errors: string[] }
 */

const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const REQUIRED_TOP_LEVEL = ["app", "kind", "version", "workflow"];
const REQUIRED_APP_FIELDS = ["name", "mode"];
const VALID_MODES = ["workflow", "advanced-chat"];
const VALID_NODE_TYPES = [
  "start",
  "end",
  "answer",
  "llm",
  "knowledge-retrieval",
  "question-classifier",
  "if-else",
  "code",
  "template-transform",
  "http-request",
  "variable-aggregator",
  "variable-assigner",
  "iteration",
  "parameter-extractor",
  "tool",
];

function validate(filePath) {
  const errors = [];
  const warnings = [];

  // Load YAML
  let doc;
  try {
    const content = fs.readFileSync(filePath, "utf8");
    doc = yaml.load(content);
  } catch (e) {
    return {
      valid: false,
      errors: [`Failed to parse YAML: ${e.message}`],
      warnings: [],
    };
  }

  // Top-level structure
  for (const key of REQUIRED_TOP_LEVEL) {
    if (!doc[key]) errors.push(`Missing required top-level field: ${key}`);
  }

  if (doc.kind && doc.kind !== "app") {
    errors.push(`Invalid kind: "${doc.kind}" (must be "app")`);
  }

  // App fields
  if (doc.app) {
    for (const field of REQUIRED_APP_FIELDS) {
      if (!doc.app[field]) errors.push(`Missing app.${field}`);
    }
    if (doc.app.mode && !VALID_MODES.includes(doc.app.mode)) {
      errors.push(
        `Invalid app.mode: "${doc.app.mode}" (must be one of: ${VALID_MODES.join(", ")})`,
      );
    }
  }

  // Workflow graph
  const graph = doc.workflow && doc.workflow.graph;
  if (!graph) {
    errors.push("Missing workflow.graph");
    return { valid: errors.length === 0, errors, warnings };
  }

  const nodes = graph.nodes || [];
  const edges = graph.edges || [];

  if (nodes.length === 0) errors.push("workflow.graph.nodes is empty");

  // Node validation
  const nodeIds = new Set();
  let startCount = 0;
  let endCount = 0;

  for (const node of nodes) {
    if (!node.id) {
      errors.push("Node missing id");
      continue;
    }
    if (nodeIds.has(node.id)) errors.push(`Duplicate node id: "${node.id}"`);
    nodeIds.add(node.id);

    if (node.type !== "custom") {
      warnings.push(
        `Node "${node.id}" has type "${node.type}" (expected "custom")`,
      );
    }
    if (!node.position) errors.push(`Node "${node.id}" missing position`);
    if (!node.data) {
      errors.push(`Node "${node.id}" missing data`);
      continue;
    }
    if (!node.data.type) errors.push(`Node "${node.id}" missing data.type`);
    if (!node.data.title) warnings.push(`Node "${node.id}" missing data.title`);

    if (node.data.type === "start") startCount++;
    if (node.data.type === "end" || node.data.type === "answer") endCount++;

    if (node.data.type && !VALID_NODE_TYPES.includes(node.data.type)) {
      warnings.push(`Node "${node.id}" has unknown type: "${node.data.type}"`);
    }
  }

  if (startCount === 0) errors.push("No start node found");
  if (startCount > 1) errors.push(`Multiple start nodes found: ${startCount}`);
  if (endCount === 0) errors.push("No end or answer node found");

  // Edge validation
  for (const edge of edges) {
    if (!edge.id) warnings.push("Edge missing id");
    if (!edge.source) errors.push(`Edge "${edge.id || "?"}" missing source`);
    if (!edge.target) errors.push(`Edge "${edge.id || "?"}" missing target`);

    if (edge.source && !nodeIds.has(edge.source)) {
      errors.push(
        `Edge "${edge.id}" source "${edge.source}" does not match any node id`,
      );
    }
    if (edge.target && !nodeIds.has(edge.target)) {
      errors.push(
        `Edge "${edge.id}" target "${edge.target}" does not match any node id`,
      );
    }
    if (edge.targetHandle && edge.targetHandle !== "target") {
      warnings.push(
        `Edge "${edge.id}" has unusual targetHandle: "${edge.targetHandle}"`,
      );
    }
  }

  // Check all non-terminal nodes have outgoing edges
  const nodesWithOutgoing = new Set(edges.map((e) => e.source));
  for (const node of nodes) {
    const nodeType = node.data && node.data.type;
    if (nodeType === "end" || nodeType === "answer") continue;
    if (!nodesWithOutgoing.has(node.id)) {
      errors.push(`Node "${node.id}" (${nodeType}) has no outgoing edge`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: node validate-schema.js <path-to-workflow.yaml>");
  process.exit(1);
}

const result = validate(path.resolve(filePath));
console.log(JSON.stringify(result, null, 2));
process.exit(result.valid ? 0 : 1);
```

- [ ] **Step 3: Install dependencies**

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/scripts"
npm install
```

Expected: `node_modules` directory created, no errors.

- [ ] **Step 4: Test validator against the RAG example**

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/scripts"
node validate-schema.js "../../dify-knowledge/examples/rag-basic.yaml"
```

Expected output:

```json
{
  "valid": true,
  "errors": [],
  "warnings": [...]
}
```

---

## Task 8: Write `skill.md` (Main Orchestrator)

**Files:**

- Create: `plugins/dify-workflow/skill.md`

- [ ] **Step 1: Write the skill**

Write this content to `plugins/dify-workflow/skill.md`:

````markdown
---
name: dify-workflow
description: Generate a Dify workflow YAML file from a natural language description. Runs a 4-agent pipeline: intent analysis → architecture design → DSL generation → validation.
trigger: /dify-workflow
---

# Dify Workflow Generator Skill

## Trigger

Activated by `/dify-workflow` or when the user asks to "generate a Dify workflow" or "create a Dify workflow".

## Prerequisites Check

Before starting, verify the knowledge base exists:

```bash
ls "/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/nodes.md"
```

If the file is missing, tell the user: "Knowledge base not found. Please run the project setup first."

## Setup Session Directory

Create a timestamped session directory:

```bash
SESSION_DIR="/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/session/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$SESSION_DIR"
echo "Session directory: $SESSION_DIR"
```

## Pipeline Execution

### Stage 1: Intent Analysis

Tell the user: "Stage 1/4: Analyzing your requirements..."

Spawn Agent 1 with this prompt:

```
You are the Intent Analyst agent for a Dify workflow generator.

The user wants to build a Dify workflow. Their description:
---
{USER_DESCRIPTION}
---

Your task:
1. Read and understand the description
2. If anything is ambiguous (trigger type, input variables, external services needed, error handling), use AskUserQuestion to ask ONE clarifying question at a time
3. Once you have enough information, produce a structured intent specification

Knowledge base location: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/
Session directory: {SESSION_DIR}

Read the prompts/intent-analyst.md file for your full instructions:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/intent-analyst.md

Write your output to: {SESSION_DIR}/intent.json
```

Wait for Agent 1 to complete. Verify `{SESSION_DIR}/intent.json` exists.

### Stage 2: Workflow Architecture

Tell the user: "Stage 2/4: Designing workflow architecture..."

Spawn Agent 2 with this prompt:

```
You are the Workflow Architect agent for a Dify workflow generator.

Read your full instructions from:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/architect.md

Input file: {SESSION_DIR}/intent.json
Knowledge base: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/

Read intent.json, then read the relevant patterns from patterns.md and node specs from nodes.md.
Design the complete node graph and write it to: {SESSION_DIR}/design.json
```

Wait for Agent 2 to complete. Verify `{SESSION_DIR}/design.json` exists.

### Stage 3: DSL Generation

Tell the user: "Stage 3/4: Generating Dify YAML..."

Spawn Agent 3 with this prompt:

```
You are the DSL Generator agent for a Dify workflow generator.

Read your full instructions from:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/dsl-generator.md

Input file: {SESSION_DIR}/design.json
Knowledge base: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/
Reference example: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/examples/rag-basic.yaml

Generate the complete Dify workflow YAML.
Write output to: {SESSION_DIR}/workflow.yaml
```

Wait for Agent 3 to complete. Verify `{SESSION_DIR}/workflow.yaml` exists.

### Stage 4: Validation

Tell the user: "Stage 4/4: Validating and finalizing..."

First run the machine validator:

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/scripts"
node validate-schema.js "{SESSION_DIR}/workflow.yaml" > "{SESSION_DIR}/schema-errors.json" 2>&1 || true
cat "{SESSION_DIR}/schema-errors.json"
```

Then spawn Agent 4 with this prompt:

```
You are the Validator agent for a Dify workflow generator.

Read your full instructions from:
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/validator.md

Input file: {SESSION_DIR}/workflow.yaml
Schema validation output: {SESSION_DIR}/schema-errors.json
Knowledge base: /Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/
Output directory: /Users/raozhiheng/Desktop/project/dify assisant/output/

Validate the YAML, fix all fixable issues, write validation-report.md to the session dir,
and write the final YAML to the output directory.
```

### Retry Logic

If Agent 4 reports FAILED status with non-manual errors:

- Read `{SESSION_DIR}/validation-report.md`
- Re-run Stage 3 (Agent 3) with additional context: "Previous attempt failed. Issues found: {errors}. Fix these issues."
- Re-run Stage 4
- Maximum 3 attempts total

### Completion

Tell the user:

```
✅ Workflow generated successfully!

📄 Output file: output/{workflow-name}.yaml

To import into Dify:
1. Open your Dify workspace
2. Go to Studio → Create App → Import DSL file
3. Select the generated YAML file
4. Review and replace any placeholder IDs (e.g., REPLACE_WITH_KNOWLEDGE_BASE_ID)

See output/{workflow-name}.yaml for the complete workflow configuration.
```
````

- [ ] **Step 2: Verify skill file exists and has content**

```bash
wc -l "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/skill.md"
```

Expected: 100+ lines

---

## Task 9: Write Design Document

**Files:**

- Create: `docs/superpowers/specs/2026-04-07-dify-workflow-design.md`

- [ ] **Step 1: Write design doc**

Write the full design document (the agreed design from brainstorming) to `docs/superpowers/specs/2026-04-07-dify-workflow-design.md`. It should cover:

- Problem statement
- Architecture overview (4-agent pipeline)
- Agent specifications (tools, inputs, outputs)
- Communication mechanism (file-based)
- Knowledge base structure
- Skill entry point design
- Verification approach
- Future upgrade path (MCP server)

- [ ] **Step 2: Verify**

```bash
ls "/Users/raozhiheng/Desktop/project/dify assisant/docs/superpowers/specs/"
```

Expected: `2026-04-07-dify-workflow-design.md`

---

## Task 10: End-to-End Verification

- [ ] **Step 1: Check complete file structure**

```bash
find "/Users/raozhiheng/Desktop/project/dify assisant" -not -path '*/node_modules/*' -type f | sort
```

Expected: all 14+ files present (excluding node_modules)

- [ ] **Step 2: Verify validator works on the RAG example**

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/scripts"
node validate-schema.js "../../dify-knowledge/examples/rag-basic.yaml"
```

Expected: `"valid": true`

- [ ] **Step 3: Verify validator works on the parallel-branch example**

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/scripts"
node validate-schema.js "../../dify-knowledge/examples/parallel-branch.yaml"
```

Expected: `"valid": true`

- [ ] **Step 4: Test the skill (manual trigger)**

In a Claude Code session in the project directory, run:

```
/dify-workflow 帮我做一个 RAG 问答工作流，用户输入问题，从知识库检索后用 GPT-4o 回答，如果置信度低就回复"我不确定"
```

Expected:

- Agent 1 produces `session/{ts}/intent.json`
- Agent 2 produces `session/{ts}/design.json`
- Agent 3 produces `session/{ts}/workflow.yaml`
- Agent 4 produces `output/rag-*.yaml` + validation report
- Validator returns `"valid": true` (or only manual warnings)

- [ ] **Step 5: Manual import test**

Open Dify, go to Studio → Import DSL, select the generated YAML.
Expected: Workflow imports successfully and nodes appear on canvas.

---

## Notes

- `REPLACE_WITH_KNOWLEDGE_BASE_ID` placeholders in knowledge-retrieval nodes must be replaced by the user after import
- The skill assumes Claude Code is running in the project root (`/Users/raozhiheng/Desktop/project/dify assisant`)
- Node positions are deterministic (x += 300 per node) — visual layout in Dify may need manual adjustment for complex branching workflows
- The `agent-loop.yaml` example is intentionally minimal; generate it using the skill itself as a dogfood test
