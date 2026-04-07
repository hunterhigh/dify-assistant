# Dify Workflow Node Types Reference

## start

Entry point of every workflow. Must be exactly one per workflow.

```yaml
data:
  desc: ""
  selected: false
  title: Start
  type: start
  variables: # user-defined input variables
    - label: "Query" # display name
      max_length: 48 # integer (for text type)
      options: [] # list of strings (for select type)
      required: true
      type: text-input # 'text-input' | 'paragraph' | 'select' | 'number' | 'file' | 'file-list'
      variable: query # variable name used in references
```

Output: each variable defined in `variables` array, referenced as `{{#start.variable_name#}}`

---

## end

Terminates a workflow branch. Use in `workflow` mode (not `advanced-chat`).

```yaml
data:
  desc: ""
  outputs:
    - value_selector: ["llm_1", "text"] # [node_id, output_field]
      variable: result # output variable name
  selected: false
  title: End
  type: end
```

---

## answer

Streams output in `advanced-chat` mode. Use instead of `end` for chat workflows.

```yaml
data:
  answer: "{{#llm_1.text#}}" # string with variable references
  desc: ""
  selected: false
  title: Answer
  type: answer
  variables: []
```

---

## llm

Calls an LLM with a prompt template.

```yaml
data:
  context:
    enabled: false
    variable_selector: [] # set to [node_id, 'result'] if using knowledge retrieval
  desc: ""
  model:
    completion_params:
      temperature: 1 # use 1 as default — it's safe across all models; check models.md for per-model restrictions
      max_tokens: 512 # optional
    mode: chat # 'chat' | 'completion'
    name: gpt-4o # replace with user-selected model; look up provider in models.md
    provider: openai # resolve from models.md based on model name
  prompt_template:
    - id: "uuid-here" # any unique string
      role: system # 'system' | 'user' | 'assistant'
      text: "You are a helpful assistant."
    - id: "uuid-here-2"
      role: user
      text: "{{#start.query#}}"
  selected: false
  title: LLM
  type: llm
  variables: [] # additional variable injections (rarely used)
  vision:
    enabled: false
```

Output: `text` (string)

---

## knowledge-retrieval

Retrieves chunks from a Dify knowledge base.

```yaml
data:
  dataset_configs:
    datasets:
      datasets:
        - dataset:
            enabled: true
            id: "knowledge-base-uuid" # UUID of the knowledge base
  dataset_ids:
    - "knowledge-base-uuid"
  desc: ""
  query_variable_selector: ["start", "query"] # [node_id, variable]
  retrieval_mode: multiple # 'single' | 'multiple'
  selected: false
  title: Knowledge Retrieval
  type: knowledge-retrieval
```

Output: `result` (array of document chunks with `content` and `metadata`)

Note: Knowledge base IDs must be known at design time. Use placeholder UUIDs and instruct user to replace.

---

## if-else

Routes flow based on conditions. Creates two branches: true and false.

```yaml
data:
  cases:
    - case_id: "true"
      conditions:
        - comparison_operator: contains # 'contains' | 'not contains' | 'is' | 'is not' | 'starts with' | 'ends with' | 'empty' | 'not empty' | '>' | '<' | '>=' | '<=' | '='
          id: "condition-uuid"
          value: "some value" # comparison value (string)
          variable_selector: ["llm_1", "text"] # variable to check
      logical_operator: and # 'and' | 'or'
  desc: ""
  selected: false
  title: Condition
  type: if-else
```

Edge sourceHandle: `'true'` for true branch, `'false'` for false branch.

---

## question-classifier

Uses LLM to classify input into predefined categories.

```yaml
data:
  classes:
    - id: "class-uuid-1"
      name: "Category A"
    - id: "class-uuid-2"
      name: "Category B"
  desc: ""
  model:
    completion_params:
      temperature: 1 # use 1 as default; check models.md for per-model restrictions
    mode: chat
    name: gpt-4o # replace with user-selected model; look up provider in models.md
    provider: openai
  query_variable_selector: ["start", "query"]
  selected: false
  title: Question Classifier
  type: question-classifier
```

