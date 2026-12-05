# 构建 Apple 芯片版词屿

需要搭载 Apple 芯片的 Mac、Xcode Command Line Tools 和 Node.js 22。构建脚本下载并校验项目配置指定的 Electron 运行时，安装 Mac ARM64 推理依赖，再生成 DMG。

```bash
bash desktop/macos-build/build-macos.sh
bash desktop/macos-build/verify-macos.sh
```

DMG 位于 `desktop/macos-build/dist-mac/`。普通构建使用临时签名，供开发测试。验收会把应用复制出 DMG，检查 macOS 对应用包的识别，再通过 LaunchServices 打开。

公开发行时，在 GitHub 的仓库 Secrets 配置 `MAC_CERT_P12_BASE64`（Developer ID Application 证书）、`MAC_CERT_PASSWORD`、`APPLE_ID`、`APPLE_TEAM_ID` 和 `APPLE_APP_PASSWORD`（Apple 专用密码）。在 Mac 构建工作流中开启 `notarize`。工作流会签名、公证、附加公证票据，并验证 Gatekeeper 接受后再生成可发版的产物。证书和密码由 Apple Developer 账号持有人配置。

在 Apple 芯片上验证增强包时执行下方命令。它会将真实分卷部署到隔离的临时目录，并用安装包里的 Electron 加载本地模型。

```bash
bash desktop/macos-build/verify-offline-macos.sh
```

普通用户可按 [README 的 macOS 部署步骤](../../README.md#离线增强包)安装。账号和学习记录保存在 `~/Library/Application Support/WordIsle-Contest-Preview`，增强模型存放在独立的 `~/Library/Application Support/WordIsle/offline-v3.9.56/models`。换设备时可在设置中导出或导入备份。
