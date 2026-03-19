/**
 * LLM 模块测试脚本
 * 运行: npm run build && node dist/test-llm.js
 */

import { createLLMClient } from './llm';
import { FieldMetadata } from './prompt';

async function testLLM() {
  console.log('=== LLM 模块测试 ===\n');

  const client = createLLMClient();

  const testFields: FieldMetadata[] = [
    {
      fieldName: 'chief_complaint',
      fieldChineseName: '主诉',
      clinicalImportance: '高',
      missingReason: '医生未详细询问或患者描述不清',
      commonMissingReason: '急诊情况下时间紧迫，医生可能只记录了简要主诉',
      missingImpact: '主诉是患者就诊的首要信息，缺失可能导致医生无法快速定位问题'
    },
    {
      fieldName: 'present_illness',
      fieldChineseName: '现病史',
      clinicalImportance: '高',
      missingReason: '医生未系统记录或患者回忆不清',
      commonMissingReason: '患者多次就诊，病史记录不连贯',
      missingImpact: '现病史是诊断依据的重要组成部分，缺失可能影响准确诊断'
    },
    {
      fieldName: 'past_history',
      fieldChineseName: '既往史',
      clinicalImportance: '中',
      missingReason: '患者遗忘或忽视既往病史',
      commonMissingReason: '患者认为既往疾病与本次就诊无关',
      missingImpact: '既往史对current诊疗有重要参考价值，可能影响用药选择'
    }
  ];

  for (const field of testFields) {
    console.log(`\n--- 测试字段: ${field.fieldChineseName} (${field.fieldName}) ---`);
    console.log(`临床重要性: ${field.clinicalImportance}`);
    console.log(`缺失原因: ${field.missingReason}`);
    console.log(`缺失影响: ${field.missingImpact}\n`);

    try {
      const result = await client.generateConfession(field);
      console.log('生成的"自白":');
      console.log(result.confession);
      console.log('\n建议:');
      console.log(result.suggestion || '无');
    } catch (error) {
      console.error(`生成失败: ${error}`);
    }
  }

  console.log('\n=== 测试完成 ===');
}

// 运行测试
testLLM().catch(console.error);
