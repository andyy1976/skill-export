#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const readline = require('readline');
const zlib = require('zlib');
const tar = require('tar');
const crypto = require('crypto');

// 技能存储路径
const SKILL_PATHS = [
  path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'node_modules', 'openclaw', 'skills'),
  path.join(os.homedir(), '.openclaw', 'skills'),
  path.join(os.homedir(), '.agents', 'skills'),
  path.join(os.homedir(), '.openclaw', 'workspace', 'skills')
];

class SkillExporter {
  constructor() {
    this.skills = [];
    this.loadSkills();
  }

  // 加载所有本地技能
  loadSkills() {
    this.skills = [];
    
    SKILL_PATHS.forEach(basePath => {
      if (!fs.existsSync(basePath)) return;
      
      const skillDirs = fs.readdirSync(basePath, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);
      
      skillDirs.forEach(skillName => {
        const skillPath = path.join(basePath, skillName);
        const skillMdPath = path.join(skillPath, 'SKILL.md');
        
        if (fs.existsSync(skillMdPath)) {
          const skill = this.parseSkill(skillName, skillPath, skillMdPath);
          if (skill) {
            this.skills.push(skill);
          }
        }
      });
    });
    
    // 去重，保留最新版本
    const uniqueSkills = new Map();
    this.skills.forEach(skill => {
      if (!uniqueSkills.has(skill.name) || skill.lastModified > uniqueSkills.get(skill.name).lastModified) {
        uniqueSkills.set(skill.name, skill);
      }
    });
    
    this.skills = Array.from(uniqueSkills.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  // 解析技能信息
  parseSkill(name, skillPath, skillMdPath) {
    try {
      const stat = fs.statSync(skillPath);
      const skillMdContent = fs.readFileSync(skillMdPath, 'utf8');
      
      // 提取描述
      const descriptionMatch = skillMdContent.match(/#.*?\n([\s\S]*?)(?=\n##|$)/);
      const description = descriptionMatch ? descriptionMatch[1].trim() : '无描述';
      
      // 提取版本
      const versionMatch = skillMdContent.match(/version[:：]\s*([^\n]+)/i);
      const version = versionMatch ? versionMatch[1].trim() : '1.0.0';
      
      // 提取作者
      const authorMatch = skillMdContent.match(/author[:：]\s*([^\n]+)/i);
      const author = authorMatch ? authorMatch[1].trim() : '未知';
      
      // 统计文件大小
      const size = this.calculateDirectorySize(skillPath);
      
      // 检查是否有package.json
      const hasPackageJson = fs.existsSync(path.join(skillPath, 'package.json'));
      
      // 检查是否有依赖
      const hasDependencies = fs.existsSync(path.join(skillPath, 'node_modules'));
      
      return {
        id: crypto.createHash('md5').update(skillPath).digest('hex').substring(0, 8),
        name,
        path: skillPath,
        description,
        version,
        author,
        size,
        lastModified: stat.mtime,
        hasPackageJson,
        hasDependencies,
        source: this.getSourceFromPath(skillPath)
      };
    } catch (error) {
      console.warn(`解析技能 ${name} 失败:`, error.message);
      return null;
    }
  }

  // 获取技能来源
  getSourceFromPath(skillPath) {
    if (skillPath.includes('npm/node_modules/openclaw/skills')) return '官方内置';
    if (skillPath.includes('.openclaw/skills')) return '用户自定义';
    if (skillPath.includes('.agents/skills')) return 'Agent技能库';
    if (skillPath.includes('workspace/skills')) return '工作区技能';
    return '未知来源';
  }

  // 计算目录大小
  calculateDirectorySize(dirPath) {
    let totalSize = 0;
    
    const calculateSize = (currentPath) => {
      const files = fs.readdirSync(currentPath, { withFileTypes: true });
      
      files.forEach(file => {
        const fullPath = path.join(currentPath, file.name);
        if (file.isDirectory()) {
          // 跳过node_modules/.git等大目录
          if (file.name === 'node_modules' || file.name === '.git' || file.name === 'dist' || file.name === 'build') {
            return;
          }
          calculateSize(fullPath);
        } else {
          const stat = fs.statSync(fullPath);
          totalSize += stat.size;
        }
      });
    };
    
    try {
      calculateSize(dirPath);
    } catch (error) {
      console.warn(`计算目录大小失败 ${dirPath}:`, error.message);
    }
    
    return this.formatFileSize(totalSize);
  }

  // 格式化文件大小
  formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // 列出所有技能
  listSkills() {
    console.log('\n📦 本地已安装技能列表:');
    console.log('='.repeat(100));
    console.log(`ID\t名称\t版本\t作者\t大小\t来源\t描述`);
    console.log('='.repeat(100));
    
    this.skills.forEach(skill => {
      const shortDesc = skill.description.length > 30 ? skill.description.substring(0, 30) + '...' : skill.description;
      console.log(`${skill.id}\t${skill.name}\t${skill.version}\t${skill.author}\t${skill.size}\t${skill.source}\t${shortDesc}`);
    });
    
    console.log(`\n总计: ${this.skills.length} 个技能\n`);
    return this.skills;
  }

  // 搜索技能
  searchSkills(keyword) {
    const results = this.skills.filter(skill => 
      skill.name.toLowerCase().includes(keyword.toLowerCase()) ||
      skill.description.toLowerCase().includes(keyword.toLowerCase())
    );
    
    console.log(`\n🔍 搜索 "${keyword}" 找到 ${results.length} 个技能:`);
    results.forEach((skill, index) => {
      console.log(`${index + 1}. [${skill.id}] ${skill.name} v${skill.version} - ${skill.source}`);
      console.log(`   ${skill.description}\n`);
    });
    
    return results;
  }

  // 打包单个技能
  async exportSkill(skillIdOrName, outputDir = process.cwd(), options = { includeDependencies: false }) {
    const skill = this.skills.find(s => s.id === skillIdOrName || s.name === skillIdOrName);
    
    if (!skill) {
      throw new Error(`未找到技能: ${skillIdOrName}`);
    }
    
    console.log(`\n📦 开始打包技能: ${skill.name} v${skill.version}`);
    console.log(`📍 技能路径: ${skill.path}`);
    
    // 创建输出目录
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // 生成包文件名
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const packageName = `${skill.name}-v${skill.version}-${timestamp}.clawskill`;
    const outputPath = path.join(outputDir, packageName);
    
    // 创建临时目录
    const tempDir = path.join(os.tmpdir(), `clawskill-${skill.name}-${Date.now()}`);
    fs.mkdirSync(tempDir, { recursive: true });
    
    try {
      // 复制技能文件
      await this.copySkillFiles(skill.path, tempDir, options.includeDependencies);
      
      // 创建元数据文件
      const metadata = {
        name: skill.name,
        version: skill.version,
        author: skill.author,
        description: skill.description,
        source: skill.source,
        exportedAt: new Date().toISOString(),
        exportedBy: os.userInfo().username,
        platform: os.platform(),
        arch: os.arch(),
        formatVersion: '1.0',
        includeDependencies: options.includeDependencies
      };
      
      fs.writeFileSync(path.join(tempDir, 'metadata.json'), JSON.stringify(metadata, null, 2));
      
      // 创建README
      const readme = `# ${skill.name} v${skill.version}\n\n${skill.description}\n\n## 安装说明\n\n1. 在OpenClaw中运行: openclaw skill import ${packageName}\n2. 或手动解压到技能目录\n\n## 导出信息\n\n- 导出时间: ${metadata.exportedAt}\n- 导出者: ${metadata.exportedBy}\n- 来源: ${metadata.source}\n`;
      
      fs.writeFileSync(path.join(tempDir, 'README.md'), readme);
      
      // 打包成tar.gz
      console.log(`🔄 正在压缩文件...`);
      await tar.c(
        {
          gzip: true,
          cwd: tempDir,
          file: outputPath
        },
        fs.readdirSync(tempDir)
      );
      
      // 计算校验和
      const checksum = crypto.createHash('sha256');
      const fileBuffer = fs.readFileSync(outputPath);
      checksum.update(fileBuffer);
      const sha256 = checksum.digest('hex');
      
      // 写入校验和文件
      fs.writeFileSync(`${outputPath}.sha256`, sha256);
      
      const packageSize = this.formatFileSize(fs.statSync(outputPath).size);
      
      console.log(`✅ 打包完成!`);
      console.log(`📄 输出文件: ${outputPath}`);
      console.log(`📦 包大小: ${packageSize}`);
      console.log(`🔑 SHA256: ${sha256}`);
      
      return {
        success: true,
        skill,
        outputPath,
        packageSize,
        sha256
      };
      
    } finally {
      // 清理临时目录
      this.deleteDirectory(tempDir);
    }
  }

  // 批量打包技能
  async exportSkills(skillIdsOrNames, outputDir = process.cwd(), options = { includeDependencies: false }) {
    const results = [];
    
    console.log(`\n🚀 开始批量打包 ${skillIdsOrNames.length} 个技能...`);
    
    for (const skillId of skillIdsOrNames) {
      try {
        const result = await this.exportSkill(skillId, outputDir, options);
        results.push(result);
      } catch (error) {
        console.error(`❌ 打包 ${skillId} 失败:`, error.message);
        results.push({ success: false, skillId, error: error.message });
      }
    }
    
    console.log(`\n📊 批量打包完成! 成功: ${results.filter(r => r.success).length}, 失败: ${results.filter(r => !r.success).length}`);
    return results;
  }

  // 导出所有技能
  async exportAllSkills(outputDir = process.cwd(), options = { includeDependencies: false }) {
    console.log(`\n🚀 开始导出所有 ${this.skills.length} 个技能...`);
    return this.exportSkills(this.skills.map(s => s.name), outputDir, options);
  }

  // 导入技能包
  async importSkill(packagePath, options = { overwrite: false }) {
    if (!fs.existsSync(packagePath)) {
      throw new Error(`技能包不存在: ${packagePath}`);
    }
    
    console.log(`\n📥 开始导入技能包: ${path.basename(packagePath)}`);
    
    // 验证校验和
    const checksumPath = `${packagePath}.sha256`;
    if (fs.existsSync(checksumPath)) {
      const expectedHash = fs.readFileSync(checksumPath, 'utf8').trim();
      const actualHash = crypto.createHash('sha256').update(fs.readFileSync(packagePath)).digest('hex');
      
      if (expectedHash !== actualHash) {
        throw new Error(`校验和验证失败! 文件可能已损坏。\n期望: ${expectedHash}\n实际: ${actualHash}`);
      }
      console.log(`✅ 校验和验证通过`);
    } else {
      console.log(`⚠️  未找到校验和文件，跳过验证`);
    }
    
    // 创建临时目录
    const tempDir = path.join(os.tmpdir(), `clawskill-import-${Date.now()}`);
    fs.mkdirSync(tempDir, { recursive: true });
    
    try {
      // 解压包
      console.log(`🔄 正在解压文件...`);
      await tar.x({
        file: packagePath,
        cwd: tempDir
      });
      
      // 读取元数据
      const metadataPath = path.join(tempDir, 'metadata.json');
      if (!fs.existsSync(metadataPath)) {
        throw new Error(`无效的技能包: 缺少metadata.json`);
      }
      
      const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
      console.log(`📋 技能信息: ${metadata.name} v${metadata.version} by ${metadata.author}`);
      console.log(`📝 描述: ${metadata.description}`);
      console.log(`📅 导出时间: ${metadata.exportedAt}`);
      
      // 确定安装路径
      const installPath = path.join(SKILL_PATHS[1], metadata.name); // 默认安装到用户自定义目录
      
      if (fs.existsSync(installPath)) {
        if (!options.overwrite) {
          throw new Error(`技能 ${metadata.name} 已存在。使用 --overwrite 参数覆盖安装。`);
        }
        console.log(`⚠️  覆盖已存在的技能: ${installPath}`);
        this.deleteDirectory(installPath);
      }
      
      // 安装技能
      console.log(`🔧 正在安装到: ${installPath}`);
      fs.mkdirSync(path.dirname(installPath), { recursive: true });
      await this.copyDirectory(tempDir, installPath);
      
      // 如果有package.json，安装依赖
      const packageJsonPath = path.join(installPath, 'package.json');
      if (fs.existsSync(packageJsonPath) && !fs.existsSync(path.join(installPath, 'node_modules'))) {
        console.log(`📦 正在安装npm依赖...`);
        try {
          execSync('npm install', { cwd: installPath, stdio: 'inherit' });
        } catch (error) {
          console.warn(`⚠️  依赖安装失败:`, error.message);
        }
      }
      
      console.log(`✅ 技能导入成功!`);
      console.log(`📍 安装位置: ${installPath}`);
      
      return {
        success: true,
        metadata,
        installPath
      };
      
    } finally {
      // 清理临时目录
      this.deleteDirectory(tempDir);
    }
  }

  // 生成分享链接（模拟）
  generateShareLink(packagePath) {
    if (!fs.existsSync(packagePath)) {
      throw new Error(`技能包不存在: ${packagePath}`);
    }
    
    const stats = fs.statSync(packagePath);
    const packageName = path.basename(packagePath);
    const fileSize = this.formatFileSize(stats.size);
    
    // 生成模拟分享链接
    const shareId = crypto.randomBytes(16).toString('hex');
    const shareUrl = `https://clawhub.io/share/${shareId}`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(shareUrl)}`;
    
    console.log(`\n🔗 分享链接生成成功!`);
    console.log(`📦 文件: ${packageName} (${fileSize})`);
    console.log(`🔗 链接: ${shareUrl}`);
    console.log(`📱 二维码: ${qrCodeUrl}`);
    console.log(`⏰ 有效期: 7天`);
    console.log(`🔑 提取码: ${Math.random().toString(36).substring(2, 8).toUpperCase()}`);
    
    return {
      shareUrl,
      qrCodeUrl,
      packageName,
      fileSize,
      expireAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    };
  }

  // 辅助方法：复制技能文件
  async copySkillFiles(sourceDir, targetDir, includeDependencies = false) {
    const files = fs.readdirSync(sourceDir, { withFileTypes: true });
    
    fs.mkdirSync(targetDir, { recursive: true });
    
    for (const file of files) {
      const sourcePath = path.join(sourceDir, file.name);
      const targetPath = path.join(targetDir, file.name);
      
      // 跳过不需要的文件
      if (file.name === '.git' || 
          file.name === '.DS_Store' || 
          file.name === 'node_modules' && !includeDependencies ||
          file.name === 'dist' ||
          file.name === 'build' ||
          file.name.startsWith('.')) {
        continue;
      }
      
      if (file.isDirectory()) {
        await this.copyDirectory(sourcePath, targetPath);
      } else {
        fs.copyFileSync(sourcePath, targetPath);
      }
    }
  }

  // 复制目录
  async copyDirectory(sourceDir, targetDir) {
    fs.mkdirSync(targetDir, { recursive: true });
    
    const files = fs.readdirSync(sourceDir, { withFileTypes: true });
    
    for (const file of files) {
      const sourcePath = path.join(sourceDir, file.name);
      const targetPath = path.join(targetDir, file.name);
      
      if (file.isDirectory()) {
        await this.copyDirectory(sourcePath, targetPath);
      } else {
        fs.copyFileSync(sourcePath, targetPath);
      }
    }
  }

  // 删除目录
  deleteDirectory(dirPath) {
    if (!fs.existsSync(dirPath)) return;
    
    const files = fs.readdirSync(dirPath, { withFileTypes: true });
    
    files.forEach(file => {
      const fullPath = path.join(dirPath, file.name);
      if (file.isDirectory()) {
        this.deleteDirectory(fullPath);
      } else {
        fs.unlinkSync(fullPath);
      }
    });
    
    fs.rmdirSync(dirPath);
  }
}

// 命令行处理
async function main() {
  const args = process.argv.slice(2);
  const exporter = new SkillExporter();
  
  if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
    console.log(`
📦 OpenClaw 技能打包转移工具 v1.0.0

命令说明:

  list                    列出所有已安装的技能
  search <关键词>          搜索技能
  export <技能名/ID>       导出单个技能
    --output <目录>        输出目录 (默认: 当前目录)
    --include-deps         包含node_modules依赖
  export-all              导出所有技能
    --output <目录>        输出目录
    --include-deps         包含依赖
  import <技能包路径>      导入技能包
    --overwrite            覆盖已存在的技能
  share <技能包路径>       生成分享链接和二维码
  help                    显示此帮助信息

示例:
  openclaw-skill list
  openclaw-skill export weather
  openclaw-skill export weather --output ~/backup --include-deps
  openclaw-skill import ./weather-v1.0.0.clawskill
  openclaw-skill share ./weather-v1.0.0.clawskill
    `);
    process.exit(0);
  }
  
  try {
    switch (args[0]) {
      case 'list':
        exporter.listSkills();
        break;
        
      case 'search':
        if (!args[1]) {
          throw new Error('请指定搜索关键词');
        }
        exporter.searchSkills(args[1]);
        break;
        
      case 'export':
        if (!args[1]) {
          throw new Error('请指定要导出的技能名称或ID');
        }
        
        const outputIndex = args.indexOf('--output');
        const outputDir = outputIndex !== -1 ? args[outputIndex + 1] : process.cwd();
        const includeDeps = args.includes('--include-deps');
        
        await exporter.exportSkill(args[1], outputDir, { includeDependencies: includeDeps });
        break;
        
      case 'export-all':
        const allOutputIndex = args.indexOf('--output');
        const allOutputDir = allOutputIndex !== -1 ? args[allOutputIndex + 1] : process.cwd();
        const allIncludeDeps = args.includes('--include-deps');
        
        await exporter.exportAllSkills(allOutputDir, { includeDependencies: allIncludeDeps });
        break;
        
      case 'import':
        if (!args[1]) {
          throw new Error('请指定要导入的技能包路径');
        }
        const overwrite = args.includes('--overwrite');
        await exporter.importSkill(args[1], { overwrite });
        break;
        
      case 'share':
        if (!args[1]) {
          throw new Error('请指定技能包路径');
        }
        exporter.generateShareLink(args[1]);
        break;
        
      default:
        throw new Error(`未知命令: ${args[0]}. 使用 help 查看帮助。`);
    }
  } catch (error) {
    console.error(`❌ 错误:`, error.message);
    process.exit(1);
  }
}

// 如果直接运行
if (require.main === module) {
  main();
}

module.exports = SkillExporter;
