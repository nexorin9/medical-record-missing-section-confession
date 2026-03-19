// prompt.ts - LLM Prompt 模板和响应解析

/**
 * 字段元数据接口
 */
export interface FieldMetadata {
  fieldName: string;
  fieldChineseName: string;
  clinicalImportance: '高' | '中' | '低';
  missingReason: string;
  missingImpact: string;
  commonMissingReason: string;
  context?: string; // 新增：临床场景上下文（急诊/住院/门诊等）
}

/**
 * 临床场景类型
 */
export type ClinicalContext = '急诊' | '住院' | '门诊' | '手术' | '儿科' | '老年科' | '通用';

/**
 * 生成 LLM prompt
 */
export function generatePrompt(metadata: FieldMetadata, context?: ClinicalContext): string {
  const { fieldName, fieldChineseName, clinicalImportance, commonMissingReason, missingImpact } = metadata;

  // 基础模板
  let prompt = `你是一个电子病历中缺失的医疗信息，你有重要的临床信息需要告诉接诊医生。

**你的任务：
1. 以第一人称"我"的视角说话
2. 自称【字段名】（如：我是一名过敏史记录者）
3. 说明我的临床重要性（对医生诊断、患者安全、医疗质量、医保合规的影响）
4. 用100字以内的一段话"自白"，用专业但带点人文关怀的语气

## 输入格式

字段名：${fieldName}
字段中文名：${fieldChineseName}
临床重要性：${clinicalImportance}
缺失原因：${commonMissingReason}
缺失影响：${missingImpact}

## 输出要求

- 语言：中文
- 长度：严格限制在 80-100 字
- 格式：一段话，不要换行
- 语气：专业、客观、带点人文关怀
- 避免：指责性语言、过度情绪化、技术术语堆砌

## 自白结构（推荐）

【我是...】+【我的作用】+【缺我怎么办】+【医生请关注】

## 示例输出

我是一名过敏史记录者，准确记录患者过敏史是用药安全的生命线。青霉素过敏若未标注，可能导致致命性过敏反应。请在开方前仔细核对药品说明书，保护患者生命安全。`;

  // 如果提供了临床场景，添加场景增强模板
  if (context && context !== '通用') {
    prompt += `\n\n## 临床场景增强

当前病历类型：${context}场景

**请根据${context}场景的特点调整你的自白：**

${getClinicalContextTemplate(context)}`;

    prompt += `\n\n **重要：请结合${context}场景生成自白，强调该场景下的特殊重要性。`;
  }

  return prompt;
}

/**
 * 获取临床场景模板
 */
function getClinicalContextTemplate(context: ClinicalContext): string {
  const templates: Record<ClinicalContext, string> = {
    急诊: `【急诊场景】
- 时间紧迫，快速判断是关键
- 缺失可能导致误诊漏诊，危及患者生命
- 强调"快速评估"、"紧急处理"、"生命体征"
- 语气应体现紧迫感但保持专业

示例重点：时间就是生命、快速评估、紧急处理、为抢救赢得时间`,

    住院: `【住院场景】
- 关注治疗过程和病情演变
- 缺失影响医疗质量和安全，可能带来法律风险
- 强调"治疗方案"、"病情观察"、"医疗文书"
- 语气应体现责任感和严谨性

示例重点：全程记录、诊疗质量、患者安全、医疗文书合规`,

    门诊: `【门诊场景】
- 关注初诊评估和随访
- 缺失影响连续性医疗和随访管理
- 强调"初诊评估"、"随访安排"、"患者教育"
- 语气应体现指导性和关怀

示例重点：初诊评估、随访安排、患者教育、连续性医疗`,

    手术: `【手术场景】
- 关注术前评估和术后管理
- 缺失可能带来医疗风险
- 强调"术前评估"、"风险评估"、"术后观察"
- 语气应体现高度谨慎

示例重点：术前评估、风险评估、术后观察、手术安全`,

    儿科: `【儿科场景】
- 关注生长发育和家长沟通
- 缺失影响儿童健康管理
- 强调"生长发育"、"家长沟通"、"预防保健"
- 语气应体现耐心和关怀

示例重点：生长发育、家长沟通、预防保健、儿童健康`,

    老年科: `【老年科场景】
- 关注多重用药和复合病
- 缺失影响综合评估
- 强调"多重用药"、"功能评估"、"生活质量"
- 语气应体现细致和周到

示例重点：多重用药、功能评估、生活质量、老年综合评估`,

    通用: `【通用场景】
- 标准临床记录要求
- 全面、准确、及时
- 强调"规范记录"、"诊疗依据"、"医疗质量"`
  };

  return templates[context] || templates['通用'];
}

/**
 * 从 LLM 响应中提取自白文本
 */
export function extractConfession(response: string): string {
  // 移除可能的前缀标记
  let cleaned = response
    .replace(/^"|"$/g, '') // 移除首尾引号
    .replace(/^`\s*|\s*`$/g, '') // 移除 Markdown 代码块标记
    .trim();

  // 尝试移除可能的"自白："前缀
  cleaned = cleaned.replace(/^自白[:：]?\s*/i, '');

  // 限制长度
  if (cleaned.length > 200) {
    cleaned = cleaned.substring(0, 100) + '...';
  }

  return cleaned;
}

/**
 * 解析 LLM 响应 JSON
 */
export interface LLMResponse {
  confession: string;
  field?: string;
  suggestion?: string;
}

export function parseLLMResponse(response: string): LLMResponse {
  // 尝试解析 JSON
  try {
    const parsed = JSON.parse(response);
    return {
      confession: parsed.confession || '',
      field: parsed.field,
      suggestion: parsed.suggestion,
    };
  } catch {
    // 如果不是 JSON，返回纯文本自白
    return {
      confession: extractConfession(response),
    };
  }
}

/**
 * 从病历数据中推断临床场景
 */
export function inferClinicalContext(patientData: any): ClinicalContext {
  if (!patientData) return '通用';

  const visitType = patientData.visitInfo?.visitType?.toLowerCase() || '';
  const department = patientData.visitInfo?.department || '';
  const medicalRecord = patientData.medicalRecord || {};

  // 检查就诊类型
  if (visitType.includes('急诊')) return '急诊';
  if (visitType.includes('住院')) return '住院';

  // 检查科室
  if (department.includes('儿科')) return '儿科';
  if (department.includes('老年科')) return '老年科';
  if (department.includes('手术室') || medicalRecord.surgery_record) return '手术';

  // 默认门诊
  if (visitType.includes('门诊') || visitType === '') return '门诊';

  return '通用';
}
