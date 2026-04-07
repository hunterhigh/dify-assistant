---
name: dify-workflow
description: 将自然语言描述转化为可直接导入 Dify 的工作流 YAML 配置文件。运行 4 个 Agent 流水线：需求分析 → 架构设计 → DSL 生成 → 校验。生成的 YAML 可直接通过 Dify Studio → Import DSL 导入。触发词：生成 Dify 工作流、创建 Dify workflow、dify工作流、/dify-workflow
trigger: /dify-workflow
---

# Dify Workflow Generator

将自然语言描述转化为可直接导入 Dify 的工作流 YAML 文件。

---

## 执行前检查

验证知识库存在：

```bash
ls "/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/nodes.md"
```

如果文件不存在，停止并告知用户：

> "知识库未找到，请确认项目已在 `/Users/raozhiheng/Desktop/project/dify assisant` 正确安装。"

---

## 第零步：收集需求与选择模型

### 1. 收集工作流描述

如果用户已提供描述，直接使用。否则引导用户从三个维度描述：

> 请描述你的工作流：
>
> - **输入**：用户提供什么？（文字/文件/选项）
> - **处理**：中间经过哪些步骤？（LLM 生成/检索/判断/代码）
> - **输出**：期望得到什么？（文本/结构化数据/多个结果）

### 2. 询问模型选择

根据工作流描述，给出推荐并让用户确认：

> 你计划在 Dify 中使用哪个模型？
>
> 根据你的工作流类型，我的推荐是：
>
> **{推荐模型}** — {推荐理由，聚焦于输出质量，例如："中文创意写作能力强，长文本连贯性好，适合歌词/文案类生成"}
>
> 其他选项：
>
> - kimi-k2.5：中文内容创作首选
> - claude-sonnet-4-6：逻辑推理、结构化输出
> - gpt-4o：多语言、通用均衡
> - deepseek-chat：推理与代码
>
> 请告诉我你想用的模型（输入模型名即可，也可直接回车确认推荐）。

**推荐逻辑**（根据工作流描述判断）：

- 中文内容生成（歌词/文案/故事/创作）→ 推荐 `kimi-k2.5`
- 逻辑推理/数据处理/代码 → 推荐 `deepseek-chat`
- RAG 问答/知识检索 → 推荐 `claude-sonnet-4-6`
- 多语言或通用 → 推荐 `gpt-4o`

等用户确认模型后，从 `dify-knowledge/models.md` 中查找对应的 provider 名称，记录为 `{SELECTED_MODEL}` 和 `{SELECTED_PROVIDER}`。

---

## 创建 Session 目录

```bash
SESSION_DIR="/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/session/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$SESSION_DIR"
echo "Session: $SESSION_DIR"
```

记录 `SESSION_DIR` 的实际值，后续所有步骤使用该具体路径。

---

## Stage 1：需求分析

告知用户：`🔍 Stage 1/4：正在分析需求...`

使用 Agent 工具（将所有占位符替换为实际值）：

```
你是 Dify 工作流生成器的需求分析 Agent。

用户想要构建的 Dify 工作流描述如下：
---
{USER_DESCRIPTION}
---

用户选定的模型：{SELECTED_MODEL}（provider: {SELECTED_PROVIDER}）

你的完整操作指南在此文件中：
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/intent-analyst.md

请先读取该文件，然后按照其中的流程执行。

Session 目录：{SESSION_DIR}
将输出写入：{SESSION_DIR}/intent.json
```

验证 `{SESSION_DIR}/intent.json` 存在。如果缺失，用更强的模型重试一次。

---

## Stage 2：架构设计

告知用户：`🏗️ Stage 2/4：正在设计工作流架构...`

使用 Agent 工具：

```
你是 Dify 工作流生成器的架构设计 Agent。

你的完整操作指南在此文件中：
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/architect.md

请先读取该文件，然后按照其中的流程执行。

输入文件：{SESSION_DIR}/intent.json
知识库根目录：/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/

将输出写入：{SESSION_DIR}/design.json
```

