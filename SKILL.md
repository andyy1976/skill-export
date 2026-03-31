# 📦 OpenClaw技能打包转移工具

## 功能描述

OpenClaw技能的打包、备份、转移和分享工具，支持：
- 扫描本地所有已安装的技能，生成完整清单
- 单个/批量技能打包，包含所有代码、配置、资源文件
- 生成可移植的`.clawskill`技能包文件
- 一键导入技能包到新环境
- 生成分享链接和二维码，支持团队级技能分享

## 激活场景

当用户需要：
- 备份本地技能
- 在多台机器间迁移技能
- 分享自定义技能给团队成员
- 导出技能进行二次开发
- 批量安装技能到新环境

## 安装说明

```bash
# 进入技能目录
cd ~/.openclaw/skills/skill-exporter

# 安装依赖
npm install

# 全局安装命令行工具
npm link
```

## 使用方法

### 1. 列出所有技能
```bash
openclaw-skill list
```
显示所有已安装技能的ID、名称、版本、作者、大小、来源和描述。

### 2. 搜索技能
```bash
openclaw-skill search <关键词>
```
按名称或描述搜索技能。

### 3. 导出单个技能
```bash
# 基础导出
openclaw-skill export <技能名/ID>

# 指定输出目录
openclaw-skill export <技能名/ID> --output ~/backup

# 包含node_modules依赖
openclaw-skill export <技能名/ID> --include-deps
```

### 4. 批量导出所有技能
```bash
openclaw-skill export-all --output ~/all-skills-backup
```

### 5. 导入技能包
```bash
# 基础导入
openclaw-skill import ./my-skill.clawskill

# 覆盖已存在的技能
openclaw-skill import ./my-skill.clawskill --overwrite
```

### 6. 生成分享链接
```bash
openclaw-skill share ./my-skill.clawskill
```
生成分享链接、二维码和提取码，默认有效期7天。

## 技能包格式

生成的`.clawskill`文件是标准的tar.gz压缩包，包含：
- `SKILL.md` - 技能说明文件
- `metadata.json` - 技能元数据（版本、作者、导出信息等）
- `README.md` - 安装说明
- 所有技能代码、配置、资源文件
- 可选：`node_modules`依赖目录

## 技术特性

- ✅ 自动识别多路径技能来源（官方内置、用户自定义、Agent库、工作区）
- ✅ 智能去重，保留最新版本
- ✅ SHA256校验和验证，确保文件完整性
- ✅ 自动跳过不必要的大文件（.git、dist、build等）
- ✅ 导入时自动安装npm依赖
- ✅ 跨平台支持（Windows/macOS/Linux）
- ✅ 技能包格式标准化，便于分发和版本控制

## 配置选项

### 环境变量
- `OPENCLAW_SKILL_PATH` - 自定义技能搜索路径，多个路径用分号分隔

### 忽略规则
打包时自动忽略以下文件/目录：
- `.git` 版本控制目录
- `.DS_Store` 系统文件
- `node_modules` （除非使用--include-deps参数）
- `dist` 构建输出目录
- `build` 构建输出目录
- 所有以`.`开头的隐藏文件

## 使用示例

### 备份所有自定义技能
```bash
# 导出所有用户自定义技能到备份目录
openclaw-skill export-all --output /mnt/backup/openclaw-skills/$(date +%Y%m%d)
```

### 迁移技能到新机器
```bash
# 旧机器上导出
openclaw-skill export weather --output ~/transfer

# 新机器上导入
openclaw-skill import ~/transfer/weather-v1.0.0-*.clawskill
```

### 分享自定义技能给团队
```bash
# 导出技能
openclaw-skill export my-custom-skill

# 生成分享链接
openclaw-skill share ./my-custom-skill-v1.0.0.clawskill

# 团队成员导入
openclaw-skill import ./my-custom-skill-v1.0.0.clawskill
```

## 注意事项

1. 包含依赖的技能包会比较大，建议仅在必要时使用`--include-deps`
2. 导入技能前建议备份现有技能，避免覆盖
3. 技能包校验和验证失败时不要导入，避免安全风险
4. 分享链接仅用于内部团队分享，不要公开分享敏感技能

## 故障排除

### 导入失败
- 检查文件是否完整，校验和是否匹配
- 确保有足够的磁盘空间
- 使用`--overwrite`参数覆盖已存在的版本

### 导出速度慢
- 避免使用`--include-deps`参数，依赖可以在目标机器重新安装
- 不要同时导出太多技能，分批处理

### 命令找不到
- 确保已运行`npm link`全局安装
- 检查PATH环境变量是否包含npm全局路径

## 版本历史

- v1.0.0 (2026-03-30)
  - 初始版本发布
  - 支持基础的导入导出功能
  - 支持分享链接生成
  - 支持多路径技能扫描
