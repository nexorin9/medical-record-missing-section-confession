#!/usr/bin/env ts-node
/**
 * inject-missing.ts - 模拟生成缺项病历
 * 从完整病历生成缺项版本用于测试
 *
 * 使用示例：
 *   npx ts-node scripts/inject-missing.ts --input data/complete.json --output data/incomplete.json
 *   npx ts-node scripts/inject-missing.ts --input data/complete.json --output data/incomplete.json --random 3
 *   npx ts-node scripts/inject-missing.ts --input data/complete.json --output data/incomplete.json --fields "allergy_history,past_history,surgery_record"
 */

import * as fs from 'fs';
import * as path from 'path';
import { Command } from 'commander';

/**
 * 可选的病历字段列表（这些字段可以被模拟为缺失）
 */
const OPTIONAL_FIELDS = [
  'family_history',
  'personal_history',
  'medication_history',
  'allergy_history',
  'course_of_illness',
  'nursing_record',
  'surgery_record',
  'discharge_summary',
  'consent_forms',
  'physical_examination',
  'auxiliary_examination',
];

/**
 * 子字段映射 - 用于更细粒度的缺项模拟
 */
const FIELD_SUBFIELDS: Record<string, string[]> = {
  'family_history': ['father', 'mother', 'siblings', 'grandparents'],
  'personal_history': ['smoking', 'alcohol', 'diet', 'exercise', 'occupation'],
  'allergy_history': ['drugAllergies', 'foodAllergies', 'environmentalAllergies', 'reactions'],
  'consent_forms': ['surgeryConsent', 'angiographyConsent', 'specialCheckConsent', 'anesthesiaConsent'],
  'course_of_illness': ['entries', 'dailyNotes', 'changes'],
  'nursing_record': ['assessments', 'interventions', 'records'],
  'discharge_summary': ['diagnosis', 'treatment', 'dischargeCondition', 'followUp'],
  'surgery_record': ['name', 'date', 'surgeon', 'anesthesia', 'procedure'],
};

/**
 * 从完整病历中移除指定字段，生成缺项病历
 * @param completeRecord 完整病历数据
 * @param fieldsToRemove 要移除的字段列表
 * @returns 缺项病历数据
 */
function injectMissingFields(
  completeRecord: any,
  fieldsToRemove: string[]
): { incomplete: any; missingInfo: { field: string; reason: string }[] } {
  const missingInfo: { field: string; reason: string }[] = [];
  const result = JSON.parse(JSON.stringify(completeRecord));

  // 确保 medicalRecord 存在
  if (!result.medicalRecord) {
    result.medicalRecord = {};
  }

  fieldsToRemove.forEach(field => {
    // 获取主字段名（去除子字段部分）
    const mainField = field.split('.')[0];
    const subField = field.split('.')[1];

    if (subField) {
      // 处理子字段
      if (result.medicalRecord[mainField] && typeof result.medicalRecord[mainField] === 'object') {
        // 记录缺失信息
        const reason = FIELD_SUBFIELDS[mainField]?.includes(subField)
          ? `${subField} 子字段未记录`
          : `字段 ${field} 未记录`;

        missingInfo.push({ field, reason });

        // 如果是对象，移除特定子字段
        delete result.medicalRecord[mainField][subField];
        // 如果对象变空，移除整个对象
        if (Object.keys(result.medicalRecord[mainField]).length === 0) {
          delete result.medicalRecord[mainField];
        }
      } else {
        // 字段不存在或不是对象，也记录为缺失
        missingInfo.push({ field, reason: `${field} 字段未记录` });
      }
    } else {
      // 移除整个字段
      // 即使字段不存在，也记录为缺失（Mark as intended missing）
      missingInfo.push({ field, reason: `${mainField} 字段未记录` });
      delete result.medicalRecord[mainField];
    }
  });

  // 更新 missingSections 记录
  if (!result.missingSections) {
    result.missingSections = [];
  }

  missingInfo.forEach(info => {
    // 检查是否已存在
    const existing = result.missingSections.find((m: { field: string }) => m.field === info.field);
    if (!existing) {
      result.missingSections.push({
        field: info.field,
        missingFields: info.field.includes('.') ? [info.field.split('.')[1]] : true,
        impact: info.reason,
      });
    }
  });

  // 更新 meta 中的 intentionalMissing
  if (!result.meta) {
    result.meta = {};
  }
  if (!result.meta.intentionalMissing) {
    result.meta.intentionalMissing = [];
  }

  missingInfo.forEach(info => {
    if (!result.meta.intentionalMissing.includes(info.field)) {
      result.meta.intentionalMissing.push(info.field);
    }
  });

  return { incomplete: result, missingInfo };
}

/**
 * 随机选择要移除的字段
 */
