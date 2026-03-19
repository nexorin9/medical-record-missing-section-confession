/**
 * 病历字段解析模块
 * 负责解析结构化（JSON）和非结构化（text）病历数据
 * 识别缺失字段并提供元数据
 */

import { existsSync, readFileSync, createReadStream } from 'fs';
import { createInterface } from 'readline';
import { performance } from 'perf_hooks';
import { ParseError, FileError } from './errors';

// 导入字段定义类型
export interface FieldDefinition {
  id: string;
  name: string;
  chineseDescription: string;
  requiredLevel: 'high' | 'medium' | 'low';
  minLength?: number;
  maxLength?: number;
  clinicalImportance: string;
  commonMissingReason?: string;
}

export interface MissingFieldInfo {
  fieldId: string;
  fieldName: string;
  missingSubFields?: string[];
  missingReason?: string;
  missingReasonReasoning?: string;
  suggestion?: string;
  requiredLevel: 'high' | 'medium' | 'low';
  clinicalImportance: string;
  chineseDescription: string;
}

export interface ParsedMedicalRecord {
  // 患者信息
  patientId?: string;
  patientName?: string;
  gender?: string;
  age?: number;
  birthday?: string;
  occupation?: string;

  // 就诊信息
  visitId?: string;
  visitType?: string;
  visitDate?: string;
  department?: string;
  doctor?: string;

  // 病历内容
  chief_complaint?: string;
  present_illness?: string | { description?: string; treatmentResponse?: string; progression?: string };
  past_history?: {
    pastIllness?: string[];
    surgeries?: string[];
    traumas?: string[];
    transfusions?: string;
    allergies?: string;
  };
  family_history?: {
    father?: string;
    mother?: string;
    siblings?: string;
    [key: string]: string | string[] | undefined;
  };
  personal_history?: {
    smoking?: string;
    alcohol?: string;
    diet?: string;
    exercise?: string;
    [key: string]: string | undefined;
  };
  physical_examination?: {
    vitalSigns?: {
      temperature?: number;
      pulse?: number;
      respiration?: number;
      bloodPressure?: { systolic?: number; diastolic?: number };
      spo2?: number;
    };
    [key: string]: any;
  };
  auxiliary_examination?: {
    laboratory?: Array<{ name: string; result: string; date: string }>;
    imaging?: Array<{ name: string; result: string; date: string; findings?: string }>;
    [key: string]: any;
  };
  diagnosis?: {
    primaryDiagnosis?: { name: string; icd10?: string; certainty: string };
    secondaryDiagnosis?: Array<{ name: string; icd10?: string; certainty: string }>;
    [key: string]: any;
  };
  treatment_plan?: {
    medications?: Array<{ name: string; dose: string; frequency: string; route: string; duration: string }>;
    procedures?: Array<{ name: string; date: string; indication?: string; notes?: string }>;
    lifestyleAdvice?: string[];
    [key: string]: any;
  };
  course_of_illness?: string | { entries?: Array<{ date: string; content: string }> };
  nursing_record?: string | { assessments?: string[]; interventions?: string[] };
  medication_history?: string | { currentMedications?: string[]; pastMedications?: string[] };
  allergy_history?: { drugAllergies?: string[]; foodAllergies?: string[]; environmentalAllergies?: string[]; reactions?: string };
  surgery_record?: { name: string; date: string; surgeon: string; anesthesia: string; procedure: string };
  discharge_summary?: { diagnosis: string; treatment: string; dischargeCondition: string; followUp: string };
  consent_forms?: { type: string; date: string; signed: boolean; details?: string }[];

  // 元数据
  meta?: {
    recordType?: string;
    recordDate?: string;
    status?: string;
    [key: string]: any;
  };
}

export interface MissingSectionsReport {
  patientInfo: {
    id?: string;
    name?: string;
    age?: number;
    gender?: string;
  };
  visitInfo: {
    id?: string;
    type?: string;
    date?: string;
    department?: string;
    doctor?: string;
  };
  missingFields: MissingFieldInfo[];
  totalMissingCount: number;
  highPriorityCount: number;
  mediumPriorityCount: number;
  lowPriorityCount: number;
  analysisTime: string;
}

