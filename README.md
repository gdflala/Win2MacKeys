# Win2MacKeys — Windows 转 Mac 快捷键助手

一款轻量级原生 macOS 菜单栏工具。专为从 Windows 切换到 macOS 的用户打造：按一下组合键即可呼出悬浮面板，把**当前系统与当前前台软件最常用的快捷键排在最前列**，并附上原 Windows 按键对照。

零外部依赖，无需安装 Xcode，纯 macOS 原生框架（JXA + Cocoa + WebKit + Accessibility API）构建。

## ✨ 核心特性

- **随时热键呼出**：
  - 默认支持 **`⌥ + /`**（Option + `/`）与 **双击 `⌘ Command`** 呼出，按 `Esc` 或点击面板外立即隐藏并切回原软件。
  - 可在设置面板切换为 `⌘ + ⇧ + /`、`⌃ + ⌥ + Space`、`⌃ + ⇧ + K`，或开启 **长按 `⌘` (0.6 秒)** 呼出、**开机自动启动**。
- **常用的排在前列**：
  - 内置 39 条高频系统必背快捷键（复制粘贴、纯文本粘贴 `⌥⇧⌘V`、区域截图到剪贴板 `⌃⌘⇧4`、锁屏 `⌃⌘Q`、同应用切窗口 `⌘\`` 等）与常见软件精选库（访达 Finder、Chrome、Safari、IntelliJ IDEA、VS Code / Antigravity、飞书 Lark、Terminal）。
  - 支持 **`★` 置顶收藏** 与 **点击频次加权**，常用项自动排在最前面。
- **点击条目直接执行（即查即用）**：
  - 选中或搜索到目标命令后，**直接点击条目**（或用 `↑` / `↓` 选中后按 `Enter`），面板会自动隐藏切回原软件，并立即向当前软件发送对应快捷键（或直接通过 `AXPress` 触发对应菜单项，需开启辅助功能权限）。
- **实时扫描当前软件可用快捷键**：
  - 自动识别当前正在使用的前台软件；开启「辅助功能」权限后，通过 `AXUIElement` 实时读取当前软件顶部菜单栏中所有可用快捷键，并把常见操作自动提权排序。
- **Windows → Mac 双向检索与避坑对照**：
  - 支持直接搜索 **中文功能**（如 `截图`、`锁屏`、`重命名`）或 **原 Windows 快捷键**（如 `ctrl+c`、`alt+tab`、`f2`、`prtsc`、`win+l`）。
  - 内置 **Win → Mac 差异指南**（如 `⌘W` 关窗口 vs `⌘Q` 彻底退出、`⌘C` + `⌘⌥V` 剪切移动文件、`Return` 改名 vs `⌘↓` 打开文件、`Fn + ⌫` 向后删除）。

## ⌨️ 常用操作速览

| 操作 | 方式 |
| :--- | :--- |
| **呼出 / 隐藏面板** | `⌥ + /` 或 **双击 `⌘ Command`**（可在设置中修改或开启长按 `⌘`） |
| **检索命令** | 打开面板直接输入中文功能名或 Windows 快捷键（如 `ctrl+c`、`f2`） |
| **直接执行命令** | **鼠标点击条目**，或按 `↑` / `↓` 选中后按 **`Enter`** |
| **置顶常用项** | 点击条目左侧 **`☆`** 变为 **`★`** |
| **关闭面板** | 按 **`Esc`**、点击右上角 `Esc 关闭` 或点击面板外区域 |

## 📦 安装与使用（直接下载）

1. 前往本仓库右侧 **Releases** 下载最新的 `Win2MacKeys.app.zip` 并解压。
2. 将 `Win2MacKeys.app` 拖入 **应用程序（`/Applications`）** 文件夹。
3. **首次打开提示处理**：由于应用使用本地自签名、未经 Apple 公证，首次打开如提示“无法验证开发者”，请在 **系统设置 → 隐私与安全性** 点击“仍要打开”，或在终端运行一次：
   ```bash
   xattr -cr /Applications/Win2MacKeys.app
   ```
4. **开启辅助功能权限**：打开软件后点击顶部黄色提示条中的 **「去系统设置开启」**，在 **系统设置 → 隐私与安全性 → 辅助功能** 中打开 `Win2MacKeys`，即可在任意软件中用全局组合键呼出、实时读取当前软件菜单快捷键，并支持点击直接执行命令。

## 🛠️ 从源码编译

无需安装 Xcode 或任何第三方包管理器，在任意 macOS 终端直接运行：

```bash
git clone https://github.com/gdflala/Win2MacKeys.git
cd Win2MacKeys
./build.sh
```

执行后会在当前目录生成 `Win2MacKeys.app`（`build.sh` 会自动完成 `osacompile` 打包、配置 `Info.plist`、ad-hoc 签名并重置旧 TCC 权限记录）。

如需打包用于分发的压缩包：

```bash
ditto -c -k --sequesterRsrc --keepParent Win2MacKeys.app Win2MacKeys.app.zip
```

## 📁 目录结构

```text
Win2MacKeys/
├── build.sh             # 一键编译与签名脚本
├── src/
│   ├── main.js          # JXA 原生菜单栏、全局热键、AXUIElement 扫描、命令执行与窗口管理
│   ├── ui.html          # 悬浮 HUD 面板界面、搜索与排序逻辑
│   └── shortcuts.json   # Windows -> Mac 键位映射与高频快捷键库
├── LICENSE
└── README.md
```

## 📄 License

[MIT](./LICENSE)
