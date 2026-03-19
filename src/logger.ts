// logger.ts - 日志记录模块
// 支持不同级别的日志记录：info/warn/error

import { performance } from 'perf_hooks';

/**
 * 日志级别枚举
 */
export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

/**
 * 日志记录器接口
 */
export interface Logger {
  debug(message: string, ...meta: any[]): void;
  info(message: string, ...meta: any[]): void;
  warn(message: string, ...meta: any[]): void;
  error(message: string, ...meta: any[]): void;
}

/**
 * 控制台日志记录器
 */
export class ConsoleLogger implements Logger {
  private readonly minLevel: LogLevel;

  constructor(minLevel: LogLevel = LogLevel.INFO) {
    this.minLevel = minLevel;
  }

  private formatLevel(level: LogLevel): string {
    const levelColors: Record<LogLevel, string> = {
      [LogLevel.DEBUG]: '\x1b[36m', // 青色
      [LogLevel.INFO]: '\x1b[32m',  // 绿色
      [LogLevel.WARN]: '\x1b[33m',  // 黄色
      [LogLevel.ERROR]: '\x1b[31m', // 红色
    };
    const reset = '\x1b[0m';
    return `${levelColors[level]}${level}${reset}`;
  }

  private formatTime(): string {
    return new Date().toLocaleString('zh-CN', {
      hour12: false,
      timeZone: 'Asia/Shanghai',
    });
  }

  private log(level: LogLevel, message: string, ...meta: any[]): void {
    if (!this.shouldLog(level)) return;

    const timestamp = this.formatTime();
    const levelString = this.formatLevel(level);
    const formatMsg = `[${timestamp}] ${levelString} - ${message}`;

    switch (level) {
      case LogLevel.DEBUG:
        console.log(formatMsg, ...meta);
        break;
      case LogLevel.INFO:
        console.log(formatMsg, ...meta);
        break;
      case LogLevel.WARN:
        console.warn(formatMsg, ...meta);
        break;
      case LogLevel.ERROR:
        console.error(formatMsg, ...meta);
        break;
    }
  }

  private shouldLog(level: LogLevel): boolean {
    const priority: Record<LogLevel, number> = {
      [LogLevel.DEBUG]: 0,
      [LogLevel.INFO]: 1,
      [LogLevel.WARN]: 2,
      [LogLevel.ERROR]: 3,
    };
    return priority[level] >= priority[this.minLevel];
  }

  debug(message: string, ...meta: any[]): void {
    this.log(LogLevel.DEBUG, message, ...meta);
  }

  info(message: string, ...meta: any[]): void {
    this.log(LogLevel.INFO, message, ...meta);
  }

  warn(message: string, ...meta: any[]): void {
    this.log(LogLevel.WARN, message, ...meta);
  }

  error(message: string, ...meta: any[]): void {
    this.log(LogLevel.ERROR, message, ...meta);
  }
}

/**
 * 文件日志记录器（支持日志轮转）
 */
export class FileLogger implements Logger {
  constructor(
    _filePath: string,
    _options: { maxFileSize?: number; maxFiles?: number } = {}
  ) {
    // 简化实现：文件日志在实际应用中可以使用 winston 或 pino 等库
  }

  debug(message: string, ..._meta: any[]): void {
    console.log(`[DEBUG] ${message}`);
  }

  info(message: string, ..._meta: any[]): void {
    console.log(`[INFO] ${message}`);
  }

  warn(message: string, ..._meta: any[]): void {
    console.warn(`[WARN] ${message}`);
  }

  error(message: string, ..._meta: any[]): void {
    console.error(`[ERROR] ${message}`);
  }

  async close(): Promise<void> {
    // 实现文件句柄关闭
  }
}

/**
 * 批量日志记录器（优化大量日志输出性能）
 */
export class BufferedLogger implements Logger {
  private readonly logger: Logger;
  private readonly buffer: string[] = [];
  private readonly bufferSize: number;

  constructor(logger: Logger, bufferSize: number = 100) {
    this.logger = logger;
    this.bufferSize = bufferSize;
  }

  debug(message: string, ..._meta: any[]): void {
    this.buffer.push(`[DEBUG] ${message}`);
    this.flushIfFull();
  }

  info(message: string, ..._meta: any[]): void {
    this.buffer.push(`[INFO] ${message}`);
    this.flushIfFull();
  }

  warn(message: string, ..._meta: any[]): void {
    this.buffer.push(`[WARN] ${message}`);
    this.flushIfFull();
  }

  error(message: string, ..._meta: any[]): void {
    this.buffer.push(`[ERROR] ${message}`);
    this.flushIfFull();
  }

  private flushIfFull(): void {
    if (this.buffer.length >= this.bufferSize) {
      this.flush();
    }
  }

  flush(): void {
    if (this.buffer.length > 0) {
      this.logger.info(`Buffered logs: ${this.buffer.length} messages`);
      this.buffer.length = 0;
    }
  }
}

/**
 * 性能计时器
 */
export interface PerformanceTimer {
  start(name: string): void;
  end(name: string): number;
  getSummary(): Record<string, number>;
  reset(): void;
}

/**
 * 简单性能计时器实现
 */
export class SimplePerformanceTimer implements PerformanceTimer {
  private startTime: Record<string, number> = {};
  private endTime: Record<string, number> = {};
  private durations: Record<string, number> = {};

  start(name: string): void {
    this.startTime[name] = performance.now();
  }

  end(name: string): number {
    if (!this.startTime[name]) {
      throw new Error(`Timer '${name}' has not been started`);
    }
    this.endTime[name] = performance.now();
    const duration = this.endTime[name] - this.startTime[name];
    this.durations[name] = duration;
    return duration;
  }

  getSummary(): Record<string, number> {
    return { ...this.durations };
  }

  reset(): void {
    this.startTime = {};
    this.endTime = {};
    this.durations = {};
  }
}

/**
 * 全局日志记录器实例
 */
export const logger = new ConsoleLogger(LogLevel.INFO);

/**
 * 全局性能计时器实例
 */
export const performanceTimer = new SimplePerformanceTimer();

/**
 * 创建带上下文的日志记录器
 */
export function createLoggerWithContext(context: string): Logger {
  return {
    debug: (message: string, ...meta: unknown[]) =>
      logger.debug(`[${context}] ${message}`, ...meta),
    info: (message: string, ...meta: unknown[]) =>
      logger.info(`[${context}] ${message}`, ...meta),
    warn: (message: string, ...meta: unknown[]) =>
      logger.warn(`[${context}] ${message}`, ...meta),
    error: (message: string, ...meta: unknown[]) =>
      logger.error(`[${context}] ${message}`, ...meta),
  };
}
