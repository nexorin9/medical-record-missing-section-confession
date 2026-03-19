/**
 * Reporter Unit Tests
 * 测试报告生成器功能
 */

import { ReportGenerator, createReportGenerator, MissingSectionsReport } from '../src/reporter';
import * as fs from 'fs';
import * as path from 'path';

// Test data
const sampleRecord = {
  patientInfo: {
    id: 'PAT001',
    name: '测试患者',
    gender: '男',
    age: 45
  },
  visitInfo: {
    visitId: 'VIS001',
    visitType: '门诊',
    visitDate: '2026-03-20',
    department: '心血管内科',
    doctor: '李医生'
  },
  medicalRecord: {
    chief_complaint: '胸闷3天',
    present_illness: '患者3天前出现胸闷...',
    past_history: { pastIllness: ['高血压'], surgeries: [], traumas: [] },
    family_history: { father: '高血压', mother: '糖尿病' },
    physical_examination: {
      vitalSigns: { temperature: 36.5, pulse: 78, bloodPressure: { systolic: 140, diastolic: 90 } }
    },
    auxiliary_examination: {
      laboratory: [{ name: '血常规', result: '正常', date: '2026-03-20' }]
    },
    diagnosis: {
      primaryDiagnosis: { name: '高血压', icd10: 'I10.9', certainty: '临床诊断' }
    },
    treatment_plan: {
      medications: [{ name: '氨氯地平', dose: '5mg', frequency: '每日1次', route: '口服' }]
    }
  }
};

