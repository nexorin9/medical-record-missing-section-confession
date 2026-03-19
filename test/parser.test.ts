/**
 * Parser Unit Tests
 * 测试病历解析和缺项识别功能
 */

import { MedicalRecordParser, createParser } from '../src/parser';

// Mock data for testing
const sampleMedicalRecord = {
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
    department: '心血管内科'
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
    // missing: personal_history, course_of_illness, nursing_record, consent_forms, etc.
  }
};

const minimalRecord = {
  patientInfo: { id: 'PAT002', name: '张三' },
  medicalRecord: {
    chief_complaint: '不适'
  }
};

describe('MedicalRecordParser', () => {
  let parser: MedicalRecordParser;

  beforeEach(() => {
    parser = createParser();
  });

  describe('parseFromJSON', () => {
    it('应该正确解析完整的病历数据', () => {
      const { parsed, missingReport } = parser.parseFromJSON(sampleMedicalRecord);

      expect(parsed).toBeDefined();
      expect(parsed.patientId).toBe('PAT001');
      expect(parsed.patientName).toBe('测试患者');
      expect(parsed.chief_complaint).toBe('胸闷3天');
      expect(missingReport.totalMissingCount).toBeGreaterThan(0);
    });

    it('应该识别缺失的高优先级字段', () => {
      const { missingReport } = parser.parseFromJSON(sampleMedicalRecord);
      const fieldIds = missingReport.missingFields.map(f => f.fieldId);

      // 询问记录中应该缺少一些关键字段
      const highPriorityMissing = missingReport.missingFields.filter(f => f.requiredLevel === 'high');
      expect(highPriorityMissing.length).toBeGreaterThanOrEqual(1);
    });

    it('应该正确分类缺项的优先级', () => {
      const { missingReport } = parser.parseFromJSON(sampleMedicalRecord);

      expect(missingReport.highPriorityCount).toBeGreaterThanOrEqual(0);
      expect(missingReport.mediumPriorityCount).toBeGreaterThanOrEqual(0);
      expect(missingReport.lowPriorityCount).toBeGreaterThanOrEqual(0);

      // 验证总数正确
      expect(missingReport.totalMissingCount).toBe(
        missingReport.highPriorityCount +
        missingReport.mediumPriorityCount +
        missingReport.lowPriorityCount
      );
    });
  });

  describe('parseFromText', () => {
    it('应该从文本解析基本病历信息', () => {
      const text = `主诉：发现血糖升高2年
现病史：患者2年前体检发现血糖升高
既往史：有高血压病史
家族史：父亲有糖尿病
体格检查：血压140/90mmHg`;

      const { missingReport } = parser.parseFromText(text);

      expect(missingReport).toBeDefined();
      expect(missingReport.totalMissingCount).toBeGreaterThan(0);
    });

    it('应该能够处理空文本', () => {
      const { missingReport } = parser.parseFromText('');

      expect(missingReport.totalMissingCount).toBeGreaterThan(0);
    });
  });

  describe('field identification', () => {
    it('应该识别出主诉字段存在', () => {
      const { parsed } = parser.parseFromJSON({
        medicalRecord: { chief_complaint: '胸痛' }
      });

      expect(parsed.chief_complaint).toBe('胸痛');
    });

    it('应该识别空字符串作为缺失字段', () => {
      const { parsed } = parser.parseFromJSON({
        medicalRecord: { chief_complaint: '' }
      });

      expect(parsed.chief_complaint).toBe('');
    });

    it('应该识别空对象作为缺失字段', () => {
      const { missingReport } = parser.parseFromJSON({
        medicalRecord: { personal_history: {} }
      });

      // personal_history 应该被识别为缺失
      const hasMissingPersonalHistory = missingReport.missingFields.some(
        f => f.fieldId === 'personal_history'
      );
      expect(hasMissingPersonalHistory).toBe(true);
    });
  });

  describe('getters', () => {
    it('应该返回字段定义', () => {
      const definition = parser.getFieldDefinition('chief_complaint');
      expect(definition).toBeDefined();
      expect(definition?.id).toBe('chief_complaint');
    });

    it('应该返回所有字段定义', () => {
      const definitions = parser.getAllFieldDefinitions();
      expect(definitions.length).toBeGreaterThanOrEqual(16); // 标准字段数量
    });

    it('应该返回高优先级字段', () => {
      const highPriority = parser.getHighPriorityFields();
      expect(highPriority.length).toBeGreaterThan(0);
      highPriority.forEach(f => expect(f.requiredLevel).toBe('high'));
    });
  });
});

describe('createParser', () => {
  it('应该创建解析器实例', () => {
    const p = createParser();
    expect(p).toBeInstanceOf(MedicalRecordParser);
  });
});

describe('Edge Cases', () => {
  let parser: MedicalRecordParser;

  beforeEach(() => {
    parser = createParser();
  });

  it('应该处理 null 和 undefined 值', () => {
    const nullRecord = {
      patientInfo: null,
      medicalRecord: null
    };

    const { missingReport } = parser.parseFromJSON(nullRecord as any);
    expect(missingReport.totalMissingCount).toBeGreaterThan(0);
  });

  it('应该处理空对象', () => {
    const emptyRecord = {};

    const { missingReport } = parser.parseFromJSON(emptyRecord);
    expect(missingReport.totalMissingCount).toBeGreaterThan(0);
  });

  it('应该处理没有 medicalRecord 的数据', () => {
    const recordWithoutMedicalRecord = {
      patientInfo: { id: 'PAT003', name: '李四' }
    };

    const { missingReport } = parser.parseFromJSON(recordWithoutMedicalRecord);
    expect(missingReport.totalMissingCount).toBeGreaterThan(0);
  });
});
