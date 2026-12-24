# Christmas Eve · 圣诞快乐，新年快乐

## 香港 Ubuntu 实例一键部署

已有仓库和照片时，先完成下方第 1 步的域名解析和端口设置。在香港服务器执行以下命令，把 `gift.example.com` 换成已解析的域名。第一次运行后会记住域名，后续只需在项目目录执行 `bash deploy.sh --update`。

```bash
cd ~/christmas-eve
getent ahostsv4 gift.example.com  # 检查是否指向本机的公网 IPv4
bash deploy.sh --update gift.example.com
```

`--update` 会执行 `git pull --ff-only` 并运行新版本部署脚本。只执行 `git pull` 不会切换网站。脚本从仓库里的 Preview.html 生成私密版并剔除示例照片。服务器不需要 Node、Docker 或数据库。

1. 先把你拥有的域名（例如 gift.example.com）的 A 记录指向香港实例公网 IPv4。若配置了 AAAA，也应指向可用的本机 IPv6。放行公网 TCP 80 和 443，SSH 只向自己的管理地址开放。裸 IP 的 HTTP 页面无法提供这个项目需要的 Web Crypto 环境。
2. 用同一个拥有 sudo 权限的普通账户在服务器的家目录操作。公开仓库用 HTTPS 拉取，无需 GitHub 登录或部署密钥。已有仓库时跳过克隆步骤。
3. 在项目的 **photos/** 下放九张图，命名为 **1.jpg、2.jpg、…、9.jpg**。支持 1.jgp 笔误、01.jpg 旧命名和 jpeg、png、webp，不允许重复编号。只有 .gitkeep 时请直接把九张图放进去。可选复制 messages.example.json 为 private/messages.json 自定义称呼、九段图注和贺卡，默认已经配好圣诞和新年祝福。
4. 首次执行时输入已解析的域名。请使用你自己的域名替换示例值。

```bash
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/Hjb1996/christmas-eve.git
cd christmas-eve
# 用 SFTP 把九张图片上传到这里的 photos/ 后执行
bash deploy.sh gift.example.com
```

也可以直接运行 `bash deploy.sh`，首次交互输入域名，之后会记住它。建议使用 Ubuntu 24.04 或 26.04 的干净实例。脚本按需安装 Caddy、Python 图片和加密库。它不会升级整个系统或开放防火墙。已有 Nginx、Apache 或其他服务占用 80/443 时应先处理冲突。

### 微信分享

如果打开慢，可在同一台手机微信内打开 `https://gift.example.com/?speed=1`（替换域名，不加分享密钥），分别用流量和 Wi-Fi 对比首字节、首页下载、页面初始化耗时。新版会显示「首屏数据已内嵌，无额外请求」。计时从网页导航开始，不含微信打开链接前的等待。测速只在本机显示，不解密照片，不请求高清图。

1. 等待 HTTPS 检查通过。在项目目录运行 `bash deploy.sh --link`，只输出一行完整链接。格式为 `https://gift.example.com/#…`。单独打开域名无法解密照片。
2. 复制整行到微信文件传输助手，单独发送，保留 `#` 和后面的 64 个字符。用手机流量点开确认照片、动画和结尾正常。若微信截断了链接，复制整行到手机浏览器再试。
3. 把同一条完整链接私发给收件人。拿到链接的人都能看照片，请勿公开链接或截图。保持域名和 `private/current.key` 不变，常规更新后原链接仍可用。

| 需求 | 在项目目录运行 |
| --- | --- |
| 换照片、改贺词后重新发布，保留原链接 | `bash deploy.sh` |
| 从 GitHub 拉取新版本并重新发布 | `bash deploy.sh --update` |
| 切回上一版及该版密钥 | `bash deploy.sh --rollback` |
| 更换分享密钥，旧链接不能打开新版本 | `bash deploy.sh --rotate-key` |
| 仅本地试打包，需已安装 Python PIL 和 cryptography | `bash deploy.sh --check` |
| 换域名 | `bash deploy.sh 新域名` |

脚本在 /srv/christmas/releases 下创建独立版本，只把入口和加密包放入站点。它会在 /etc/caddy/Caddyfile 引入独立配置，首次改动前备份主配置，并校验配置、重载、通过本机 HTTPS 检查页面。失败时会尝试还原原配置。历史版本不自动清除，注意磁盘用量。密钥和原图仍在服务器的项目目录内，服务器管理员可读取，请勿把项目根目录设成网站根目录。

**换新实例** 时，克隆仓库后从旧实例安全复制 photos/、private/messages.json（如有）及 private/current.key 到相同位置，避免公开文件权限，再切换域名解析并执行部署命令。保留同一域名和密钥可延用原分享链接。若未复制密钥，会生成新链接。不要将这些文件提交到 GitHub。

**只修改前端时**，在开发电脑运行 `pnpm run build`，确认公开 Preview.html 与源码一起提交。服务器执行 --update 时使用仓库内已生成的模板。使用源码压缩包安装的用户可重新上传新版代码，保留原 photos 和 private，然后执行 bash deploy.sh。

## 本地预览

直接双击 **Preview.html** 可以离线查看示例。开发入口 `index.html` 需要 Vite，不能直接双击。预览使用 9 张 AI 生成的虚构成年人物冬日照片，私密打包时会自动移除。所有字体、代码和图片均在本地，没有分析脚本、账号或相机请求。

## 体验流程

点礼盒或「拆开礼物」后，手机端直接开盒，第一颗流星加速飞出。桌面端保留约 6 秒的打字动画，可跳过。树上的 9 张缩略图会依次亮起。流星在左侧绽放成礼花，随后粉金色雪花相框展开。每张照片完整停留 2 秒。最后 9 张照片会化成流星雨，每张照片宽度为树上缩略图的两倍。约 6 秒后，照片围绕粒子爱心逆时针转动，祝福逐字出现。

在示例页面的网址末尾加上 `?preview=finale` 可以从第 9 张开始预览结尾动画。此入口只对示例版生效。正式版会按系统的减少动态效果设置跳过流星雨，保留静态环形相框。点「播放流星」可启用全部动画。

点树上的缩略图可以重看该张的流星与礼花，左右箭头则直接切换照片。两种操作都会停在选中的照片上，点播放键继续。点大照片可以放大，点九宫格按钮查看全部照片。在大图上可以左右滑动，按 Esc 或点右上角关闭。看过 9 张不同的照片后可以手动查看祝福。点贺卡正文可直接显示全文。再看一次保留已读进度。

背景音乐使用原有音乐盒旋律。手机和电脑默认尝试自动播放，右上角的开关不依赖照片加载。若浏览器阻止自动播放，会显示「音乐待播」，触摸页面或点「拆开礼物」会一起尝试启动音乐。「音乐开」表示浏览器播放器正在运行，设备音量和静音状态仍由手机控制。手动关闭后，在本次页面内重播也会保持关闭。

已读编号仅存在当前浏览器的 localStorage，无法存储时仅在本次打开期间生效。每次生成新的私密版都会重新计数。系统启用减少动态效果时默认跳过开场、流星和礼花，此时可点「播放流星」从第一张开始观看完整的照片动画。

## 在私人电脑上开发

建议使用 Node.js 24 LTS 和 pnpm 11。把代码复制到个人电脑时，使用源码压缩包或排除 `node_modules`、`.cache` 和 `private`。以下命令在项目根目录运行。

```powershell
pnpm install --frozen-lockfile
pnpm run dev
```

也可使用安装 Node.js 时附带的 npm，依次运行 `npm install`、`npm run dev`。锁文件对应 pnpm。开发模式只使用示例照，避免意外展示私人照片。开发服务仅绑定本机，勿把项目根目录作为静态网站。

## 可选的 Windows 本地私密构建（与上述 Linux 部署二选一）

1. 在私人电脑上执行下方两条初始化命令。已经有文案时跳过复制步骤。
2. 将照片放进 `photos`，依次命名为 `1.jpg` 至 `9.jpg`。也可以使用 JPEG、PNG 或 WebP，同一个编号只留一张。HEIC 需要先在本机导出。不要把原图放到 public、src、dist 或 Git。
3. 用 UTF-8 编辑 `private/messages.json`。to 是整个称呼，intro 是开场邀请，from 是署名，letter 是信的正文。正文换行用 `\n`。memories 的 9 项顺序对应文件编号，每项包含 when 和 words。手机上建议称呼 10 字以内，开场语 20 字以内，每条图注 35 字以内。
4. 运行构建与预览。只有构建成功后才能使用 dist。构建会重新生成 dist，不要把手工文件放在里面。

```powershell
New-Item -ItemType Directory -Force private
Copy-Item messages.example.json private/messages.json
pnpm run build
pnpm run preview
```

没有 private 目录且 photos 没有照片时构建演示站点。缺省文案使用 messages.example.json。`Preview.html` 始终只含示例。真实照片会自动纠正方向，清除元数据并转成 WebP。私密版预览必须通过本机 HTTP 地址或线上 HTTPS 打开。

私密版首页直接内嵌加密文案和 9 张树上小图（长边最多 160 像素），不需要另行下载首屏包。封面解锁后立即加载第一张播放图，点「拆开礼物」后按顺序预取其余图片，最多同时下载两张。雪花主图使用 `frame-<编号>-<序号>.bin`（长边最多 1080 像素），放大时读取 `photo-<编号>-<序号>.bin`（最多 1600 像素）。这两份文件可以互相备用，主图不会放大树上的小图。所有照片和首屏数据都用 AES-256-GCM 加密，部署时应整套更新。

支持流式读取的浏览器会在下载有进度时继续等待。连续 12 秒没有数据或连接中断时自动重试一次，支持 HTTP Range 时从断点续传。两份图都无法加载时，可点击雪花框重试或切换到下一张。`bash deploy.sh --check` 会输出内嵌首屏数据编码前的密文字节数。

Windows 本地构建每次会生成一组新的文件，例如 `dist/memories-<编号>.bin` 和 `private/link-<同一编号>.txt`。将 txt 内包含 # 的整行直接接到预览服务打印的地址末尾，格式为 `http://127.0.0.1:4173/#…`。不要把 # 换成问号。重新构建会换密钥，已部署版本要保留对应的链接文件。

**仅上传 dist 里的成品。不要上传 private、链接文件或整个工程。** 完整链接等同于钥匙，可以被转发、保存或记录在聊天和浏览历史中。使用 HTTPS，信任网站托管方及浏览器后再分享。照片会在收件设备解密。无法阻止截屏或保存。下线时应停止提供旧站点及旧密文，已下载的副本无法收回。

## 目录速查

| 路径 | 负责内容 |
| --- | --- |
| src/main.ts | 页面切换、动画时间线、拖动、相册、已读和信件 |
| src/points.ts、src/tree.ts | 粒子造型、三维旋转、着色器、Canvas 降级 |
| src/night.ts、src/gift.ts | 雪夜森林和礼物盒 |
| src/demo.ts、src/sample、src/music.ts | 虚构人物示例照、原版音乐盒和播放开关 |
| src/sequence.mjs、src/meteor.ts、src/snow-frame.svg | 按顺序播放、流星动画和雪花相框 |
| src/finale.ts、src/motion.mjs、src/finale.css | 结尾的流星雨、爱心环绕、手机和桌面布局 |
| src/style.css | 电脑与手机布局 |
| src/vault.mjs、scripts/personalize.mjs | 浏览器解密、本地压缩和加密 |
| scripts/pack.mjs | 生成离线示例与部署文件 |
| scripts/gift.test.mjs | 用临时图像测试加密和照片处理 |

## 备选的 Windows SCP 手动发布方式

本地开发不涉及服务器。准备上线时先把域名解析到实例公网地址，配置 Caddy 和 HTTPS。只给管理来源开放 SSH，网站使用 80/443。先用演示素材确认手机微信的 Wi-Fi 和蜂窝网络速度。

可直接用 SFTP 把成功构建的 dist 内容传到一个新的空目录，确保 Caddy 用户可读取。也可使用附带的 PowerShell 脚本。它仅接受私密版，只复制入口、打包后的 JS 和 CSS、授权说明以及密文。需要已有 SSH 账户和可写的目标父目录。以下只是演练，替换示例账户和主机后再使用。去掉 -WhatIf 才会连接服务器。

```powershell
./scripts/deploy.ps1 -Server deploy@server.example.com -Parent /srv/christmas -WhatIf
```

脚本只上传到新目录，不会修改线上配置。将 Caddyfile.example 的站点名和根目录改成实际值，合并到服务器现有配置。先校验再重载 Caddy。给自己发送 `https://你的域名/#…` 确认微信保留完整链接，图片放大、音乐、情书以及退出重进都正常。若客户端剥离 # 片段，复制完整原始链接到系统浏览器测试。

## 验证

运行 `pnpm run test` 进行加密、照片处理和动画自测。在带 Git、Caddy、Pillow 和 cryptography 的 Ubuntu 上运行 `python3 scripts/test-deploy.py` 可在临时目录模拟发布、更新、换图、回滚及错误恢复，网络和系统服务调用均被模拟。运行 `pnpm run build` 同时进行 TypeScript 类型检查。离线示例约 1 MB，私密版页面约 700 KB，另加密文体积。字体和引擎的授权说明在 dist/NOTICE.txt。
