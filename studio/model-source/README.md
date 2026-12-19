# 小橘和林老师的 Live2D 模型

两位角色使用工作台自有的半身素材。模型各有 20 个参数、10 个动作、7 个表情、两组物理摆动。产物为 Cubism 运行时模型，未生成 .cmo3 建模工程。肩、肘是连续网格上的独立参数，手保持握拳。发梢和衣摆使用局部形变，适合正面和小角度侧转。半身下缘建议使用桌子等前景遮挡。

## 在本机重新生成

1. 在项目根目录执行 `node studio/model-source/build.mjs`。需要 Node.js、sharp 和 fflate。脚本读取 studio/assets 内原画，写入 Live2D/小橘、Live2D/林老师和各自的 ZIP。模板参数、外观和动作分别在 puppets.mjs、atlas.mjs、clips.mjs 内。
2. 启动幕序后，执行 `node studio/model-source/show.mjs --short --movie`。脚本通过工作台导入两个 ZIP，更新示例工程、视频和试演页的播放地址。执行 `node studio/model-source/show.mjs --movie` 可导出原八镜版本。执行时不会改写 current.json。单独执行 `node studio/model-source/show.mjs` 可在 studio/data/live-check 内生成姿势检查图。
3. 新工作台安装 Live2D 并重启后会自动读取两个示例 ZIP。自定义模型需另行导入，或连同 studio/data/media 文件夹一起迁移。试演页使用 samples/preview.mp4。

## 资源与工具

- 第一张贴图直接复用 studio/assets/parts.png 或 teacher.png，第二张为在代码里绘制的五官、镜框和衣物。动作、表情、形变关键点和物理设置均为这两套模型单独生成。
- 二进制输出使用 [Stretchy Studio 的 moc3writer](https://github.com/MangoLion/stretchystudio/blob/24a83a27ba43e43e9d2e3de5e33994594e6199c2/src/io/live2d/moc3writer.js)，MIT 许可证见 LICENSE-Stretchy.txt。本地增加了 keyforms 回调，由 mesh.mjs 写入多维参数关键形态。
- 运行验证使用工作台的 Live2D Cubism Core for Web 和 Web Framework。未测试第三方直播软件与其他版本的 Cubism。
