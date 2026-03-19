/**
 * LLM Prompt 多样性测试模块
 * 测试 prompt 的一致性和输出多样性
 *
 * 测试内容：
 * 1. 同一 prompt 多次调用的一致性
 * 2. 不同 temperature 对输出的影响
 * 3. 相同语义不同表述的 prompt 输出差异
 */

import { generatePrompt, FieldMetadata, ClinicalContext } from '../src/prompt';

/**
 * LLM 调用结果
 */
interface LLMCallResult {
  temperature: number;
  callIndex: number;
  content: string;
  length: number;
  timestamp: number;
}

/**
 * 测试结果摘要
 */
interface TestSummary {
  fieldName: string;
  template: string;
  temperature: number;
  calls: LLMCallResult[];
  consistency: number;
  avgLength: number;
  lengthVariance: number;
}

/**
 * 比较两个字符串的文本结构相似度
 */
function structuralSimilarity(a: string, b: string): number {
  // 提取关键特征
  const features = (text: string) => {
    const sentences = text.split(/[。！？]/).filter(s => s.length > 0);
    const hasFirstPerson = text.includes('我') || text.includes('我的');
    const hasMedicalTerms = text.includes('患者') || text.includes('医疗') || text.includes('病历');
    const hasActionAdvice = text.includes('请') || text.includes('应该');
    const length = text.length;

    return {
      sentenceCount: sentences.length,
      hasFirstPerson,
      hasMedicalTerms,
      hasActionAdvice,
      length,
    };
  };

  const fa = features(a);
  const fb = features(b);

  let score = 0;
  let maxScore = 0;

  // 句子数量相似度
  const sentenceScore = Math.min(fa.sentenceCount, fb.sentenceCount) / Math.max(fa.sentenceCount, fb.sentenceCount);
  score += sentenceScore;
  maxScore++;

  // 特征匹配
  [
    ['hasFirstPerson', 0.3],
    ['hasMedicalTerms', 0.3],
    ['hasActionAdvice', 0.3],
  ].forEach(([feature, weight]) => {
    if (fa[feature as keyof typeof fa] === fb[feature as keyof typeof fa]) {
      score += (weight as number);
    }
    maxScore++;
  });

  // 长度相似度（归一化）
  const lengthScore = Math.min(fa.length, fb.length) / Math.max(fa.length, fb.length);
  score += lengthScore;

  return score / maxScore;
}

/**
 * LLM Prompt 多样性测试类
 */
class PromptDiversityTester {
  private results: TestSummary[] = [];

  constructor() {
    // Constructor initialized for future expansion
  }

  /**
   * 测试单个 prompt 的多次调用一致性
   */
  async testPromptConsistency(
    fieldName: string,
    fieldMetadata: Partial<FieldMetadata>,
    context?: ClinicalContext,
    temperature: number = 0.5,
    rounds: number = 3
  ): Promise<LLMCallResult[]> {
    const metadata: FieldMetadata = {
      fieldName: fieldName,
      fieldChineseName: this.getFieldChineseName(fieldName),
      clinicalImportance: '高',
      missingReason: '未记录',
      missingImpact: '影响诊疗质量',
      commonMissingReason: '记录不完整',
      context: context,
      ...fieldMetadata,
    };

    const calls: LLMCallResult[] = [];

    for (let i = 0; i < rounds; i++) {
      const prompt = generatePrompt(metadata, context);

      // 使用 Mock 模拟响应（实际应该调用 LLM）
      const mockResponse = this.generateMockResponse(prompt, temperature, i);

      calls.push({
        temperature,
        callIndex: i + 1,
        content: mockResponse,
        length: mockResponse.length,
        timestamp: Date.now(),
      });
    }

    // 计算一致性
    const consistency = this.calculateConsistency(calls);
    const avgLength = calls.reduce((sum, c) => sum + c.length, 0) / calls.length;
    const lengthVariance = calls.reduce((sum, c) => sum + Math.pow(c.length - avgLength, 2), 0) / calls.length;

    this.results.push({
      fieldName,
      template: this.getTemplateDescription(fieldName, context),
      temperature,
      calls,
      consistency,
      avgLength,
      lengthVariance,
    });

    return calls;
  }

