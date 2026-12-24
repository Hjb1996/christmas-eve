"""Build a static, encrypted gift from the prebuilt public HTML. Never publish the source folder."""
import argparse
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import re
import secrets
import sys
import warnings

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
Image.MAX_IMAGE_PIXELS = 80_000_000
warnings.simplefilter("error", Image.DecompressionBombWarning)


def find_photos(folder):
    slots = {}
    for p in folder.iterdir():
        if p.name.startswith("."):
            continue
        m = re.fullmatch(r"0?([1-9])\.(?:jpe?g|jgp|png|webp)", p.name, re.I)
        if not m or p.is_symlink() or not p.is_file():
            raise ValueError("请移走 photos 中多余的文件或目录。只保留 1.jpg 到 9.jpg。")
        i = int(m[1])
        if i in slots:
            raise ValueError(f"第 {i} 张照片有重复编号，请只保留一份。")
        slots[i] = p
    missing = [f"{i}.jpg" for i in range(1, 10) if i not in slots]
    if missing:
        raise ValueError("缺少照片 " + "、".join(missing))
    return [slots[i] for i in range(1, 10)]


def encode(path):
    # Decode one frame at a time. JPEG draft decoding reduces peak RAM on the 1 GiB VM.
    with Image.open(path, formats=["JPEG", "PNG", "WEBP"]) as original:
        original.draft("RGB", (1600, 1600))
        original.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
        photo = ImageOps.exif_transpose(original).convert("RGB")
        photo.info.clear()
        buf = io.BytesIO()
        photo.save(buf, format="WEBP", quality=84)
        photo.thumbnail((1080, 1080), Image.Resampling.LANCZOS)
        frame = io.BytesIO()
        photo.save(frame, format="WEBP", quality=84)
        photo.thumbnail((160, 160), Image.Resampling.LANCZOS)
        preview = io.BytesIO()
        photo.save(preview, format="WEBP", quality=76)
    thumb = "data:image/webp;base64," + base64.b64encode(preview.getvalue()).decode()
    return thumb, frame.getvalue(), buf.getvalue()


def field(obj, name, limit):
    val = obj.get(name)
    if not isinstance(val, str) or not 0 < len(val.strip()) <= limit:
        raise ValueError(f"请检查 {name}，应为 1 至 {limit} 个字符。")
    return val.strip()


def build(root, dest, rotate=False):
    private = root / "private"
    private.mkdir(mode=0o700, exist_ok=True)
    photos = find_photos(root / "photos")
    custom = private / "messages.json"
    data = json.loads((custom if custom.exists() else root / "messages.example.json").read_text("utf-8-sig"))
    limits = {"to": 14, "intro": 30, "from": 24, "date": 16, "letter": 2000}
    gift = {k: field(data, k, n) for k, n in limits.items()}
    if len(data.get("memories", [])) != 9:
        raise ValueError("需要九段照片说明。")
    gift["memories"] = []
    gift["details"] = True
    gift["frames"] = True
    photos_webp = []
    for path, row in zip(photos, data["memories"]):
        preview, frame, detail = encode(path)
        photos_webp.append((frame, detail))
        gift["memories"].append(dict(when=field(row, "when", 22), words=field(row, "words", 100), src=preview))

    # Each release keeps its own secret outside the web root. A new IV is mandatory for every build.
    current = private / "current.key"
    key = bytes.fromhex(current.read_text().strip()) if current.exists() and not rotate else secrets.token_bytes(32)
    if len(key) != 32:
        raise ValueError("当前密钥损坏，请恢复备份或使用 --rotate-key。")
    iv = secrets.token_bytes(12)
    payload = iv + AESGCM(key).encrypt(iv, json.dumps(gift, ensure_ascii=False).encode(), None)
    tag = hashlib.sha256(payload).hexdigest()[:16]
    name = f"memories-{tag}.bin"
    template = (root / "Preview.html").read_text("utf-8")
    template = re.sub(r'<template id="samples">.*?</template>', '', template, flags=re.S)
    if '<head>' not in template or 'name="gift-file"' in template:
        raise ValueError("请用仓库内的公开 Preview.html 模板。")
    html = template.replace("<head>", f'<head>\n<meta name="gift-file" content="{name}">', 1)
    encoded = base64.b64encode(payload).decode()
    html = html.replace("</body>", f'<template id="gift-data">{encoded}</template></body>', 1)
    dest.mkdir(mode=0o700, exist_ok=False)
    (dest / "index.html").write_text(html, encoding="utf-8")
    (dest / name).write_bytes(payload)
    for i, (frame, detail) in enumerate(photos_webp, 1):
        for kind, image in (("frame", frame), ("photo", detail)):
            filename = f"{kind}-{tag}-{i}.bin"
            iv = secrets.token_bytes(12)
            (dest / filename).write_bytes(iv + AESGCM(key).encrypt(iv, image, filename.encode()))
    with (dest.parent / "secret.key").open("x") as out:
        out.write(key.hex() + "\n")
    print(tag)


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path)
    parser.add_argument("--rotate-key", action="store_true")
    args = parser.parse_args()
    try:
        build(ROOT, args.destination, args.rotate_key)
    except (OSError, ValueError, AttributeError, TypeError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        sys.exit(f"打包失败，未上线。{exc}")