/**
 * 解析器类
 * 提供病历数据的解析和缺项识别功能
 */
export class MedicalRecordParser {
  private fieldDefinitions: FieldDefinition[];
  private fieldMap: Map<string, FieldDefinition>;

  constructor(fieldDefinitionsPath?: string) {
    // 加载字段定义
    if (fieldDefinitionsPath && existsSync(fieldDefinitionsPath)) {
      const definitions = JSON.parse(readFileSync(fieldDefinitionsPath, 'utf-8'));
      this.fieldDefinitions = definitions.fields;
    } else {
      // 使用默认定义
      this.fieldDefinitions = [
        { id: 'chief_complaint', name: '主诉', chineseDescription: '患者本次就诊最主要的不适症状或体征', requiredLevel: 'high', clinicalImportance: '主诉是疾病诊断的起点' },
        { id: 'present_illness', name: '现病史', chineseDescription: '描述本次疾病的全过程', requiredLevel: 'high', clinicalImportance: '现病史是疾病诊断的核心依据' },
        { id: 'past_history', name: '既往史', chineseDescription: '记录患者过去的健康状况和疾病史', requiredLevel: 'high', clinicalImportance: '既往史对诊断当前疾病具有重要参考价值' },
        { id: 'family_history', name: '家族史', chineseDescription: '记录与患者疾病可能相关的家族成员健康状况', requiredLevel: 'medium', clinicalImportance: '家族史对遗传性疾病的诊断至关重要' },
        { id: 'personal_history', name: '个人史', chineseDescription: '记录患者的生活习惯、职业暴露等', requiredLevel: 'medium', clinicalImportance: '个人史对生活方式疾病的诊断具有指导意义' },
        { id: 'physical_examination', name: '体格检查', chineseDescription: '医生对患者进行的系统性身体检查', requiredLevel: 'high', clinicalImportance: '体格检查是疾病诊断的基础' },
        { id: 'auxiliary_examination', name: '辅助检查', chineseDescription: '各项实验室检查和影像学检查结果', requiredLevel: 'high', clinicalImportance: '辅助检查是疾病确诊的关键依据' },
        { id: 'diagnosis', name: '诊断', chineseDescription: '医生作出的疾病诊断', requiredLevel: 'high', clinicalImportance: '诊断是疾病治疗和管理的起点' },
        { id: 'treatment_plan', name: '治疗计划', chineseDescription: '包括治疗方案、药物选择等', requiredLevel: 'high', clinicalImportance: '治疗计划是疾病管理的核心' },
        { id: 'course_of_illness', name: '病程记录', chineseDescription: '记录疾病过程中症状、体征的变化', requiredLevel: 'medium', clinicalImportance: '病程记录反映疾病动态演变' },
        { id: 'nursing_record', name: '护理记录', chineseDescription: '记录护理评估、护理措施等', requiredLevel: 'medium', clinicalImportance: '护理记录反映患者整体状况' },
        { id: 'surgery_record', name: '手术记录', chineseDescription: '记录手术相关信息', requiredLevel: 'high', clinicalImportance: '手术记录是手术质量管理的重要依据' },
        { id: 'discharge_summary', name: '出院记录', chineseDescription: '记录入院诊断、诊疗经过、出院情况', requiredLevel: 'high', clinicalImportance: '出院记录是患者后续诊疗的重要依据' },
        { id: 'consent_forms', name: '知情同意书', chineseDescription: '包括手术同意书、特殊检查同意书等', requiredLevel: 'high', clinicalImportance: '知情同意书是医疗行为合法性的法律保障' },
        { id: 'medication_history', name: '用药史', chineseDescription: '记录患者当前使用的所有药物', requiredLevel: 'medium', clinicalImportance: '用药史对药物相互作用评估至关重要' },
        { id: 'allergy_history', name: '过敏史', chineseDescription: '记录药物、食物等的过敏史', requiredLevel: 'high', clinicalImportance: '过敏史直接关系到患者用药安全' },
      ];
    }

    // 创建字段映射表
    this.fieldMap = new Map();
    this.fieldDefinitions.forEach(field => {
      this.fieldMap.set(field.id, field);
    });
  }

