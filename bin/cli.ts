#!/usr/bin/env node
/**
 * CLI - Command Line Interface for Medical Record Missing Section Confession
 * 命令行入口：mrs-confess
 */

import { program } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { performance } from 'perf_hooks';
import { createParser } from '../src/parser';
import { createReportGenerator } from '../src/reporter';
import { createLLMClient } from '../src/llm';
import { createValidator } from '../src/validator';
import { config, validateConfig, ConfigError } from '../src/config';
import { logger } from '../src/logger';
import { AppError, FileError, ParseError } from '../src/errors';

/**
 * 基准测试配置和结果
 */
interface BenchmarkResult {
  singleFile: {
    parseMs: number;
    llmMs: number;
    generateMs: number;
    totalMs: number;
  }[];
  batch: {
    filesProcessed: number;
    totalTimeMs: number;
    throughput: number;
  };
  summary: {
    avgParseMs: number;
    avgLlmMs: number;
    avgTotalMs: number;
    minTotalMs: number;
    maxTotalMs: number;
  };
}

/**
 * 运行性能基准测试
 * @param options - 基准测试选项
 */
async function runBenchmark(
  options: { count?: string | number; directory?: string; output?: string } = {}
): Promise<void> {
  const count = options.count ? parseInt(String(options.count), 10) : 10;
  // 使用相对于项目根目录的路径（支持从源代码和编译后的代码运行）
  // __dirname 在源码中是 bin/，在编译后是 dist/bin/，所以向上两级获取项目根目录
  const projectRoot = path.resolve(__dirname, '../..');
  const testDir = options.directory || path.join(projectRoot, 'data');
  const outputPath = options.output;

  console.log('\n' + '='.repeat(60));
  console.log('性能基准测试');
  console.log('='.repeat(60));
  console.log(`测试次数: ${count}`);
  console.log(`测试数据目录: ${testDir}`);

  // 获取测试文件
  let testFiles: string[] = [];
  if (fs.existsSync(testDir)) {
    if (fs.statSync(testDir).isDirectory()) {
      testFiles = fs.readdirSync(testDir).filter(f => f.endsWith('.json')).map(f => path.join(testDir, f));
    } else if (fs.statSync(testDir).isFile()) {
      testFiles = [testDir];
    }
  }

  if (testFiles.length === 0) {
    // 使用默认示例文件
    const samplePath = path.join(projectRoot, 'data', 'sample_patient.json');
    if (fs.existsSync(samplePath)) {
      testFiles = [samplePath];
      console.log(`使用默认示例文件: sample_patient.json`);
    } else {
      console.error('未找到测试文件');
      process.exit(1);
    }
  }

  const generator = createReportGenerator();

  // 单文件性能测试
  console.log('\n进行单文件性能测试...');
  const singleResults: BenchmarkResult['singleFile'] = [];

  for (let i = 0; i < count; i++) {
    const file = testFiles[i % testFiles.length];
    const content = fs.readFileSync(file, 'utf-8');
    const data = JSON.parse(content);

    const { performance } = await generator.generateWithPerformance(data);
    singleResults.push(performance);

    if ((i + 1) % Math.ceil(count / 5) === 0 || i === count - 1) {
      console.log(`  进度: ${i + 1}/${count}`);
    }
  }

  // 计算单文件统计
  const parseTimes = singleResults.map(r => r.parseMs);
  const llmTimes = singleResults.map(r => r.llmMs);
  const totalTimes = singleResults.map(r => r.totalMs);

  const avgParse = parseTimes.reduce((a, b) => a + b, 0) / parseTimes.length;
  const avgLlm = llmTimes.reduce((a, b) => a + b, 0) / llmTimes.length;
  const avgTotal = totalTimes.reduce((a, b) => a + b, 0) / totalTimes.length;
  const minTotal = Math.min(...totalTimes);
  const maxTotal = Math.max(...totalTimes);

  // 批量处理测试（使用 5 个文件）
  console.log('\n进行批量处理性能测试...');
  const batchFiles = testFiles.slice(0, 5);
  const batchStartTime = performance.now();

  for (const file of batchFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    const data = JSON.parse(content);
    await generator.generateFromJson(data);
  }

  const batchTotalMs = performance.now() - batchStartTime;
  const batchThroughput = (batchFiles.length / batchTotalMs) * 1000; // files per second

  // 构建结果
  const result: BenchmarkResult = {
    singleFile: singleResults,
    batch: {
      filesProcessed: batchFiles.length,
      totalTimeMs: batchTotalMs,
      throughput: batchThroughput,
    },
    summary: {
      avgParseMs: parseFloat(avgParse.toFixed(2)),
      avgLlmMs: parseFloat(avgLlm.toFixed(2)),
      avgTotalMs: parseFloat(avgTotal.toFixed(2)),
      minTotalMs: parseFloat(minTotal.toFixed(2)),
      maxTotalMs: parseFloat(maxTotal.toFixed(2)),
    },
  };

  // 输出结果
  console.log('\n' + '='.repeat(60));
  console.log('基准测试结果');
  console.log('='.repeat(60));

  console.log('\n单文件处理性能:');
  console.log(`  平均解析时间: ${result.summary.avgParseMs.toFixed(2)}ms`);
  console.log(`  平均LLM调用时间: ${result.summary.avgLlmMs.toFixed(2)}ms`);
  console.log(`  平均总时间: ${result.summary.avgTotalMs.toFixed(2)}ms`);
  console.log(`  最短时间: ${result.summary.minTotalMs.toFixed(2)}ms`);
  console.log(`  最长时间: ${result.summary.maxTotalMs.toFixed(2)}ms`);

  console.log('\n批量处理性能:');
  console.log(`  处理文件数: ${result.batch.filesProcessed}`);
  console.log(`  总耗时: ${result.batch.totalTimeMs.toFixed(2)}ms`);
  console.log(`  吞吐量: ${result.batch.throughput.toFixed(2)} 文件/秒`);

  // 可选：保存结果到文件
  if (outputPath) {
    const outputPathWithExt = outputPath.endsWith('.json') ? outputPath : `${outputPath}.json`;
    fs.writeFileSync(outputPathWithExt, JSON.stringify(result, null, 2));
    console.log(`\n结果已保存到: ${outputPathWithExt}`);
  }

  console.log('\n' + '='.repeat(60));
  console.log('基准测试完成');
  console.log('='.repeat(60));
}

