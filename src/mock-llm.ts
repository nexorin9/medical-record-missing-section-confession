/**
 * Mock LLM 服务，用于测试 prompt 模板
 * 模拟真实的 LLM 响应，无需真实 API key
 */

interface LLMRequest {
  prompt: string;
  temperature?: number;
  model?: string;
}

interface LLMResponse {
  id: string;
  content: string;
  model: string;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

class MockLLM {
  private modelName: string;

  constructor(modelName: string = "gpt-4o-mini-mock") {
    this.modelName = modelName;
  }

  /**
   * 模拟 LLM 调用，根据 prompt 内容生成"自白"风格的响应
   */
  async generate(request: LLMRequest): Promise<LLMResponse> {
    const prompt = request.prompt;

    // 根据 prompt 中的字段信息生成对应的"自白"
    const responseContent = this.generateMockResponse(prompt);

    return {
      id: `mock-${Date.now()}`,
      content: responseContent,
      model: this.modelName,
      usage: {
        prompt_tokens: prompt.length / 4,
        completion_tokens: responseContent.length / 4,
        total_tokens: (prompt.length + responseContent.length) / 4,
      },
    };
  }

  /**
   * 根据 prompt 内容生成模拟的"自白"响应
   */
  private generateMockResponse(prompt: string): string {
    // 提取字段名（简单解析）
    const fieldMatches = prompt.match(/字段名：(\S+)/);
    const fieldChineseMatches = prompt.match(/字段中文名：(\S+)/);
    const importanceMatches = prompt.match(/临床重要性：([^。]+。)/);
    const impactMatches = prompt.match(/缺失影响：([^。]+。)/);

    const fieldName = fieldMatches ? fieldMatches[1] : "医疗记录";
    const fieldChinese = fieldChineseMatches ? fieldChineseMatches[1] : "医疗信息";
    const importance = importanceMatches ? importanceMatches[1] : "重要临床信息";
    const impact = impactMatches ? impactMatches[1] : "可能影响诊疗质量";

    // 根据不同字段生成特定的"自白"
    const customResponses: Record<string, string> = {
      allergy_history: `我是过敏史记录者，准确记录患者过敏史是用药安全的生命线。青霉素过敏若未标注，可能导致致命性过敏反应。请在开方前仔细核对药品说明书，保护患者生命安全。`,
      present_illness: `我是现病史记录者，详细描述疾病演变过程是医生诊断的核心依据。治疗反应的缺失可能影响心绞痛等疾病的准确诊断。请补充记录患者对硝酸甘油等药物的具体反应。`,
      family_history: `我是家族史记录者，准确记录家族疾病史对遗传风险评估至关重要。母亲糖尿病的具体类型和控制情况直接影响患者的遗传风险评估，请详细询问并补充记录。`,
      physical_examination: `我是体格检查记录者，系统全面的体征记录是疾病定位的关键。阳性体征的遗漏可能导致诊断偏差，请在查体时特别注意关键体征的记录。`,
      consent_forms: `我是知情同意书记录者，完整的法律文书是医疗行为的合法保障。冠脉造影同意书未签署存在法律风险，请在操作前务必完成签署流程。`,
      medication_history: `我是用药史记录者，全面的用药记录是预防药物相互作用的关键。 current 用药若未完整记录，可能引发严重药物相互作用，请仔细询问患者所有用药情况。`,
      personal_history: `我是个人史记录者，患者的生活习惯、职业暴露等信息对生活方式疾病的病因分析至关重要。缺少这些信息影响健康教育的针对性，请在问诊时关注患者的生活细节。`,
      course_of_illness: `我是病程记录者，动态记录疾病演变过程指导着治疗方案的调整。缺失病程记录无法追踪病情变化，请及时更新患者的病情发展情况。`,
      nursing_record: `我是护理记录者，护理评估和干预记录反映患者的整体状况。缺失护理信息影响整体护理质量评估，请确保护理记录的完整性和及时性。`,
      diagnosis: `我是诊断记录者，明确的诊断是治疗和管理的起点。诊断不明确或遗漏直接影响后续诊疗决策，请根据现有证据及时作出明确诊断。`,
      treatment_plan: `我是治疗计划记录者，具体的治疗方案直接影响患者的预后。治疗计划不具体可能导致治疗延误，请详细记录各项治疗措施。`,
    };

    // 返回对应的"自白"或通用版本
    const responseText = customResponses[fieldName] || `我是${fieldChinese}记录者，${importance}。${impact}。作为病历中${fieldName}部分，我为医生提供${fieldChinese}参考，为患者提供${fieldChinese}保障。请在诊疗过程中关注${fieldChinese}的完整性，修补我的缺失，让医疗服务更安全、更有效。`;
    return responseText;
  }

  /**
   * 测试多个 prompt 的响应
   */
  async testPrompts(prompts: string[]): Promise<{ prompt: string; response: string }[]> {
    const results = [];
    for (const prompt of prompts) {
      const response = await this.generate({ prompt });
      results.push({ prompt, response: response.content });
    }
    return results;
  }
}

// 导出用于测试
export type { MockLLM, LLMRequest, LLMResponse };

// Simple test
if (require.main === module) {
  (async () => {
    const llm = new MockLLM();

    const testPrompts = [
      `字段名：allergy_history
字段中文名：过敏史
临床重要性：过敏史直接关系到患者用药安全，是医疗安全的红线
缺失影响：未记录其他过敏原，存在严重用药风险`,
      `字段名：present_illness
字段中文名：现病史
临床重要性：现病史是疾病诊断的核心依据，直接影响诊断和治疗方案制定
缺失影响：未记录治疗反应，影响疾病演变判断`,
      `字段名：family_history
字段中文名：家族史
临床重要性：家族史对遗传性疾病、慢性病、肿瘤等疾病的诊断和风险评估至关重要
缺失影响：未记录母亲糖尿病具体类型，影响遗传风险评估`,
    ];

    const results = await llm.testPrompts(testPrompts);
    console.log("Mock LLM Test Results:");
    console.log("======================");
    for (const { prompt, response } of results) {
      console.log("\nPrompt:", prompt);
      console.log("Response:", response);
      console.log("Length:", response.length, "chars");
    }
  })();
}
