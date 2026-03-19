# 病历空缺自白书 - 用户指南

## 目录
- [快速开始](#快速开始)
- [输入格式要求](#输入格式要求)
- [输出报告解读](#输出报告解读)
- [常见问题](#常见问题)

---

## 快速开始

### 安装依赖

```bash
cd medical-record-missing-section-confession
npm install
```

### 配置环境变量（可选）

如果需要使用真实的 LLM API 生成自白内容，请配置 `.env` 文件：

```bash
cp .env.example .env
# 编辑 .env 文件，填写你的 LLM API 密钥
```

如果不配置，程序将使用 Mock 模式，生成预设的自白内容。

### 基本用法

```bash
# 查看帮助
npx mrs-confess --help

# 分析病历文件，生成 Markdown 报告
npx mrs-confess --input data/sample_patient.json --output report.md

# 快速摘要（仅 Top 3 缺失字段）
npx mrs-confess --input data/sample_patient.json --summary

# 生成 HTML 预览
npx mrs-confess --input data/sample_patient.json --output report.html --format html

# 生成 JSON 格式
npx mrs-confess --input data/sample_patient.json --output report.json --format json
```

### CLI 命令参数

| 参数 | 说明 | 示例 |
|------|------|------|
| `--input` | 输入病历文件路径（JSON 或 TXT） | `--input data/patient.json` |
| `--output` | 输出文件路径 | `--output report.md` |
| `--format` | 输出格式 (md/html/json) | `--format html` |
| `--summary` | 仅输出摘要（Top 3 缺失字段） | `--summary` |
| `--help` | 显示帮助信息 | `--help` |
| `-h` | 显示帮助信息 | `-h` |

### 可用命令

```bash
# 分析病历文件
npx mrs-confess analyze --input data/sample_patient.json

# 仅解析病历，显示缺项列表
npx mrs-confess parse --input data/sample_patient.json

# 为指定字段生成自白
npx mrs-confess confess --field present_illness --input data/sample_patient.json

# 批量处理目录下的所有文件
npx mrs-confess batch --input data/examples/ --output output/

# 显示示例病历数据
npx mrs-confess example

# 显示当前配置信息
npx mrs-confess config
```

---

## 输入格式要求

### JSON 格式

JSON 格式是推荐的输入格式，支持完整的病历结构。

#### 基本结构

```json
{
  "patientInfo": {
    "id": "患者ID",
    "name": "患者姓名",
    "gender": "男/女",
    "age": 45,
    "birthday": "1981-05-12",
    "occupation": "职业",
    "contact": "联系方式"
  },
  "visitInfo": {
    "visitId": "就诊ID",
    "visitType": "门诊/住院/急诊",
    "visitDate": "2026-03-20",
    "department": "科室",
    "doctor": "医生姓名"
  },
  "medicalRecord": {
    "chief_complaint": "主诉",
    "present_illness": "现病史",
    "past_history": {
      "pastIllness": ["既往疾病"],
      "surgeries": ["手术史"],
      "traumas": ["外伤史"],
      "allergies": "过敏史"
    },
    "family_history": {
      "father": "父亲健康情况",
      "mother": "母亲健康情况",
      "siblings": "兄弟姐妹情况"
    },
    "physical_examination": "体格检查",
    "auxiliary_examination": {
      "laboratory": ["实验室检查"],
      "imaging": ["影像学检查"]
    },
    "diagnosis": {
      "primaryDiagnosis": "主要诊断",
      "secondaryDiagnosis": ["次要诊断"]
    },
    "treatment_plan": {
      "medications": ["药物治疗"],
      "procedures": ["手术治疗"],
      "lifestyleAdvice": ["生活指导"]
    }
  },
  "missingSections": [
    {
      "field": "缺失字段名",
      "missingFields": ["缺失的子字段"],
      "impact": "缺失影响"
    }
  ]
}
```

#### 简化格式

如果只需要基本功能，可以使用简化格式：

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

### 文本格式

文本格式适用于非结构化的病历数据，程序会尝试提取常见字段。

```
患者姓名：张三
年龄：45岁
性别：男
就诊类型：门诊
主诉：胸闷、气促3天
现病史：患者3天前出现胸闷...
既往史：有高血压病史
```

---

## 输出报告解读

### Markdown 格式

Markdown 报告是默认输出格式，适合打印和分享。

#### 结构说明

```markdown
# 病历缺项自白书

## 患者摘要
- 姓名：张三
- 年龄：45岁
- 性别：男
- 就诊类型：门诊

## 缺失字段列表

### 1. 字段名 (field_name)
**重要性**: 高/中/低
**缺失影响**: 缺失后的具体影响

> 📝 **"自白"**:
> 病历字段的"自白"内容...

## 补全建议
1. 补全建议1
2. 补全建议2
```

#### 重要性徽章

- **高** (红色)：关键字段，缺失可能影响诊断和治疗
- **中** (黄色)：重要字段，建议补全
- **低** (绿色)：可选字段，根据情况补全

### HTML 格式

HTML 报告包含样式，更适合在浏览器中查看。

#### 功能特点

- 响应式设计，支持移动端查看
- 重要性徽章使用颜色区分
- 可直接打印为 PDF
- 包含导航链接，快速跳转到各部分

### JSON 格式

JSON 格式适合程序处理和集成。

#### 结构说明

```json
{
  "reportType": "MedicalRecordMissingReport",
  "generatedAt": "2026-03-20T12:00:00Z",
  "patientInfo": {
    "id": "PAT001",
    "name": "张三",
    "age": 45,
    "sex": "男"
  },
  "visitInfo": {
    "visitType": "门诊",
    "department": "心血管内科"
  },
  "summary": {
    "totalMissing": 5,
    "highPriority": 2,
    "mediumPriority": 2,
    "lowPriority": 1
  },
  "missingFields": [
    {
      "name": "present_illness",
      "chineseName": "现病史",
      "requiredLevel": "高",
      "clinicalImportance": 9,
      "missingReason": "未详细记录",
      "missingReasonReasoning": "文本内容过短或为空",
      "suggestion": "请补充症状持续时间、诱因、缓解因素等",
      "confession": "我是现病史记录...",
      "similarCaseReference": null
    }
  ],
  "metadata": {
    "reportVersion": "1.0.0",
    "parserVersion": "1.0.0"
  }
}
```

---

## 常见问题

### Q1: 为什么生成的"自白"内容相同？

**A**: 可能原因：
- 使用了 Mock 模式（未配置 API key），生成的是预设内容
- 不同字段可能有类似的"自白"模板

**解决方案**:
- 配置真实的 LLM API key（在 `.env` 文件中添加 `LLM_API_KEY`）
- 使用不同的 temperature 值（在 `.env` 中添加 `TEMPERATURE=0.7`）

### Q2: 如何自定义"自白"内容？

**A**: 编辑 `templates/prompt_template.txt` 文件：

```plaintext
# 修改模板中的自白要求
# 例如：
# - 修改字数限制
# - 修改语言风格
# - 添加特定的临床场景
```

### Q3: 输出报告为空或缺少内容？

**A**: 检查以下几点：
- 输入文件格式是否正确
- JSON 文件是否有效（可使用在线 JSON 验证器）
- 字段名是否匹配 `data/field_definitions.json` 中的定义

### Q4: 如何批量处理多个病历文件？

**A**: 使用 batch 命令：

```bash
# 处理目录下的所有 JSON 和 TXT 文件
npx mrs-confess batch --input data/examples/ --output output/

# 生成统计摘要
npx mrs-confess batch --input data/examples/ --summary
```

### Q5: 如何集成到 HIS 或电子病历系统？

**A**: 有几种方式：

#### 方式 1：使用 JSON API

```bash
# 通过标准输入输入 JSON 数据
echo '{"patientInfo": {...}}' | npx mrs-confess parse --format json
```

#### 方式 2：使用 Node.js 模块

```javascript
const { MedicalRecordParser } = require('./src/parser');
const { generateFullReport } = require('./src/reporter');

// 解析病历数据
const parser = new MedicalRecordParser();
const report = parser.generateFullReport(patientData);
console.log(report);
```

#### 方式 3：作为 HTTP 服务

可以使用 `express` 创建简单的 REST API：

```javascript
const express = require('express');
const { generateFullReport } = require('./src/reporter');

const app = express();
app.use(express.json());

app.post('/analyze', (req, res) => {
  const report = generateFullReport(req.body);
  res.json(report);
});

app.listen(3000);
```

### Q6: 如何配置 LLM API？

**A**: 创建 `.env` 文件，添加以下配置：

```env
# LLM API 配置
LLM_API_KEY=your_api_key_here
MODEL_NAME=gpt-4o-mini
TEMPERATURE=0.5
API_TIMEOUT=30000
```

**支持的 LLM**:
- OpenAI GPT 系列
- 自建 OpenAI 兼容 API（如 vLLM、Text-Generation-Webui）
- 其他兼容 OpenAI API 格式的 서비스

### Q7: 如何添加新的病历字段？

**A**: 编辑 `data/field_definitions.json`：

```json
{
  "field_name": {
    "chineseName": "字段中文名",
    "requiredLevel": "高/中/低",
    "clinicalImportance": 8,
    "chineseDescription": "字段描述",
    "suggestion": "补全建议"
  }
}
```

### Q8: 输出报告中的"相似病例参考"是什么？

**A**: 这是项目的一个特性，会从 `data/examples/` 目录中查找相似的完整病历字段，作为补全参考。

如果需要关闭此功能，可以在代码中注释掉 `reporter.ts` 中的相关调用。

---

## 技巧和最佳实践

### 打印报告

HTML 格式最适合打印：
1. 在浏览器中打开 HTML 报告
2. 使用浏览器的打印功能
3. 选择"保存为 PDF"

### 版本控制

缺项报告可以纳入版本控制：
```bash
# 保存报告
npx mrs-confess --input patient.json --output reports/patient-2026-03-20.md

# 添加到 git
git add reports/
git commit -m "病历缺项自白书 - 2026-03-20"
```

### 自动化工作流

可以将缺项分析集成到 CI/CD 流程中：

```yaml
# .github/workflows/quality-check.yml
name: 病历质量检查

on:
  pull_request:
    branches: [main]

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: 运行病历质量检查
        run: |
          npm install
          npm test
          node scripts/check-quality.js
```

---

## 反馈和支持

如有问题或建议，欢迎提交 Issue：

https://github.com/your-username/medical-record-missing-section-confession/issues
