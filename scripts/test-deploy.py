"""Isolated smoke test. Runs without sudo, using a temp checkout and a real caddy validate."""
import base64
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

root = Path(__file__).resolve().parents[1]


def execute(*args, success=True, **env):
    proc = subprocess.run(["bash", "deploy.sh", *args], cwd=folder,
                          env={**os.environ, **env}, text=True, capture_output=True)
    assert (proc.returncode == 0) == success, (args, proc.stdout, proc.stderr)
    return proc.stdout.strip()


def git(*args):
    # The upstream is another branch in the temporary repo. No credentials or network.
    subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.org",
                    "-c", "commit.gpgsign=false", *args], cwd=folder, check=True, capture_output=True)


def state():
    token = (folder / "private/current.key").read_text().strip()
    tag = (folder / "private/current").read_text().strip()
    web = folder / "srv/christmas/releases" / tag
    name = f"memories-{tag}.bin"
    details = [f"{kind}-{tag}-{i}.bin" for kind in ("frame", "photo") for i in range(1, 10)]
    assert sorted(p.name for p in web.iterdir()) == sorted(["index.html", name, *details])
    ciphertext = (web / name).read_bytes()
    page = (web / "index.html").read_text()
    assert token not in page and f'name="gift-file" content="{name}"' in page
    assert 'id="samples"' not in page and 'data:image/webp;base64,' not in page
    data = json.loads(AESGCM(bytes.fromhex(token)).decrypt(ciphertext[:12], ciphertext[12:], None))
    assert data["details"] and data["frames"] and f'href="./{name}"' not in page
    assert f'<template id="gift-data">{base64.b64encode(ciphertext).decode()}</template>' in page
    for filename in details:
        blob = (web / filename).read_bytes()
        image = AESGCM(bytes.fromhex(token)).decrypt(blob[:12], blob[12:], filename.encode())
        assert image[:4] == b"RIFF" and image[8:12] == b"WEBP"
    assert len(data["memories"]) == 9 and all(m["src"].startswith("data:image/webp;base64,") for m in data["memories"])
    assert (folder / "private/share.txt").read_text().strip() == "https://gift.example.com/#" + token
    return tag, token


with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    for name in ["photos", "scripts", "etc/caddy"]:
        (folder / name).mkdir(parents=True)
    for name in ["Preview.html", "messages.example.json", "scripts/prepare.py"]:
        shutil.copy2(root / name, folder / name)
    (folder / "etc/caddy/Caddyfile").write_text(":80 {\n  respond ok\n}\n")
    script = (root / "deploy.sh").read_text().replace("/srv/christmas", tmp + "/srv/christmas").replace("/etc/caddy/", tmp + "/etc/caddy/")
    # Never run system operations in this harness. Model the HTTPS health check by
    # comparing the designated web root to the output of a simulated curl.
    stubs = """
sudo(){ "$@"; }
systemctl(){ :; }
dpkg-query(){ echo "install ok installed"; }
apt-get(){ exit 22; }
sleep(){ :; }
curl(){
  if [[ -n ${SIMULATE_FAILURE:-} ]]; then return 7; fi
  cp "$dest/index.html" "$work/result"
}
"""
    script = script.replace("set -Eeuo pipefail", "set -Eeuo pipefail\n" + stubs)
    (folder / "deploy.sh").write_text(script)
    git("init", "-b", "main")
    git("add", "deploy.sh", "Preview.html", "messages.example.json", "scripts/prepare.py")
    git("commit", "-m", "Original")
    git("switch", "-c", "upstream")
    preview = folder / "Preview.html"
    preview.write_text(preview.read_text().replace("</body>", "<!-- updated -->\n</body>"))
    git("commit", "-am", "New template")
    git("switch", "main")
    git("branch", "--set-upstream-to=upstream")
    for i in range(1, 10):
        Image.new("RGB", (100, 80), (10 * i, 2, 8)).save(folder / f"photos/{i}.jpg")
    execute("--link",success=False)
    execute("--check")
    execute("gift.example.com")
    first = state()
    share = execute("--link")
    assert share == "https://gift.example.com/#" + first[1]
    originals = [p.read_bytes() for p in sorted((folder / "photos").glob("*.jpg"))]
    execute("--update")
    updated = state()
    assert first[0] != updated[0] and share == execute("--link")
    assert originals == [p.read_bytes() for p in sorted((folder / "photos").glob("*.jpg"))]
    assert "<!-- updated -->" in (folder / "srv/christmas/releases" / updated[0] / "index.html").read_text()
    (folder / "photos/1.jpg").rename(folder / "photos/1.jgp")
    execute()
    second = state()
    assert first[0] != second[0] and first[1] == second[1]
    execute("--rotate-key")
    assert state()[1] != first[1]
    execute("--rollback")
    assert state() == second
    previous = (folder / "etc/caddy/christmas-gift.caddy").read_bytes()
    execute(success=False, SIMULATE_FAILURE="yes")
    assert state() == second and previous == (folder / "etc/caddy/christmas-gift.caddy").read_bytes()
    (folder / "photos/1.jpg").write_bytes(b"broken")
    execute(success=False)
    (folder / "photos/1.jgp").unlink()
    execute(success=False)
    (folder / "photos/1.jpg").unlink()
    execute(success=False)
    assert state() == second
    print("OK: check, first deploy, git pull, link reuse, original photos, .jgp, key rotation, rollback, failed health check, duplicate/corrupt/missing photos")
