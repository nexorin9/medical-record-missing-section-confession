/**
 * Report Generator Module
 * 整合解析器和 LLM 模块，生成病历缺项自白报告
 */

import * as fs from 'fs';
import * as path from 'path';
import { performance } from 'perf_hooks';
import { createLLMClient, type ILLMClient } from './llm';
import { config } from './config';
import { MedicalRecordParser, type MissingFieldInfo } from './parser';
import { inferClinicalContext } from './prompt';
import { FileError } from './errors';

/**
 * 缺失字段的"自白"信息
 */
export interface MissingFieldWithConfession {
  field: MissingFieldInfo;
  confession: string;
  similarCaseReference?: {
    fieldName: string;
    referenceContent: string;
    similarity: string;
  }[];
}

/**
 * 病历缺项报告
 */
export interface MissingSectionsReport {
  patientInfo: {
    id?: string;
    name?: string;
    age?: number;
    gender?: string;
    [key: string]: any;
  };
  visitInfo?: {
    visitId?: string;
    visitType?: string;
    visitDate?: string;
    department?: string;
    doctor?: string;
    [key: string]: any;
  };
  missingFields: MissingFieldWithConfession[];
  summary: {
    totalMissing: number;
    highPriorityCount: number;
    mediumPriorityCount: number;
    lowPriorityCount: number;
    parsedAt: string;
  };
  metadata: {
    parserVersion?: string;
    reportVersion?: string;
    modelUsed?: string;
  };
}

/**
 * 生成 Markdown 格式的报告
 */
export interface ReportOutput {
  md: string;
  html?: string;
  json: any;
}

/**
 * 报告生成器类
 * 整合解析器和 LLM 客户端，生成完整的缺项自白报告
 */
export class ReportGenerator {
  private parser: MedicalRecordParser;
  private llmClient: ILLMClient;

  constructor(fieldDefinitionsPath?: string) {
    this.parser = new MedicalRecordParser(fieldDefinitionsPath);
    this.llmClient = createLLMClient();
  }

  /**
   * 从 JSON 数据生成报告
   * @param data - JSON 格式的病历数据
   * @returns 报告对象
   */
  async generateFromJson(data: any): Promise<MissingSectionsReport> {
    // 解析病历
    const { missingReport } = this.parser.parseFromJSON(data);

    // 生成自白（传递 patientData 以支持相似病例参考）
    const missingFieldsWithConfessions: MissingFieldWithConfession[] = [];

    for (const missingField of missingReport.missingFields) {
      const fieldWithConfession = await this.generateFieldConfession(missingField, data);
      missingFieldsWithConfessions.push(fieldWithConfession);
    }

    // 按临床重要性排序
    const priority = { high: 3, medium: 2, low: 1 } as const;
    missingFieldsWithConfessions.sort((a, b) => {
      return priority[b.field.requiredLevel] - priority[a.field.requiredLevel];
    });

    return {
      patientInfo: missingReport.patientInfo,
      visitInfo: missingReport.visitInfo,
      missingFields: missingFieldsWithConfessions,
      summary: {
        totalMissing: missingReport.totalMissingCount,
        highPriorityCount: missingReport.highPriorityCount,
        mediumPriorityCount: missingReport.mediumPriorityCount,
        lowPriorityCount: missingReport.lowPriorityCount,
        parsedAt: new Date().toISOString(),
      },
      metadata: {
        parserVersion: '1.0',
        reportVersion: '1.0',
        modelUsed: config.modelName,
      },
    };
  }

  /**
   * 从文本生成报告（使用简化解析）
   * @param text - 原始文本病历
   * @returns 报告对象
   */
  async generateFromText(text: string): Promise<MissingSectionsReport> {
    const { missingReport } = this.parser.parseFromText(text);

    const missingFieldsWithConfessions: MissingFieldWithConfession[] = [];

    for (const missingField of missingReport.missingFields) {
      const fieldWithConfession = await this.generateFieldConfession(missingField, undefined);
      missingFieldsWithConfessions.push(fieldWithConfession);
    }

    const priority = { high: 3, medium: 2, low: 1 } as const;
    missingFieldsWithConfessions.sort((a, b) => {
      return priority[b.field.requiredLevel] - priority[a.field.requiredLevel];
    });

    return {
      patientInfo: missingReport.patientInfo,
      visitInfo: missingReport.visitInfo,
      missingFields: missingFieldsWithConfessions,
      summary: {
        totalMissing: missingReport.totalMissingCount,
        highPriorityCount: missingReport.highPriorityCount,
        mediumPriorityCount: missingReport.mediumPriorityCount,
        lowPriorityCount: missingReport.lowPriorityCount,
        parsedAt: new Date().toISOString(),
      },
      metadata: {
        parserVersion: '1.0',
        reportVersion: '1.0',
        modelUsed: config.modelName,
      },
    };
  }