function selectRandomFields(
  fields: string[],
  count: number,
  excludeHighPriority: boolean = false
): string[] {
  // 过滤掉高优先级字段（如果需要）
  let filteredFields = fields;

  if (excludeHighPriority) {
    const highPriority = ['chief_complaint', 'present_illness', 'past_history', 'physical_examination', 'auxiliary_examination', 'diagnosis', 'treatment_plan'];
    filteredFields = fields.filter(f => !highPriority.includes(f.split('.')[0]));
  }

  // 随机选择
  const shuffled = [...filteredFields].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

/**
 * 从命令行参数解析要移除的字段
 */
function parseFieldsParam(fieldsParam: string): string[] {
  return fieldsParam.split(',').map(f => f.trim()).filter(f => f.length > 0);
}

/**
 * 保存数据到 JSON 文件
 */
function saveToJson(data: any, outputPath: string): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(outputPath, JSON.stringify(data, null, 2), 'utf-8');
}

/**
 * 生成缺项摘要报告
 */
function generateMissingReport(missingInfo: { field: string; reason: string }[]): string {
  let report = '\n=== 生成的缺项摘要 ===\n\n';
  report += `共模拟 ${missingInfo.length} 个缺项：\n\n`;

  missingInfo.forEach((info, index) => {
    report += `${index + 1}. ${info.field}\n`;
    report += `   原因: ${info.reason}\n\n`;
  });

  return report;
}

// 主程序
const program = new Command();

program
  .name('inject-missing')
  .description('从完整病历生成缺项版本用于测试')
  .requiredOption('--input <path>', '输入的完整病历 JSON 文件路径')
  .option('--output <path>', '输出的缺项病历 JSON 文件路径', 'incomplete.json')
  .option('--fields <fields>', '要模拟缺失的字段列表（逗号分隔）')
  .option('--random <count>', '随机模拟缺失的字段数量')
  .option('--exclude-high', '排除高优先级字段（仅对 --random 有效）')
  .option('--verbose', '输出详细信息')
  .action((options) => {
    try {
      // 检查输入文件
      const inputPath = path.resolve(options.input);
      if (!fs.existsSync(inputPath)) {
        console.error(`错误: 输入文件不存在: ${inputPath}`);
        process.exit(1);
      }

      // 读取完整病历
      if (options.verbose) {
        console.log(`正在读取完整病历: ${inputPath}`);
      }

      const content = fs.readFileSync(inputPath, 'utf-8');
      const completeRecord = JSON.parse(content);

      // 确定要移除的字段
      let fieldsToRemove: string[];

      if (options.fields) {
        // 使用指定的字段
        fieldsToRemove = parseFieldsParam(options.fields);
        if (options.verbose) {
          console.log(`使用指定字段: ${fieldsToRemove.join(', ')}`);
        }
      } else if (options.random) {
        // 随机选择字段
        const count = parseInt(options.random, 10);
        if (isNaN(count) || count <= 0) {
          console.error('错误: --random 的值必须是正整数');
          process.exit(1);
        }

        // 获取可选字段并随机选择
        fieldsToRemove = selectRandomFields(OPTIONAL_FIELDS, count, options.excludeHigh);
        if (options.verbose) {
          console.log(`随机选择 ${count} 个字段: ${fieldsToRemove.join(', ')}`);
        }
      } else {
        // 默认：随机选择 3 个字段
        fieldsToRemove = selectRandomFields(OPTIONAL_FIELDS, 3);
        if (options.verbose) {
          console.log(`未指定字段，随机选择 3 个字段: ${fieldsToRemove.join(', ')}`);
        }
      }

      // 执行缺项注入
      const { incomplete, missingInfo } = injectMissingFields(completeRecord, fieldsToRemove);

      // 保存结果
      const outputPath = path.resolve(options.output);
      saveToJson(incomplete, outputPath);

      // 输出报告
      console.log(`\n成功: 缺项病历已生成: ${outputPath}`);
      console.log(generateMissingReport(missingInfo));

      // 如果 verbose 模式，输出患者信息
      if (options.verbose) {
        console.log('=== 患者信息 ===');
        console.log(`患者ID: ${incomplete.patientInfo?.id || 'N/A'}`);
        console.log(`姓名: ${incomplete.patientInfo?.name || 'N/A'}`);
        console.log(`就诊类型: ${incomplete.visitInfo?.visitType || 'N/A'}`);
        console.log(`科室: ${incomplete.visitInfo?.department || 'N/A'}`);
      }

    } catch (error) {
      console.error(`错误: ${error instanceof Error ? error.message : '未知错误'}`);
      if (error instanceof SyntaxError) {
        console.error('请检查输入文件是否为有效的 JSON 格式');
      }
      process.exit(1);
    }
  });

program.parse();