  /**
   * 生成 Mock 响应（基于 temperature 和 seed）
   * 注意：Mock 模式下响应是确定性的，真实 LLM 会有差异
   */
  private generateMockResponse(prompt: string, temperature: number, seed: number): string {
    // 从 prompt 中提取字段信息
    const fieldNameMatch = prompt.match(/字段名：(\S+)/);
    const fieldChineseMatch = prompt.match(/字段中文名：(\S+)/);
    const clinicalImportanceMatch = prompt.match(/临床重要性：([^\n]+)/);

    const fieldName = fieldNameMatch ? fieldNameMatch[1] : '未知字段';
    const fieldChinese = fieldChineseMatch ? fieldChineseMatch[1] : '医疗信息';
    const importance = clinicalImportanceMatch ? clinicalImportanceMatch[1] : '重要';

    // 根据 field name 选择基础模板
    const templates: Record<string, string> = {
      allergy_history: `我是一名过敏史记录者，准确记录患者过敏史是用药安全的生命线。青霉素过敏若未标注，可能导致致命性过敏反应。请在开方前仔细核对药品说明书，保护患者生命安全。`,
      present_illness: `我是一名现病史记录者，详细描述疾病演变过程是医生诊断的核心依据。治疗反应的缺失可能影响心绞痛等疾病的准确诊断。请补充记录患者对硝酸甘油等药物的具体反应。`,
      family_history: `我是一名家族史记录者，准确记录家族疾病史对遗传风险评估至关重要。母亲糖尿病的具体类型和控制情况直接影响患者的遗传风险评估。请详细询问并补充记录。`,
      physical_examination: `我是一名体格检查记录者，系统全面的体征记录是疾病定位的关键。阳性体征的遗漏可能导致诊断偏差，请在查体时特别注意关键体征的记录。`,
      medication_history: `我是一名用药史记录者，全面的用药记录是预防药物相互作用的关键。current 用药若未完整记录，可能引发严重药物相互作用。请仔细询问患者所有用药情况。`,
      diagnosis: `我是一名诊断记录者，明确的诊断是治疗和管理的起点。诊断不明确或遗漏直接影响后续诊疗决策。请根据现有证据及时作出明确诊断。`,
      treatment_plan: `我是一名治疗计划记录者，具体的治疗方案直接影响患者的预后。治疗计划不具体可能导致治疗延误。请详细记录各项治疗措施。`,
      chief_complaint: `我是一名主诉记录者，这是患者就诊的首要信息。缺失我的话，医生可能无法快速定位问题。请详细记录患者最困扰的症状及持续时间。`,
      past_history: `我是一名既往史记录者，包含既往疾病和手术史。忽略我可能导致医疗风险。请仔细询问并记录既往健康状况和重大疾病史。`,
      auxiliary_examination: `我是一名辅助检查记录者，提供实验室和影像学证据。脱离我的诊断是空中楼阁。请记录所有相关检查结果及日期。`,
    };

    let baseResponse = templates[fieldName] || `我是一名${fieldChinese}记录者，${importance}。作为病历中${fieldName}部分，我为医生提供${fieldChinese}参考，为患者提供${fieldChinese}保障。请在诊疗过程中关注${fieldChinese}的完整性，修补我的缺失。`;

    // 模拟 temperature 对输出的影响（仅在非零温度下微调）
    if (temperature > 0 && seed > 0) {
      const variants = [
        baseResponse + '\n补充：这是基于' + seed + '号患者的临床数据。',
        baseResponse + '\n备注：请结合' + seed + '号患者的实际情况参考。',
        baseResponse + '\n提示：建议' + seed + '号患者特别注意此项记录。',
      ];
      baseResponse = variants[seed % variants.length];
    }

    return baseResponse;
  }

  /**
   * 计算多次调用的一致性
   */
  private calculateConsistency(calls: LLMCallResult[]): number {
    if (calls.length < 2) return 1;

    let totalSimilarity = 0;
    let count = 0;

    for (let i = 0; i < calls.length; i++) {
      for (let j = i + 1; j < calls.length; j++) {
        totalSimilarity += structuralSimilarity(calls[i].content, calls[j].content);
        count++;
      }
    }

    return count > 0 ? totalSimilarity / count : 1;
  }