  /**
   * 从 JSON 对象解析病历
   * @param data JSON 格式的病历数据
   * @returns 解析后的病历对象和缺项报告
   */
  parseFromJSON(data: any): { parsed: ParsedMedicalRecord; missingReport: MissingSectionsReport } {
    const parsed = this.extractParsedRecord(data);
    const missingFields = this.identifyMissingFields(parsed, data);

    // 构建缺项报告
    const missingReport: MissingSectionsReport = {
      patientInfo: {
        id: parsed.patientId || parsed.meta?.patientId,
        name: parsed.patientName,
        age: parsed.age,
        gender: parsed.gender,
      },
      visitInfo: {
        id: parsed.visitId,
        type: parsed.visitType,
        date: parsed.visitDate,
        department: parsed.department,
        doctor: parsed.doctor,
      },
      missingFields: missingFields,
      totalMissingCount: missingFields.length,
      highPriorityCount: missingFields.filter(f => f.requiredLevel === 'high').length,
      mediumPriorityCount: missingFields.filter(f => f.requiredLevel === 'medium').length,
      lowPriorityCount: missingFields.filter(f => f.requiredLevel === 'low').length,
      analysisTime: new Date().toISOString(),
    };

    return { parsed, missingReport };
  }

  /**
   * 从原始 JSON 提取解析的病历记录
   */
  private extractParsedRecord(data: any): ParsedMedicalRecord {
    const result: ParsedMedicalRecord = {};

    // 提取患者信息
    if (data.patientInfo) {
      result.patientId = data.patientInfo.id;
      result.patientName = data.patientInfo.name;
      result.gender = data.patientInfo.gender;
      result.age = data.patientInfo.age;
      result.birthday = data.patientInfo.birthday;
      result.occupation = data.patientInfo.occupation;
    } else if (data.patientId || data.patientName) {
      result.patientId = data.patientId;
      result.patientName = data.patientName;
      result.gender = data.gender;
      result.age = data.age;
    }

    // 提取就诊信息
    if (data.visitInfo) {
      result.visitId = data.visitInfo.visitId;
      result.visitType = data.visitInfo.visitType;
      result.visitDate = data.visitInfo.visitDate;
      result.department = data.visitInfo.department;
      result.doctor = data.visitInfo.doctor;
    } else if (data.visitId || data.visitDate) {
      result.visitId = data.visitId;
      result.visitDate = data.visitDate;
      result.department = data.department;
    }

    // 提取各项病历内容
    if (data.medicalRecord) {
      const mr = data.medicalRecord;
      result.chief_complaint = mr.chief_complaint;
      result.present_illness = mr.present_illness;
      result.past_history = mr.past_history;
      result.family_history = mr.family_history;
      result.personal_history = mr.personal_history;
      result.physical_examination = mr.physical_examination;
      result.auxiliary_examination = mr.auxiliary_examination;
      result.diagnosis = mr.diagnosis;
      result.treatment_plan = mr.treatment_plan;
      result.course_of_illness = mr.course_of_illness;
      result.nursing_record = mr.nursing_record;
      result.medication_history = mr.medication_history;
      result.allergy_history = mr.allergy_history;
      result.surgery_record = mr.surgery_record;
      result.discharge_summary = mr.discharge_summary;
      result.consent_forms = mr.consent_forms;
    }

    // 提取元数据
    result.meta = data.meta || {};

    return result;
  }

