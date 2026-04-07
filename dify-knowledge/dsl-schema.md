# Dify Workflow DSL Schema Reference

Version: 0.1.0 (Dify v1.x compatible)

## Top-Level Structure

```yaml
app:
  description: "" # string, optional
  icon: "🤖" # emoji string
  icon_background: "#FFEAD5" # hex color string
  mode: workflow # 'workflow' | 'advanced-chat'
  name: "My Workflow" # string, required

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
    edges: [] # list of Edge objects
    nodes: [] # list of Node objects
```

## Node Object (common fields)

Every node shares these outer fields:

```yaml
- data: {} # node-type-specific config (see nodes.md)
  height: 84 # integer, pixels (54 for compact, 84-200 for larger)
  id: "node_id" # string, unique identifier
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
```

**Position convention:** Start at x=80, y=282. Each subsequent node: x += 300. Branch nodes offset y by ±150.

## Edge Object

```yaml
- data:
    isInIteration: false # true if inside an Iteration node
    iteration_id: "" # only present when isInIteration: true
    sourceType: start # type name of source node
    targetType: llm # type name of target node
  id: "source_id-source-target_id-target" # naming convention
  selected: false
  source: "source_node_id"
  sourceHandle: source # 'source' | 'true' | 'false' | case_id | 'success-branch' | 'fail-branch'
  target: "target_node_id"
  targetHandle: target # always 'target'
  type: custom # always 'custom'
  zIndex: 0 # 0 for top-level, 1000+ for inside iterations
```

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

## Minimal Valid Workflow Example

```yaml
app:
  description: ""
  icon: "🤖"
  icon_background: "#FFEAD5"
  mode: workflow
  name: Hello World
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
        id: start-source-llm_1-target
        selected: false
        source: start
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
            - id: sys-1
              role: system
              text: You are a helpful assistant.
            - id: usr-1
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
          desc: ""
          outputs:
            - value_selector: [llm_1, text]
              variable: result
          selected: false
          title: End
          type: end
        height: 84
        id: end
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
```