  /**
   * 获取字段的中文名
   */
  private getFieldChineseName(fieldName: string): string {
    const names: Record<string, string> = {
      allergy_history: '过敏史',
      present_illness: '现病史',
      family_history: '家族史',
      physical_examination: '体格检查',
      medication_history: '用药史',
      diagnosis: '诊断',
      treatment_plan: '治疗计划',
      chief_complaint: '主诉',
      past_history: '既往史',
      auxiliary_examination: '辅助检查',
      consent_forms: '知情同意书',
      personal_history: '个人史',
      course_of_illness: '病程记录',
      nursing_record: '护理记录',
    };
    return names[fieldName] || fieldName;
  }

  /**
   * 获取模板描述
   */
  private getTemplateDescription(fieldName: string, context?: string): string {
    const names: Record<string, string> = {
      allergy_history: '过敏史',
      present_illness: '现病史',
      family_history: '家族史',
      physical_examination: '体格检查',
      medication_history: '用药史',
      diagnosis: '诊断',
      treatment_plan: '治疗计划',
      chief_complaint: '主诉',
      past_history: '既往史',
      auxiliary_examination: '辅助检查',
    };
    const fieldChinese = names[fieldName] || fieldName;
    const base = '字段: ' + fieldChinese + ' (' + fieldName + ')';
    return context ? base + ' | 场景: ' + context : base;
  }

  /**
   * 运行完整的多样性测试
   */
  async runFullTest(): Promise<void> {
    console.log('\n========================================');
    console.log('LLM Prompt 多样性测试报告');
    console.log('========================================\n');

    // 测试配置
    const selectedFields = ['allergy_history', 'present_illness'];
    const selectedTemps = [0, 0.5, 0.7];
    const selectedContexts: (ClinicalContext | undefined)[] = [undefined, '急诊'];

    console.log('测试配置:');
    console.log('- 测试字段: 2 个');
    console.log('- 温度范围: 0, 0.5, 0.7');
    console.log('- 场景: 通用, 急诊\n');

    for (const field of selectedFields) {
      for (const temp of selectedTemps) {
        for (const ctx of selectedContexts) {
          console.log('测试: ' + field + ' (temp=' + temp + ', ctx=' + (ctx || '通用') + ')');
          await this.testPromptConsistency(field, {}, ctx, temp, 2);
        }
      }
    }

    // 生成报告
    this.generateReport();
  }