  /**
   * 从示例病历中查找相似病例的完整字段作为参考
   */
  private findSimilarCaseReference(fieldId: string, _patientData: any): MissingFieldWithConfession['similarCaseReference'] {
    try {
      const examplesDir = path.join(__dirname, '..', 'data', 'examples');
      if (!fs.existsSync(examplesDir)) {
        return undefined;
      }

      const files = fs.readdirSync(examplesDir);
      let bestMatch: MissingFieldWithConfession['similarCaseReference'] = undefined;

      for (const file of files) {
        if (!file.endsWith('.json')) continue;

        try {
          const filePath = path.join(examplesDir, file);
          const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
          const medicalRecord = data.medicalRecord || {};

          // 检查该字段是否在示例中完整存在
          const fieldValue = (medicalRecord as any)[fieldId];
          if (fieldValue && !this.parser.isFieldMissing(fieldValue)) {
            // 将字段值转换为文本描述
            let referenceContent = '';
            if (typeof fieldValue === 'string') {
              referenceContent = fieldValue;
            } else if (typeof fieldValue === 'object') {
              referenceContent = JSON.stringify(fieldValue, null, 2);
            }

            // 计算相似度（简化：根据字段名匹配）
            const similarity = '高';

            bestMatch = [
              {
                fieldName: this.parser.getFieldDefinition(fieldId)?.name || fieldId,
                referenceContent: referenceContent.substring(0, 200) + (referenceContent.length > 200 ? '...' : ''),
                similarity,
              },
            ];
            break; // 找到第一个匹配即可
          }
        } catch {
          // 跳过无法解析的文件
          continue;
        }
      }

      return bestMatch;
    } catch {
      return undefined;
    }
  }

  /**
   * 生成单个字段的"自白"
   */
  private async generateFieldConfession(
    missingField: MissingFieldInfo,
    patientData?: any
  ): Promise<MissingFieldWithConfession> {
    const clinicalImportanceMap: Record<string, '高' | '中' | '低'> = {
      high: '高',
      medium: '中',
      low: '低',
    };

    // 推断临床场景
    const clinicalContext = patientData ? inferClinicalContext(patientData) : undefined;

    const metadata = {
      fieldName: missingField.fieldId,
      fieldChineseName: missingField.fieldName,
      clinicalImportance: clinicalImportanceMap[missingField.requiredLevel] || '中',
      missingReason: missingField.missingReason || '未记录',
      missingImpact: missingField.missingReason || '影响诊疗质量',
      commonMissingReason: missingField.missingReasonReasoning || '记录不完整',
    };

    let confession = '';
    try {
      const response = await this.llmClient.generateConfession(metadata, clinicalContext);
      confession = response.confession || `我是${missingField.fieldName}，我的缺失可能影响诊疗质量。`;
    } catch (error) {
      console.warn(`生成自白失败: ${error}`);
      // 降级返回默认自白
      confession = `我是${missingField.fieldName}记录者，我的缺失可能影响医疗质量和患者安全。请根据临床规范补全相关信息。`;
    }

    // 查找相似病例的完整字段作为参考
    const similarCaseReference = patientData ? this.findSimilarCaseReference(missingField.fieldId, patientData) : undefined;

    return {
      field: missingField,
      confession,
      similarCaseReference,
    };
  }

