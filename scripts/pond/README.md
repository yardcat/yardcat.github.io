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

## 共同进度

方塘始终读取服务器的 `data/pond.json`。旧本机存档 `pond:care:v1` 保留在浏览器中，不再读写，也不会自动合并。打开方塘即可游玩。浏览器在 `pond:client:v1` 保存随机编号，用来区分「我」与「同伴」。编号不用于账号验证，所有访问者共用进度。旧渔记仅显示动作和结果。

- `together.js` 在前台订阅 `/api/pond/live`。进入或重连会收到完整快照，写入成功后服务端主动推送进度。离开前台时断开。在线状态按浏览器编号去重，服务端只通知是否有同伴在线。小船是同伴在线的提示，不同步对方的实际位置。
- `/api/pond` 接受动作，按版本检查后由服务端结算。收竿用随机编号去重，最近 24 条渔记包含钓鱼、升级、买卖、烹饪和挥手记录。两人同一时间收线都可入篓，消耗库存或渔钱时遇到版本冲突会先更新数据。事件流不可用时可以在渔记中手动同步。
- 更新 `server/`、`progress.mjs`、`rules.mjs` 或 `fishery.mjs` 后，发布时需要重启 garden 服务。

## 第一人称渔场

从方塘选择「钓鱼」时按需载入 `pond/fish-world.js`。渔场直接用 Three.js 生成网格，不需要运行 Blender。渔场需要 WebGL 2，画卷模式仅用于原方塘。关闭渔场时释放水面反射纹理、阴影和场景网格，暂停期间保留方塘原视角。

- `fish-models.js` 提供鱼身截面、鳍、花纹和共用几何体。每个可动部件单独合并网格，转轴留在父节点。
- `fish-coast.js` 用同一套坐标摆放河海景物和栈桥。水面为 Y = 0，垂钓朝向 −Z。镜像相机仅绘制第 1 层景物。
- `fish-rod.js` 根据握把、竿尖和落水点重排竿身与钓线。收线和镜头共用桥头落点。
- `fish-table.js` 以台面为局部原点摆放食堂、灶具和菜品。`fish-guests.js` 的服饰顺序与 `fishery.mjs` 的客人顺序一致。
- `fishing.js` 管理操作步骤和提示。渔获在收线完成时写入，上菜时才扣库存并结算。鱼种、价格和存档字段仍由 `fishery.mjs` 管理。

更新引擎导出清单时，用 `build.sh` 中的 esbuild 步骤重新生成静态文件，并同步更新方塘和渔场所有引用的版本参数。新增渔场模块需要逐个加入 `server/server.mjs` 的 `POND_ASSETS`，发布时重启 garden。