  /**
   * 识别缺失的字段
   */
  private identifyMissingFields(parsed: ParsedMedicalRecord, rawData: any): MissingFieldInfo[] {
    const missingFields: MissingFieldInfo[] = [];

    // 检查标准字段
    const standardFields = [
      'chief_complaint',
      'present_illness',
      'past_history',
      'family_history',
      'personal_history',
      'physical_examination',
      'auxiliary_examination',
      'diagnosis',
      'treatment_plan',
      'course_of_illness',
      'nursing_record',
      'surgery_record',
      'discharge_summary',
      'consent_forms',
      'medication_history',
      'allergy_history',
    ];

    standardFields.forEach(fieldId => {
      const fieldDef = this.fieldMap.get(fieldId);
      if (!fieldDef) return;

      const value = (parsed as any)[fieldId];

      // 检查字段是否缺失或为空
      if (this.isFieldMissing(value)) {
        missingFields.push({
          fieldId: fieldId,
          fieldName: fieldDef.name,
          missingReason: fieldDef.commonMissingReason || '未记录',
          missingReasonReasoning: this.reasonMissing(fieldId),
          suggestion: this.generateSuggestion(fieldId, fieldDef.requiredLevel),
          requiredLevel: fieldDef.requiredLevel,
          clinicalImportance: fieldDef.clinicalImportance,
          chineseDescription: fieldDef.chineseDescription,
        });
      }
    });

    // 检查子字段缺失（如果 rawData 提供了 missingSections 信息）
    if (rawData.missingSections && Array.isArray(rawData.missingSections)) {
      rawData.missingSections.forEach((missing: any) => {
        if (missing.field && missing.missingFields && missing.missingFields.length > 0) {
          // 查找已存在的字段记录
          const existingField = missingFields.find(f => f.fieldId === missing.field);
          if (existingField) {
            existingField.missingSubFields = missing.missingFields;
            if (missing.impact) {
              existingField.missingReason = missing.impact;
            }
          } else {
            // 创建新的字段记录
            const fieldDef = this.fieldMap.get(missing.field);
            if (fieldDef) {
              missingFields.push({
                fieldId: missing.field,
                fieldName: fieldDef.name,
                missingSubFields: missing.missingFields,
                missingReason: missing.impact || '缺失子字段',
                missingReasonReasoning: this.reasonMissing(missing.field),
                suggestion: this.generateSuggestion(missing.field, fieldDef.requiredLevel),
                requiredLevel: fieldDef.requiredLevel,
                clinicalImportance: fieldDef.clinicalImportance,
                chineseDescription: fieldDef.chineseDescription,
              });
            }
          }
        }
      });
    }

    // 按优先级排序
    missingFields.sort((a, b) => {
      const priority = { high: 3, medium: 2, low: 1 };
      return priority[b.requiredLevel] - priority[a.requiredLevel];
    });

    return missingFields;
  }

  /**
   * 判断字段是否缺失
   */
  public isFieldMissing(value: any): boolean {
    if (value === undefined || value === null) {
      return true;
    }
    if (typeof value === 'string') {
      return value.trim() === '';
    }
    if (Array.isArray(value)) {
      return value.length === 0;
    }
    if (typeof value === 'object') {
      // 检查对象是否有实际内容
      const keys = Object.keys(value);
      if (keys.length === 0) return true;
      // 如果有子字段，递归检查是否都为空
      const hasContent = keys.some(key => {
        const v = value[key];
        return v !== undefined && v !== null && (typeof v === 'string' ? v.trim() !== '' : !this.isFieldMissing(v));
      });
      return !hasContent;
    }
    return false;
  }

  /**
   * 推断缺失原因
   */
  private reasonMissing(fieldId: string): string {
    const reasons: Record<string, string> = {
      'family_history': '可能未详细询问家族成员健康状况',
      'personal_history': '患者不愿透露生活习惯或个人信息',
      'medication_history': '患者遗忘当前使用的所有药物',
      'allergy_history': '患者不了解或遗忘过敏史',
      'course_of_illness': '病程记录未及时更新',
      'nursing_record': '护理记录不完整或遗漏关键信息',
      'consent_forms': '相关同意书尚未签署',
      'surgery_record': '手术记录未及时书写',
      'discharge_summary': '出院记录未完整书写',
    };

    return reasons[fieldId] || '可能因问诊不充分或记录遗漏';
  }

