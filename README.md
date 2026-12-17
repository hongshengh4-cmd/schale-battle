# 第一幕 · 夏莱争夺战

**[打开游戏](https://hongshengh4-cmd.github.io/schale-battle/)** · [查看部署记录](https://github.com/hongshengh4-cmd/schale-battle/actions) · [下载当前发布版](https://github.com/hongshengh4-cmd/schale-battle/archive/refs/heads/gh-pages.zip)

《夏莱争夺战》移动联动组队版的静态网站。浏览器直接运行游戏；无需打包、安装 npm 依赖、启动游戏后端或配置数据库。11 名学生、9 种人数搭配、剧情任务、自由试射、第一人称和肩后视角均保留。除玩家本人外，其余成员由 AI 操作，不是在线联机。

## 逐人三命

九种人数搭配都使用同一套规则。每名角色有 **3 次机会**，个人失分从 `0/3` 开始。每次倒地失 1 分，前两次会复活，第三次达到 `3/3` 时出局。**对方全员淘汰即获胜**，只要双方都还有未出局的成员，对战就会继续。

- 对战面板中央显示双方剩余人数，左边是我方，右边是对方。等待复活的成员仍计入人数。头像旁显示耐久、复活倒计时或「出局」，下方的分数表示个人已失去的机会。
- 你出局后，镜头会自动跟随仍在场的队友。队友全部等待复活时会暂时停留在原画面。
- 结算页显示每队剩余人数或「全员出局」，并分别列出每名角色的击倒数和失分。因场地伤害倒地也会失 1 分，任何人都不会因此获得击倒记录。

## 本地预览

Windows 安装 Node.js 后，双击仓库根目录的 **`preview.cmd`**。浏览器会打开本机页面，保留预览窗口，按 `Ctrl+C` 可关闭。也可以在仓库根目录运行：

```sh
node tools/preview.mjs
```

在浏览器中打开终端打印的本机地址。要模拟项目部署在子路径下的情况，运行 `node tools/preview.mjs --subpath`。本地预览只监听 `127.0.0.1`。

不要用 `file://` 双击 `index.html` 试玩：它要通过 HTTP(S) 请求拆分后的脚本和角色资源。需要双击直接离线运行时，请使用另行保留的移动联动版单文件 HTML。建议使用支持 WebGL 2 和 DecompressionStream 的浏览器并开启硬件加速。

## 用 GitHub Desktop 更新线上版本

本仓库在 `main` 分支开发，GitHub Pages 从 `gh-pages` 分支的根目录发布。只推送 `main` 不会更新线上游戏。

1. 在 GitHub Desktop 中选中 `schale-battle`，切换到 `main`。预览并检查改动后，点击 **Commit to main** 和 **Push origin**。
2. 切换到 `gh-pages`，在 **Branch → Merge into current branch…** 中选择 `main`，确认合并，再点击 **Push origin**。
3. 回到 `main` 继续开发。在上方的部署记录中确认最新一次 **pages build and deployment** 完成后，打开游戏链接刷新验证。

## 在其他仓库或平台部署

站点入口是根目录的 `index.html`。静态资源使用相对地址，可放在域名根目录，也可放在项目子目录。无需设置域名、构建命令或额外环境变量。

### 推送到自己的空仓库

在托管平台创建一个空仓库。在本地仓库目录打开终端，将下列占位符替换为自己的仓库地址，再推送：

```sh
git remote add origin <你的空仓库地址>
git push -u origin main
```

如果已设置 `origin`，先用 `git remote -v` 确认目标，不必重复添加。目标仓库已有内容时，请先合并历史，不要强制覆盖。

### 为新仓库设置 GitHub Pages

1. 推送后，确认 `main` 分支根目录能直接看到 `index.html`、`.nojekyll` 与资源目录。
2. 在仓库的 **Settings → Pages** 中，选择 **Deploy from a branch**，发布源设为 **`main` / `/(root)`** 并保存。
3. 等待部署完成，打开 Pages 显示的站点地址，不是仓库的文件浏览链接。

### 使用 ZIP 或其他静态托管

解压后上传文件和目录，确保 `index.html` 在发布目录最外层。不要只上传 ZIP 或 HTML。请保留路径及文件名大小写，特别是 `assets/models/` 中的 `.glb.gz` 文件。部署只需要 `index.html`、`.nojekyll`、`src/`、`styles/`、`vendor/`、`assets/` 和 `licenses/`。不要上传 `.git/`。

## 修改与验证

- `src/roster.js`：编成页、配音、角色加载及进入对战。
- `src/teams.js`：组队逻辑、AI、复活、个人失分与出局结算。
- `src/city.js`、`src/first-person.js`：街区和第一人称动作。
- `src/assets.js`：模型按需加载，处理压缩文件及服务器已解压的响应。
- `styles/`：基础样式、界面主题、队伍和加载页。
- `vendor/`：从原 HTML 分离出的引擎、模型加载器和界面动效；`index.html` 内经典脚本的顺序不可随意更改。
- `assets/`：模型、头像、立绘、语音、天空和界面素材。资源不依赖第三方 CDN。

运行 `node tools/check.mjs` 检查入口引用、脚本语法、资源文件名大小写、模型与语音文件。发布后建议再试一次 3v3 开局和返回编成。若模型请求返回网页或 404，请检查发布目录、文件名及服务器对 `.gz` 的处理。

## 署名

本项目是非官方同人试玩，基于提供的游戏文件整理。素材出处见游戏内「制作资料」；保留了 [界面及动效许可](licenses/ui.txt) 与 [Three.js 及 GLTFLoader 许可](licenses/three.txt)。这些许可只涵盖相应组件，不代表游戏中的角色、立绘、模型或音频均可自由再分发。公开发布前请确认素材的使用许可。

## 正文联动入口

角色卡使用 `story/index.html`，普通网站仍使用根目录入口。联动页只接受嵌入窗口通过独立 MessageChannel 传入的一次性模式与阵容。地址片段仅含随机会话编号。游戏页不会接收完整聊天正文。

对战模式为 `1v1` 至 `3v3`，`party.names` 与 `party.heroes` 分别为我方和对方的玩家名、角色简称二维数组。我方第一位为本人，角色留空等待选择。任务与试射分别使用 `mission` 和 `range`，无需阵容。收起游戏会暂停对战，返回后可继续。手机横屏布局由承载游戏的窗口负责。

联动版沿用根目录的模型、素材、运行时及通用逻辑。变更选人、触控或队伍逻辑时，请同步检查 `story/` 下对应文件以及游戏主入口。
