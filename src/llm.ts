import OpenAI from 'openai';
import { config } from './config';
import { generatePrompt, parseLLMResponse, LLMResponse, ClinicalContext } from './prompt';

/**
 * LLM 客户端接口
 */
export interface ILLMClient {
  generateConfession(
    metadata: {
      fieldName: string;
      fieldChineseName: string;
      clinicalImportance: '高' | '中' | '低';
      missingReason: string;
      missingImpact: string;
      commonMissingReason: string;
    },
    context?: ClinicalContext
  ): Promise<LLMResponse>;
}

/**
 * 模拟 LLM 客户端（用于开发和测试）
 */
export class MockLLMClient implements ILLMClient {
  async generateConfession(
    metadata: {
      fieldName: string;
      fieldChineseName: string;
      clinicalImportance: string;
      missingReason: string;
      missingImpact: string;
      commonMissingReason: string;
    },
    context?: ClinicalContext
  ): Promise<LLMResponse> {
    const { fieldName, fieldChineseName, missingReason } = metadata;

    // 基于字段生成不同的 mock 自白
    const templates: Record<string, string> = {
      chief_complaint: `我是主诉记录者，这是患者就诊的首要信息。缺失我的话，医生可能无法快速定位问题。请详细记录患者最困扰的症状及持续时间。`,
      present_illness: `我是现病史，描述病情发展的完整故事。缺少我，诊断会失去依据。请按时间顺序记录症状变化、诊疗经过及效果。`,
      past_history: `我是既往史，包含既往疾病和手术史。忽略我可能导致医疗风险。请仔细询问并记录既往健康状况和重大疾病史。`,
      physical_examination: `我是体格检查，是医生视触叩听的结果。缺少我的支撑，诊断缺乏依据。请规范记录各系统检查结果。`,
      auxiliary_examination: `我是辅助检查，提供实验室和影像学证据。脱离我的诊断是空中楼阁。请记录所有相关检查结果及日期。`,
      diagnosis: `我是诊断，是医疗服务的核心结论。没有我的记录，诊疗将失去方向。请明确写出诊断名称及诊断依据。`,
      treatment: `我是处理意见，包含治疗方案和医嘱。缺少我，病历无法指导临床工作。请详细记录用药、手术、护理等处理措施。`,
    };

    let template = templates[fieldName.toLowerCase()] || `我是一名${fieldChineseName}记录者，我的缺失可能影响医疗质量和患者安全。请根据临床规范补全相关信息。`;

    // 根据临床场景调整自白
    if (context) {
      template = this.applyContextToTemplate(template, context);
    }

    return {
      confession: template,
      field: fieldName,
      suggestion: `建议根据临床规范补全【${fieldChineseName}】字段：${missingReason}`,
    };
  }

  /**
   * 根据临床场景调整自白模板
   */
  private applyContextToTemplate(template: string, context: ClinicalContext): string {
    const contextPrefixes: Record<ClinicalContext, string> = {
      急诊: `【急诊场景】时间紧迫，快速判断是关键。`,
      住院: `【住院场景】记录诊疗全程，保障医疗质量。`,
      门诊: `【门诊场景】关注初诊评估和随访安排。`,
      手术: `【手术场景】关注术前评估和术后管理。`,
      儿科: `【儿科场景】关注生长发育和家长沟通。`,
      老年科: `【老年科场景】关注多重用药和综合评估。`,
      通用: '',
    };

    const prefix = contextPrefixes[context];
    return prefix ? `${prefix} ${template}` : template;
  }
}

/**
 * OpenAI LLM 客户端
 */
export class OpenAILLMClient implements ILLMClient {
  private client: OpenAI | null;
  private model: string;
  private readonly maxRetries: number = config.maxRetries;
  private readonly retryDelay: number = config.retryDelay;

  constructor() {
    if (!config.apiKey) {
      console.warn('LLM_API_KEY 未配置，建议使用 Mock 模式');
      this.client = null;
    } else {
      this.client = new OpenAI({
        apiKey: config.apiKey,
        timeout: config.apiTimeout,
      });
    }
    this.model = config.modelName;
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async callWithRetry(apiCall: () => Promise<any>, attempt: number = 1): Promise<any> {
    try {
      return await apiCall();
    } catch (error) {
      if (attempt >= this.maxRetries) {
        throw new Error(`API 调用失败（已重试 ${attempt} 次）: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

      console.warn(`API 调用失败（第 ${attempt} 次），${this.retryDelay}ms 后重试...`);
      await this.sleep(this.retryDelay);
      return this.callWithRetry(apiCall, attempt + 1);
    }
  }

  async generateConfession(
    metadata: {
      fieldName: string;
      fieldChineseName: string;
      clinicalImportance: '高' | '中' | '低';
      missingReason: string;
      missingImpact: string;
      commonMissingReason: string;
    },
    context?: ClinicalContext
  ): Promise<LLMResponse> {
    if (!this.client) {
      console.warn('OpenAI 客户端未初始化，使用 Mock 模式');
      const mockClient = new MockLLMClient();
      return mockClient.generateConfession(metadata, context);
    }

    const prompt = generatePrompt(metadata, context);

    try {
      const response = await this.callWithRetry(async () => {
        return await this.client!.chat.completions.create({
          model: this.model,
          messages: [
            {
              role: 'system',
              content: `你是一个电子病历专家，帮助医生理解病历缺项的重要性。请以第一人称生成专业、客观、带有人文关怀的自白。`
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: config.temperature,
          max_tokens: 150,
        });
      });

      const content = response.choices[0]?.message?.content || '';
      return parseLLMResponse(content);

    } catch (error) {
      console.error(`LLM 调用失败: ${error instanceof Error ? error.message : 'Unknown error'}`);
      // 降级使用 Mock 模式
      const mockClient = new MockLLMClient();
      return mockClient.generateConfession(metadata, context);
    }
  }
}

/**
 * 工厂函数：创建 LLM 客户端
 */
export function createLLMClient(): ILLMClient {
  // 如果有 API key 且有效，使用 OpenAI 客户端
  if (config.apiKey && config.apiKey !== 'your_api_key_here') {
    return new OpenAILLMClient();
  }
  // 否则使用 Mock 模式
  return new MockLLMClient();
}
