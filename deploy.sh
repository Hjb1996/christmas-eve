#!/usr/bin/env bash
# Ubuntu 24.04 / 26.04. Run from a personal checkout outside the public web root.
set -Eeuo pipefail
umask 077
cd -- "$(dirname -- "$0")"
fail() { printf '%s\n' "$*" >&2; exit 1; }
usage() {
  cat <<'HELP'
bash deploy.sh [your.domain.com]   初次部署或换照片，之后可省略域名
bash deploy.sh --update [域名]     从 GitHub 快进更新并部署，首次需提供域名
bash deploy.sh --check             仅在本地试打包，不改系统、不联网
bash deploy.sh --rollback          切回上一版
bash deploy.sh --rotate-key        更换分享密钥，重新发布
bash deploy.sh --link              显示本机部署保存的分享链接
HELP
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  --update)
    shift
    command -v git >/dev/null || fail "请先安装 git。"
    git rev-parse --is-inside-work-tree >/dev/null || fail "请在 git clone 的副本中更新。"
    git diff --quiet && git diff --cached --quiet || fail "检测到本地代码改动，请先保存后再更新。"
    git pull --ff-only
    exec bash ./deploy.sh "$@" ;;
  --link)
    [[ -s private/share.txt ]] || fail "尚无分享链接。请先用 bash deploy.sh 域名 完成部署。"
    cat private/share.txt
    exit 0 ;;
esac
action=deploy
case "${1:-}" in
  --check|--rollback|--rotate-key) action=$1; shift ;;
  -*) usage; exit 2 ;;