  /**
   * 将报告转换为 Markdown 格式
   */
  generateMarkdown(report: MissingSectionsReport): string {
    const lines: string[] = [];

    // 标题
    lines.push('# 病历缺项自白书');
    lines.push('');
    lines.push(`*报告生成时间: ${new Date().toLocaleString('zh-CN')}*`);
    lines.push('');

    // 患者信息
    lines.push('## 📋 患者信息');
    lines.push('');
    if (report.patientInfo.id) {
      lines.push(`- **患者ID**: ${report.patientInfo.id}`);
    }
    if (report.patientInfo.name) {
      lines.push(`- **姓名**: ${report.patientInfo.name}`);
    }
    if (report.patientInfo.age) {
      lines.push(`- **年龄**: ${report.patientInfo.age} 岁`);
    }
    if (report.patientInfo.gender) {
      lines.push(`- **性别**: ${report.patientInfo.gender}`);
    }
    lines.push('');

    // 就诊信息
    if (report.visitInfo) {
      lines.push('## 🏥 就诊信息');
      lines.push('');
      if (report.visitInfo.visitId) {
        lines.push(`- **就诊号**: ${report.visitInfo.visitId}`);
      }
      if (report.visitInfo.visitType) {
        lines.push(`- **类型**: ${report.visitInfo.visitType}`);
      }
      if (report.visitInfo.visitDate) {
        lines.push(`- **日期**: ${report.visitInfo.visitDate}`);
      }
      if (report.visitInfo.department) {
        lines.push(`- **科室**: ${report.visitInfo.department}`);
      }
      if (report.visitInfo.doctor) {
        lines.push(`- **医生**: ${report.visitInfo.doctor}`);
      }
      lines.push('');
    }

    // 摘要
    lines.push('## 📊 缺项摘要');
    lines.push('');
    lines.push(`| 优先级 | 数量 |`);
    lines.push(`|--------|------|`);
    lines.push(`| 高 | ${report.summary.highPriorityCount} |`);
    lines.push(`| 中 | ${report.summary.mediumPriorityCount} |`);
    lines.push(`| 低 | ${report.summary.lowPriorityCount} |`);
    lines.push(`| **总计** | **${report.summary.totalMissing}** |`);
    lines.push('');

    // 缺项详情
    lines.push('## 📝 缺项详情');
    lines.push('');
    lines.push('以下字段存在缺失，已根据临床重要性排序：');

    let index = 1;
    for (const { field, confession, similarCaseReference } of report.missingFields) {
      const priorityBadge = this.getPriorityBadge(field.requiredLevel);

      lines.push('');
      lines.push(`### ${priorityBadge} ${index}. ${field.fieldName}`);
      lines.push('');
      lines.push(`**缺失内容**: ${field.missingReason || '未记录'}`);
      lines.push('');
      lines.push(`**临床重要性**: ${field.clinicalImportance}`);
      lines.push('');
      lines.push(`**建议补全**: ${field.suggestion || '请根据临床需要补充相关字段'}`);
      lines.push('');

      // LLM "自白"
      lines.push('**缺席的呐喊**:');
      lines.push('');
      lines.push(`> ${confession}`);
      lines.push('');

      // 相似病例补全参考（新增功能）
      if (similarCaseReference && similarCaseReference.length > 0) {
        lines.push('** Similar Case Reference（相似病例补全参考）**:');
        lines.push('');
        for (const ref of similarCaseReference) {
          lines.push(`- **${ref.fieldName}** (相似度: ${ref.similarity})`);
          lines.push(`  - 参考内容: ${ref.referenceContent.substring(0, 100)}${ref.referenceContent.length > 100 ? '...' : ''}`);
        }
        lines.push('');
      }

      if (field.missingSubFields) {
        lines.push(`**详细缺项**: ${field.missingSubFields.join(', ')}`);
        lines.push('');
      }

      index++;
    }

    // 补全建议
    lines.push('## 💡 补全建议');
    lines.push('');
    lines.push('请根据以下优先级顺序补全文档:');
    lines.push('');

    if (report.summary.highPriorityCount > 0) {
      lines.push('### ⚠️ 高优先级（必须补全）');
      const highPriorityFields = report.missingFields.filter(
        (f) => f.field.requiredLevel === 'high'
      );
      highPriorityFields.forEach((f) => {
        lines.push(`- [ ] **${f.field.fieldName}**: ${f.field.suggestion || '请根据临床需要补充相关字段'}`);
      });
      lines.push('');
    }

    if (report.summary.mediumPriorityCount > 0) {
      lines.push('### ⚡ 中优先级（建议补全）');
      const mediumPriorityFields = report.missingFields.filter(
        (f) => f.field.requiredLevel === 'medium'
      );
      mediumPriorityFields.forEach((f) => {
        lines.push(`- [ ] **${f.field.fieldName}**: ${f.field.suggestion || '请根据临床需要补充相关字段'}`);
      });
      lines.push('');
    }

    if (report.summary.lowPriorityCount > 0) {
      lines.push('### 📌 低优先级（可选补全）');
      const lowPriorityFields = report.missingFields.filter(
        (f) => f.field.requiredLevel === 'low'
      );
      lowPriorityFields.forEach((f) => {
        lines.push(`- [ ] **${f.field.fieldName}**: ${f.field.suggestion || '请根据临床需要补充相关字段'}`);
      });
      lines.push('');
    }

    // 报告元数据
    lines.push('---');
    lines.push('');
    lines.push('*本报告由病历空缺自白书生成*');
    lines.push(`*模型: ${report.metadata.modelUsed || 'N/A'}*`);

    return lines.join('\n');
  }

