# Medical Record Missing Section Confession

![Buy Me a Coffee](buymeacoffee.png)

 Personify the missing sections of electronic medical records, allowing the absent content to "speak" and generate readable缺项 reports to help doctors quickly understand缺失 parts and their clinical importance.

[![NPM Version](https://img.shields.io/npm/v/npm.svg)](https://www.npmjs.com/package/medical-record-missing-section-confession)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4+-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)

## Features

- **Personified缺项 Report**: Missing medical record fields "confess", explaining their clinical importance
- **Multi-format Output**: Supports Markdown, HTML, and JSON formats
- **CLI Command-line Tool**: Easy to integrate into workflows
- **Field Importance Ranking**: High/Medium/Low priority marking
- **Completion Suggestions**: Provides hints for缺项 fields
- **Similar Case Reference**: Automatically recommends补全方案 from historical records
- **Clinical Scenario Recognition**: Automatically identifies outpatient, inpatient, emergency, etc., generating targeted confessions
- **Performance Benchmarking**: Built-in benchmarking tool to quantify performance metrics

## Performance Metrics

Benchmark results (using Mock LLM mode, 10 iterations average):

| Metric | Value |
|--------|-------|
| Average parsing time per file | ~0.6ms |
| Average LLM call time per file | ~0.8ms |
| Average total processing time per file | ~1.5ms |
| Minimum processing time per file | ~0.3ms |
| Maximum processing time per file | ~3.0ms |
| Batch processing throughput | ~1000+ files/second |

### Running Benchmarks

```bash
# Run default benchmark (10 iterations)
npx mrs-confess --benchmark

# Custom number of test iterations
npx mrs-confess --benchmark --count 20

# Use custom data directory
npx mrs-confess --benchmark -d ./custom-data

# Save test results to file
npx mrs-confess --benchmark --output results.json
```

## Technical Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CLI Interface                            │
└────────────────┬────────────────────────────────────────────┘
                 │
        ┌────────▼────────┐
        │   Parser Module │  (Parse medical record data)
        └────────┬────────┘
                 │
        ┌────────▼────────┐
        │   LLM Module    │  (Generate confession content)
        └────────┬────────┘
                 │
        ┌────────▼────────┐
        │  Reporter       │  (Generate report)
        └────────┬────────┘
                 │
        ┌────────▼────────┐
        │   Output        │  (MD/HTML/JSON)
        └─────────────────┘
```

## Tech Stack

| Component | Technology |
|-----------|------------|
| Core Language | TypeScript 5.4+ |
| Runtime Environment | Node.js 18+ |
| CLI Framework | Commander.js 12+ |
| LLM Integration | OpenAI SDK 6+ |
| Testing Framework | Jest 29+ |
| Documentation | Markdown |

### Project Architecture

**Module Structure**:

```
src/
├── config.ts      # Configuration management
├── parser.ts      # Medical record parsing module
├── llm.ts         # LLM client wrapper
├── prompt.ts      # Prompt template management
├── reporter.ts    # Report generation module
└── test-llm.ts    # LLM testing tool
```

**Data Structure**:

```
data/
├── field_definitions.json   # Field definitions
├── sample_patient.json      # Sample medical record
└── examples/                # Sample medical record dataset
```

## Installation & Deployment

### Prerequisites

- Node.js 18+ (Recommended 18 LTS or 20 LTS)
- npm or pnpm

### Installation Steps

```bash
cd medical-record-missing-section-confession
npm install
```

### Configure Environment Variables

Copy `.env.example` to `.env` and fill in your LLM API key (optional):

```bash
cp .env.example .env
```

Edit the `.env` file:

```
LLM_API_KEY=your_api_key_here
MODEL_NAME=gpt-4o-mini
TEMPERATURE=0.5
```

**Note**: If no API key is configured, the program will automatically fall back to Mock mode, using preset confession content.

## Usage

### Basic Usage

```bash
# View help
npx mrs-confess --help

# Process medical record file, generate Markdown report
npx mrs-confess --input data/sample.json --output report.md

# Generate HTML preview
npx mrs-confess --input data/sample.json --output report.html --format html

# Quick summary (only top 3缺项 fields)
npx mrs-confess --input data/sample.json --summary
```

### CLI Arguments

| Argument | Description | Example |
|----------|-------------|-------|
| `--input` | Input medical record file path | `--input data/patient.json` |
| `--output` | Output file path | `--output report.md` |
| `--format` | Output format (md/html/json) | `--format html` |
| `--summary` | Output summary only | `--summary` |
| `--validate` | Run rule validation | `--validate` |
| `--benchmark` | Run performance benchmark | `--benchmark` |
| `--count` | Benchmark iterations | `--count 20` |
| `--help` | Display help | `--help` |

## Input Format

### JSON Format Example

```json
{
  "patient_id": "P001",
  "patient_name": "Zhang San",
  "age": 45,
  "sex": "Male",
  "visit_type": "Outpatient",
  "chief_complaint": "Chest tightness and shortness of breath for 3 days",
  "present_illness": "The patient experienced chest tightness 3 days ago...",
  "physical_examination": "",
  "auxiliary_examination": null,
  "diagnosis": "Coronary heart disease?",
  "treatment": "Recommend hospitalization"
}
```

## Output Example

### Markdown Report

```
# Medical Record缺项 Confession

## Patient Summary
- Name: Zhang San
- Age: 45 years
- Gender: Male
- Visit Type: Outpatient
- Chief Complaint: Chest tightness and shortness of breath for 3 days

##缺项 Field List

### 1. Physical Examination (physical_examination)
**Importance**: High
**Impact of Missing**: Cannot assess patient's actual signs, affects diagnosis accuracy

> 📝 **"Confession"**:
> I am the physical examination record...without my data, doctors are like treating patients with their eyes closed...

### 2. Auxiliary Examination (auxiliary_examination)
**Importance**: High
**Impact of Missing**: Lacks objective examination data to support diagnosis

> 📝 **"Confession"**:
> I am the auxiliary examination record...my absence makes diagnosis lack objective basis...

##补全 Suggestions
1. Conduct detailed physical examination and record
2. Schedule necessary auxiliary examinations (ECG, echocardiography, etc.)
```

## Project Structure

```
medical-record-missing-section-confession/
├── src/              # Source code
│   ├── parser.ts     # Medical record parsing module
│   ├── llm.ts        # LLM integration module
│   └── reporter.ts   # Report generation module
├── bin/              # CLI entry point
│   └── cli.ts
├── data/             # Sample data
│   ├── field_definitions.json
│   └── sample_patient.json
├── templates/        # LLM Prompt templates
│   └── prompt_template.txt
├── test/             # Unit tests
│   ├── parser.test.ts
│   ├── llm.test.ts
│   └── reporter.test.ts
├── scripts/          # Auxiliary scripts
│   └── inject-missing.ts
├── examples/         # Sample medical record dataset
├── package.json
├── tsconfig.json
└── README.md
```

## Running Tests

```bash
npm test
```

## Development

```bash
# Development mode
npm run dev

# Build
npm run build

# Lint
npm run lint
```

## Contributing

Issues and Pull Requests are welcome!

## License

MIT License

---

## 支持作者

^[Note: The "Support Author" section is intentionally left in Chinese as per instructions. This section is auto-injected and maintained by the system.]

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
