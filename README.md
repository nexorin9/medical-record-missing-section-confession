# 病历空缺自白书 (Medical Record Missing Section Confession)

![Buy Me a Coffee](buymeacoffee.png)

将电子病历的空缺部分拟人化，让缺失内容"发声"，生成可读的缺项报告，帮助医生快速了解病历缺失部分及其临床重要性。

[![NPM Version](https://img.shields.io/npm/v/npm.svg)](https://www.npmjs.com/package/medical-record-missing-section-confession)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4+-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)

## 功能特色

- **拟人化缺项报告**：让缺失的病历字段"自白"，解释其临床重要性
- **多格式输出**：支持 Markdown、HTML、JSON 格式
- **CLI 命令行工具**：方便集成到工作流中
- **字段重要性分级**：高/中/低优先级标记
- **补全建议**：提供缺失字段的补全提示
- **相似病例参考**：从历史病历中自动推荐补全方案
- **临床场景识别**：自动识别门诊/住院/急诊等场景，生成针对性自白
- **性能基准测试**：内置基准测试工具，量化性能指标

## 性能指标

基准测试结果（使用 Mock LLM 模式，测试 10 次平均值）：

| 指标 | 数值 |
|------|------|
| 单文件平均解析时间 | ~0.6ms |
| 单文件平均 LLM 调用时间 | ~0.8ms |
| 单文件平均总处理时间 | ~1.5ms |
| 单文件最短处理时间 | ~0.3ms |
| 单文件最长时间处理时间 | ~3.0ms |
| 批量处理吞吐量 | ~1000+ 文件/秒 |

### 运行基准测试

```bash
# 运行默认基准测试 (10 次迭代)
npx mrs-confess --benchmark

# 自定义测试次数
npx mrs-confess --benchmark --count 20

# 使用自定义数据目录
npx mrs-confess --benchmark -d ./custom-data

# 保存测试结果到文件
npx mrs-confess --benchmark --output results.json
```

## 技术架构

```
┌─────────────────────────────────────────────────────────────┐
│                     CLI Interface                            │
└────────────────┬────────────────────────────────────────────┘
                 │
        ┌────────▼────────┐
        │   Parser Module │  (解析病历数据)
        └────────┬────────┘
                 │
        ┌────────▼────────┐
        │   LLM Module    │  (生成自白内容)
        └────────┬────────┘
                 │
        ┌────────▼────────┐
        │  Reporter       │  (生成报告)
        └────────┬────────┘
                 │
        ┌────────▼────────┐
        │   Output        │  (MD/HTML/JSON)
        └─────────────────┘
```

## 技术栈

| 组件 | 技术 |
|------|------|
| 核心语言 | TypeScript 5.4+ |
| 运行环境 | Node.js 18+ |
| 命令行框架 | Commander.js 12+ |
| LLM 集成 | OpenAI SDK 6+ |
| 测试框架 | Jest 29+ |
| 文档生成 | Markdown |

### 项目架构

**模块结构**：

```
src/
├── config.ts      # 配置管理
├── parser.ts      # 病历解析模块
├── llm.ts         # LLM 客户端封装
├── prompt.ts      # Prompt 模板管理
├── reporter.ts    # 报告生成模块
└── test-llm.ts    # LLM 测试工具
```

**数据结构**：

```
data/
├── field_definitions.json   # 字段定义
├── sample_patient.json      # 示例病历
└── examples/                # 示例病历数据集
```

## 安装部署

### 前提条件

- Node.js 18+ (推荐 18 LTS 或 20 LTS)
- npm 或 pnpm

### 安装步骤

```bash
cd medical-record-missing-section-confession
npm install
```

### 配置环境变量

复制 `.env.example` 到 `.env` 并填写你的 LLM API 密钥（可选）：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```
LLM_API_KEY=your_api_key_here
MODEL_NAME=gpt-4o-mini
TEMPERATURE=0.5
```

**说明**：如果不配置 API key，程序将自动降级到 Mock 模式，使用预设的自白内容。

## 使用方式

### 基本用法

```bash
# 查看帮助
npx mrs-confess --help

# 处理病历文件，生成 Markdown 报告
npx mrs-confess --input data/sample.json --output report.md

# 生成 HTML 预览
npx mrs-confess --input data/sample.json --output report.html --format html

# 快速摘要（仅 Top 3 缺失字段）
npx mrs-confess --input data/sample.json --summary
```

### CLI 参数

| 参数 | 说明 | 示例 |
|------|------|------|
| `--input` | 输入病历文件路径 | `--input data/patient.json` |
| `--output` | 输出文件路径 | `--output report.md` |
| `--format` | 输出格式 (md/html/json) | `--format html` |
| `--summary` | 仅输出摘要 | `--summary` |
| `--validate` | 运行规则验证 | `--validate` |
| `--benchmark` | 运行性能基准测试 | `--benchmark` |
| `--count` | 基准测试次数 | `--count 20` |
| `--help` | 显示帮助 | `--help` |

## 输入格式

### JSON 格式示例

```json
{
  "patient_id": "P001",
  "patient_name": "张三",
  "age": 45,
  "sex": "男",
  "visit_type": "门诊",
  "chief_complaint": "胸闷、气促3天",
  "present_illness": "患者3天前出现胸闷...",
  "physical_examination": "",
  "auxiliary_examination": null,
  "diagnosis": "冠心病？",
  "treatment": "建议住院治疗"
}
```

## 输出示例

### Markdown 报告

```
# 病历缺项自白书

## 患者摘要
- 姓名：张三
- 年龄：45岁
- 性别：男
- 就诊类型：门诊
- 主诉：胸闷、气促3天

## 缺失字段列表

### 1. 体格检查 (physical_examination)
**重要性**: 高
**缺失影响**: 无法评估患者实际体征，影响诊断准确性

> 📝 **"自白"**:
> 我是体格检查记录...缺少我的数据，医生就像蒙着眼睛治病...

### 2. 辅助检查 (auxiliary_examination)
**重要性**: 高
**缺失影响**: 缺乏客观检查数据支持诊断

> 📝 **"自白"**:
> 我是辅助检查记录...我的缺失让诊断缺少了客观依据...

## 补全建议
1. 进行详细的体格检查并记录
2. 安排必要的辅助检查（心电图、心超等）
```

## 项目结构

```
medical-record-missing-section-confession/
├── src/              # 源代码
│   ├── parser.ts     # 病历解析模块
│   ├── llm.ts        # LLM 集成模块
│   └── reporter.ts   # 报告生成模块
├── bin/              # CLI 入口
│   └── cli.ts
├── data/             # 示例数据
│   ├── field_definitions.json
│   └── sample_patient.json
├── templates/        # LLM Prompt 模板
│   └── prompt_template.txt
├── test/             # 单元测试
│   ├── parser.test.ts
│   ├── llm.test.ts
│   └── reporter.test.ts
├── scripts/          # 辅助脚本
│   └── inject-missing.ts
├── examples/         # 示例病历数据集
├── package.json
├── tsconfig.json
└── README.md
```

## 运行测试

```bash
npm test
```

## 开发

```bash
# 开发模式
npm run dev

# 构建
npm run build

# Lint
npm run lint
```

## 贡献

欢迎提交 Issue 和 Pull Request！

## License

MIT License

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