验证 `{SESSION_DIR}/design.json` 存在。

---

## Stage 3：DSL 生成

告知用户：`⚙️ Stage 3/4：正在生成 Dify YAML...`

使用 Agent 工具：

```
你是 Dify 工作流生成器的 DSL 生成 Agent。

你的完整操作指南在此文件中：
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/dsl-generator.md

请先读取该文件，然后按照其中的流程执行。

输入文件：{SESSION_DIR}/design.json
意图文件：{SESSION_DIR}/intent.json（包含用户选定的模型和 provider）
知识库根目录：/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/
参考示例：/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/examples/rag-basic.yaml

将输出写入：{SESSION_DIR}/workflow.yaml
```

验证 `{SESSION_DIR}/workflow.yaml` 存在。

---

## Stage 4：校验与交付

告知用户：`✅ Stage 4/4：正在校验并生成交付物...`

先运行机器校验：

```bash
cd "/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/scripts"
node validate-schema.js "{SESSION_DIR}/workflow.yaml" > "{SESSION_DIR}/schema-errors.json" 2>&1 || true
cat "{SESSION_DIR}/schema-errors.json"
```

再使用 Agent 工具运行 LLM 校验：

```
你是 Dify 工作流生成器的校验 Agent。

你的完整操作指南在此文件中：
/Users/raozhiheng/Desktop/project/dify assisant/plugins/dify-workflow/prompts/validator.md

请先读取该文件，然后按照其中的流程执行。

输入 YAML：{SESSION_DIR}/workflow.yaml
意图文件：{SESSION_DIR}/intent.json
设计文件：{SESSION_DIR}/design.json
机器校验结果：{SESSION_DIR}/schema-errors.json
知识库：/Users/raozhiheng/Desktop/project/dify assisant/dify-knowledge/
输出目录：/Users/raozhiheng/Desktop/project/dify assisant/output/

请将以下内容写入：
1. 校验报告（含首次运行检查清单）→ {SESSION_DIR}/validation-report.md
2. 最终 YAML → /Users/raozhiheng/Desktop/project/dify assisant/output/{workflow-name}.yaml
3. 交付物报告 → /Users/raozhiheng/Desktop/project/dify assisant/output/{workflow-name}-report.md
```

---

## 重试逻辑

如果校验报告显示 FAILED（且不全是 MANUAL 类型错误）：

1. 读取 `{SESSION_DIR}/validation-report.md`
2. 重新运行 Stage 3，在 prompt 中追加：
   > "上次生成存在以下问题，请修正：{error list from report}"
3. 重新运行 Stage 4
4. 最多重试 3 次

---

## 完成消息

成功后告知用户：

```
✅ Dify 工作流已生成！

📄 工作流文件：output/{workflow-name}.yaml
📋 交付物报告：output/{workflow-name}-report.md

导入 Dify 步骤：
1. 打开 Dify 工作台 → Studio
2. 创建应用 → 导入 DSL 文件
3. 选择：output/{workflow-name}.yaml

运行前请查看：
- 交付物报告了解设计思路和使用方式
- 校验报告中的「首次运行前检查清单」确认模型和配置就绪：
  plugins/dify-workflow/session/{timestamp}/validation-report.md
```

---

## 文件位置参考

| 用途             | 路径                                               |
| ---------------- | -------------------------------------------------- |
| Agent prompts    | `plugins/dify-workflow/prompts/`                   |
| 知识库           | `dify-knowledge/`                                  |
| 模型参考表       | `dify-knowledge/models.md`                         |
| 校验脚本         | `plugins/dify-workflow/scripts/validate-schema.js` |
| Session 临时文件 | `plugins/dify-workflow/session/{timestamp}/`       |
| 最终 YAML        | `output/{workflow-name}.yaml`                      |
| 交付物报告       | `output/{workflow-name}-report.md`                 |
