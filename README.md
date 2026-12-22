# Christmas Eve · 圣诞快乐，新年快乐

## 香港 Ubuntu 实例一键部署

仓库默认名为 `christmas-eve`。仓库中的 Preview.html 是包含字体、插画、音乐和前端程序的公开示例，Linux 脚本直接用它生成私密版。服务器不需要 Node、Docker 或数据库。

1. 先把你拥有的域名（例如 gift.example.com）的 A 记录指向香港实例公网 IPv4。若配置了 AAAA，也应指向可用的本机 IPv6。放行公网 TCP 80 和 443，SSH 只向自己的管理地址开放。裸 IP 的 HTTP 页面无法提供这个项目需要的 Web Crypto 环境。
2. 用同一个拥有 sudo 权限的账户在服务器的家目录操作。已有 Git 时可以跳过安装。私有仓库推荐给服务器配置只读部署密钥，在 GitHub 仓库 Settings → Deploy keys 添加服务器的 SSH 公钥，不要勾选写权限。也可以把源码包通过 SFTP 传到服务器再解压。
3. 在项目的 **photos/** 下放九张图，命名为 **1.jpg、2.jpg、…、9.jpg**。支持 1.jgp 笔误、01.jpg 旧命名和 jpeg、png、webp，不允许重复编号。只有 .gitkeep 时请直接把九张图放进去。可选复制 messages.example.json 为 private/messages.json 自定义称呼、九段图注和贺卡，默认已经配好圣诞和新年祝福。
4. 首次执行时输入已解析的域名。请使用你自己的域名替换示例值。

```bash
sudo apt-get update && sudo apt-get install -y git
git clone git@github.com:Hjb1996/christmas-eve.git
cd christmas-eve
# 用 SFTP 把九张图片上传到这里的 photos/ 后执行
bash deploy.sh gift.example.com
```

也可以直接运行 `bash deploy.sh`，首次交互输入域名，之后会记住它。建议使用 Ubuntu 24.04 或 26.04 的干净实例。脚本按需安装 Caddy、Python 图片和加密库。它不会升级整个系统或开放防火墙。已有 Nginx、Apache 或其他服务占用 80/443 时应先处理冲突。

运行后复制终端输出的完整 HTTPS 链接，含 # 后的内容。也可用 `bash deploy.sh --link` 找回。完整链接相当于钥匙，不要发到公开聊天、工单或截图中。上线后请自己在微信的 Wi-Fi 和手机流量环境分别试一次，检查 # 片段是否保留。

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

直接双击 **Preview.html** 可以离线查看示例。开发入口 `index.html` 需要 Vite，不能直接双击。示例包含 9 张原创冬日插画、示例贺卡和浏览器合成的音乐盒旋律。所有字体、代码和图片均在本地，没有分析脚本、账号或相机请求。

## 体验流程

点礼盒或「拆开礼物」，等待约 6 秒或跳过动画。拖动树，点亮照片球。也可以点「展开回忆」查看九宫格。在照片上左右滑动、按方向键或点箭头，按 Esc 或右上角关闭。看过 9 张不同的照片就可以打开贺卡。点贺卡正文可直接显示全文。再看一次保留已读进度。

已读编号仅存在当前浏览器的 localStorage，无法存储时仅在本次打开期间生效。每次生成新的私密版都会重新计数。右上角可切换音乐。系统启用减少动态效果时会跳过开场并减少动态。

## 在私人电脑上开发

建议使用 Node.js 24 LTS 和 pnpm 11。把代码复制到个人电脑时，使用源码压缩包或排除 `node_modules`、`.cache` 和 `private`。以下命令在项目根目录运行。

```powershell
pnpm install --frozen-lockfile
pnpm run dev
```

也可使用安装 Node.js 时附带的 npm，依次运行 `npm install`、`npm run dev`。锁文件对应 pnpm。开发模式只使用插画，避免意外展示私人照片。开发服务仅绑定本机，勿把项目根目录作为静态网站。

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

没有 private 目录且 photos 没有照片时构建演示站点。缺省文案使用 messages.example.json。`Preview.html` 始终只含示例。真实照片会自动纠正方向，限制长边为 1600 像素，清除元数据并转成 WebP。图片与祝福一起用 AES-256-GCM 加密。私密版预览必须通过本机 HTTP 地址或线上 HTTPS 打开。

Windows 本地构建每次会生成一组新的文件，例如 `dist/memories-<编号>.bin` 和 `private/link-<同一编号>.txt`。将 txt 内包含 # 的整行直接接到预览服务打印的地址末尾，格式为 `http://127.0.0.1:4173/#…`。不要把 # 换成问号。重新构建会换密钥，已部署版本要保留对应的链接文件。

**仅上传 dist 里的成品。不要上传 private、链接文件或整个工程。** 完整链接等同于钥匙，可以被转发、保存或记录在聊天和浏览历史中。使用 HTTPS，信任网站托管方及浏览器后再分享。照片会在收件设备解密。无法阻止截屏或保存。下线时应停止提供旧站点及旧密文，已下载的副本无法收回。

## 目录速查

| 路径 | 负责内容 |
| --- | --- |
| src/main.ts | 页面切换、动画时间线、拖动、相册、已读和信件 |
| src/points.ts、src/tree.ts | 粒子造型、三维旋转、着色器、Canvas 降级 |
| src/night.ts、src/gift.ts | 雪夜森林和礼物盒 |
| src/demo.ts、src/music.ts | 九张示例插画、原创合成旋律 |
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

运行 `pnpm run test` 进行加密及照片处理自测。在带 Caddy、Pillow 和 cryptography 的 Ubuntu 上运行 `python3 scripts/test-deploy.py` 可在临时目录模拟发布、换图、回滚及错误恢复，网络和系统服务调用均被模拟。运行 `pnpm run build` 同时进行 TypeScript 类型检查。演示站点约 700 KB，实际私密版另加密文体积。字体和引擎的授权说明在 dist/NOTICE.txt。