  /**
   * 生成补全建议
   */
  private generateSuggestion(fieldId: string, requiredLevel: string): string {
    const levelText = requiredLevel === 'high' ? '必须' : requiredLevel === 'medium' ? '建议' : '可选';

    const suggestions: Record<string, string> = {
      'chief_complaint': '请患者用一句话描述最主要的不适',
      'present_illness': '请详细记录发病情况、症状特点、诊治经过',
      'past_history': '请询问并记录既往疾病、手术、外伤史',
      'family_history': '请详细询问直系亲属的健康状况',
      'personal_history': '请关注患者生活习惯、职业暴露等信息',
      'physical_examination': '请系统记录生命体征和各系统检查',
      'auxiliary_examination': '请根据病情需要完善相关检查',
      'diagnosis': '请明确诊断并注明诊断依据',
      'treatment_plan': '请详细记录治疗方案和具体措施',
      'course_of_illness': '请及时记录病情变化和处理措施',
      'nursing_record': '请记录护理评估和干预措施',
      'medication_history': '请询问并记录患者所有用药情况',
      'allergy_history': '请详细询问并记录所有过敏史',
      'consent_forms': '请确保重要医疗行为前完成知情同意',
    };

    return `${levelText}补全：${suggestions[fieldId] || '请根据临床需要补充相关字段'}`;
  }

  /**
   * 从原始文本解析病历
   * @param text 原始文本病历
   * @returns 解析后的病历对象和缺项报告
   */
  parseFromText(text: string): { parsed: ParsedMedicalRecord; missingReport: MissingSectionsReport } {
    // 简单的文本解析 - 实际项目中可以使用 LLM 进行结构化提取
    const parsed: ParsedMedicalRecord = {};

    // 尝试提取常见字段
    const Patterns = {
      chief_complaint: /主诉[:：](.*?)(?:\n|$)/,
      present_illness: /现病史[:：](.*?)(?:\n\n|$)/,
      past_history: /既往史[:：](.*?)(?:\n\n|$)/,
      family_history: /家族史[:：](.*?)(?:\n\n|$)/,
      personal_history: /个人史[:：](.*?)(?:\n\n|$)/,
      physical_examination: /体格检查[:：](.*?)(?:\n\n|$)/,
      auxiliary_examination: /辅助检查[:：](.*?)(?:\n\n|$)/,
      diagnosis: /诊断[:：](.*?)(?:\n\n|$)/,
      treatment: /治疗[:：]/,
    };

    // 提取字段值（简单匹配）
    const extractValue = (pattern: RegExp): string | undefined => {
      const match = text.match(pattern);
      return match ? match[1].trim() : undefined;
    };

    parsed.chief_complaint = extractValue(Patterns.chief_complaint);
    parsed.present_illness = extractValue(Patterns.present_illness);
    parsed.past_history = { pastIllness: [extractValue(Patterns.past_history) || ''] };
    parsed.family_history = { father: extractValue(Patterns.family_history) || '' };
    parsed.personal_history = { smoking: extractValue(Patterns.personal_history) || '' };
    parsed.physical_examination = { generalStatus: extractValue(Patterns.physical_examination) || '' };
    parsed.auxiliary_examination = { laboratory: [] };
    parsed.diagnosis = { primaryDiagnosis: { name: extractValue(Patterns.diagnosis) || '', certainty: '临床诊断' } };
    parsed.treatment_plan = { medications: [], procedures: [] };

    // 重新调用 identifyMissingFields
    const missingFields = this.identifyMissingFields(parsed, {});

    const missingReport: MissingSectionsReport = {
      patientInfo: {},
      visitInfo: {},
      missingFields: missingFields,
      totalMissingCount: missingFields.length,
      highPriorityCount: missingFields.filter(f => f.requiredLevel === 'high').length,
      mediumPriorityCount: missingFields.filter(f => f.requiredLevel === 'medium').length,
      lowPriorityCount: missingFields.filter(f => f.requiredLevel === 'low').length,
      analysisTime: new Date().toISOString(),
    };

    return { parsed, missingReport };
  }

  /**
   * 获取字段定义
   */
  getFieldDefinition(fieldId: string): FieldDefinition | undefined {
    return this.fieldMap.get(fieldId);
  }

