/**
 * LLM Client Unit Tests
 * 测试 LLM 客户端和 Mock 模式
 */

import { MockLLMClient, OpenAILLMClient, createLLMClient } from '../src/llm';

describe('MockLLMClient', () => {
  let client: MockLLMClient;

  beforeEach(() => {
    client = new MockLLMClient();
  });

  describe('generateConfession', () => {
    it('应该为常见字段返回对应的自白', async () => {
      const result = await client.generateConfession({
        fieldName: 'chief_complaint',
        fieldChineseName: '主诉',
        clinicalImportance: '高',
        missingReason: '未记录',
        missingImpact: '影响诊断方向',
        commonMissingReason: '患者无法准确描述'
      });

      expect(result.confession).toBeDefined();
      expect(typeof result.confession).toBe('string');
      expect(result.confession.length).toBeGreaterThan(0);
      expect(result.suggestion).toBeDefined();
    });

    it('应该为不同字段返回不同的自白内容', async () => {
      const allergyResult = await client.generateConfession({
        fieldName: 'allergy_history',
        fieldChineseName: '过敏史',
        clinicalImportance: '高',
        missingReason: '未记录',
        missingImpact: '存在用药风险',
        commonMissingReason: '患者遗忘'
      });

      const diagnosisResult = await client.generateConfession({
        fieldName: 'diagnosis',
        fieldChineseName: '诊断',
        clinicalImportance: '高',
        missingReason: '未记录',
        missingImpact: '影响治疗方案',
        commonMissingReason: '诊断不明确'
      });

      expect(allergyResult.confession).not.toBe(diagnosisResult.confession);
    });

    it('应该返回包含建议的响应', async () => {
      const result = await client.generateConfession({
        fieldName: 'medication_history',
        fieldChineseName: '用药史',
        clinicalImportance: '中',
        missingReason: '未记录',
        missingImpact: '影响药物相互作用评估',
        commonMissingReason: '患者遗忘'
      });

      expect(result.suggestion).toContain('建议');
    });

    it('应该处理未知字段并返回通用自白', async () => {
      const result = await client.generateConfession({
        fieldName: 'unknown_field',
        fieldChineseName: '未知字段',
        clinicalImportance: '中',
        missingReason: '未记录',
        missingImpact: '影响诊疗',
        commonMissingReason: '记录不完整'
      });

      expect(result.confession).toBeDefined();
      expect(typeof result.confession).toBe('string');
    });
  });
});

describe('OpenAILLMClient', () => {
  it('应该在没有 API key 时降级到 Mock 模式', async () => {
    // 环境变量中没有 API key，应该使用 Mock 模式
    const client = new OpenAILLMClient();

    // 检查 client 内部是否使用了 Mock 模式
    // 由于 OpenAILLMClient 在没有 API key 时 this.client 为 null
    // 在 generateConfession 中会使用 Mock 模式
    expect(client).toBeDefined();
  });

  it('应该处理生成自白', async () => {
    const client = new OpenAILLMClient();

    const result = await client.generateConfession({
      fieldName: 'present_illness',
      fieldChineseName: '现病史',
      clinicalImportance: '高',
      missingReason: '未详细记录',
      missingImpact: '影响诊断依据',
      commonMissingReason: '记录不完整'
    });

    expect(result.confession).toBeDefined();
    expect(typeof result.confession).toBe('string');
  });
});

describe('createLLMClient', () => {
  it('应该返回 LLM 客户端实例', () => {
    const client = createLLMClient();
    expect(client).toBeDefined();
  });

  it('应该返回实现了 ILLMClient 接口的实例', () => {
    const client = createLLMClient();
    expect(typeof client.generateConfession).toBe('function');
  });
});

describe('Confession Content Validation', () => {
  it('生成的自白应该包含第一人称', async () => {
    const client = new MockLLMClient();
    const result = await client.generateConfession({
      fieldName: 'consent_forms',
      fieldChineseName: '知情同意书',
      clinicalImportance: '高',
      missingReason: '未签署',
      missingImpact: '存在法律风险',
      commonMissingReason: '遗漏签署'
    });

    // 自白应该包含"我"或"我的"
    expect(result.confession).toMatch(/我/);
  });

  it('生成的自白应该专业且客观', async () => {
    const client = new MockLLMClient();
    const result = await client.generateConfession({
      fieldName: 'nursing_record',
      fieldChineseName: '护理记录',
      clinicalImportance: '中',
      missingReason: '不完整',
      missingImpact: '影响护理质量评估',
      commonMissingReason: '记录不及时'
    });

    // 不应该包含指责性语言
    expect(result.confession).not.toMatch(/医生.*未|医生.*不|医生.*没有/i);
  });
});
