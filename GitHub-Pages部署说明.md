# GitHub Pages 部署

将本压缩包中的文件解压后上传，ZIP 本身不能作为网页发布。

## 已有 Pages 站点

将 index.html、完整 assets/ 和 .nojekyll 放进现有发布目录；如果发布来源是仓库根目录，就上传到根目录；如果来源是 /docs，就上传到 docs/。保留站点现有 CNAME（如有），无需改动现有 Pages 发布流程。

## 从分支首次发布

在仓库 Settings → Pages 中选择 Deploy from a branch，选择对应分支及 /(root) 或 /docs，保存。发布后通过 Pages 提供的 HTTPS 地址访问。

所有资源采用相对路径，可部署在 https://用户名.github.io/仓库名/ 或自定义域名。请保持文件名大小写与目录结构不变。

## 数据加载

- 首次访问：HTML 约 159 KiB，检索 Gzip 约 769 KiB；浏览器解压，无需服务器接口。
- 不支持原生 Gzip 解压的旧浏览器自动改用 JSON 备用文件。两个文件都需上传。
- 原文排版约 4.64 MiB，仅点击时加载；15 张 WebP 图片继续按需显示。
- 不要直接双击本地 HTML 作为部署验证，请通过网站地址访问。

.nojekyll 用于跳过默认 Jekyll 处理；已使用自有构建流程的站点请将这些文件作为静态产物发布。

官方说明：https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
