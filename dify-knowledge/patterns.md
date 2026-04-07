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
3. `template-transform` — combines retrieved context + query into prompt context (optional, can skip if using llm context directly)
4. `llm` — context.enabled: true, context.variable_selector: `[knowledge_retrieval_1, result]`
5. `answer` (advanced-chat mode) or `end` (workflow mode) — outputs llm text

**Key config:** Set `retriever_resource.enabled: true` in features.

**Simplified variant:** start → knowledge-retrieval → llm (with context enabled) → end

---

## Pattern 2: Question Classification + Routing

**Use when:** Different user intents need different handling paths.

**Node sequence:**

```
start → question-classifier → [branch A: llm_a → answer_a]
                            → [branch B: llm_b → answer_b]
                            → [branch C: llm_c → variable-aggregator → llm_final → answer]
```

**Node recipe:**

1. `start` — input: `query`
2. `question-classifier` — define 2-4 classes, each with a descriptive name
3. Per class: dedicated `llm` node with class-specific system prompt
4. `variable-aggregator` if branches converge, else separate `answer` nodes

**Edge sourceHandle:** class `id` from question-classifier data.classes[].id, NOT `true/false`

**Example classes:**

- id: "class_faq" — name: "FAQ Question"
- id: "class_complaint" — name: "Complaint"
- id: "class_other" — name: "Other"

---

## Pattern 3: Agent Loop (Tool Use)

**Use when:** LLM needs to call tools iteratively to complete a task.

**Node sequence:**

```
start → llm (generate queries list) → code (parse to array)
      → iteration:
          [http-request or tool node → template-transform (format result)]
      → template-transform (aggregate all results) → llm (synthesize) → end
```

**Node recipe:**

1. `start` — input: `query`
2. `llm` — generates a list of sub-queries or tool calls (output as structured text)
3. `code` — parses LLM output string into array for iteration input
4. `iteration` — loops over tool calls array
   - inner: `http-request` or `tool` node executes each call
   - inner: `template-transform` formats each result
5. `template-transform` (outer) — aggregates iteration output array into formatted string
6. `llm` (final) — synthesizes aggregated results into final answer
7. `end` or `answer`

**Key config:**

- iteration.iterator_selector points to code node's array output
- iteration.output_selector points to innermost template-transform output
- Inner edges have isInIteration: true and iteration_id set

---

## Pattern 4: Parallel Branch + Aggregation

**Use when:** Multiple independent tasks run simultaneously, results merged.

**Node sequence:**

```
start → [branch A: llm_a]  ↘
      → [branch B: llm_b]  → variable-aggregator → llm_final → end
      → [branch C: http_c] ↗
```

**Node recipe:**

1. `start`
2. Multiple nodes in parallel (each has an edge FROM start, same source node)
3. `variable-aggregator` — variables list includes selectors for all parallel outputs
4. `llm` — uses aggregated output via {{#variable_aggregator.output#}}
5. `end`

**Note:** Parallel branches in Dify are implicit — just have multiple edges from the same source node. No special config needed.

**Variable aggregator config:**

```yaml
variables:
  - ["llm_a", "text"]
  - ["llm_b", "text"]
  - ["http_c", "body"]
```

---

## Pattern 5: Conditional Routing with Fallback

**Use when:** Check a condition and handle success/failure differently.

**Node sequence:**

```
start → llm → if-else → [true:  llm_success → answer_success]
                      → [false: llm_fallback → answer_fallback]
```

**Or with convergence:**

```
start → llm → if-else → [true:  llm_success]  → variable-aggregator → answer
                      → [false: llm_fallback] ↗
```

**Node recipe:**

1. `start`
2. `llm` — generates initial response or assessment
3. `if-else` — conditions check on llm output (e.g., contains "I don't know")
4. True branch: success handling node (different llm or direct answer)
5. False branch: fallback/escalation node
6. Two separate `answer` nodes OR convergence via `variable-aggregator`

**Edge sourceHandle:** `'true'` for true branch, `'false'` for false branch (string values)

**Example condition:**

```yaml
cases:
  - case_id: "true"
    conditions:
      - comparison_operator: contains
        id: "cond-1"
        value: "I don't know"
        variable_selector: ["llm_1", "text"]
    logical_operator: and
```

---

## Pattern Selection Guide

| Requirement                               | Recommended Pattern                |
| ----------------------------------------- | ---------------------------------- |
| Answer from knowledge base                | Pattern 1: Basic RAG Q&A           |
| Different user intents → different flows  | Pattern 2: Question Classification |
| Need to call external APIs multiple times | Pattern 3: Agent Loop              |
| Multiple independent analyses needed      | Pattern 4: Parallel Branch         |
| Success/failure handling                  | Pattern 5: Conditional Routing     |
| Complex: RAG + routing                    | Pattern 1 + Pattern 5 combined     |
| Complex: classify then retrieve           | Pattern 2 + Pattern 1 per branch   |
