# 示例病历数据说明

本目录包含用于演示和测试的示例电子病历数据集。

## 数据结构

每个病历数据文件都是一个 JSON 对象，包含以下主要部分：

### 1. patientInfo（患者信息）
```json
{
  "id": "患者唯一标识",
  "name": "患者姓名",
  "gender": "男/女",
  "age": 年龄,
  "birthday": "出生日期",
  "occupation": "职业",
  "contact": "联系方式"
}
```

### 2. visitInfo（就诊信息）
```json
{
  "visitId": "就诊唯一标识",
  "visitType": "门诊/住院/急诊",
  "visitDate": "就诊日期",
  "department": "就诊科室",
  "doctor": "主诊医生"
}
```

### 3. medicalRecord（病历记录）
包含完整的医疗记录信息：
- `chief_complaint`：主诉
- `present_illness`：现病史
- `past_history`：既往史
- `family_history`：家族史
- `personal_history`：个人史
- `physical_examination`：体格检查
- `auxiliary_examination`：辅助检查
- `diagnosis`：诊断
- `treatment_plan`：治疗计划
- 其他依就诊类型可能包含的字段

### 4. missingSections（缺失字段列表）
记录病历中缺失/不完整的字段信息：
- `field`：字段名称
- `missingFields`：缺失的子字段
- `impact`：缺失影响说明

### 5. meta（元数据）
```json
{
  "recordType": "病历类型",
  "recordDate": "记录日期",
  "status": "完整病历/缺项病历/严重缺项病历",
  "version": "版本号"
}
```

## 示例数据清单

### 门诊病历（Outpatient）

| 文件名 | 类型 | 描述 |
|--------|------|------|
| `outpatient_case_1_complete.json` | 完整 | 消化内科门诊 - 慢性浅表性胃炎 |
| `outpatient_case_1_incomplete.json` | 缺项 | 同上病例的缺项版本 |
| `outpatient_case_2_complete.json` | 完整 | 骨科门诊 - 腰椎间盘突出症 |
| `outpatient_case_2_incomplete.json` | 严重缺项 | 同上病例的严重缺项版本 |

### 住院病历（Inpatient）

| 文件名 | 类型 | 描述 |
|--------|------|------|
| `inpatient_case_1_complete.json` | 完整 | 心血管内科住院 - 急性心肌梗死 |
| `inpatient_case_1_incomplete.json` | 严重缺项 | 同上病例的严重缺项版本 |
| `inpatient_case_2_complete.json` | 完整 | 普外科住院 - 急性胆囊炎 |
| `inpatient_case_2_incomplete.json` | 严重缺项 | 同上病例的严重缺项版本 |

### 急诊病历（Emergency）

| 文件名 | 类型 | 描述 |
|--------|------|------|
| `emergency_case_1_complete.json` | 完整 | 急诊科 - 流行性脑脊髓膜炎（危重） |
| `emergency_case_1_incomplete.json` | 严重缺项 | 同上病例的严重缺项版本 |
| `emergency_case_2_complete.json` | 完整 | 急诊科 - 桡骨远端骨折 |
| `emergency_case_2_incomplete.json` | 严重缺项 | 同上病例的严重缺项版本 |

## 使用说明

1. **测试解析模块**：使用缺项版本测试病历字段解析功能
2. **测试报告生成**：使用完整版本测试报告生成功能
3. **对比测试**：对比同一病例的完整版和缺项版，验证缺项识别的准确性
4. **LLM prompt 测试**：使用缺项版本测试 LLM 生成的"自白"内容

## 文件命名规则

- ` outpatient_case_X_complete.json`：门诊病例 X 的完整版
- ` outpatient_case_X_incomplete.json`：门诊病例 X 的缺项版
- `inpatient_case_X_complete.json`：住院病例 X 的完整版
- `inpatient_case_X_incomplete.json`：住院病例 X 的缺项版
- `emergency_case_X_complete.json`：急诊病例 X 的完整版
- `emergency_case_X_incomplete.json`：急诊病例 X 的缺项版

## 数据质量

所有示例数据均基于真实的临床场景设计，但为保护患者隐私：
- 所有患者姓名、ID、联系方式均为模拟数据
- 医生姓名、医院信息均为模拟数据
- 实际临床使用时应使用真实脱敏数据

## 支持格式

当前示例数据格式既支持：
- **完整结构化 JSON**：所有字段都在 JSON 对象中明确定义
- **简化版本**：部分字段为字符串或简化对象

解析模块应支持这两种格式的输入。