// 设置日志级别
const debugMode = process.argv.includes('--debug');
if (debugMode) {
  logger.info('启用调试模式');
}

// 错误处理函数
function handleAppError(error: AppError): never {
  console.error(`\n❌ ${error.name}`);
  console.error(`错误代码: ${error.code}`);
  console.error(`错误信息: ${error.message}`);

  if (error.details) {
    console.error(`详情: ${JSON.stringify(error.details, null, 2)}`);
  }

  if (error.suggest) {
    console.error(`\n💡 建议: ${error.suggest}`);
  }

  process.exit(1);
}

function handleError(error: unknown): never {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }

  if (error instanceof AppError) {
    handleAppError(error);
  }

  if (error instanceof Error) {
    console.error(`\n❌ 未知错误: ${error.message}`);
    if (debugMode) {
      console.error(`堆栈: ${error.stack}`);
    }
    process.exit(1);
  }

  console.error(`\n❌ 未知错误: ${String(error)}`);
  process.exit(1);
}

// 设置版本号
program.version('1.0.0', '-v, --version');

// 全局选项
program
  .option('--config <path>', '指定配置文件路径')
  .option('--field-def <path>', '指定字段定义文件路径')
  .option('--template <path>', '指定 Prompt 模板路径')
  .option('--debug', '启用调试模式（显示详细错误信息）')
  .option('--benchmark', '启用性能基准测试模式');

// 默认命令：显示帮助
program.on('command:*', () => {
  console.error('\n错误: 无效的命令');
  program.help();
});

// 如果启用了全局 benchmark 模式，执行基准测试
program.on('option:benchmark', () => {
  if (process.argv.length <= 3) {
    // 没有子命令，执行默认基准测试
    runBenchmark();
    process.exit(0);
  }
});

// 基准测试命令
program
  .command('benchmark')
  .description('运行性能基准测试')
  .option('-n, --count <number>', '测试次数 (默认: 10)', '10')
  .option('-d, --directory <path>', '测试数据目录')
  .option('-o, --output <path>', '输出结果文件路径')
  .action(async (options) => {
    await runBenchmark(options);
    process.exit(0);
  });

