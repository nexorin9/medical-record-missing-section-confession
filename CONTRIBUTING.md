# 贡献指南

感谢您对病历空缺自白书项目的关注和支持！本项目是开源的，欢迎任何形式的贡献。

## 我们欢迎的贡献类型

- **Bug 修复**：发现并修复问题
- **功能增强**：添加新功能或改进现有功能
- **文档改进**：改进用户指南、API 文档
- **代码优化**：性能优化、代码重构、类型声明
- **测试增加**：增加单元测试、集成测试
- **示例病历**：贡献更多示例病历数据

## 快速开始

### 1. Fork 项目

点击项目页面右上角的 "Fork" 按钮，将项目复制到您的 GitHub 账号下。

### 2. 克隆项目

```bash
git clone https://github.com/your-username/medical-record-missing-section-confession.git
cd medical-record-missing-section-confession
```

### 3. 安装依赖

```bash
npm install
```

### 4. 创建分支

```bash
git checkout -b feature/your-feature-name
# 或
git checkout -b fix/your-bug-fix-name
```

### 5. 进行修改

在您的分支上进行修改。

### 6. 运行测试

```bash
# 运行所有测试
npm test

# 运行单个测试文件
npm run test src/parser.test.ts

# 运行 lint 检查
npm run lint
```

### 7. 提交更改

```bash
git add .
git commit -m "描述您的更改"
```

### 8. 推送到 GitHub

```bash
git push origin feature/your-feature-name
```

### 9. 创建 Pull Request

在 GitHub 上创建 Pull Request，描述您的更改内容和原因。

---

## 开发规范

### 代码风格

- 使用 TypeScript 5.4+，启用严格模式
- 遵循 [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html)
- 函数和变量使用描述性的英文命名
- 添加必要的注释，特别是复杂的逻辑

### git 提交规范

我们使用 [Conventional Commits](https://www.conventionalcommits.org/) 规范：

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

**Type**：
- `feat`: 新功能
- `fix`: Bug 修复
- `docs`: 文档更改
- `style`: 代码格式更改（不影响代码含义）
- `refactor`: 代码重构
- `test`: 测试相关
- `chore`: 构建过程或辅助工具的变动

**示例**：
```
feat(parser): 添加病历文本解析功能
fix(llm): 修复 Mock 模式下的字段映射
docs(readme): 更新安装说明
```

### TypeScript 规范

```typescript
// 推荐：使用接口定义对象结构
interface PatientInfo {
  id: string;
  name: string;
  age: number;
  sex: '男' | '女';
}

// 不推荐：使用 any 类型
function processData(data: any) { ... }

// 推荐：使用泛型
function parse<T>(data: string): T { ... }

// 推荐：使用 type alias 简化复杂类型
type MissingFieldReason = '未问诊' | '未检查' | '未记录';

// 推荐：为公共 API 添加 JSDoc 注释
/**
 * 解析病历数据
 * @param data 病历数据对象
 * @returns 解析后的病历对象
 */
function parseMedicalRecord(data: object): MedicalRecord {
  // ...
}
```

### 测试规范

```typescript
// 推荐：使用 describe 和 it 组织测试
import { describe, it, expect } from '@jest/globals';
import { MedicalRecordParser } from '../src/parser';

describe('MedicalRecordParser', () => {
  describe('parseFromJSON', () => {
    it('应该正确解析完整的病历数据', () => {
      // ...
    });

    it('应该识别缺失的高优先级字段', () => {
      // ...
    });
  });

  describe('identifyMissingFields', () => {
    it('应该返回缺失字段的元数据', () => {
      // ...
    });
  });
});
```

**测试覆盖率**：
- 新增的代码应该有相应的测试
- 目标覆盖率：80%+

---

## 任务清单

### 新功能开发

1. [ ] 在 GitHub Issues 中讨论新功能
2. [ ] 创建 feature branch
3. [ ] 实现功能
4. [ ] 添加测试
5. [ ] 更新文档
6. [ ] 运行所有测试通过
7. [ ] 创建 Pull Request

### Bug 修复

1. [ ] 确认问题可以在最新版本复现
2. [ ] 创建 fix branch
3. [ ] 定位问题原因
4. [ ] 实现修复
5. [ ] 添加测试用例
6. [ ] 运行所有测试通过
7. [ ] 创建 Pull Request

---

## 讨论渠道

- **GitHub Issues**：报告 bug、提出功能建议
- **GitHub Discussions**：交流使用经验、提问

---

## 代码审查

所有提交都需要通过代码审查。审查重点：

- 代码质量和可读性
- 测试覆盖
- 性能影响
- 安全性考虑
- 文档完整性

审查通过后，维护者会合并您的贡献。

---

## 许可证

本项目采用 MIT 许可证。提交代码即表示您同意将您的代码置于 MIT 许可证之下。

---

## 贡献者

感谢所有为本项目做出贡献的人！

<a href="https://github.com/your-username/medical-record-missing-section-confession/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=your-username/medical-record-missing-section-confession" />
</a>

---

## 有问题？

如果您在贡献过程中遇到任何问题，欢迎在 Issues 中联系我们。
