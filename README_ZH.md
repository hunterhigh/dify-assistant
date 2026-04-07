[English Documentation](README.md)

> 📝 本文档由 **GitHub Manager** skill（AI 辅助）自动生成与维护，请勿手动编辑，下次更新时将被覆盖。

# Dify Assistant

一个 Claude Code 技能，将自然语言描述转化为可直接导入 Dify 的工作流 YAML 文件。通过 4 个 AI Agent 流水线完成需求分析、架构设计、DSL 生成和校验交付。

## 项目简介

Dify Assistant 是面向开发者的工具，用于构建 [Dify](https://dify.ai) 工作流，无需手动编写 DSL。你用自然语言描述需求，系统生成可导入的 YAML 文件，并附带交付物报告和首次运行检查清单。

核心技能 `/dify-workflow` 按顺序调度四个专用 AI Agent：

```
需求分析 → 架构设计 → DSL 生成 → 校验交付
```

## 功能特点

- **自然语言转工作流** — 用输入/处理/输出三段式描述需求，无需了解 DSL 细节
- **模型选择与推荐** — 根据工作流类型（创意写作、RAG 检索、逻辑推理等）推荐最合适的模型
- **多模式支持** — 线性链、并行分支、RAG 检索、条件路由、迭代循环等主流 Dify 模式
- **自动校验** — 机器 Schema 校验 + LLM 结构校验，自动修复常见问题（如 temperature 兼容性、缺失必填字段）
- **交付物报告** — 每次生成均输出设计思路、使用方式、当前局限性和可迭代方向
- **首次运行清单** — 具体的运行前检查项（API Key 配置、模型可用性、占位符替换）

## 安装

本项目以 Claude Code 技能形式运行。前置条件：

- 已安装 [Claude Code](https://claude.ai/code) CLI
- Node.js 18+（用于校验脚本）

```bash
# 克隆仓库
git clone https://github.com/hunterhigh/dify-assistant.git
cd dify-assistant

# 安装校验脚本依赖
cd plugins/dify-workflow/scripts
npm install
```

注册技能到 Claude Code：

```bash
cp plugins/dify-workflow/skill.md ~/.claude/skills/dify-workflow/SKILL.md
```

## 使用方法

在 Claude Code 中调用技能：

```
/dify-workflow
```

技能会引导你用输入/处理/输出结构描述工作流，推荐模型后运行 4 阶段流水线。

**示例：**

```
/dify-workflow

输入：用户提供产品名称和核心卖点
处理：生成 3 个不同风格的文案（活泼风 / 专业风 / 故事风）
输出：3 组标题 + 正文
```

生成文件保存在：

- `output/{workflow-name}.yaml` — 可导入的 Dify DSL 文件
- `output/{workflow-name}-report.md` — 交付物报告

## 项目结构

```
dify-assistant/
├── dify-knowledge/              # AI Agent 参考知识库
│   ├── nodes.md                 # Dify 节点类型规范与必填字段
│   ├── patterns.md              # 工作流设计模式（5 种）
│   ├── dsl-schema.md            # Dify DSL 顶层结构规范
│   ├── models.md                # 模型 → Provider 映射表与已知限制
│   └── examples/                # 参考 YAML 示例
│       ├── rag-basic.yaml
│       ├── parallel-branch.yaml
│       └── agent-loop.yaml
├── plugins/
│   └── dify-workflow/
│       ├── skill.md             # 技能主文件（入口）
│       ├── prompts/             # 各 Agent 指令文件
│       │   ├── intent-analyst.md
│       │   ├── architect.md
│       │   ├── dsl-generator.md
│       │   └── validator.md
│       ├── scripts/
│       │   └── validate-schema.js   # Node.js Schema 校验脚本
│       └── session/             # 每次运行的临时文件（已 gitignore）
└── output/                      # 生成的工作流文件（已 gitignore）
```

## 依赖要求

| 依赖        | 版本   | 用途             |
| ----------- | ------ | ---------------- |
| Claude Code | 最新版 | 技能运行时       |
| Node.js     | 18+    | Schema 校验脚本  |
| js-yaml     | 4.x    | 校验器 YAML 解析 |

## 支持的工作流模式

| 模式            | 描述                            |
| --------------- | ------------------------------- |
| 线性链          | 顺序节点：开始 → 处理 → 结束    |
| 并行分支 + 聚合 | 多个独立 LLM 并行运行，汇聚输出 |
| 基础 RAG 问答   | 知识库检索 + LLM 整合回答       |
| 条件路由        | if-else 或问题分类器分支        |
| 迭代循环        | 逐项处理列表数据                |

## 许可证

MIT