// 命令 1: 分析病历
program
  .command('analyze')
  .description('分析病历文件，识别缺项并生成报告')
  .requiredOption('-i, --input <path>', '输入病历文件路径 (支持 .json 或 .txt)')
  .option('-o, --output <path>', '输出报告路径 (可选)')
  .option('-f, --format <format>', '输出格式: md|html|json (默认: md)', 'md')
  .option('--summary', '仅输出摘要信息')
  .option('--validate', '运行规则验证并显示验证报告')
  .action(async (options) => {
    try {
      // 验证配置
      try {
        validateConfig();
      } catch (error) {
        if (error instanceof ConfigError) {
          console.error(error.message);
          process.exit(1);
        }
      }

      // 验证输入文件
      if (!fs.existsSync(options.input)) {
        throw new FileError(
          `输入文件不存在: ${options.input}`,
          { filePath: options.input },
          '请检查文件路径是否正确'
        );
      }

      logger.info(`正在处理文件: ${options.input}`);

      // 读取输入文件
      const inputContent = fs.readFileSync(options.input, 'utf-8');
      const inputExt = path.extname(options.input).toLowerCase();

      let rawData: any;

      if (inputExt === '.json') {
        try {
          rawData = JSON.parse(inputContent);
        } catch (error) {
          throw new ParseError(
            `JSON 解析失败: ${error instanceof Error ? error.message : '未知错误'}`,
            { filePath: options.input },
            '请检查 JSON 文件格式是否正确'
          );
        }
      } else if (inputExt === '.txt') {
        // 文本格式 - 使用解析器的文本解析功能
        const parser = createParser();
        const { parsed } = parser.parseFromText(inputContent);
        rawData = {
          medicalRecord: parsed,
          meta: { source: 'text' }
        };
      } else {
        throw new ParseError(
          `不支持的文件格式: ${inputExt}`,
          { filePath: options.input },
          '支持的格式: .json, .txt'
        );
      }

      // 创建报告生成器
      const fieldDefPath = options.fieldDef || path.join(__dirname, '..', 'data', 'field_definitions.json');
      const generator = createReportGenerator(fieldDefPath);

      // 使用性能计时器
      const { report, performance } = await generator.generateWithPerformance(rawData);

      // 如果启用了规则验证
      if (options.validate) {
        console.log('\n正在运行规则验证...');
        const validator = createValidator();
        const validationReport = validator.validate(rawData);

        // 输出规则验证报告
        console.log('\n' + '='.repeat(50));
        console.log('规则验证报告');
        console.log('='.repeat(50));
        console.log(validator.generateMarkdown(validationReport));

        // 如果有严重违反种子，提示用户
        if (validationReport.summary.criticalCount > 0) {
          console.log('\n⚠️  检测到关键问题，请尽快补全！');
        }
      }

      // 输出摘要或完整报告
      if (options.summary) {
        console.log('\n' + generator.generateConciseSummary(report));
      } else {
        // 根据格式输出
        let reportContent: string;
        switch (options.format.toLowerCase()) {
          case 'md':
            reportContent = generator.generateMarkdown(report);
            break;
          case 'html':
            reportContent = generator.generateHtml(report);
            break;
          case 'json':
            reportContent = JSON.stringify(generator.generateJson(report), null, 2);
            break;
          default:
            reportContent = generator.generateMarkdown(report);
        }

        if (options.output) {
          generator.saveReport(report, options.output, options.format as any);
        } else {
          console.log('\n' + reportContent);
        }
      }

      // 输出性能信息
      console.log(`\n✅ 性能统计: 解析 ${performance.parseMs.toFixed(2)}ms, LLM ${performance.llmMs.toFixed(2)}ms, 总计 ${performance.totalMs.toFixed(2)}ms`);

      // 输出统计信息
      console.log('\n=== 分析完成 ===');
      console.log(`总缺项数: ${report.summary.totalMissing}`);
      console.log(`高优先级: ${report.summary.highPriorityCount}`);
      console.log(`中优先级: ${report.summary.mediumPriorityCount}`);
      console.log(`低优先级: ${report.summary.lowPriorityCount}`);

    } catch (error) {
      console.error(`\n错误: ${error instanceof Error ? error.message : '未知错误'}`);
      process.exit(1);
    }
  });

