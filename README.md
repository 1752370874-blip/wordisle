<div align="center">

<img src="site/assets/favicon.png" width="76" alt="词屿 logo">

# 词屿 · Word Isle

**每天一点，词自成屿。**

离线英语学习桌面应用 · Windows 10 / 11（x64）与 macOS 12+（Apple 芯片）

### [⬇ 点击此处下载（官网下载区）](https://1752370874-blip.github.io/wordisle/#download)

[官网](https://1752370874-blip.github.io/wordisle/) · [GitHub Releases](https://github.com/1752370874-blip/wordisle/releases/latest) · [v4.0.0 更新说明](https://github.com/1752370874-blip/wordisle/releases/tag/v4.0.0)

</div>

---

从词书选词，用翻卡、选择、填空、拼写或听写练习，再按到期提醒复习。词库、已有阅读内容和学习进度都可离线使用。需要在本机运行 AI 伴学、翻译或增强语音时，可另装离线增强包。

## 下载与安装

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| **[WordIsle-4.0.0-Setup-x64.exe](https://github.com/1752370874-blip/wordisle/releases/latest/download/WordIsle-4.0.0-Setup-x64.exe)** | 450 MB | **推荐**：Windows 安装包，双击按提示安装；升级自动关闭旧进程并保留本机账号与学习记录 |
| [WordIsle-4.0.0-win-x64.zip](https://github.com/1752370874-blip/wordisle/releases/latest/download/WordIsle-4.0.0-win-x64.zip) | 484 MB | **绿色版**：解压后双击 `WordIsle.exe`，不写安装记录 |
| **[macOS Apple 芯片版 DMG](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.1-mac/WordIsle-4.0.1-mac-arm64.dmg)** | 见发布页 | 4.0.1，macOS 12 及以上，打开 DMG 后把「词屿」拖到「应用程序」 |

**安装版**：双击安装包 → 选择安装位置（默认 `%LOCALAPPDATA%\Programs\WordIsle`）→ 打开词屿 → 注册本机账号。安装包与绿色版已内置全部词书、全文数据、断句与轻量语音 / 翻译模型，核心功能完全离线。

**绿色版**：解压到任意目录（例如 `D:\词屿体验版`）→ 双击 `WordIsle.exe`。请保留整个文件夹，本地模型和运行组件都在 `resources` 里。

**macOS**：现提供 M 系列版。芯片型号可以在「关于本机」查看。DMG 尚未通过 Apple 公证，系统首次打开时可能显示开发者验证提示。

## 离线增强包

可选下载，提供 Qwen3-4B 本地伴学与对话、Hy-MT2 英译中、Whisper 英语识别，以及 Pocket English 的 Alba 音色。两端共用已发布的模型分卷，合计约 4.0 GB（3.73 GiB）。

### macOS（Apple 芯片）

1. 安装词屿 4.0.1 Mac 版。若已经打开词屿，先退出。
2. 下载 [Mac 离线增强部署脚本](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.1-mac/WordIsle-Mac-Offline-Deploy.command)。如果下载到了「下载」文件夹，在「终端」执行：

   ```bash
   /bin/bash "$HOME/Downloads/WordIsle-Mac-Offline-Deploy.command"
   ```

3. 等终端显示「部署完成」后，重新打开词屿。可以在「AI 伴学」中选择本地模式，发起一次问答确认模型可用。

初次部署需要联网，建议给下载和解压预留 15 GB。脚本逐卷校验 SHA-256，支持断点续传，已验证的分卷会复用。已有三个分卷时，把它们放在脚本旁边即可。部署在 `~/Library/Application Support/WordIsle/offline-v3.9.56/models`，无需管理员权限。仅检查文件是否部署齐全时，在上面的命令末尾加 `--verify`。

### Windows

[一键部署脚本](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.0/WordIsle-OneClick-Deploy.cmd)会检查或安装应用，然后下载、校验并解压三个分卷。

手动部署时，把三个分卷放到同一目录，用 [7-Zip](https://www.7-zip.org/) 打开 `.001` 解压。把「词屿离线增强包」与词屿程序文件夹放在同一父目录，再打开词屿。

模型文件：[第 1 卷](https://github.com/1752370874-blip/wordisle/releases/download/v3.9.56-preview/WordIsle-3.9.56-enhance-models.zip.001) · [第 2 卷](https://github.com/1752370874-blip/wordisle/releases/download/v3.9.56-preview/WordIsle-3.9.56-enhance-models.zip.002) · [第 3 卷](https://github.com/1752370874-blip/wordisle/releases/download/v3.9.56-preview/WordIsle-3.9.56-enhance-models.zip.003) · [分卷校验值](SHA256SUMS.txt) · [Mac 下载校验值](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.1-mac/SHA256SUMS-mac.txt)

---

## 本次版本：v4.0.0

- **FSRS-4.5 自适应间隔重复**：为每个单词独立维护稳定性与难度，按遗忘曲线动态调度复习（最长 180 天），平滑兼容 3.9.x 历史记录。
- **本地/API 流式伴学**：Qwen3-4B 与在线 API 均支持逐字流式响应，降低等待感；支持 `WORD_ISLE_GPU=1` 可选硬件加速。
- **翻译与语音管线重构**：离线增强包启用时优先走 Hy-MT2-1.8B 并消除冗余重试；神经语音打断保留热 Worker 与 24 条 LRU 缓存、零拷贝 Blob WAV 播放、货币与连字符复合词规整；麦克风支持 44.1/48 kHz 自动重采样至 16 kHz。
- **性能、安全与体积优化**：首屏脚本 `defer` 非阻塞加载、扩展词典 4 分片 LRU 回收、文章词汇地图词形还原、主界面严格 CSP 与 `sandbox: true`、日志轮转与崩溃重载；无损瘦身约 69 MB（安装包 450 MB，绿色版 484 MB）。

完整说明见 [docs/使用说明-4.0.0.md](docs/使用说明-4.0.0.md)。

---

## 功能

- **口语对练与情景练习**：本地英语识别 + 小屿语音回复，支持打断、纠错与场景化表达练习。
- **词书与间隔复习**：支持 CET-4/6、考研、雅思、托福、GRE 等词书。FSRS 根据每个词的答题表现调整间隔。Mac 版支持逐轮自定义遗忘曲线，修改时可实时看到间隔与累计时间。
- **770,610 条离线词条**：中英互查，常用 65,000 条支持中文反查；音标、词性、释义、例句离线可用。
- **外刊订阅与全文阅读**：16 个来源频道，150 篇经完整性校验的官方全文，6/12/24 小时自动检查，最多 1500 条公共缓存。
- **本地 AI 伴学**：小屿讲解、全文翻译与逐段讲解、听力解析；本地推理不外发资料，选 API 模式时才按界面提示发送。
- **多音源朗读**：单词可试听英 / 美音与 0.5–2.0 倍语速，整句用微软在线神经语音或百度翻译，断网自动回退系统语音；高亮逐词跟随。
- **五种练法 + 五词闯关**：翻卡、四选一、例句填空、拼写、听写；闯关三步走、错词本专项补练、连续打卡。
- **本机账号与加密空间**：等级 / 记录 / 笔记按账号隔离，支持锁定、恢复密钥、加密备份与 JSON 明文导出。
- **液态玻璃界面**：浅色纸感 + 发丝高光，可关闭动效与大幅插画（安静模式）。

![学习首页](shots/学习首页预览.png)

| 专注学习 | 全文阅读 |
| --- | --- |
| ![专注学习](shots/专注学习预览.png) | ![全文阅读](shots/全文阅读预览.png) |

| 外刊精读 | 外刊自动更新 |
| --- | --- |
| ![外刊精读](shots/外刊精读预览.png) | ![外刊自动更新](shots/外刊自动更新预览.png) |

> 全部界面与验证截图在 [shots/](shots/)。

---

## 仓库结构

```
wordisle/
├─ index.html / app.js / styles.css           渲染层（纯 HTML/CSS/JS）
├─ main.js / preload.js                        Electron 主进程与预加载
├─ account-*.js / account-*.css               本机账号、加密学习空间、登录偏好
├─ reading-*.js / reading-club-*              站内全文阅读、外刊抓取与来源
├─ oral-coach.js / oral-dialogue.js           口语对练、语音往返与纠错
├─ expression-practice.js / word-import.js    一句话情景练习、词库导入
├─ local-model.js / translation-*.js          本地 AI（Qwen3-4B / Hy-MT2）与翻译链路
├─ speech-*.js / vad-*.js / boundary-*.js     朗读、断句、听译
├─ data/                                      42 本词书、770k 词条、全文、来源索引、pdfjs
├─ training/                                  断句模型与翻译记忆的训练脚本 + UD 数据
├─ assets/                                    程序图标与插画说明
├─ local-runtime/ speech-runtime/ reading-runtime/ translation-runtime/
│                                             各自 package.json / package-lock.json（node_modules 用 npm ci 还原）
├─ desktop/                                  便携版、安装包与 macOS 构建脚本
├─ site/                                     官方网站源码（纯静态）
├─ docs/                                     使用说明、各类验证文档、验证数据/
└─ shots/                                    界面截图
```

本地模型（`models/`）不进仓库，从 Release 的安装包 / 增强包获取；`node_modules` 也不进仓库，用 `npm ci` 按 lock 还原。

## 本地运行（开发）

```bash
# 1) 主程序依赖（在线朗读用 edge-tts）
npm install

# 2) 四个运行时依赖（本地 AI、离线朗读/听译、全文提取、轻量翻译）
for d in local-runtime speech-runtime reading-runtime translation-runtime; do (cd $d && npm ci); done

# 3) 模型：从发布包复制 resources/app/app/models/ 到仓库根的 models/
#    （必需：whisper-base.en、kokoro-english、opus-mt-en-zh、silero-vad、sentence-boundary）
#    可选增强包：Qwen3-4B-Instruct-2507-Q4_K_M.gguf、hy-mt2/

# 4) 启动
npx electron .
```

只调界面时也可以 `cd site && python -m http.server 8123`，或直接用静态服务器打开 `index.html`（朗读 / 抓新闻需要 Electron）。

## 构建发布包

3.9.56 的 Windows 发布包使用 Inno Setup 7.1.1 打包（安装包与绿色版由同一个 payload 生成）；仓库内 `desktop/` 保留便携版与早期 NSIS / macOS 构建脚本供参考：

```bash
# 便携版（Windows）：Electron 运行时 + 应用文件 + data + 模型
node desktop/package.mjs
```

macOS 包必须在 macOS 上构建（`codesign` / `hdiutil` / 公证只有 macOS 提供）：

```bash
cd desktop/macos-build && ./build-macos.sh
```

用 Apple 芯片 Mac 构建和验证，或在 GitHub Actions 运行 `.github/workflows/build-macos.yml`。详见 [macOS 构建说明](desktop/macos-build/README-mac.md)。

## 官网

官网是 `site/` 目录下的纯静态页面（`index.html` + `styles.css` + `config.js` + `site.js` + `assets/` + `version.json`），没有构建步骤：

- 线上地址：<https://1752370874-blip.github.io/wordisle/>
- 下载按钮、体积文字与增强包分卷都取自 `site/config.js`：

```js
window.SITE_CONFIG = {
  version: '3.9.56-preview',
  installDownload: 'https://github.com/1752370874-blip/wordisle/releases/latest/download/WordIsle-3.9.56-preview-Setup-x64.exe',
  installSize: '492 MB',
  winDownload: 'https://github.com/1752370874-blip/wordisle/releases/latest/download/WordIsle-3.9.56-preview-win-x64.zip',
  winSize: '527 MB',
  github: 'https://github.com/1752370874-blip/wordisle'
};
```

- 软件内「检查更新」读取站点根的 `version.json`（`{"version": "...", "notes": "..."}`），发新版本时同步改它即可。

本地预览：`cd site && python -m http.server 8123`，打开 <http://127.0.0.1:8123>。
部署方式：把 `site/` 推送到本仓库的 `gh-pages` 分支，GitHub Pages 即以该分支根目录发布；详细步骤见 [site/DEPLOY-CN.md](site/DEPLOY-CN.md)。

> 大陆网络访问 `*.github.io` 可能偏慢。如需国内 CDN，可把 `site/` 目录原样上传到任意静态托管，只改 `config.js` 的下载直链即可。

## 数据与隐私

- 没有云端账号：注册得到的是**本机账号**，学习和笔记按账号加密保存在本机，不上传账号服务器、不自动跨设备同步；
- 不接入统计、广告或第三方追踪脚本；
- 本地 AI 推理不向外部服务发送资料；只有选择在线 API 模式时才按界面中的发送确认发出；
- 在线朗读与新闻抓取需要联网，断网时朗读回退系统语音、阅读回退已缓存正文；
- 文章全文与笔记只在本机缓存，可在设置里清除。

## 许可与致谢

源码与界面：© 2026 词屿，保留所有权利。公开仓库是为了便于分发、构建与问题反馈，**不代表**允许商业再分发或二次打包发布，详见 [LICENSE](LICENSE)。

词库、语料与模型来自开源项目与公共领域作品（不是牛津词典原文）：

- **ECDICT**（MIT）—— 中文释义与音标数据
- **Oxford 3000 / 5000 公开词表** —— 词头与 CEFR 等级
- **Tatoeba**（CC BY 2.0 FR）与 **WordNet** —— 例句
- **CMUdict** —— 音标转写
- **Project Gutenberg** —— 公版经典选段
- **NASA / NPR / Smithsonian / ScienceDaily / MIT News 等** —— 外刊与新闻原文（按各站条款在软件内跳转或展示，不下载原站图片）
- **Qwen/Qwen3-4B**（Apache-2.0，Q4_K_M 量化）—— 离线增强包的伴学与对话模型
- **Tencent Hy-MT2-1.8B-GGUF**（Apache-2.0）—— 离线增强包的翻译模型
- **OpenAI Whisper base.en / small.en**（MIT）、**Silero VAD** —— 听译、口语识别与语音活动检测
- **Kokoro** 与 **Opus-MT** —— 内置英式 / 美式音色与轻量英译中
- **node-llama-cpp / llama.cpp**（MIT）—— 本地推理运行时
- **Electron**（MIT）—— 桌面运行时
- **有道 / 百度 / 微软** —— 运行时在线朗读服务（不内置音频）

模型的许可原文随包分发（`resources/app/app/models/MODEL-INFO.md`、`LICENSE-Qwen.txt` 等）。

## 免责与说明

- **v3.9.56-preview**：使用独立数据目录 `%APPDATA%\WordIsle-Contest-Preview`，默认不与旧的 3.9.x 安装版共用学习记录；需要迁移时用「设置 → 导出学习 JSON」或在注册时勾选迁入旧版本机记录。
- 可执行文件没有购买 CA 代码签名证书，Windows SmartScreen 可能提示「未知发布者」：点「更多信息 → 仍要运行」即可。
- 首次打开会加载本地模型权重，需要几秒；五分钟空闲后自动释放内存。
- 小模型可能产生误译、遗漏与无依据的回答，请结合界面保留的原文核查。
