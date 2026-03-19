// errors.ts - 自定义错误处理类
// 定义项目特定的错误类型，便于错误识别和处理

/**
 * 基础错误类，所有自定义错误的基类
 */
export class AppError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly suggest?: string;

  constructor(code: string, message: string, details?: unknown, suggest?: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
    this.suggest = suggest;
  }
}

/**
 * 输入错误类
 * 当输入数据格式不正确或缺失必要字段时抛出
 */
export class InputError extends AppError {
  constructor(message: string, details?: unknown, suggest?: string) {
    super('INPUT_ERROR', message, details, suggest);
    this.name = 'InputError';
  }
}

/**
 * 文件错误类
 * 当文件操作失败时抛出（不存在、权限、格式错误等）
 */
export class FileError extends AppError {
  constructor(message: string, details?: unknown, suggest?: string) {
    super('FILE_ERROR', message, details, suggest);
    this.name = 'FileError';
  }
}

/**
 * LLM API 错误类
 * 当 LLM API 调用失败时抛出
 */
export class LlmApiError extends AppError {
  readonly statusCode?: number;

  constructor(
    message: string,
    details?: unknown,
    suggest?: string,
    statusCode?: number
  ) {
    super('LLM_API_ERROR', message, details, suggest);
    this.name = 'LlmApiError';
    this.statusCode = statusCode;
  }
}

/**
 * 配置错误类
 * 当配置缺失或无效时抛出
 */
export class ConfigError extends AppError {
  constructor(message: string, details?: unknown, suggest?: string) {
    super('CONFIG_ERROR', message, details, suggest);
    this.name = 'ConfigError';
  }
}

/**
 * 验证错误类
 * 当数据验证失败时抛出
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: unknown, suggest?: string) {
    super('VALIDATION_ERROR', message, details, suggest);
    this.name = 'ValidationError';
  }
}

/**
 * 超时错误类
 * 当操作超时时抛出
 */
export class TimeoutError extends AppError {
  constructor(operation: string, timeout: number, suggest?: string) {
    super(
      'TIMEOUT_ERROR',
      `${operation} 超时 (超时时间: ${timeout}ms)`,
      { operation, timeout },
      suggest
    );
    this.name = 'TimeoutError';
  }
}

/**
 * 批处理错误类
 * 当批量处理部分失败时抛出
 */
export class BatchProcessingError extends AppError {
  readonly successfulCount: number;
  readonly failedCount: number;
  readonly failedItems: Array<{ id: string; error: Error }> = [];

  constructor(
    message: string,
    successfulCount: number,
    failedCount: number,
    failedItems: Array<{ id: string; error: Error }>
  ) {
    super(
      'BATCH_PROCESSING_ERROR',
      message,
      {
        successfulCount,
        failedCount,
        failedItems: failedItems.map((item) => ({
          id: item.id,
          message: item.error.message,
        })),
      },
      '检查失败项的错误信息，修复后重试'
    );
    this.name = 'BatchProcessingError';
    this.successfulCount = successfulCount;
    this.failedCount = failedCount;
    this.failedItems = failedItems;
  }
}

/**
 * 解析错误类
 * 当文件解析失败时抛出
 */
export class ParseError extends AppError {
  constructor(message: string, details?: unknown, suggest?: string) {
    super('PARSE_ERROR', message, details, suggest);
    this.name = 'ParseError';
  }
}

/**
 * 错误处理工具类
 */
export class ErrorHandling {
  /**
   * 检查错误类型并返回类型提示
   */
  static getErrorType(error: Error): string {
    if (error instanceof AppError) {
      return error.code;
    }
    return 'UNKNOWN_ERROR';
  }

  /**
   * 检查是否是文件错误
   */
  static isErrorType(error: Error, type: string): boolean {
    return this.getErrorType(error) === type;
  }

  /**
   * 获取用户友好的错误消息
   */
  static getUserFriendlyMessage(error: Error): string {
    if (error instanceof AppError && error.suggest) {
      return `${error.message}\n提示: ${error.suggest}`;
    }

    const messageMap: Record<string, string> = {
      FILE_ERROR: '文件操作失败，请检查文件路径和权限',
      LLM_API_ERROR: 'AI API 调用失败，请检查网络连接和 API 配置',
      CONFIG_ERROR: '配置错误，请检查配置文件',
      VALIDATION_ERROR: '数据验证失败，请检查输入数据格式',
      TIMEOUT_ERROR: '操作超时，请稍后重试',
      BATCH_PROCESSING_ERROR: '批量处理部分失败，请查看详细错误信息',
      PARSE_ERROR: '文件解析失败，请检查文件格式',
    };

    const errorType = this.getErrorType(error);
    return messageMap[errorType] ?? error.message ?? '未知错误';
  }

