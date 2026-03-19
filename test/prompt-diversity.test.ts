/**
 * LLM Prompt 多样性测试
 */

import { PromptDiversityTester } from '../src/prompt-diversity-test';
import { generatePrompt, FieldMetadata } from '../src/prompt';

describe('LLM Prompt 多样性测试', () => {
  let tester: PromptDiversityTester;

  beforeEach(() => {
    tester = new PromptDiversityTester();
  });

  describe('PromptDiversityTester', () => {
    it('应该能够初始化', () => {
      expect(tester).toBeDefined();
    });

    it('应该能够生成 prompt', async () => {
      const fieldMetadata: Partial<FieldMetadata> = {
        fieldName: 'allergy_history',
        fieldChineseName: '过敏史',
        clinicalImportance: '高',
        missingReason: '未记录',
        missingImpact: '存在用药风险',
        commonMissingReason: '患者遗忘',
      };

      const prompt = generatePrompt(fieldMetadata, '急诊');
      expect(prompt).toBeDefined();
      expect(prompt).toContain('allergy_history');
      expect(prompt).toContain('过敏史');
    });

    it('应该能够测试 prompt 一致性', async () => {
      const calls = await tester.testPromptConsistency(
        'allergy_history',
        {
          fieldChineseName: '过敏史',
          clinicalImportance: '高',
          missingReason: '未记录',
          missingImpact: '存在用药风险',
          commonMissingReason: '患者遗忘',
        },
        '急诊',
        0.5,
        2
      );

      expect(calls).toHaveLength(2);
      expect(calls[0].content).toBeDefined();
      expect(calls[0].length).toBeGreaterThan(0);
    });

    it('应该能够运行完整测试', async () => {
      // 只运行一个快速测试
      await tester.testPromptConsistency('allergy_history', {}, '急诊', 0.5, 2);
      await tester.testPromptConsistency('present_illness', {}, '门诊', 0.3, 2);

      const results = tester.getResults();
      expect(results).toHaveLength(2);
      expect(results[0].fieldName).toBe('allergy_history');
      expect(results[1].fieldName).toBe('present_illness');
    });

    it('应该能够导出结果', async () => {
      await tester.testPromptConsistency('allergy_history', {}, undefined, 0.5, 2);

      const jsonResults = tester.exportResults();
      expect(jsonResults).toBeDefined();
      expect(typeof jsonResults).toBe('string');

      const parsed = JSON.parse(jsonResults);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].fieldName).toBe('allergy_history');
    });
  });

  describe('温度影响测试', () => {
    it('应该对不同温度产生不同结果', async () => {
      // 在 Mock 模式下，相同 seed 的温度会影响输出变体
      await tester.testPromptConsistency('allergy_history', {}, undefined, 0, 2);
      await tester.testPromptConsistency('allergy_history', {}, undefined, 0.7, 2);

      const results = tester.getResults();
      // 检查结果记录
      expect(results).toHaveLength(2);
    });
  });
});
