# 病历空缺自白书 - 演示指南

## 功能演示

本项目演示了"病历空缺自白书"的核心功能：将电子病历的空缺部分拟人化，让缺失内容"发声"，生成可读的缺项报告。

---

## CLI 工具演示

### 1. 查看帮助

```bash
npx mrs-confess --help
```

### 2. 分析病历文件（Markdown 输出）

```bash
npx mrs-confess analyze -i data/sample_patient.json
```

### 3. 生成 HTML 报告

```bash
npx mrs-confess analyze -i data/sample_patient.json --format html --output report.html
```

### 4. 生成 JSON 报告

```bash
npx mrs-confess analyze -i data/sample_patient.json --format json --output report.json
```

### 5. 快速摘要模式

```bash
npx mrs-confess analyze -i data/sample_patient.json --summary
```

### 6. 查看配置信息

```bash
npx mrs-confess config
```

### 7. 批量处理

```bash
npx mrs-confess batch -d data/examples/ --output-dir output/
```

---

## 示例报告展示

### 示例 1：门诊患者病历缺项报告

**输入文件**: `data/sample_patient.json`

**患者信息**:
- 患者ID: PAT20260320001
- 姓名: 张伟
- 年龄: 45 岁
- 性别: 男
- 科室: 心血管内科

**缺项统计**: 共 11 个缺项
- 高优先级: 6 个
- 中优先级: 5 个

**主要缺失字段**:
1. 手术记录
2. 出院记录
3. 知情同意书（冠脉造影同意书）
4. 过敏史（食物过敏、环境过敏）
5. 现病史（硝酸甘油反应记录不完整）
6. 既往史（手术史、外伤史）

**报告示例文件**:
- `demo/sample_report.md` - Markdown 格式
- `demo/sample_report.html` - HTML 格式
- `demo/sample_report.json` - JSON 格式

---

### 示例 2：门诊病例缺项报告（更严重缺项）

**输入文件**: `data/examples/outpatient_case_1_incomplete.json`

**患者信息**:
- 患者ID: OUTP001
- 姓名: 李明
- 年龄: 32 岁
- 科室: 消化内科

**缺项统计**: 共 15 个缺项
- 高优先级: 10 个
- 中优先级: 5 个

**报告示例文件**: `demo/outpatient_case_report.md`

---

### 示例 3：急诊病例缺项报告

**输入文件**: `data/examples/emergency_case_1_incomplete.json`

**患者信息**:
- 患者ID: ER001
- 姓名: 陈明
- 年龄: 12 岁
- 科室: 急诊科

**缺项统计**: 共 14 个缺项
- 高优先级: 9 个
- 中优先级: 5 个

**急诊场景特点**:
- 报告强调"时间紧迫，快速判断是关键"
- 强调既往史、体格检查、辅助检查的重要性

**报告示例文件**: `demo/emergency_report.md`

---

## 核心功能特性

### 1. 拟人化"自白"内容

每个缺项字段都有独特的"自白"，解释其临床重要性：

```
【门诊场景】关注初诊评估和随访安排。
我是现病史，描述病情发展的完整故事。
缺少我，诊断会失去依据。请按时间顺序记录症状变化、诊疗经过及效果。
```

### 2. 临床场景识别

系统自动识别就诊类型（门诊/住院/急诊），生成针对性的自白内容。

### 3. 相似病例参考

为缺失字段提供相似病例的完整记录作为补全参考。

### 4. 优先级分级

- **⚠️ 高优先级**（红色）: 医疗质量和安全的关键字段
- **⚡ 中优先级**（橙色）: 重要但非紧急的字段
- **🟢 低优先级**（绿色）: 辅助性字段

### 5. 多格式输出

| 格式 | 说明 | 用途 |
|------|------|------|
| Markdown | 可读性强 | 文档分享、打印 |
| HTML | 样式丰富 | 浏览器查看、网页集成 |
| JSON | 结构清晰 | 程序处理、API 返回 |

---

## 输入格式示例

### JSON 格式

```json
{
  "patientInfo": {
    "id": "P001",
    "name": "张三",
    "age": 45,
    "gender": "男"
  },
  "visitInfo": {
    "visitType": "门诊",
    "department": "心血管内科"
  },
  "medicalRecord": {
    "chief_complaint": "胸闷3天",
    "present_illness": "..."
  }
}
```

---

## 运行基准测试

```bash
npx ts-node bin/cli.ts analyze -i data/sample_patient.json
```

输出性能统计：
```
✅ 性能统计: 解析 0.84ms, LLM 7.01ms, 总计 7.91ms
```

---

## 常用命令速查

```bash
# 查看帮助
npx mrs-confess --help

# 分析病历（默认 Markdown）
npx mrs-confess analyze -i <输入文件> -o <输出文件>

# 生成 HTML 报告
npx mrs-confess analyze -i <输入文件> --format html

# 生成 JSON 数据
npx mrs-confess analyze -i <输入文件> --format json

# 快速摘要（仅 Top 3）
npx mrs-confess analyze -i <输入文件> --summary

# 批量处理目录
npx mrs-confess batch -d <目录> -o <输出目录>

# 查看配置
npx mrs-confess config
```

---

## 技术特点

- **TypeScript 5.4+** - 类型安全
- **Node.js 18+** - 现代 JS 运行时
- **Mock LLM 模式** - 无需 API key 也可演示
- **真实 LLM 集成** - 支持 OpenAI API
- **命令行框架** - Commander.js
- **性能优化** - 异步批处理、流式解析

---

## 后续扩展

- [ ] 集成真实 LLM API（配置 LLM_API_KEY）
- [ ] Web 界面（基于 Express + Vue/React）
- [ ] 浏览器插件（直接解析病历 PDF）
- [ ] 医院信息系统集成（HIS/EMR 接口）
- [ ] 批量分析历史病历统计缺项规律