Edge sourceHandle: the `id` of each class.

---

## code

Runs Python or JavaScript code.

```yaml
data:
  code: |
    def main(arg1: str, arg2: str) -> dict:
        return {"result": arg1 + arg2}
  code_language: python3 # 'python3' | 'javascript'
  dependencies:
    - name: ""
      version: ""
  desc: ""
  outputs:
    result: # key = output variable name
      children: null
      type: string # 'string' | 'number' | 'object' | 'array[string]' | 'array[number]' | 'array[object]'
  selected: false
  title: Code
  type: code
  variables: # input variables mapped from other nodes
    - value_selector: ["start", "query"]
      variable: arg1
```

Output: keys defined in `outputs` dict

---

## template-transform

Transforms text using Jinja2 templating.

```yaml
data:
  desc: ""
  outputs:
    output:
      children: null
      type: string
  selected: false
  template: 'Context: {{result}}\nQuestion: {{query}}'
  title: Template
  type: template-transform
  variables:
    - value_selector: ["knowledge_retrieval_1", "result"]
      variable: result
    - value_selector: ["start", "query"]
      variable: query
```

Output: `output` (string)

---

## http-request

Makes an HTTP call to an external API.

```yaml
data:
  authorization:
    config: null
    type: no-auth # 'no-auth' | 'api-key' | 'bearer'
  body:
    data: ""
    type: none # 'none' | 'json' | 'form-data' | 'x-www-form-urlencoded' | 'raw-text'
  desc: ""
  headers: ""
  method: GET # 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  params: ""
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
  url: "https://api.example.com/endpoint"
  variables: []
```

Output: `body` (string), `status_code` (number), `headers` (object)

---

## variable-aggregator

Merges outputs from multiple branches into a single variable.

```yaml
data:
  advanced_settings:
    group_enabled: false
    groups: [] # REQUIRED — Dify will reject import if this field is missing
  desc: ""
  output_type: string
  selected: false
  title: Variable Aggregator
  type: variable-aggregator
  variables:
    - ["branch_a_node", "text"] # [node_id, output_field]
    - ["branch_b_node", "text"]
```

Output: `output` (same type as `output_type`)

---

## iteration

Loops over a list, running inner nodes for each item.

```yaml
data:
  desc: ""
  height: 300 # larger height to contain inner nodes
  is_parallel: false # true for parallel iteration
  iterator_selector: ["code_1", "result"] # [node_id, array_output]
  output_selector: ["inner_node_id", "output"]
  output_type: array[string]
  selected: false
  title: Iteration
  type: iteration
  width: 480 # wider to show inner nodes
```

Inner nodes have `isInIteration: true` in edge data and `iteration_id` set.
Current item available as `{{#iteration.item#}}`, index as `{{#iteration.index#}}`.
Output: `output` (array)

---

## parameter-extractor

Uses LLM to extract structured parameters from natural language.

```yaml
data:
  desc: ""
  instruction: "" # optional extraction hint
  model:
    completion_params:
      temperature: 1 # use 1 as default; check models.md for per-model restrictions
    mode: chat
    name: gpt-4o # replace with user-selected model; look up provider in models.md
    provider: openai
  parameters:
    - description: "The user name"
      name: username
      required: true
      type: string # 'string' | 'number' | 'bool' | 'select' | 'array[string]'
  query: ["start", "query"]
  reasoning_mode: prompt # 'prompt' | 'function_call'
  selected: false
  title: Parameter Extractor
  type: parameter-extractor
```

Output: one variable per parameter, named by `name` field.

---

## Node Heights Reference

| Node type           | Typical height                 |
| ------------------- | ------------------------------ |
| start               | 54 (no vars) / 116 (with vars) |
| end                 | 84                             |
| answer              | 84-107                         |
| llm                 | 98-128                         |
| knowledge-retrieval | 84                             |
| if-else             | 84                             |
| question-classifier | 84                             |
| code                | 84                             |
| template-transform  | 84                             |
| http-request        | 84                             |
| variable-aggregator | 84                             |
| iteration           | 300+ (contains inner nodes)    |
| parameter-extractor | 84                             |