  /**
   * 将报告转换为 HTML 格式
   */
  generateHtml(report: MissingSectionsReport): string {
    const css = `
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; max-width: 900px; margin: 0 auto; padding: 20px; line-height: 1.6; color: #333; }
        h1 { color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
        h2 { color: #34495e; margin-top: 25px; }
        .meta { color: #7f8c8d; font-size: 0.9em; margin-bottom: 20px; }
        table { border-collapse: collapse; width: 100%; margin: 15px 0; }
        th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
        th { background-color: #3498db; color: white; }
        tr:nth-child(even) { background-color: #f9f9f9; }
        .priority-high { background-color: #ffebee; border-left: 4px solid #e74c3c; }
        .priority-medium { background-color: #fff3e0; border-left: 4px solid #f39c12; }
        .priority-low { background-color: #e8f5e9; border-left: 4px solid #27ae60; }
        .confession { background-color: #f8f9fa; border-left: 4px solid #6c757d; padding: 15px; margin: 10px 0; font-style: italic; color: #495057; }
        .suggestion { background-color: #e3f2fd; padding: 10px; border-radius: 4px; margin: 5px 0; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 0.8em; color: white; }
        .badge-high { background-color: #e74c3c; }
        .badge-medium { background-color: #f39c12; }
        .badge-low { background-color: #27ae60; }
        ul { padding-left: 20px; }
      </style>
    `;

    const lines: string[] = [];

    lines.push('<!DOCTYPE html>');
    lines.push('<html>');
    lines.push('<head>');
    lines.push('<meta charset="UTF-8">');
    lines.push('<title>病历缺项自白书</title>');
    lines.push(css);
    lines.push('</head>');
    lines.push('<body>');

    // 标题
    lines.push('<h1>病历缺项自白书</h1>');
    lines.push(`<p class="meta">报告生成时间: ${new Date().toLocaleString('zh-CN')}</p>`);

    // 患者信息
    lines.push('<h2>📋 患者信息</h2>');
    lines.push('<ul>');
    if (report.patientInfo.id) lines.push(`<li>患者ID: ${report.patientInfo.id}</li>`);
    if (report.patientInfo.name) lines.push(`<li>姓名: ${report.patientInfo.name}</li>`);
    if (report.patientInfo.age) lines.push(`<li>年龄: ${report.patientInfo.age} 岁</li>`);
    if (report.patientInfo.gender) lines.push(`<li>性别: ${report.patientInfo.gender}</li>`);
    lines.push('</ul>');

    // 就诊信息
    if (report.visitInfo) {
      lines.push('<h2>🏥 就诊信息</h2>');
      lines.push('<ul>');
      if (report.visitInfo.visitId) lines.push(`<li>就诊号: ${report.visitInfo.visitId}</li>`);
      if (report.visitInfo.visitType) lines.push(`<li>类型: ${report.visitInfo.visitType}</li>`);
      if (report.visitInfo.visitDate) lines.push(`<li>日期: ${report.visitInfo.visitDate}</li>`);
      if (report.visitInfo.department) lines.push(`<li>科室: ${report.visitInfo.department}</li>`);
      if (report.visitInfo.doctor) lines.push(`<li>医生: ${report.visitInfo.doctor}</li>`);
      lines.push('</ul>');
    }

    // 摘要
    lines.push('<h2>📊 缺项摘要</h2>');
    lines.push('<table>');
    lines.push('<thead><tr><th>优先级</th><th>数量</th></tr></thead>');
    lines.push('<tbody>');
    lines.push(`<tr><td><span class="badge badge-high">高</span></td><td>${report.summary.highPriorityCount}</td></tr>`);
    lines.push(`<tr><td><span class="badge badge-medium">中</span></td><td>${report.summary.mediumPriorityCount}</td></tr>`);
    lines.push(`<tr><td><span class="badge badge-low">低</span></td><td>${report.summary.lowPriorityCount}</td></tr>`);
    lines.push(`<tr><td><strong>总计</strong></td><td><strong>${report.summary.totalMissing}</strong></td></tr>`);
    lines.push('</tbody></table>');

    // 缺项详情
    lines.push('<h2>📝 缺项详情</h2>');

    let index = 1;
    for (const { field, confession, similarCaseReference } of report.missingFields) {
      const priorityClass = `priority-${field.requiredLevel}`;
      const badgeClass = `badge-${field.requiredLevel}`;

      lines.push(`<div class="${priorityClass}">`);
      lines.push(`<h3><span class="badge ${badgeClass}">${index}</span> ${field.fieldName}</h3>`);
      lines.push(`<p><strong>缺失内容:</strong> ${field.missingReason || '未记录'}</p>`);
      lines.push(`<p><strong>临床重要性:</strong> ${field.clinicalImportance}</p>`);
      lines.push(`<div class="suggestion"><strong>建议补全:</strong> ${field.suggestion}</div>`);
      lines.push(`<div class="confession"><strong>缺席的呐喊:</strong><br>${confession}</div>`);

      // 相似病例补全参考（新增功能）
      if (similarCaseReference && similarCaseReference.length > 0) {
        lines.push(`<div class="similar-reference"><strong>Similar Case Reference（相似病例补全参考）:</strong><ul>`);
        for (const ref of similarCaseReference) {
          lines.push(`<li><strong>${ref.fieldName}</strong> (相似度: ${ref.similarity}): ${ref.referenceContent.substring(0, 80)}${ref.referenceContent.length > 80 ? '...' : ''}</li>`);
        }
        lines.push(`</ul></div>`);
      }

      if (field.missingSubFields) {
        lines.push(`<small>具体缺项: ${field.missingSubFields.join(', ')}</small>`);
      }
      lines.push('</div>');
      lines.push('');

      index++;
    }

    // 报告元数据
    lines.push('<hr>');
    lines.push('<p><em>本报告由病历空缺自白书生成</em></p>');
    lines.push(`<p><em>模型: ${report.metadata.modelUsed || 'N/A'}</em></p>`);

    lines.push('</body>');
    lines.push('</html>');

    return lines.join('\n');
  }