esac
(( $# <= 1 )) || fail "参数过多。请运行 bash deploy.sh --help"
[[ ! -L private && ! -L photos ]] || fail "private 和 photos 不能是符号链接。"
mkdir -p private photos
exec 9>private/deploy.lock
flock -n 9 || fail "已有任务正在执行。"
work=$(mktemp -d)
cleanup() {
  # Only the temporary files created by this invocation.
  rm -f -- "$work/site/index.html" "$work/site"/{memories,photo,frame}-*.bin "$work/secret.key" "$work/vhost" "$work/main" "$work/old" "$work/oldsite" "$work/result"
  rmdir "$work/site" "$work" 2>/dev/null || rmdir "$work" 2>/dev/null || true
}
trap cleanup EXIT
build_site(){
  local opts=()
  if [[ $action == --rotate-key ]]; then opts+=(--rotate-key); fi
  tag=$("$python" scripts/prepare.py "$work/site" "${opts[@]}")
  [[ $tag =~ ^[a-f0-9]{16}$ ]] || fail "打包结果异常。"
  printf '首屏加密数据已内嵌（%s 字节），9 张播放图和 9 张放大图已生成。\n' "$(stat -c %s "$work/site/memories-$tag.bin")"
}
if [[ $action == --check ]]; then
  python=/usr/bin/python3
  "$python" -c 'import PIL, cryptography' 2>/dev/null ||
    fail "试打包缺少依赖。请运行 sudo apt-get update && sudo apt-get install -y python3-pil python3-cryptography，或直接运行正式部署命令自动安装。"
  build_site
  printf '已验证九张照片和文案。仅试打包，未发布。\n'
  exit 0
fi

domain=${1:-}
if [[ -z $domain && -f private/domain ]]; then domain=$(<private/domain); fi
if [[ -z $domain ]]; then
  read -rp '填写已解析到本机的域名，例如 gift.example.com（不含 https://）: ' domain
fi
domain=${domain,,}
[[ $domain =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$ && ${#domain} -le 253 ]] || fail "请填写有效的完整域名。"
base=/srv/christmas
main=/etc/caddy/Caddyfile
snippet=/etc/caddy/christmas-gift.caddy
python=/usr/bin/python3
admin=()
if (( EUID != 0 )); then admin=(sudo); fi
root(){ "${admin[@]}" "$@"; }
if [[ $action != --rollback ]]; then
  compgen -G 'photos/[0-9]*.*' >/dev/null || fail "先把 1.jpg 到 9.jpg 放入项目的 photos/ 目录。"
  missing=()
  for pkg in caddy python3-pil python3-cryptography ca-certificates curl; do
    if ! dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null | grep -qx 'install ok installed'; then missing+=("$pkg"); fi
  done
  if (( ${#missing[@]} )); then
    root apt-get update
    root env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${missing[@]}"
  fi
  build_site
  root install -d -m 755 "$base" "$base/releases"
  dest=$base/releases/$tag
  root mkdir -m 755 "$dest"
  root install -m 644 "$work/site/index.html" "$work/site/memories-$tag.bin" "$work/site/"{frame,photo}"-$tag-"{1..9}.bin "$dest/"
  install -m 600 "$work/secret.key" "private/$tag.key"
else
  [[ -f private/previous ]] || fail "还没有可以回滚的版本。"
  tag=$(<private/previous)
  [[ $tag =~ ^[a-f0-9]{16}$ ]] || fail "版本记录无效。"
  dest=$base/releases/$tag
  [[ -f $dest/index.html && -f $dest/memories-$tag.bin && -f private/$tag.key ]] || fail "上一版不完整。"
fi

# Point Caddy at a complete immutable release. Reload only after validating the merged config.
root test -f "$main" || fail "未发现 Caddy 默认配置。"
root cat "$main" >"$work/old"
cp "$work/old" "$work/main"
had_site=0
if root test -e "$snippet"; then
  root cat "$snippet" >"$work/oldsite"
  grep -Fxq '# Managed by christmas-eve/deploy.sh' "$work/oldsite" || fail "同名配置已被其他程序使用。"
  had_site=1
fi
if ! grep -Fxq "import $snippet" "$work/main"; then
  printf '\nimport %s\n' "$snippet" >>"$work/main"
fi
cat >"$work/vhost" <<CONFIG
# Managed by christmas-eve/deploy.sh
$domain {
  root * $dest
  encode {
    zstd
    gzip 6
  }
  header {
    Cache-Control "private, no-store"
    X-Content-Type-Options nosniff
    Referrer-Policy no-referrer
    X-Robots-Tag "noindex, nofollow"
    X-Frame-Options DENY
  }
  file_server
}
CONFIG
restore() {
  root install -m 644 "$work/old" "$main"
  if (( had_site )); then root install -m 644 "$work/oldsite" "$snippet"; else root rm -f -- "$snippet"; fi
  root systemctl reload caddy || true
  fail "上线失败，原 Caddy 配置已恢复，请检查 DNS、端口及服务日志。"
}
if ! cmp -s "$work/main" "$work/old"; then
  root cp -p "$main" "$main.before-christmas-$tag"
fi
root install -m 644 "$work/vhost" "$snippet" || restore
if ! cmp -s "$work/main" "$work/old"; then root install -m 644 "$work/main" "$main" || restore; fi
root caddy validate --config "$main" --adapter caddyfile || restore
root systemctl enable --now caddy || restore
root systemctl reload caddy || restore
printf '等待 HTTPS 证书并验证本机站点…\n'
ok=0
for n in {1..24}; do
  if curl --noproxy '*' --silent --fail --max-time 5 --resolve "$domain:443:127.0.0.1" "https://$domain/" -o "$work/result" &&
    cmp -s "$work/result" "$dest/index.html"; then ok=1; break; fi
  sleep 4
done
(( ok )) || restore
if [[ -f private/current ]]; then cp private/current private/previous; fi
printf '%s\n' "$tag" >private/current
printf '%s\n' "$domain" >private/domain
install -m 600 "private/$tag.key" private/current.key
printf 'https://%s/#%s\n' "$domain" "$(<private/current.key)" >private/share.txt
printf '本机 HTTPS 验证通过。完整链接保存在 private/share.txt，可运行 bash deploy.sh --link 找回。\n'
printf '微信单独发送整行链接，保留 # 后的全部内容。先发给自己，用手机流量测试。请勿公开链接或截图。\n'
if [[ -t 1 ]]; then cat private/share.txt; fi
