# OpenClaw 技能打包转移工具

一个强大的OpenClaw技能管理工具，让技能的备份、迁移和分享变得简单。

## ✨ 功能特性

- 📋 **完整清单** - 自动扫描所有位置的技能，生成结构化列表
- 📦 **智能打包** - 单个/批量导出，自动过滤无用文件
- 🔒 **安全可靠** - SHA256校验和验证，确保文件完整性
- 🚀 **一键导入** - 跨平台快速部署，自动安装依赖
- 🔗 **便捷分享** - 生成分享链接和二维码，团队协作更高效

## 🚀 快速开始

### 安装

```bash
# 克隆或下载到技能目录
cd ~/.openclaw/skills/skill-exporter

# 安装依赖
npm install

# 全局安装命令行
npm link
```

### 基础使用

```bash
# 查看所有技能
openclaw-skill list

# 导出技能
openclaw-skill export weather

# 导入技能
openclaw-skill import ./weather-v1.0.0.clawskill

# 生成分享链接
openclaw-skill share ./weather-v1.0.0.clawskill
```

## 📖 详细文档

完整使用说明请参考 [SKILL.md](./SKILL.md)

## 🤝 贡献

欢迎提交Issue和Pull Request！

## 📄 许可证

MIT License