  /**
   * 将报告转换为 JSON 格式
   */
  generateJson(report: MissingSectionsReport): any {
    return {
      reportType: 'MissingSectionsReport',
      reportVersion: '1.0',
      generatedAt: new Date().toISOString(),
      patientInfo: report.patientInfo,
      visitInfo: report.visitInfo,
      summary: report.summary,
      missingFields: report.missingFields.map(({ field, confession, similarCaseReference }) => ({
        fieldId: field.fieldId,
        fieldName: field.fieldName,
        requiredLevel: field.requiredLevel,
        clinicalImportance: field.clinicalImportance,
        missingReason: field.missingReason,
        missingReasonReasoning: field.missingReasonReasoning,
        suggestion: field.suggestion,
        confession,
        missingSubFields: field.missingSubFields,
        similarCaseReference,
      })),
      metadata: report.metadata,
    };
  }

  /**
   * 生成完整报告（支持多种输出格式）
   */
  async generateFullReport(
    data: any,
    formats: ('md' | 'html' | 'json')[] = ['md', 'html', 'json']
  ): Promise<ReportOutput> {
    const report = await this.generateFromJson(data);

    const output: ReportOutput = {
      md: formats.includes('md') ? this.generateMarkdown(report) : '',
      html: formats.includes('html') ? this.generateHtml(report) : undefined,
      json: formats.includes('json') ? this.generateJson(report) : {},
    };

    return output;
  }

