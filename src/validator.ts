/**
 * Rule-based Validator Module
 * 基于规则的缺项验证模块，检查病历字段是否符合国家规范
 *
 * 功能：
 * - 检查不同就诊类型（门诊/住院/急诊）的必需字段
 * - 验证病历书写规范要求
 * - 生成规则验证报告，标注违反国标规范的缺项
 */

// 规则严重级别
export type RuleSeverity = 'critical' | 'important' | 'standard';

// 规则违背类型
export type ViolationType = 'missing_required_field' | 'missing_subsection' | 'incomplete_record';

/**
 * 规则定义接口
 */
export interface ValidationRule {
  id: string;
  name: string;
  description: string;
  severity: RuleSeverity;
  checkType: 'field_exists' | 'subsection_required' | 'record_complete';
  requiredFields: string[];
  applicableVisitTypes: ('outpatient' | 'inpatient' | 'emergency')[];
  applicableRecordTypes?: string[];
  nationalStandard?: string;
}

/**
 * 验证结果接口
 */
export interface ValidationError {
  ruleId: string;
  ruleName: string;
  description: string;
  severity: RuleSeverity;
  violationType: ViolationType;
  missingFields: string[];
  applicableVisitTypes: string[];
  nationalStandard?: string;
  suggestion: string;
}

/**
 * 规则验证报告
 */
export interface ValidationReport {
  patientInfo: {
    id?: string;
    name?: string;
    age?: number;
    gender?: string;
    visitType?: string;
  };
  summary: {
    totalViolations: number;
    criticalCount: number;
    importantCount: number;
    standardCount: number;
    passedRules: number;
    totalRules: number;
    validatedAt: string;
  };
  errors: ValidationError[];
  rulesMetadata: {
    version: string;
    standards: string[];
  };
}

/**
 * 从病历数据中提取就诊类型
 */
export function extractVisitType(data: any): 'outpatient' | 'inpatient' | 'emergency' | 'unknown' {
  const visitType = data?.visitInfo?.visitType || data?.medicalRecord?.visitType;
  if (!visitType) return 'unknown';

  const type = visitType.toString().toLowerCase();

  if (type.includes('住院') || type.includes('inpatient')) {
    return 'inpatient';
  } else if (type.includes('急诊') || type.includes('emergency')) {
    return 'emergency';
  } else if (type.includes('门诊') || type.includes('outpatient')) {
    return 'outpatient';
  }

  return 'unknown';
}

/**
 * 从病历数据中提取患者信息
 */
export function extractPatientInfo(data: any): ValidationReport['patientInfo'] {
  const patientInfo = data?.patientInfo || {};
  const visitInfo = data?.visitInfo || {};

  return {
    id: patientInfo.id || data?.medicalRecord?.patientId,
    name: patientInfo.name,
    age: patientInfo.age,
    gender: patientInfo.gender,
    visitType: visitInfo.visitType,
  };
}

/**
 * 标准的病历规则库
 * 基于《电子病历应用管理规范》和《病历书写基本规范》
 */