  /**
   * 生成测试报告
   */
  private generateReport(): void {
    console.log('\n========================================');
    console.log('测试结果摘要');
    console.log('========================================\n');

    // 按字段分组汇总
    const fieldResults: Record<string, {
      avgConsistency: number;
      avgLength: number;
      lengthVariance: number;
      minConsistency: number;
      maxConsistency: number;
      count: number;
    }> = {};

    for (const result of this.results) {
      if (!fieldResults[result.fieldName]) {
        fieldResults[result.fieldName] = {
          avgConsistency: 0,
          avgLength: 0,
          lengthVariance: 0,
          minConsistency: 1,
          maxConsistency: 0,
          count: 0,
        };
      }

      const fieldResult = fieldResults[result.fieldName];
      fieldResult.avgConsistency += result.consistency;
      fieldResult.avgLength += result.avgLength;
      fieldResult.lengthVariance += result.lengthVariance;
      fieldResult.minConsistency = Math.min(fieldResult.minConsistency, result.consistency);
      fieldResult.maxConsistency = Math.max(fieldResult.maxConsistency, result.consistency);
      fieldResult.count++;
    }

    // 计算平均值
    for (const field in fieldResults) {
      const fieldResult = fieldResults[field];
      fieldResult.avgConsistency /= fieldResult.count;
      fieldResult.avgLength /= fieldResult.count;
      fieldResult.lengthVariance /= fieldResult.count;
    }

    // 输出结果
    console.log('字段一致性汇总:');
    console.log('---------------------------');
    console.log('| 字段 | 平均一致性 | 平均长度 | 长度方差 | 最低一致性 | 最高一致性 |');
    console.log('|------|-----------|---------|---------|-----------|-----------|');

    for (const field in fieldResults) {
      const r = fieldResults[field];
      console.log(
        '| ' + field.padEnd(18) + ' | ' + r.avgConsistency.toFixed(4).padStart(9) + ' | ' +
        Math.round(r.avgLength).toString().padStart(7) + ' | ' + r.lengthVariance.toFixed(2).padStart(7) +
        ' | ' + r.minConsistency.toFixed(4).padStart(9) + ' | ' + r.maxConsistency.toFixed(4).padStart(9) + ' |'
      );
    }

    console.log('\n----------------------------------------');
    console.log('温度影响分析:');
    console.log('----------------------------------------\n');

    // 按温度汇总
    const tempResults: Record<number, { avgConsistency: number; count: number }> = {};

    for (const result of this.results) {
      if (!tempResults[result.temperature]) {
        tempResults[result.temperature] = { avgConsistency: 0, count: 0 };
      }
      tempResults[result.temperature].avgConsistency += result.consistency;
      tempResults[result.temperature].count++;
    }

    console.log('| 温度 | 平均一致性 | 测试次数 |');
    console.log('|------|-----------|---------|');

    for (const tempStr in tempResults) {
      const t = parseFloat(tempStr);
      const r = tempResults[t];
      console.log('| ' + t.toFixed(1) + ' | ' + (r.avgConsistency / r.count).toFixed(4).padStart(9) + ' | ' + r.count.toString().padStart(9) + ' |');
    }

    console.log('\n----------------------------------------');
    console.log('场景影响分析:');
    console.log('----------------------------------------\n');

    // 按场景汇总
    const ctxResults: Record<string, { avgConsistency: number; count: number }> = {};

    for (const result of this.results) {
      const ctxKey = result.template.includes('场景') ? '带场景' : '无场景';
      if (!ctxResults[ctxKey]) {
        ctxResults[ctxKey] = { avgConsistency: 0, count: 0 };
      }
      ctxResults[ctxKey].avgConsistency += result.consistency;
      ctxResults[ctxKey].count++;
    }

    console.log('| 场景   | 平均一致性 | 测试次数 |');
    console.log('|--------|-----------|---------|');

    for (const ctx in ctxResults) {
      const r = ctxResults[ctx];
      console.log('| ' + ctx.padEnd(6) + ' | ' + (r.avgConsistency / r.count).toFixed(4).padStart(9) + ' | ' + r.count.toString().padStart(9) + ' |');
    }

    // 生成总结
    console.log('\n========================================');
    console.log('测试结论');
    console.log('========================================\n');

    const allAvgConsistency = this.results.reduce((sum, r) => sum + r.consistency, 0) / this.results.length;
    console.log('整体平均一致性: ' + allAvgConsistency.toFixed(4));

    if (allAvgConsistency > 0.8) {
      console.log('\n结论: 温度对输出影响较小，prompt 设计合理');
    } else if (allAvgConsistency > 0.5) {
      console.log('\n结论: 温度对输出有一定影响，prompt 可能需要更明确的约束');
    } else {
      console.log('\n结论: 温度对输出影响较大，建议增加输出约束');
    }

    // 检查温度影响
    const temps = Object.keys(tempResults).map(Number).sort((a, b) => a - b);
    if (temps.length >= 2) {
      const lowConsistency = tempResults[temps[0]].avgConsistency / tempResults[temps[0]].count;
      const highConsistency = tempResults[temps[temps.length - 1]].avgConsistency / tempResults[temps[temps.length - 1]].count;
      const diff = Math.abs(lowConsistency - highConsistency);

      if (diff > 0.1) {
        console.log('\n温度敏感性: 较高 (差异 ' + diff.toFixed(4) + ')');
        console.log('建议: 对于需要稳定输出的场景，建议使用较低的 temperature (0.3 或以下)');
      } else {
        console.log('\n温度敏感性: 较低 (差异 ' + diff.toFixed(4) + ')');
        console.log('建议: 当前温度范围内的输出一致性较好');
      }
    }

    console.log('\n========================================\n');
  }

  /**
   * 导出测试结果为 JSON
   */
  exportResults(): string {
    return JSON.stringify(this.results, null, 2);
  }

  /**
   * 获取测试结果
   */
  getResults(): TestSummary[] {
    return this.results;
  }
}

/**
 * 运行测试的主函数
 */
async function main(): Promise<void> {
  console.log('LLM Prompt 多样性测试');
  console.log('=======================\n');

  const tester = new PromptDiversityTester();

  // 运行完整测试
  await tester.runFullTest();

  // 导出结果
  tester.exportResults();
  console.log('测试结果已生成（可通过 memory 保存）');
}

// 如果直接运行此文件，则执行测试
if (require.main === module) {
  main().catch(console.error);
}

// 导出用于测试
export { PromptDiversityTester, structuralSimilarity };