  /**
   * 获取所有字段定义
   */
  getAllFieldDefinitions(): FieldDefinition[] {
    return [...this.fieldDefinitions];
  }

  /**
   * 获取高优先级字段
   */
  getHighPriorityFields(): FieldDefinition[] {
    return this.fieldDefinitions.filter(f => f.requiredLevel === 'high');
  }

  /**
   * 流式解析大文件（用于 JSONL 格式的病历数据）
   * 逐行读取文件并解析，避免一次性加载到内存
   */
  async parseStream(
    filePath: string,
    onParse: (result: { parsed: ParsedMedicalRecord; missingReport: MissingSectionsReport }, index: number) => Promise<void>,
    onError?: (error: Error, index: number) => void
  ): Promise<{ total: number; successful: number; failed: number }> {
    const total = { value: 0 };
    let successful = 0;
    let failed = 0;

    try {
      const fileStream = createReadStream(filePath, 'utf-8');
      const rl = createInterface({
        input: fileStream,
        crlfDelay: Infinity,
      });

      let index = 0;
      for await (const line of rl) {
        if (!line.trim()) continue; // 跳过空行

        total.value++;
        try {
          const data = JSON.parse(line);
          const { parsed, missingReport } = this.parseFromJSON(data);
          await onParse({ parsed, missingReport }, index);
          successful++;
        } catch (error) {
          failed++;
          if (onError) {
            onError(
              new ParseError(
                `第 ${index + 1} 行解析失败: ${error instanceof Error ? error.message : '未知错误'}`,
                { lineIndex: index, line }
              ),
              index
            );
          }
        }
        index++;
      }

      return { total: total.value, successful, failed };
    } catch (error) {
      throw new FileError(
        `流式解析文件失败: ${error instanceof Error ? error.message : '未知错误'}`,
        { filePath }
      );
    }
  }

  /**
   * 批量解析多个病历文件（并行/顺序）
   */
  async parseBatch(
    filePaths: string[],
    options: { parallel?: boolean; onProgress?: (current: number, total: number) => void } = {}
  ): Promise<Array<{ filePath: string; result?: { parsed: ParsedMedicalRecord; missingReport: MissingSectionsReport }; error?: Error }>> {
    const { parallel = false, onProgress } = options;
    const results: Array<{ filePath: string; result?: any; error?: Error }> = [];

    const processFile = async (filePath: string, index: number) => {
      try {
        if (!existsSync(filePath)) {
          throw new FileError('文件不存在', { filePath });
        }
        const content = readFileSync(filePath, 'utf-8');
        const data = JSON.parse(content);
        const result = this.parseFromJSON(data);
        return { filePath, result };
      } catch (error) {
        return { filePath, error: error instanceof Error ? error : new Error(String(error)) };
      } finally {
        onProgress?.(index + 1, filePaths.length);
      }
    };

    if (parallel) {
      // 并行处理
      const promises = filePaths.map((filePath, index) => processFile(filePath, index));
      results.push(...(await Promise.all(promises)));
    } else {
      // 顺序处理
      for (let i = 0; i < filePaths.length; i++) {
        const result = await processFile(filePaths[i], i);
        results.push(result);
      }
    }

    return results;
  }

  /**
   * 解析文件并返回性能统计
   */
  parseWithPerformance(
    data: any
  ): { parsed: ParsedMedicalRecord; missingReport: MissingSectionsReport; performance: { parseMs: number; validateMs: number; totalMs: number } } {
    const startTime = performance.now();

    const result = this.parseFromJSON(data);

    const endTime = performance.now();

    return {
      parsed: result.parsed,
      missingReport: result.missingReport,
      performance: {
        parseMs: endTime - startTime,
        validateMs: 0, // 保留字段
        totalMs: endTime - startTime,
      },
    };
  }
}

// 导出默认解析器
export const createParser = (fieldDefinitionsPath?: string): MedicalRecordParser => {
  return new MedicalRecordParser(fieldDefinitionsPath);
};