export const VALIDATION_RULES: ValidationRule[] = [
  // 门诊病历规则
  {
    id: 'outpatient_basic',
    name: '门诊病历基本要求',
    description: '门诊病历应包含患者基本信息、主诉、现病史、诊断和处理意见',
    severity: 'critical',
    checkType: 'field_exists',
    requiredFields: ['chief_complaint', 'present_illness', 'diagnosis', 'treatment_plan'],
    applicableVisitTypes: ['outpatient'],
    nationalStandard: '《病历书写基本规范》第十五条',
  },
  {
    id: 'outpatient_exam',
    name: '门诊病历辅助检查',
    description: '门诊病历应记录必要的辅助检查结果',
    severity: 'important',
    checkType: 'field_exists',
    requiredFields: ['auxiliary_examination'],
    applicableVisitTypes: ['outpatient'],
    nationalStandard: '《病历书写基本规范》第二十二条',
  },
  {
    id: 'outpatient_allergy',
    name: '门诊病历过敏史',
    description: '门诊病历必须记录药物过敏史',
    severity: 'critical',
    checkType: 'field_exists',
    requiredFields: ['allergy_history'],
    applicableVisitTypes: ['outpatient'],
    nationalStandard: '《病历书写基本规范》第十条',
  },

  // 住院病历规则 - 核心要求
  {
    id: 'inpatient_required_records',
    name: '住院病历核心记录',
    description: '住院病历必须包含首次病程记录、入院记录、出院记录',
    severity: 'critical',
    checkType: 'field_exists',
    requiredFields: ['present_illness', 'course_of_illness', 'discharge_summary'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《病历书写基本规范》第十条',
  },
  {
    id: 'inpatient_first_patient_record',
    name: '首次病程记录',
    description: '住院患者24小时内须完成首次病程记录',
    severity: 'critical',
    checkType: 'subsection_required',
    requiredFields: ['course_of_illness'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《病历书写基本规范》第二十三条',
  },
  {
    id: 'inpatient_admission_record',
    name: '入院记录',
    description: '住院患者24小时内须完成入院记录',
    severity: 'critical',
    checkType: 'record_complete',
    requiredFields: ['past_history', 'physical_examination', 'auxiliary_examination', 'diagnosis'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《病历书写基本规范》第十三条',
  },
  {
    id: 'inpatient_discharge_record',
    name: '出院记录',
    description: '出院时必须完成出院记录，包括出院诊断、治疗效果、出院医嘱',
    severity: 'critical',
    checkType: 'record_complete',
    requiredFields: ['discharge_summary'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《病历书写基本规范》第二十九条',
  },

  // 住院病历规则 - 手术相关
  {
    id: 'inpatient_surgery_records',
    name: '手术相关记录',
    description: '住院手术患者必须完成手术记录、手术同意书',
    severity: 'critical',
    checkType: 'field_exists',
    requiredFields: ['surgery_record', 'consent_forms'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《病历书写基本规范》第三十一条',
  },
  {
    id: 'inpatient_anesthesia_consult',
    name: '麻醉术前评估',
    description: '手术患者术前须完成麻醉评估和知情同意',
    severity: 'important',
    checkType: 'subsection_required',
    requiredFields: ['consent_forms'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《医疗技术临床应用管理办法》第二十一条',
  },

  // 住院病历规则 - 护理相关
  {
    id: 'inpatient_nursing_record',
    name: '护理记录',
    description: '住院患者必须完成护理记录，包括护理评估和护理措施',
    severity: 'important',
    checkType: 'field_exists',
    requiredFields: ['nursing_record'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《护理管理办法》第十六条',
  },
  {
    id: 'inpatient_vital_signs',
    name: '体温单',
    description: '住院患者须记录体温、脉搏、呼吸、血压等生命体征',
    severity: 'important',
    checkType: 'subsection_required',
    requiredFields: ['course_of_illness'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《病历书写基本规范》附件1',
  },

  // 住院病历规则 - 药物相关
  {
    id: 'inpatient_medication_history',
    name: '用药史记录',
    description: '住院患者须记录当前用药情况和药物过敏史',
    severity: 'important',
    checkType: 'field_exists',
    requiredFields: ['medication_history', 'allergy_history'],
    applicableVisitTypes: ['inpatient'],
    nationalStandard: '《病历书写基本规范》第十条',
  },

  // 急诊病历规则
  {
    id: 'emergency_urgent_care',
    name: '急诊病历 urgent care',
    description: '急诊病历应简明扼要，重点记录生命体征和紧急处理',
    severity: 'critical',
    checkType: 'field_exists',
    requiredFields: ['chief_complaint', 'present_illness', 'physical_examination', 'diagnosis', 'treatment_plan'],
    applicableVisitTypes: ['emergency'],
    nationalStandard: '《急诊科建设与管理指南》第十九条',
  },
  {
    id: 'emergency_resuscitation',
    name: '抢救记录',
    description: '患者抢救必须完成抢救记录，包括病情变化、抢救时间和措施',
    severity: 'critical',
    checkType: 'subsection_required',
    requiredFields: ['course_of_illness'],
    applicableVisitTypes: ['emergency'],
    nationalStandard: '《病历书写基本规范》第二十四条',
  },

  // 通用规则
  {
    id: 'general_patient_info',
    name: '患者基本信息',
    description: '所有病历必须包含完整的患者基本信息',
    severity: 'critical',
    checkType: 'record_complete',
    requiredFields: [],
    applicableVisitTypes: ['outpatient', 'inpatient', 'emergency'],
    nationalStandard: '《病历书写基本规范》第九条',
  },
  {
    id: 'general_signatures',
    name: '病历签名要求',
    description: '所有病历记录必须有记录者和审核者签名',
    severity: 'standard',
    checkType: 'record_complete',
    requiredFields: [],
    applicableVisitTypes: ['outpatient', 'inpatient', 'emergency'],
    nationalStandard: '《病历书写基本规范》第八条',
  },
];

/**
 * 验证器类
 */
export class MedicalRecordValidator {
  private rules: ValidationRule[];

  constructor(rules?: ValidationRule[]) {
    this.rules = rules || VALIDATION_RULES;
  }

  /**
   * 获取规则数量
   */
  getRuleCount(): number {
    return this.rules.length;
  }

  /**
   * 检查规则是否适用于当前就诊类型
   */
  private isRuleApplicable(rule: ValidationRule, visitType: string): boolean {
    if (visitType === 'unknown') {
      // 未知类型应用所有规则
      return true;
    }
    return rule.applicableVisitTypes.includes(visitType as any);
  }

  /**
   * 检查字段是否存在且不为空
   */
  private isFieldPresent(data: any, fieldPath: string): boolean {
    // 支持嵌套路径，如 "medicalRecord.chief_complaint"
    const paths = fieldPath.split('.');
    let current: any = data;

    for (const path of paths) {
      if (current === undefined || current === null) {
        return false;
      }
      current = current[path];
    }

    // 检查值是否为空
    if (current === undefined || current === null) {
      return false;
    }

    if (typeof current === 'string') {
      return current.trim() !== '';
    }

    if (Array.isArray(current)) {
      return current.length > 0;
    }

    if (typeof current === 'object') {
      const keys = Object.keys(current);
      return keys.length > 0 && keys.some(k => current[k] !== undefined && current[k] !== null);
    }

    return true;
  }

  /**
   * 执行规则验证
   */
  validate(data: any): ValidationReport {
    const visitType = extractVisitType(data);
    const patientInfo = extractPatientInfo(data);

    const errors: ValidationError[] = [];
    let passedRules = 0;
    const standardsSet = new Set<string>();

    for (const rule of this.rules) {
      // 检查规则是否适用
      if (!this.isRuleApplicable(rule, visitType)) {
        continue;
      }

      // 执行规则检查
      let missingFields: string[] = [];
      let violationType: ViolationType = 'missing_required_field';

      // 根据检查类型执行不同逻辑
      if (rule.checkType === 'field_exists') {
        // 检查字段是否存在
        for (const field of rule.requiredFields) {
          // 简单字段名或嵌套路径
          const isPresent = this.isFieldPresent(data, field) || this.isFieldPresent(data, `medicalRecord.${field}`);
          if (!isPresent) {
            missingFields.push(field);
          }
        }
      } else if (rule.checkType === 'subsection_required') {
        // 检查子章节是否存在
        const medicalRecord = data.medicalRecord || data;
        const hasContent = rule.requiredFields.some(field => {
          const value = medicalRecord[field];
          return value !== undefined && value !== null;
        });
        if (!hasContent) {
          missingFields = rule.requiredFields;
          violationType = 'missing_subsection';
        }
      } else if (rule.checkType === 'record_complete') {
        // 检查记录完整性
        const medicalRecord = data.medicalRecord || data;
        let complete = true;
        for (const field of rule.requiredFields) {
          const value = medicalRecord[field];
          if (value === undefined || value === null) {
            complete = false;
            break;
          }
          if (typeof value === 'string' && value.trim() === '') {
            complete = false;
            break;
          }
        }
        if (!complete) {
          missingFields = rule.requiredFields;
          violationType = 'incomplete_record';
        }
      }

      // 记录错误
      if (missingFields.length > 0) {
        const standardRef = rule.nationalStandard || '病历书写规范';

        // 收集标准引用
        standardsSet.add(standardRef);

        // 生成建议
        const suggestion = this.generateSuggestion(rule, missingFields);

        errors.push({
          ruleId: rule.id,
          ruleName: rule.name,
          description: rule.description,
          severity: rule.severity,
          violationType,
          missingFields,
          applicableVisitTypes: rule.applicableVisitTypes,
          nationalStandard: standardRef,
          suggestion,
        });
      } else {
        passedRules++;
      }
    }

    // 按严重程度排序
    const severityOrder: Record<RuleSeverity, number> = {
      critical: 0,
      important: 1,
      standard: 2,
    };
    errors.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    return {
      patientInfo,
      summary: {
        totalViolations: errors.length,
        criticalCount: errors.filter(e => e.severity === 'critical').length,
        importantCount: errors.filter(e => e.severity === 'important').length,
        standardCount: errors.filter(e => e.severity === 'standard').length,
        passedRules,
        totalRules: this.rules.length,
        validatedAt: new Date().toISOString(),
      },
      errors,
      rulesMetadata: {
        version: '1.0',
        standards: Array.from(standardsSet),
      },
    };
  }

  /**
   * 生成建议文本
   */
  private generateSuggestion(_rule: ValidationRule, missingFields: string[]): string {
    const fieldNames = missingFields.map(f => {
      // 简单映射字段名到中文
      const nameMap: Record<string, string> = {
        chief_complaint: '主诉',
        present_illness: '现病史',
        past_history: '既往史',
        family_history: '家族史',
        personal_history: '个人史',
        physical_examination: '体格检查',
        auxiliary_examination: '辅助检查',
        diagnosis: '诊断',
        treatment_plan: '治疗计划',
        course_of_illness: '病程记录',
        nursing_record: '护理记录',
        surgery_record: '手术记录',
        discharge_summary: '出院记录',
        consent_forms: '知情同意书',
        medication_history: '用药史',
        allergy_history: '过敏史',
      };
      return nameMap[f] || f;
    }).join('、');

    return `请根据《病历书写基本规范》要求，补全以下内容: ${fieldNames}`;
  }

  /**
   * 生成 Markdown 格式的验证报告
   */
  generateMarkdown(report: ValidationReport): string {
    const lines: string[] = [];

    lines.push('# 病历规则验证报告');
    lines.push('');
    lines.push(`*验证时间: ${new Date().toLocaleString('zh-CN')}*`);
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
    if (report.patientInfo.visitType) {
      lines.push(`- **就诊类型**: ${report.patientInfo.visitType}`);
    }
    lines.push('');

    // 摘要
    lines.push('## 📊 验证摘要');
    lines.push('');
    lines.push('| 严重级别 | 数量 |');
    lines.push('|----------|------|');
    lines.push(`| 严重 ( Critical ) | ${report.summary.criticalCount} |`);
    lines.push(`| 重要 ( Important ) | ${report.summary.importantCount} |`);
    lines.push(`| 一般 ( Standard ) | ${report.summary.standardCount} |`);
    lines.push(`| **总计** | **${report.summary.totalViolations}** |`);
    lines.push('');
    lines.push(`- **通过的规则**: ${report.summary.passedRules}/${report.summary.totalRules}`);
    lines.push('');

    // 错误详情
    lines.push('## ❌ 验证错误');
    lines.push('');

    if (report.errors.length === 0) {
      lines.push('✅ **所有规则验证通过**');
      lines.push('');
    } else {
      let index = 1;
      for (const error of report.errors) {
        const severityBadge = this.getSeverityBadge(error.severity);
        const violationTypeIcon = this.getViolationTypeIcon(error.violationType);

        lines.push(`### ${severityBadge} ${index}. ${error.ruleName}`);
        lines.push('');
        lines.push(`**规则ID**: ${error.ruleId}`);
        lines.push(`**违反类型**: ${violationTypeIcon} ${this.getViolationTypeName(error.violationType)}`);
        lines.push(`**适用就诊类型**: ${error.applicableVisitTypes.join('、')}`);
        lines.push('');

        lines.push(`**描述**: ${error.description}`);
        lines.push('');

        lines.push(`**缺失字段**: ${error.missingFields.join('、')}`);
        lines.push('');

        if (error.nationalStandard) {
          lines.push(`**规范依据**: ${error.nationalStandard}`);
          lines.push('');
        }

        lines.push(`**建议**: ${error.suggestion}`);
        lines.push('');

        index++;
      }
    }

    // 规则元数据
    lines.push('## 📚 规范依据');
    lines.push('');
    if (report.rulesMetadata.standards.length > 0) {
      for (const standard of report.rulesMetadata.standards) {
        lines.push(`- ${standard}`);
      }
    } else {
      lines.push('- 未引用具体规范');
    }
    lines.push('');

    lines.push('---');
    lines.push('');
    lines.push('*本报告由病历空缺自白书生成*');
    lines.push(`*验证引擎版本: ${report.rulesMetadata.version}*`);

    return lines.join('\n');
  }

  /**
   * 获取严重级别徽章
   */
  private getSeverityBadge(severity: RuleSeverity): string {
    const badges: Record<RuleSeverity, string> = {
      critical: '🔴',
      important: '🟡',
      standard: '⚪',
    };
    return badges[severity] || '⚪';
  }

  /**
   * 获取违背类型图标
   */
  private getViolationTypeIcon(type: ViolationType): string {
    const icons: Record<ViolationType, string> = {
      missing_required_field: '📝',
      missing_subsection: '📚',
      incomplete_record: '⚙️',
    };
    return icons[type] || '⚠️';
  }

  /**
   * 获取违背类型中文名称
   */
  private getViolationTypeName(type: ViolationType): string {
    const names: Record<ViolationType, string> = {
      missing_required_field: '缺失必需字段',
      missing_subsection: '缺失子章节',
      incomplete_record: '记录不完整',
    };
    return names[type] || '未知类型';
  }

  /**
   * 获取违反种子字段（按严重级别）
   */
  public getViolationsBySeverity(report: ValidationReport, severity: RuleSeverity): ValidationError[] {
    return report.errors.filter(e => e.severity === severity);
  }

  /**
   * 获取关键违反种子
   */
  public getCriticalViolations(report: ValidationReport): ValidationError[] {
    return this.getViolationsBySeverity(report, 'critical');
  }

  /**
   * 检查是否有严重违反种子
   */
  public hasCriticalViolations(report: ValidationReport): boolean {
    return report.summary.criticalCount > 0;
  }
}

/**
 * 工厂函数：创建验证器
 */
export const createValidator = (rules?: ValidationRule[]): MedicalRecordValidator => {
  return new MedicalRecordValidator(rules);
};

/**
 * 验证单个病历数据
 */
export const validateMedicalRecord = (data: any): ValidationReport => {
  const validator = createValidator();
  return validator.validate(data);
};