// 命令 2: 解析单个文件
program
  .command('parse')
  .description('解析病历文件，仅显示缺项列表')
  .requiredOption('-i, --input <path>', '输入病历文件路径')
  .action(async (options) => {
    try {
      if (!fs.existsSync(options.input)) {
        throw new FileError(
          `输入文件不存在: ${options.input}`,
          { filePath: options.input },
          '请检查文件路径是否正确'
        );
      }

      const inputContent = fs.readFileSync(options.input, 'utf-8');
      const inputExt = path.extname(options.input).toLowerCase();

      let rawData: any;

      if (inputExt === '.json') {
        try {
          rawData = JSON.parse(inputContent);
        } catch (error) {
          throw new ParseError(
            `JSON 解析失败: ${error instanceof Error ? error.message : '未知错误'}`,
            { filePath: options.input },
            '请检查 JSON 文件格式'
          );
        }
      } else {
        throw new ParseError(
          `不支持的文件格式: ${inputExt}`,
          { filePath: options.input },
          '支持的格式: .json'
        );
      }

      const fieldDefPath = options.fieldDef || path.join(__dirname, '..', 'data', 'field_definitions.json');
      const parser = createParser(fieldDefPath);
      const result = parser.parseWithPerformance(rawData);

      console.log('\n=== 病历缺项解析结果 ===\n');
      console.log(`患者ID: ${result.parsed.patientId || 'N/A'}`);
      console.log(`就诊类型: ${result.parsed.visitType || 'N/A'}`);
      console.log(`缺项统计: 共 ${result.missingReport.totalMissingCount} 个缺项`);
      console.log(`解析耗时: ${result.performance.totalMs.toFixed(2)}ms\n`);
      console.log('缺项详情:\n');

      result.missingReport.missingFields.forEach((field, index) => {
        console.log(`${index + 1}. [${field.requiredLevel.toUpperCase()}] ${field.fieldName}`);
        console.log(`   需求: ${field.missingReason}`);
        console.log(`   建议: ${field.suggestion}`);
        if (field.missingSubFields) {
          console.log(`   具体缺项: ${field.missingSubFields.join(', ')}`);
        }
        console.log('');
      });

    } catch (error) {
      handleError(error);
    }
  });

// 命令 3: 生成缺项自白
program
  .command('confess')
  .description('为指定字段生成自白内容')
  .requiredOption('-f, --field <name>', '字段名称 (如: chief_complaint)')
  .option('-n, --name <chinese-name>', '字段中文名称')
  .action(async (options) => {
    try {
      const llmClient = createLLMClient();
      const fieldDefPath = options.fieldDef || path.join(__dirname, '..', 'data', 'field_definitions.json');

      // 尝试从字段定义中获取中文名
      let chineseName = options.name;
      if (!chineseName && fs.existsSync(fieldDefPath)) {
        const defData = JSON.parse(fs.readFileSync(fieldDefPath, 'utf-8'));
        const fieldDef = defData.fields.find((f: any) => f.id === options.field);
        if (fieldDef) {
          chineseName = fieldDef.name;
        }
      }

      const metadata = {
        fieldName: options.field as string,
        fieldChineseName: (chineseName || options.field) as string,
        clinicalImportance: ('高' as const),
        missingReason: '未记录',
        missingImpact: '影响诊疗质量',
        commonMissingReason: '记录不完整',
      };

      const response = await llmClient.generateConfession(metadata);

      console.log('\n=== 缺项自白 ===\n');
      console.log(response.confession);
      if (response.suggestion) {
        console.log(`\n建议: ${response.suggestion}`);
      }

    } catch (error) {
      handleError(error);
    }
  });

