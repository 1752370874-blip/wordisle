## 词屿 4.0.0 正式版

词屿迎来 **4.0.0** 里程碑更新：全面升级 **FSRS-4.5 自适应间隔重复算法**、**本地/API 大模型流式输出**、**翻译与语音管线重构**、**全采样率麦克风重采样**、**安全沙箱加固**与 **无损体积瘦身**（安装包从 492 MB 降至 **450 MB**，绿色版从 527 MB 降至 **484 MB**）。

### 本次核心升级

- **FSRS-4.5 自适应间隔重复**：告别固定天数序列，为每个单词独立维护记忆稳定性（$S$）与难度（$D$），按遗忘曲线动态拉长复习间隔（最长 180 天），自动平滑迁移所有旧版 3.9.x 学习记录。
- **AI 伴学流式输出（Streaming）**：本地 Qwen3-4B（`onTextChunk`）与在线 HTTPS API（SSE）均已支持逐字实时显示，大幅降低首字等待感；并预留 `WORD_ISLE_GPU=1` 硬件加速入口。
- **翻译引擎路由重构**：安装离线增强包后优先调用 `Hy-MT2-1.8B` 高精度翻译，未安装时自动走内置 `OPUS-MT`；消除确定性 OPUS-MT 的无效复核重试，翻译记忆库改为异步按需加载。
- **神经语音与麦克风体验大幅升级**：
  - 打断朗读或切句不再销毁热 Worker 与音频缓存（缓存扩至 24 条），切换英/美口音单实例常驻减少约 109 MB 内存；
  - 音频传输改为零拷贝 `ArrayBuffer` + `Blob URL` 自动释放，支持 `$`/`€`/`£`/`¥`/`&`/`/`、连字符复合词与所有格规整；
  - 麦克风 AudioWorklet 内置线性插值重采样至 16 kHz，兼容 44.1 / 48 kHz USB 声卡与蓝牙耳机。
- **启动性能、内存与学习细节优化**：
  - 首屏脚本改为有序 `defer` 非阻塞加载，扩展词典支持 4 分片 LRU 回收；
  - 加密存盘防抖调优（800 ms）、账号附件与导出改为异步 I/O、外刊缓存消除高频同步读盘与写放大；
  - 「文章词汇地图」接入词形还原，自动识别复数、过去式和分词变形。
- **安全加固、崩溃恢复与无损瘦身**：
  - 主界面补齐严格 CSP 与显式渲染沙箱 `sandbox: true`，主进程日志异步化并支持 1 MB 自动轮转，新增渲染进程异常弹窗重载与完整退出清理；
  - Windows 安装器支持升级时自动关闭旧进程（`CloseApplications=yes`）；无损裁剪多余运行库与 gzip 压缩训练语料，安装包直降约 42 MB。

### 下载

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| **WordIsle-4.0.0-Setup-x64.exe** | 450 MB | **推荐**：Windows 安装包，双击按提示安装，桌面与开始菜单自动创建快捷方式 |
| **WordIsle-4.0.0-win-x64.zip** | 484 MB | 绿色版：解压后双击 `WordIsle.exe`，不写安装记录 |
| **WordIsle-OneClick-Deploy.cmd** | 14 KB | 新手一键部署脚本：自动安装词屿 4.0.0 并部署离线增强包 |
| **离线增强包（3 卷，通用）** | 共 3.73 GB | 可选：Qwen3-4B、Hy-MT2、Whisper small、Pocket English，直接复用 [v3.9.56-preview 增强包分卷](https://github.com/1752370874-blip/wordisle/releases/tag/v3.9.56-preview)（已安装旧版增强包的用户无需重新下载） |

### 校验（SHA-256）

```
1e12258f6a63291236fb2182daf820f81243449bee8dc7b8856139c7ae78647f  WordIsle-4.0.0-Setup-x64.exe
a054cd38494d159abd72fb03d67bde8f88b9de3d6d69e2fb27300a603b05f96e  WordIsle-4.0.0-win-x64.zip
db6c957590e26bceb4d4d4954681c1c4f73608fe33d93769357aab495c51a139  WordIsle-3.9.56-enhance-models.zip.001
9c68428d8be6bfb0407d0e5006eeb5f0c64d8de2d6414330adcf59632114f3cc  WordIsle-3.9.56-enhance-models.zip.002
d1edeb3a9a9e1473062d0fd8a0ee9ed4e2bf66a3b319176d9b5170e3522d21b5  WordIsle-3.9.56-enhance-models.zip.003
```

### 系统要求与说明

- Windows 10 / 11 x64（最低 10.0.19041），建议 8 GB 内存以上（16 GB 更稳），不需要独立显卡。
- 沿用本机独立数据目录 `%APPDATA%\WordIsle-Contest-Preview`，从 3.9.x 升级自动保留账号、学习记录与 FSRS 平滑迁移。
- 可执行文件未购买 CA 代码签名证书，SmartScreen 提示「未知发布者」时点击「更多信息 → 仍要运行」即可。