  /**
   * 包装异步函数，自动处理错误
   */
  static async wrapAsync<T>(fn: () => Promise<T>, context: string): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(
        'OPERATION_ERROR',
        `${context} 失败: ${error instanceof Error ? error.message : '未知错误'}`
      );
    }
  }

  /**
   * 处理文件相关错误
   */
  static handleFileError(
    error: Error,
    filePath: string,
    operation: string = '读取'
  ): never {
    if (error instanceof InputError) {
      throw new FileError(
        `输入错误: ${error.message}`,
        { filePath, operation },
        '请检查输入文件格式是否正确'
      );
    }
    if (error.name === 'ENOENT') {
      throw new FileError(
        `文件不存在: ${filePath}`,
        { filePath, operation },
        '请检查文件路径是否正确'
      );
    }
    if (error.name === 'EACCES') {
      throw new FileError(
        `文件权限不足: ${filePath}`,
        { filePath, operation },
        '请检查文件权限设置'
      );
    }
    throw new FileError(
      `文件 ${operation} 失败: ${error instanceof Error ? error.message : '未知错误'}`,
      { filePath, operation },
      '请检查文件状态后重试'
    );
  }

  /**
   * 处理 LLM API 错误
   */
  static handleLlmApiError(error: Error, context: string = 'LLM API 调用'): LlmApiError {
    if (error instanceof LlmApiError) {
      return error;
    }

    // 检查是否是网络错误
    const isNetworkError = error.name === 'FetchError' || typeof navigator !== 'undefined' && !navigator.onLine;
    if (isNetworkError) {
      return new LlmApiError(
        `${context} 失败: 网络连接错误`,
        { context },
        '请检查网络连接和 API 配置',
        0
      );
    }

    return new LlmApiError(
      `${context} 失败: ${error instanceof Error ? error.message : '未知错误'}`,
      { context },
      '请检查 API 密钥和配额设置',
      0
    );
  }

  /**
   * 重试异步函数（带指数退避）
   */
  static async retry<T>(
    fn: () => Promise<T>,
    options: {
      maxRetries?: number;
      baseDelay?: number;
      maxDelay?: number;
      shouldRetry?: (error: Error) => boolean;
    } = {}
  ): Promise<T> {
    const {
      maxRetries = 3,
      baseDelay = 1000,
      maxDelay = 10000,
      shouldRetry = () => true,
    } = options;

    let lastError: Error | undefined;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (!shouldRetry(lastError)) {
          throw lastError;
        }

        if (attempt < maxRetries - 1) {
          const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw new AppError(
      'MAX_RETRIES_EXCEEDED',
      `操作失败，已达到最大重试次数 (${maxRetries})`,
      { attempts: maxRetries },
      '请稍后重试或联系管理员'
    );
  }
}

/**
 * 错误代码常量
 */
export const ErrorCode = {
  FILE_NOT_FOUND: 'FILE_ERROR.NOT_FOUND',
  FILE_PERMISSION_DENIED: 'FILE_ERROR.PERMISSION_DENIED',
  FILE_PARSE_ERROR: 'FILE_ERROR.PARSE_ERROR',
  LLM_API_TIMEOUT: 'LLM_API_ERROR.TIMEOUT',
  LLM_API_RATE_LIMIT: 'LLM_API_ERROR.RATE_LIMIT',
  LLM_API_AUTH_FAILURE: 'LLM_API_ERROR.AUTH_FAILURE',
  CONFIG_MISSING: 'CONFIG_ERROR.MISSING',
  CONFIG_INVALID: 'CONFIG_ERROR.INVALID',
  INPUT_INVALID: 'INPUT_ERROR.INVALID',
  VALIDATION_FAILED: 'VALIDATION_ERROR.FAILED',
  TIMEOUT: 'TIMEOUT_ERROR',
  BATCH_PARTIAL_FAILURE: 'BATCH_PROCESSING_ERROR.PARTIAL_FAILURE',
  PARSE_JSON_ERROR: 'PARSE_ERROR.JSON',
  PARSE_TEXT_ERROR: 'PARSE_ERROR.TEXT',
} as const;
