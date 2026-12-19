# SceneTempo Studio · 幕序动画

在 Windows 本地把中文故事编排成二维动画短剧。用角色和场景库生成分镜，在画面上拖动人物，调整动作、表情和镜头，最后导出带字幕和中文配音的 MP4。

![小橘与林老师的双人场景](samples/cover.jpg)

[查看 12 秒示例短片](samples/preview.mp4) · [使用指南](幕序动画-使用说明.md) · [小橘与林老师的模型](Live2D/README.md)

## 启动

使用 Node.js 22.12 或更高版本，在项目目录中执行以下命令。

```powershell
npm ci
npm start
```

浏览器会打开 [本地工作台](http://127.0.0.1:4176/)。以后也可以双击 `启动幕序.cmd`。从「项目 → 载入《小橘的午后》」开始，点击播放或按空格键。退出时选择「项目 → 保存并关闭本机服务」。

- **分镜**　内置离线规则。可选 Codex 或 Antigravity，需要另外安装并登录对应 CLI。选择在线导演并生成分镜时，故事、角色名、场景名和动作选项会交给该工具处理，可能消耗账户额度。
- **配音**　使用 Windows 中文语音包。暂时没有安装语音包时，可在设置中关闭配音。
- **导出**　使用已安装的 Chrome 或 Edge 和 FFmpeg。把 FFmpeg 加入 PATH，或用环境变量 `SCENETEMPO_FFMPEG` 指向 ffmpeg.exe。导出文件在 `studio/exports/`。
- **保存**　当前工程和导入的素材位于 `studio/data/`，仅保留在本机。跨设备迁移时请同时复制项目 JSON 和 `studio/data/media/`。

## 可选的 Live2D 试演

基础骨骼角色无需安装 Cubism。运行 Live2D 模型前，请先阅读 [Live2D Open Software License](https://www.live2d.com/eula/live2d-open-software-license-agreement_en.html) 和 [Live2D Proprietary Software License](https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html)。认可相关条款后，关闭工作台并执行以下命令。

```powershell
npm run setup:live2d
npm start
```

安装脚本使用 curl 获取官方 Framework 5-r.5 和 Web Core 06，校验 SHA-256 后在本机构建。可通过 `npm run setup:live2d -- <框架ZIP> <Core脚本>` 使用相同版本的离线文件。启动后打开[独立试演页](http://127.0.0.1:4176/live-preview.html)切换动作，或从「项目 → 载入《举手的理由》」编辑双人短剧。

## 开发与验证

| 目录 | 内容 |
| --- | --- |
| `studio/` | 工作台、渲染、配音、分镜与本地服务 |
| `src/core/` | Rigby2D 骨骼与场景运行时 |
| `studio/model-source/` | 两套半身模型的网格、五官、动作与物理设置 |
| `Live2D/` | 两个可直接导入的 ZIP |
| `samples/` | 示范短片与封面 |
| `scripts/`、`test/` | 可选运行库安装和自动化测试 |
| `docs/` | 初期产品设计记录 |

```powershell
npm test
npm run test:ui
npm run test:live -- "Live2D/小橘.zip" --export
```

浏览器测试使用独立工程和 Chrome。最后一项还需要 Live2D、中文语音与 FFmpeg。详见[模型构建说明](studio/model-source/README.md)。

## 第三方组件

- [Rigby2D](https://github.com/jaisurya-dev-art/rigby2d/tree/d073a787bac5f4545b0e7baf3172d0ae1a1256b7/src/core) 的运行时按 [MIT](LICENSE-MIT) 或 [Apache-2.0](LICENSE-APACHE) 许可保留。根目录这两份许可对应上游引擎。
- [Stretchy Studio](https://github.com/MangoLion/stretchystudio) 的 moc3writer 保留 [MIT 声明](studio/model-source/LICENSE-Stretchy.txt)，本项目增加多维关键形态写入。
- Cubism SDK 运行文件由使用者按需安装。发布、分发或商业使用前，请分别核对 SDK 和所用素材的授权。
