// config.ts - 配置管理
// 为病历空缺自白书项目提供配置加载和验证功能

import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

// 查找 .env 文件路径
function findEnvFile(): string | null {
  const possiblePaths = [
    path.join(__dirname, '../../.env'),
    path.join(__dirname, '../.env'),
    path.join(__dirname, '.env'),
  ];

  for (const envPath of possiblePaths) {
    if (fs.existsSync(envPath)) {
      return envPath;
    }
  }

  return null;
}

// 加载 .env 文件（如果存在）
const envPath = findEnvFile();
if (envPath) {
  dotenv.config({ path: envPath });
}

/**
 * 应用配置接口
 */
export interface AppConfig {
  /** LLM API 密钥 */
  apiKey: string;
  /** 模型名称 */
  modelName: string;
  /** 温度参数 (0.0 - 1.0) */
  temperature: number;
  /** API 超时时间 (毫秒) */
  apiTimeout: number;
  /** 最大重试次数 */
  maxRetries: number;
  /** 重试延迟 (毫秒) */
  retryDelay: number;
  /** API 基础 URL (可选) */
  baseUrl?: string;
}

/**
 * 配置验证错误类
 */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/**
 * 从环境变量读取配置，提供默认值
 */
const config: AppConfig = {
  apiKey: process.env.LLM_API_KEY || '',
  modelName: process.env.MODEL_NAME || 'gpt-4o-mini',
  temperature: (() => {
    const val = parseFloat(process.env.TEMPERATURE || '0.5');
    return val >= 0 && val <= 1 ? val : 0.5;
  })(),
  apiTimeout: (() => {
    const val = parseInt(process.env.API_TIMEOUT || '30000', 10);
    return val >= 1000 && val <= 300000 ? val : 30000;
  })(),
  maxRetries: (() => {
    const val = parseInt(process.env.MAX_RETRIES || '3', 10);
    return val >= 0 && val <= 10 ? val : 3;
  })(),
  retryDelay: (() => {
    const val = parseInt(process.env.RETRY_DELAY || '1000', 10);
    return val >= 100 && val <= 10000 ? val : 1000;
  })(),
  baseUrl: process.env.BASE_URL,
};

/**
 * 验证必要配置
 * 只检查可能导致功能异常的错误配置，API key 缺失仅警告（允许 mock 模式）
 */
function validateConfig(): void {
  const errors: string[] = [];

  if (config.temperature < 0 || config.temperature > 1) {
    errors.push(`TEMPERATURE 值无效: 当前 ${config.temperature}，有效范围 0.0-1.0`);
  }

  if (config.apiTimeout < 1000 || config.apiTimeout > 300000) {
    errors.push(`API_TIMEOUT 值无效: 当前 ${config.apiTimeout}ms，有效范围 1000-300000ms`);
  }

  if (config.maxRetries < 0 || config.maxRetries > 10) {
    errors.push(`MAX_RETRIES 值无效: 当前 ${config.maxRetries}，有效范围 0-10`);
  }

  if (config.retryDelay < 100 || config.retryDelay > 10000) {
    errors.push(`RETRY_DELAY 值无效: 当前 ${config.retryDelay}ms，有效范围 100-10000ms`);
  }

  if (errors.length > 0) {
    throw new ConfigError(
      '病历空缺自白书 - 配置错误:\n' + errors.join('\n') + '\n\n请检查 .env 文件'
    );
  }

  if (!config.apiKey) {
    console.warn('LLM_API_KEY 未设置，将使用 mock 模式');
  }
}

/**
 * 获取配置值（安全访问）
 */
function getConfigValue<T extends keyof AppConfig>(
  key: T,
  defaultValue?: AppConfig[T]
): AppConfig[T] {
  return config[key] ?? defaultValue!;
}

/**
 * 检查配置是否有效（不抛出异常）
 */
function checkConfig(): boolean {
  try {
    validateConfig();
    return true;
  } catch {
    return false;
  }
}

// 导出
export {
  config,
  validateConfig,
  getConfigValue,
  checkConfig,
};