  /**
   * 保存报告到文件
   */
  saveReport(
    report: MissingSectionsReport,
    outputPath: string,
    format: 'md' | 'html' | 'json' = 'md'
  ): void {
    let content: string;
    let fileExtension: string;

    switch (format) {
      case 'md':
        content = this.generateMarkdown(report);
        fileExtension = '.md';
        break;
      case 'html':
        content = this.generateHtml(report);
        fileExtension = '.html';
        break;
      case 'json':
        content = JSON.stringify(this.generateJson(report), null, 2);
        fileExtension = '.json';
        break;
      default:
        content = this.generateMarkdown(report);
        fileExtension = '.md';
    }

    const fullOutputPath = outputPath.endsWith(fileExtension)
      ? outputPath
      : `${outputPath}${fileExtension}`;

    fs.mkdirSync(path.dirname(fullOutputPath), { recursive: true });
    fs.writeFileSync(fullOutputPath, content, 'utf-8');
    console.log(`报告已保存: ${fullOutputPath}`);
  }

  /**
   * 获取优先级徽章
   */
  private getPriorityBadge(level: string): string {
    const badges: Record<string, string> = {
      high: '⚠️',
      medium: '⚡',
      low: '📌',
    };
    return badges[level] || '📋';
  }

  /**
   * 生成快速摘要（仅 Top 3 缺失字段）
   * 用于快速了解关键缺失字段
   */
  generateSummary(report: MissingSectionsReport): string {
    const topFields = report.missingFields.slice(0, 3);
    const lines: string[] = [];

    lines.push('=== 病历缺项摘要 ===');
    lines.push(`总缺项数: ${report.summary.totalMissing}`);
    lines.push(`高优先级: ${report.summary.highPriorityCount}`);
    lines.push(`中优先级: ${report.summary.mediumPriorityCount}`);
    lines.push(`低优先级: ${report.summary.lowPriorityCount}`);
    lines.push('');

    lines.push('核心缺项（Top 3）:');
    lines.push('');

    let index = 1;
    for (const { field, confession } of topFields) {
      const suggestion = field.suggestion || '请根据临床需要补充相关字段';
      lines.push(`${index}. [${field.requiredLevel.toUpperCase()}] ${field.fieldName}`);
      lines.push(`   影响: ${field.missingReason || '未记录'}`);
      lines.push(`   建议: ${suggestion.substring(0, 50)}${suggestion.length > 50 ? '...' : ''}`);
      lines.push(`   自白: ${confession.substring(0, 60)}${confession.length > 60 ? '...' : ''}`);
      lines.push('');
      index++;
    }

    return lines.join('\n');
  }

  /**
   * 生成极简摘要（仅 Top 3 缺失字段）
   * 每行一个字段，包含字段名、损失影响、补全建议（50字以内）
   * 用于快速浏览和 CLI --summary 输出
   */
  generateConciseSummary(report: MissingSectionsReport): string {
    const topFields = report.missingFields.slice(0, 3);
    const lines: string[] = [];

    lines.push('=== 病历缺项摘要 ===');
    lines.push(`总缺项数: ${report.summary.totalMissing}`);
    lines.push('');

    let index = 1;
    for (const { field, confession } of topFields) {
      const suggestion = field.suggestion || '请根据临床需要补充相关字段';
      const suggestionShort = suggestion.substring(0, 50) + (suggestion.length > 50 ? '...' : '');
      const confessionShort = confession.substring(0, 50) + (confession.length > 50 ? '...' : '');

      // 每行一个字段：字段名 | 损失影响 | 补全建议
      lines.push(`${index}. [${field.requiredLevel.toUpperCase()}] ${field.fieldName} | 影响: ${field.missingReason || '未记录'} | 建议: ${suggestionShort}`);
      lines.push(`   自白: ${confessionShort}`);
      index++;
    }

    return lines.join('\n');
  }

