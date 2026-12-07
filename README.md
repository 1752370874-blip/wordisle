<div align="center">

<img src="site/assets/favicon.png" width="76" alt="词屿 logo">

# 词屿 · Word Isle

**每天一点，词自成屿。**

离线英语学习应用 · Windows 10 / 11（x64）& Android 8.0+

### [下载 Windows 版](https://github.com/1752370874-blip/wordisle/releases/latest) · [下载 Android 版](https://github.com/1752370874-blip/wordisle-android/releases/latest)

[官网](https://1752370874-blip.github.io/wordisle/) · [GitHub Releases](https://github.com/1752370874-blip/wordisle/releases/latest) · [v4.0.4 更新说明](https://github.com/1752370874-blip/wordisle/releases/tag/v4.0.4) · [Android 仓库](https://github.com/1752370874-blip/wordisle-android)

</div>

---

从词书选词，用翻卡、选择、填空、拼写或听写练习，再按到期提醒复习。词库、已有阅读内容和学习进度都可离线使用。需要在本机运行 AI 伴学、翻译或增强语音时，可另装离线增强包。

<!-- closed-source release page -->
> [!IMPORTANT]
> **本仓库是闭源（专有）软件的发布与下载页**，仅包含 README、许可协议与下载页（index.html），**不提供源代码，也不在任何公开渠道提供源码**。
> 仅许可免费下载与使用；禁止复制、修改、再分发及商业使用。条款见 [LICENSE](LICENSE)。

## 下载

最新版本 **v4.0.4**（2026-12-06）· [全部历史版本](https://github.com/1752370874-blip/wordisle/releases)

| 文件 | 大小 | 下载 |
| :-- | --: | :-- |
| `SHA256SUMS-4.0.4.txt` | 286 B | [下载](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/SHA256SUMS-4.0.4.txt) |
| `WordIsle-4.0.4-Setup-x64.exe` | 450.7 MB | [下载](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/WordIsle-4.0.4-Setup-x64.exe) |
| `WordIsle-4.0.4-win-x64.zip` | 470.3 MB | [下载](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/WordIsle-4.0.4-win-x64.zip) |
| `WordIsle-OneClick-Deploy.cmd` | 15 KB | [下载](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/WordIsle-OneClick-Deploy.cmd) |

<sub>共 7 个版本、29 个文件，见 [Releases](https://github.com/1752370874-blip/wordisle/releases)。下载页：<https://1752370874-blip.github.io/wordisle/></sub>

---
## 下载与安装

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| **[WordIsle-4.0.4-Setup-x64.exe](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/WordIsle-4.0.4-Setup-x64.exe)** | 451 MB | **推荐**：Windows 安装包，双击按提示安装；升级自动关闭旧进程并保留本机账号与学习记录 |
| [WordIsle-4.0.4-win-x64.zip](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/WordIsle-4.0.4-win-x64.zip) | 470 MB | **绿色版**：解压后双击 `WordIsle.exe`，不写安装记录 |
| **[WordIsle-v4.0.0-android.apk](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.3/WordIsle-v4.0.0-android.apk)** | 40.4 MB | **Android 原生版**：Kotlin + Jetpack Compose（Android 8.0+），120Hz 液态玻璃动效，支持扫码一键迁移电脑账号与词库、同局域网 TLS 加密双向互传 |

**安装版**：双击安装包 → 选择安装位置（默认 `%LOCALAPPDATA%\Programs\WordIsle`）→ 打开词屿 → 注册本机账号。安装包与绿色版已内置全部词书、全文数据、断句与轻量语音 / 翻译模型，核心功能完全离线。

**绿色版**：解压到任意目录（例如 `D:\词屿体验版`）→ 双击 `WordIsle.exe`。请保留整个文件夹，本地模型和运行组件都在 `resources` 里。

**Android 版**：手机安装 APK 后，在电脑端「设置 → 手机局域网同步」开启监听并用手机扫码，即可通过 TLS 指纹加密通道一键迁移电脑账号、FSRS-4.5 学习进度与已选词书；两端均支持完全离线背词，同 Wi-Fi 下随时双向无损合流（源码与云端自动打包见 [wordisle-android](https://github.com/1752370874-blip/wordisle-android)）。

**macOS**：桌面测试版已下架。仍可使用[在线网页版](https://1752370874-blip.github.io/wordisle/study/)。


## 离线增强包

可选下载，提供 Qwen3-4B 本地伴学与对话、Hy-MT2 英译中、Whisper 英语识别，以及 Pocket English 的 Alba 音色。Windows 版的模型分卷合计约 4.0 GB（3.73 GiB）。

### Windows

[一键部署脚本](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/WordIsle-OneClick-Deploy.cmd)会检查或安装应用，然后下载、校验并解压三个分卷。

手动部署时，把三个分卷放到同一目录，用 [7-Zip](https://www.7-zip.org/) 打开 `.001` 解压。把「词屿离线增强包」与词屿程序文件夹放在同一父目录，再打开词屿。

模型文件：[第 1 卷](https://github.com/1752370874-blip/wordisle/releases/download/v3.9.56-preview/WordIsle-3.9.56-enhance-models.zip.001) · [第 2 卷](https://github.com/1752370874-blip/wordisle/releases/download/v3.9.56-preview/WordIsle-3.9.56-enhance-models.zip.002) · [第 3 卷](https://github.com/1752370874-blip/wordisle/releases/download/v3.9.56-preview/WordIsle-3.9.56-enhance-models.zip.003) · [分卷校验值](SHA256SUMS.txt) · [v4.0.4 下载校验值](https://github.com/1752370874-blip/wordisle/releases/download/v4.0.4/SHA256SUMS-4.0.4.txt)

---


## v4.0 系列更新

**v4.0.4** 背词页新增「上一个词」，可查看释义、音标、例句并试听；修复外刊双语对照和词卡光圈偏移。

- **FSRS-4.5 自适应间隔重复**：为每个单词独立维护稳定性与难度，按遗忘曲线动态调度复习（最长 180 天），平滑兼容 3.9.x 历史记录。
- **本地/API 流式伴学**：Qwen3-4B 与在线 API 均支持逐字流式响应，降低等待感；支持 `WORD_ISLE_GPU=1` 可选硬件加速。
- **翻译与语音管线重构**：离线增强包启用时优先走 Hy-MT2-1.8B 并消除冗余重试；神经语音打断保留热 Worker 与 24 条 LRU 缓存、零拷贝 Blob WAV 播放、货币与连字符复合词规整；麦克风支持 44.1/48 kHz 自动重采样至 16 kHz。
- **性能、安全与体积优化**：首屏脚本 `defer` 非阻塞加载、扩展词典 4 分片 LRU 回收、文章词汇地图词形还原、主界面严格 CSP 与 `sandbox: true`、日志轮转与崩溃重载；无损瘦身约 69 MB（安装包 450 MB，绿色版 484 MB）。

完整说明见 [docs/使用说明-4.0.0.md](docs/使用说明-4.0.0.md)。

---


## 功能

- **口语对练与情景练习**：本地英语识别 + 小屿语音回复，支持打断、纠错与场景化表达练习。
- **词书与间隔复习**：支持 CET-4/6、考研、雅思、托福、GRE 等词书。FSRS 根据每个词的答题表现调整间隔。到期词会进入复习安排。
- **770,610 条离线词条**：中英互查，常用 65,000 条支持中文反查；音标、词性、释义、例句离线可用。
- **外刊订阅与全文阅读**：16 个来源频道，150 篇经完整性校验的官方全文，6/12/24 小时自动检查，最多 1500 条公共缓存。
- **本地 AI 伴学**：小屿讲解、全文翻译与逐段讲解、听力解析；本地推理不外发资料，选 API 模式时才按界面提示发送。
- **多音源朗读**：单词可试听英 / 美音与 0.5–2.0 倍语速，整句用微软在线神经语音或百度翻译，断网自动回退系统语音；高亮逐词跟随。
- **四种学习模式**：智能记忆、无痛速刷、选义强化与语境拼写，支持音节提示与可选拼写巩固。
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

---

## 许可

专有软件许可协议（EULA）：**仅许可免费下载与使用**，禁止复制、修改、再分发及商业使用。完整条款见 [LICENSE](LICENSE)。

© 2026 1752370874-blip（岁月在天河）。保留所有权利。
