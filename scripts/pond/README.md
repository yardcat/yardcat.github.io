# 一亩方塘的三维素材

站点直接读取 `pond/garden.glb` 和 `pond/vendor/three-r180.js`。日常开发和部署都无需安装建模工具或打包网页。

## 重制模型

在仓库根目录运行 `sh scripts/pond/build.sh`。脚本使用 Blender 5.2 的 Python 接口制作场景，并在临时目录安装指定版本的 Three.js、esbuild 和 gltfpack。macOS 默认使用应用程序目录中的 Blender，其他位置用 `BLENDER` 环境变量指定可执行文件。

- `garden.py` 以 Y 轴向上建模，在写入 Blender 时转换坐标。模型基准边长为 8，水深为 3。`scene.js` 按 `pondScale` 将长宽拓展到 9.6，按 `waterDepth` 将水深增至 4。水面位于 Y = 0，池底位于 Y = −4。
- 导出时保留顶点颜色、骨架和节点名。压缩时使用 `-kn` 和 `-vpf`，确保 `scene.js` 可以按名称定位船、灯、树和猫狗骨架。
- `vendor.js` 是引擎导出清单。变更 Three.js 或 Meshoptimizer 版本时，需同步更新静态资源文件名、引用、许可说明和服务端白名单。
- 替换模型后需更新 `pond/pond.js` 的模型版本参数，以及 `pond/index.html` 的入口版本。

## 运行时

`scene.js` 管理相机、光照和骨架。水下鱼群由 `koi.js` 驱动，`tide.js` 负责倒影、折射与焦散。无 WebGL 2 或模型加载失败时，`water.js` 和 `shoal.js` 提供画卷模式。

本机存档沿用 `pond:care:v1`。共享方塘使用 `/api/pond`，按同一把版本锁更新独立的 `pond.json`，所有访客共用。两种模式都读取 `pond/rules.mjs` 的照料规则。更新这个模块或后端时，发布后需要重启 garden 服务。
