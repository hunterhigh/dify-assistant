# Dify 模型参考表

DSL Generator 使用本文件将用户选定的模型名解析为 Dify 所需的 `provider` 字段，并了解该模型的已知限制。

## 模型 → Provider 映射

| 模型名            | provider 字段 | 备注       |
| ----------------- | ------------- | ---------- |
| kimi-k2.5         | moonshot      |            |
| moonshot-v1-8k    | moonshot      |            |
| moonshot-v1-32k   | moonshot      |            |
| moonshot-v1-128k  | moonshot      |            |
| gpt-4o            | openai        |            |
| gpt-4o-mini       | openai        |            |
| gpt-4-turbo       | openai        |            |
| gpt-3.5-turbo     | openai        |            |
| claude-opus-4-6   | anthropic     |            |
| claude-sonnet-4-6 | anthropic     |            |
| claude-haiku-4-5  | anthropic     |            |
| gemini-1.5-pro    | google        |            |
| gemini-1.5-flash  | google        |            |
| deepseek-chat     | deepseek      |            |
| deepseek-reasoner | deepseek      |            |
| qwen-max          | tongyi        | 阿里云百炼 |
| qwen-plus         | tongyi        |            |
| qwen-turbo        | tongyi        |            |

如果用户指定的模型不在此列表中，使用模型名本身作为 `name`，并根据模型名推断 provider（例如 claude 系列 → anthropic，gpt 系列 → openai）。如无法推断，写入 `REPLACE_WITH_PROVIDER`。

---

## 已知模型限制

### temperature 限制

某些模型只支持特定的 temperature 值，其余值会导致 API 报错。

| 模型 / provider      | 限制                                      |
| -------------------- | ----------------------------------------- |
| kimi-k2.5 (moonshot) | temperature 只允许 `1`                    |
| o1, o1-mini (openai) | 不支持 temperature 参数，生成时省略该字段 |
| deepseek-reasoner    | temperature 只允许 `1`                    |

**默认规则**：除非模型有明确限制，temperature 统一使用 `1`。这是跨模型最安全的默认值，避免兼容性报错。不要使用 0.7、0.8 等非整数值，除非用户明确指定且确认模型支持。

---

## 各模型适用场景建议

当用户未指定模型时，可根据工作流类型给出推荐：

| 工作流类型                     | 推荐模型                           | 推荐理由                           |
| ------------------------------ | ---------------------------------- | ---------------------------------- |
| 中文内容创作（歌词/文案/故事） | kimi-k2.5                          | 中文创意写作能力强，长文本连贯性好 |
| 逻辑推理 / 代码生成 / 数据处理 | deepseek-chat 或 claude-sonnet-4-6 | 推理能力强，结构化输出稳定         |
| RAG 问答 / 知识检索            | claude-sonnet-4-6 或 gpt-4o        | 指令遵循精准，引用准确             |
| 多语言场景                     | gpt-4o                             | 多语言综合能力均衡                 |
| 成本敏感场景                   | gpt-4o-mini 或 qwen-turbo          | 速度快、成本低，适合简单流程       |

这些建议仅供参考，最终由用户决定。推荐时说明理由，不要替用户做决定。