// 命令 4: 批量处理
program
  .command('batch')
  .description('批量处理多个病历文件')
  .requiredOption('-d, --directory <path>', '病历文件目录')
  .option('-o, --output-dir <path>', '输出目录 (默认: ./output)')
  .option('-f, --format <format>', '输出格式: md|html|json (默认: md)', 'md')
  .option('--summary', '仅输出摘要信息')
  .option('--concurrency <number>', '并发数 (默认: 5)', '5')
  .action(async (options) => {
    try {
      // 验证配置
      try {
        validateConfig();
      } catch (error) {
        if (error instanceof ConfigError) {
          console.error(error.message);
          process.exit(1);
        }
      }

      const dirPath = options.directory;
      if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
        throw new FileError(
          `目录不存在: ${dirPath}`,
          { dirPath },
          '请检查目录路径是否正确'
        );
      }

      const outputDir = options.outputDir || './output';
      fs.mkdirSync(outputDir, { recursive: true });

      // 获取所有 JSON 和 TXT 文件
      const files = fs.readdirSync(dirPath).filter((file) => {
        const ext = path.extname(file).toLowerCase();
        return ext === '.json' || ext === '.txt';
      });

      if (files.length === 0) {
        console.log('未找到任何病历文件 (.json 或 .txt)');
        process.exit(0);
      }

      console.log(`\n找到 ${files.length} 个病历文件\n`);
      console.log('='.repeat(50));

      const fieldDefPath = options.fieldDef || path.join(__dirname, '..', 'data', 'field_definitions.json');
      const generator = createReportGenerator(fieldDefPath);

      let processed = 0;
      let hasErrors = 0;

      for (const file of files) {
        console.log(`\n[${processed + 1}/${files.length}] 处理: ${file}`);
        const filePath = path.join(dirPath, file);

        try {
          const inputContent = fs.readFileSync(filePath, 'utf-8');
          const inputExt = path.extname(file).toLowerCase();

          let rawData: any;
          if (inputExt === '.json') {
            rawData = JSON.parse(inputContent);
          } else {
            const parser = createParser();
            const { parsed } = parser.parseFromText(inputContent);
            rawData = { medicalRecord: parsed };
          }

          const { report, performance } = await generator.generateWithPerformance(rawData);

          // 构建输出文件名
          const baseName = path.basename(file, path.extname(file));
          const outputName = `${baseName}_report.${options.format}`;
          const outputPath = path.join(outputDir, outputName);

          if (options.summary) {
            const summary = generator.generateConciseSummary(report);
            console.log(summary);
            fs.writeFileSync(path.join(outputDir, `${baseName}_summary.txt`), summary);
          } else {
            // 保存报告
            let reportContent: string;
            switch (options.format.toLowerCase()) {
              case 'md':
                reportContent = generator.generateMarkdown(report);
                break;
              case 'html':
                reportContent = generator.generateHtml(report);
                break;
              case 'json':
                reportContent = JSON.stringify(generator.generateJson(report), null, 2);
                break;
              default:
                reportContent = generator.generateMarkdown(report);
            }

            fs.writeFileSync(outputPath, reportContent);
            console.log(`  已保存: ${outputPath}`);
            console.log(`  性能: ${performance.totalMs.toFixed(2)}ms`);
          }

          processed++;

        } catch (error) {
          if (error instanceof AppError) {
            console.error(`  错误 [${error.code}]: ${error.message}`);
          } else {
            console.error(`  错误: ${error instanceof Error ? error.message : '未知错误'}`);
          }
          hasErrors++;
        }

        console.log('-'.repeat(50));
      }

      console.log(`\n=== 批量处理完成 ===`);
      console.log(`成功: ${processed} 个文件`);
      if (hasErrors > 0) {
        console.log(`失败: ${hasErrors} 个文件`);
      }

    } catch (error) {
      handleError(error);
    }
  });

// 命令 5: 检查配置
program
  .command('config')
  .description('显示当前配置信息')
  .action(() => {
    validateConfig();

    console.log('\n=== 病历空缺自白书配置 ===\n');
    console.log(`模型: ${config.modelName}`);
    console.log(`温度: ${config.temperature}`);
    console.log(`超时: ${config.apiTimeout}ms`);
    console.log(`重试次数: ${config.maxRetries}`);
    console.log(`重试延迟: ${config.retryDelay}ms`);
    console.log(`API Key: ${config.apiKey ? '已配置' : '未配置 (将使用 Mock 模式)'}`);
  });

// 命令 6: 显示示例
program
  .command('example')
  .description('显示示例病历数据')
  .action(() => {
    const examplePath = path.join(__dirname, '..', 'data', 'sample_patient.json');
    if (fs.existsSync(examplePath)) {
      const data = JSON.parse(fs.readFileSync(examplePath, 'utf-8'));
      console.log('\n=== 示例病历数据 ===\n');
      console.log(JSON.stringify(data, null, 2));
    } else {
      console.log('示例文件不存在');
    }
  });

// 默认命令：显示帮助
program.on('command:*', () => {
  console.error('\n错误: 无效的命令');
  program.help();
});

// 解析命令行参数
program.parse(process.argv);

// 如果没有参数，显示帮助
if (!process.argv.slice(2).length) {
  program.help();
}