  /**
   * 批量生成报告（支持并发控制）
   */
  async generateBatchReports(
    dataList: any[],
    options: { concurrency?: number; onProgress?: (current: number, total: number) => void } = {}
  ): Promise<
    Array<{ index: number; report?: MissingSectionsReport; error?: Error }>
  > {
    const concurrency = options.concurrency || 5;
    const onProgress = options.onProgress;
    const results: Array<{ index: number; report?: any; error?: Error }> = [];
    const total = dataList.length;

    // 创建任务队列
    const tasks: Array<{ index: number; data: any }> = dataList.map(
      (data, index) => ({ index, data })
    );

    // 执行任务（带并发控制）
    const runningTasks: Promise<void>[] = [];

    for (const task of tasks) {
      const taskPromise = (async () => {
        try {
          console.log(`[INFO] 开始处理任务 ${task.index + 1}/${total}`);
          const report = await this.generateFromJson(task.data);
          results.push({ index: task.index, report });
          onProgress?.(results.length, total);
        } catch (error) {
          const err = error instanceof Error ? error : new Error(String(error));
          console.error(`[ERROR] 任务 ${task.index + 1} 失败: ${err.message}`);
          results.push({ index: task.index, error: err });
        }
      })();

      runningTasks.push(taskPromise);

      // 控制并发数
      if (runningTasks.length >= concurrency) {
        await Promise.race(runningTasks);
        runningTasks.splice(runningTasks.indexOf(runningTasks[0]), 1);
      }
    }

    // 等待所有任务完成
    await Promise.all(runningTasks);

    // 检查是否有失败的任务
    const failedCount = results.filter((r) => r.error).length;
    if (failedCount > 0) {
      console.warn(`[WARN] 批量处理完成: ${total} 个任务中 ${failedCount} 个失败`);
    } else {
      console.log(`[INFO] 批量处理完成: ${total} 个任务全部成功`);
    }

    return results;
  }

  /**
   * 从 JSON 文件批量生成报告（流式处理）
   */
  async generateReportsFromFiles(
    filePaths: string[],
    options: { concurrency?: number; onProgress?: (current: number, total: number) => void } = {}
  ): Promise<
    Array<{ filePath: string; report?: MissingSectionsReport; error?: Error }>
  > {
    const results: Array<{ filePath: string; report?: any; error?: Error }> = [];
    const onProgress = options.onProgress;

    for (let i = 0; i < filePaths.length; i++) {
      const filePath = filePaths[i];
      try {
        console.log(`[INFO] 处理文件 ${i + 1}/${filePaths.length}: ${filePath}`);

        const content = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(content);

        const report = await this.generateFromJson(data);
        results.push({ filePath, report });
        onProgress?.(i + 1, filePaths.length);
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        results.push({
          filePath,
          error: new FileError(
            `文件处理失败: ${err.message}`,
            { filePath },
            '请检查文件格式和内容'
          ),
        });
      }
    }

    return results;
  }

  /**
   * 生成报告并返回性能统计
   */
  async generateWithPerformance(
    data: any
  ): Promise<{
    report: MissingSectionsReport;
    performance: {
      parseMs: number;
      llmMs: number;
      generateMs: number;
      totalMs: number;
    };
  }> {
    const startTime = performance.now();

    // 解析病历
    const parseStartTime = performance.now();
    const { missingReport } = this.parser.parseFromJSON(data);
    const parseMs = performance.now() - parseStartTime;

    // 生成自白
    const llmStartTime = performance.now();
    const missingFieldsWithConfessions: MissingFieldWithConfession[] = [];

    for (const missingField of missingReport.missingFields) {
      const fieldWithConfession = await this.generateFieldConfession(
        missingField,
        data
      );
      missingFieldsWithConfessions.push(fieldWithConfession);
    }
    const llmMs = performance.now() - llmStartTime;

    // 构建报告
    const priority = { high: 3, medium: 2, low: 1 } as const;
    missingFieldsWithConfessions.sort((a, b) => {
      return priority[b.field.requiredLevel] - priority[a.field.requiredLevel];
    });

    const report = {
      patientInfo: missingReport.patientInfo,
      visitInfo: missingReport.visitInfo,
      missingFields: missingFieldsWithConfessions,
      summary: {
        totalMissing: missingReport.totalMissingCount,
        highPriorityCount: missingReport.highPriorityCount,
        mediumPriorityCount: missingReport.mediumPriorityCount,
        lowPriorityCount: missingReport.lowPriorityCount,
        parsedAt: new Date().toISOString(),
      },
      metadata: {
        parserVersion: '1.0',
        reportVersion: '1.0',
        modelUsed: config.modelName,
      },
    };

    const totalMs = performance.now() - startTime;
    return {
      report,
      performance: {
        parseMs,
        llmMs,
        generateMs: totalMs - parseMs - llmMs, // generateMs is remaining time
        totalMs,
      },
    };
  }
}

/**
 * 工厂函数：创建报告生成器
 */
export const createReportGenerator = (
  fieldDefinitionsPath?: string
): ReportGenerator => {
  return new ReportGenerator(fieldDefinitionsPath);
};