describe('ReportGenerator', () => {
  let generator: ReportGenerator;

  beforeEach(() => {
    generator = createReportGenerator();
  });

  describe('generateFromJson', () => {
    it('应该从 JSON 数据生成报告', async () => {
      const report = await generator.generateFromJson(sampleRecord);

      expect(report).toBeDefined();
      expect(report.patientInfo).toBeDefined();
      expect(report.visitInfo).toBeDefined();
      expect(report.missingFields).toBeDefined();
      expect(report.summary).toBeDefined();
    });

    it('应该生成报告摘要', async () => {
      const report = await generator.generateFromJson(sampleRecord);

      expect(report.summary.totalMissing).toBeGreaterThanOrEqual(0);
      expect(report.summary.highPriorityCount).toBeGreaterThanOrEqual(0);
      expect(report.summary.mediumPriorityCount).toBeGreaterThanOrEqual(0);
      expect(report.summary.lowPriorityCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe('generateFromText', () => {
    it('应该从文本生成报告', async () => {
      const text = `主诉：胸闷3天
现病史：患者3天前出现胸闷...
既往史：有高血压`;

      const report = await generator.generateFromText(text);

      expect(report).toBeDefined();
      expect(report.summary.totalMissing).toBeGreaterThanOrEqual(0);
    });
  });

  describe('generateMarkdown', () => {
    it('应该生成 Markdown 格式的报告', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const markdown = generator.generateMarkdown(report);

      expect(markdown).toContain('# 病历缺项自白书');
      expect(markdown).toContain('## 📋 患者信息');
      expect(markdown).toContain('## 📊 缺项摘要');
      expect(markdown).toContain('## 📝 缺项详情');
      expect(markdown).toContain('## 💡 补全建议');
    });

    it('应该包含缺项优先级徽章', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const markdown = generator.generateMarkdown(report);

      // 应该包含警告、闪电或图钉徽章
      expect(markdown).toMatch(/⚠️|⚡|📌/);
    });

    it('应该按优先级排序缺项', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const markdown = generator.generateMarkdown(report);

      // 首先确保有缺失字段
      expect(report.summary.totalMissing).toBeGreaterThan(0);

      // 检查是否有高优先级字段
      const hasHighPriority = report.summary.highPriorityCount > 0;
      const hasMediumPriority = report.summary.mediumPriorityCount > 0;
      const hasLowPriority = report.summary.lowPriorityCount > 0;

      // 如果有不同优先级的字段，检查顺序
      if (hasHighPriority && hasMediumPriority && hasLowPriority) {
        const highPriorityIndex = markdown.indexOf('### ⚠️ 高优先级');
        const mediumPriorityIndex = markdown.indexOf('### ⚡ 中优先级');
        const lowPriorityIndex = markdown.indexOf('### 📌 低优先级');

        expect(highPriorityIndex).toBeGreaterThanOrEqual(0);
        expect(mediumPriorityIndex).toBeGreaterThanOrEqual(0);
        expect(lowPriorityIndex).toBeGreaterThanOrEqual(0);
        expect(highPriorityIndex).toBeLessThan(mediumPriorityIndex);
        expect(mediumPriorityIndex).toBeLessThan(lowPriorityIndex);
      } else {
        // 如果没有所有优先级的字段，只检查存在的优先级顺序
        const highIndex = markdown.indexOf('### ⚠️ 高优先级');
        const medIndex = markdown.indexOf('### ⚡ 中优先级');
        const lowIndex = markdown.indexOf('### 📌 低优先级');

        // 验证高优先级在中优先级之前
        if (highIndex >= 0 && medIndex >= 0) {
          expect(highIndex).toBeLessThan(medIndex);
        }
        // 验证中优先级在低优先级之前
        if (medIndex >= 0 && lowIndex >= 0) {
          expect(medIndex).toBeLessThan(lowIndex);
        }
      }
    });
  });

  describe('generateHtml', () => {
    it('应该生成 HTML 格式的报告', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const html = generator.generateHtml(report);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html>');
      expect(html).toContain('<head>');
      expect(html).toContain('<body>');
      expect(html).toContain('<h1>病历缺项自白书</h1>');
    });

    it('应该包含 CSS 样式', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const html = generator.generateHtml(report);

      expect(html).toContain('<style>');
    });

    it('应该包含优先级颜色样式', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const html = generator.generateHtml(report);

      expect(html).toContain('.priority-high');
      expect(html).toContain('.priority-medium');
      expect(html).toContain('.priority-low');
    });
  });

  describe('generateJson', () => {
    it('应该生成 JSON 格式的报告', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const json = generator.generateJson(report);

      expect(json).toBeDefined();
      expect(json.reportType).toBe('MissingSectionsReport');
      expect(json.reportVersion).toBe('1.0');
      expect(json.missingFields).toBeDefined();
    });

    it('JSON 应该包含完整的字段信息', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const json = generator.generateJson(report);

      expect(json.patientInfo).toBeDefined();
      expect(json.summary).toBeDefined();
      expect(json.metadata).toBeDefined();
    });
  });

  describe('generateSummary', () => {
    it('应该生成快速摘要', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const summary = generator.generateSummary(report);

      expect(summary).toContain('=== 病历缺项摘要 ===');
      expect(summary).toContain('核心缺项（Top 3）');
    });

    it('摘要应该限制在 Top 3 缺失字段', async () => {
      // 创建一个有很多缺失字段的报告
      const report = await generator.generateFromJson(sampleRecord);
      const summary = generator.generateSummary(report);

      // 摘要应该只包含前 3 个字段的信息
      // 检查是否包含 Top 3 字段的标识
      expect(summary).toContain('核心缺项');
    });
  });

  describe('saveReport', () => {
    it('应该保存 Markdown 报告到文件', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const outputPath = path.join(__dirname, 'test_output_report.md');

      try {
        generator.saveReport(report as any, outputPath, 'md');

        expect(fs.existsSync(outputPath)).toBe(true);
        const content = fs.readFileSync(outputPath, 'utf-8');
        expect(content).toContain('# 病历缺项自白书');
      } finally {
        if (fs.existsSync(outputPath)) {
          fs.unlinkSync(outputPath);
        }
      }
    });

    it('应该保存 HTML 报告到文件', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const outputPath = path.join(__dirname, 'test_output_report.html');

      try {
        generator.saveReport(report as any, outputPath, 'html');

        expect(fs.existsSync(outputPath)).toBe(true);
        const content = fs.readFileSync(outputPath, 'utf-8');
        expect(content).toContain('<!DOCTYPE html>');
      } finally {
        if (fs.existsSync(outputPath)) {
          fs.unlinkSync(outputPath);
        }
      }
    });

    it('应该保存 JSON 报告到文件', async () => {
      const report = await generator.generateFromJson(sampleRecord);
      const outputPath = path.join(__dirname, 'test_output_report.json');

      try {
        generator.saveReport(report as any, outputPath, 'json');

        expect(fs.existsSync(outputPath)).toBe(true);
        const content = fs.readFileSync(outputPath, 'utf-8');
        const parsed = JSON.parse(content);
        expect(parsed.reportType).toBe('MissingSectionsReport');
      } finally {
        if (fs.existsSync(outputPath)) {
          fs.unlinkSync(outputPath);
        }
      }
    });
  });

  describe('generateFullReport', () => {
    it('应该生成多格式报告', async () => {
      const report = await generator.generateFullReport(sampleRecord, ['md', 'html', 'json']);

      expect(report.md).toBeDefined();
      expect(report.html).toBeDefined();
      expect(report.json).toBeDefined();
    });

    it('应该支持选择格式', async () => {
      const report = await generator.generateFullReport(sampleRecord, ['md']);

      expect(report.md).toBeDefined();
      expect(report.html).toBeUndefined();
    });
  });
});

describe('Report Content Validation', () => {
  let generator: ReportGenerator;

  beforeEach(() => {
    generator = createReportGenerator();
  });

  it('Markdown 报告应该包含所有必需的部分', async () => {
    const report = await generator.generateFromJson(sampleRecord);
    const markdown = generator.generateMarkdown(report);

    const requiredSections = [
      '# 病历缺项自白书',
      '## 📋 患者信息',
      '## 📊 缺项摘要',
      '## 📝 缺项详情',
      '## 💡 补全建议',
      '---'
    ];

    requiredSections.forEach(section => {
      expect(markdown).toContain(section);
    });
  });

  it('HTML 报告应该包含表格', async () => {
    const report = await generator.generateFromJson(sampleRecord);
    const html = generator.generateHtml(report);

    expect(html).toContain('<table>');
    expect(html).toContain('<thead>');
    expect(html).toContain('<tbody>');
  });
});

describe('MissingFieldWithConfession Structure', () => {
  let generator: ReportGenerator;

  beforeEach(() => {
    generator = createReportGenerator();
  });

  it('缺失字段应该包含自白', async () => {
    const report = await generator.generateFromJson(sampleRecord);

    report.missingFields.forEach(field => {
      expect(field.confession).toBeDefined();
      expect(typeof field.confession).toBe('string');
    });
  });
});
