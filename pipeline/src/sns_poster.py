"""Automated Bluesky (AT Protocol) & Threads (Meta Graph API) poster for Pokénator.

Both official APIs are 100% free and run cleanly on GitHub Actions.
Reads src/data/pokemon.json directly (zero DB dependency) and picks the EXACT
same daily Pokemon as the web app (FNV-1a + mulberry32 seeded by JST date):
  - daily (08:30 JST): Today's daily puzzle Hint 1 (base stats + EV) + 1200x630 Pillow card
  - hint  (20:30 JST): Extra evening hints (moves + gen + types) driving players to the site

Usage:
  python pipeline/src/sns_poster.py --mode daily --platform all --dry-run
  python pipeline/src/sns_poster.py --mode hint --platform bluesky
  python pipeline/src/sns_poster.py --mode auto --platform all
"""
from __future__ import annotations

import argparse
import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional

SITE_URL = os.environ.get(
    "SITE_URL", "https://pokenator.kakera-apps.workers.dev"
).rstrip("/")
UA = "Pokenator/1.0 (https://pokenator.kakera-apps.workers.dev) sns-poster"
TIMEOUT = 20

GEN_INFO = {
    1: ("第1世代", "カントー"),
    2: ("第2世代", "ジョウト"),
    3: ("第3世代", "ホウエン"),
    4: ("第4世代", "シンオウ"),
    5: ("第5世代", "イッシュ"),
    6: ("第6世代", "カロス"),
    7: ("第7世代", "アローラ"),
    8: ("第8世代", "ガラル / ヒスイ"),
    9: ("第9世代", "パルデア"),
}

STAT_META = [
    ("H", "HP"),
    ("A", "こうげき"),
    ("B", "ぼうぎょ"),
    ("C", "とくこう"),
    ("D", "とくぼう"),
    ("S", "すばやさ"),
]


def jst_today() -> datetime.date:
    return (datetime.datetime.utcnow() + datetime.timedelta(hours=9)).date()


def get_daily_number(day: datetime.date) -> int:
    epoch = datetime.date(2026, 1, 1)
    return max(1, (day - epoch).days + 1)


def _imul32(a: int, b: int) -> int:
    return ((a & 0xFFFFFFFF) * (b & 0xFFFFFFFF)) & 0xFFFFFFFF


def _seeded_random(seed_str: str) -> float:
    """Exact port of JS seededRandom (FNV-1a + mulberry32) in src/utils/gameLogic.ts."""
    h = 2166136261
    for ch in seed_str:
        h ^= ord(ch)
        h = _imul32(h, 16777619)
    t = (h + 0x6D2B79F5) & 0xFFFFFFFF
    t = _imul32(t ^ (t >> 15), t | 1)
    t = (t ^ ((t + _imul32(t ^ (t >> 7), t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
    return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0


def load_pokemon() -> List[Dict[str, Any]]:
    data_path = os.path.join(
        os.path.dirname(__file__), "..", "..", "src", "data", "pokemon.json"
    )
    with open(data_path, "r", encoding="utf-8") as f:
        return json.load(f)


def pick_daily_pokemon(
    all_pokemon: List[Dict[str, Any]], day: datetime.date
) -> Dict[str, Any]:
    r = _seeded_random(f"pokenator-daily-{day.isoformat()}")
    idx = int(r * len(all_pokemon))
    return all_pokemon[idx]


def build_daily_text(p: Dict[str, Any], daily_num: int) -> str:
    s = p["stats"]
    stats_line = f"{s[0]}-{s[1]}-{s[2]}-{s[3]}-{s[4]}-{s[5]}"
    return (
        f"【今日のポケモン推理クイズ｜POKÉNATOR #{daily_num}】\n"
        f"種族値だけで一撃で当てられる？\n\n"
        f"・合計種族値：{p['bst']}\n"
        f"・H-A-B-C-D-S：{stats_line}\n"
        f"・努力値：{p['ev']}\n\n"
        f"正解と残り5つのヒント（覚える技・特性・シルエット）はこちら👇\n"
        f"{SITE_URL}/\n"
        f"#Pokenator #ポケモンクイズ #ポケモン"
    )


def build_hint_text(p: Dict[str, Any], daily_num: int) -> str:
    gen_label, region = GEN_INFO.get(p["gen"], (f"第{p['gen']}世代", ""))
    types_str = "・".join(p["types"])
    moves = p.get("moves") or []
    moves_str = " / ".join(moves[:3]) if moves else "—"
    return (
        f"【今夜の追加ヒント｜POKÉNATOR #{daily_num}】\n"
        f"朝の種族値クイズ、わかりましたか？\n\n"
        f"・登場：{gen_label}（{region}）\n"
        f"・タイプ：{types_str}（{p['evoStage']}）\n"
        f"・覚える技：{moves_str}\n\n"
        f"答え合わせ＆全1,025種フリープレイはこちら👇\n"
        f"{SITE_URL}/\n"
        f"#Pokenator #ポケモンクイズ #ポケモン"
    )


def _load_font(size: int, bold: bool = False):
    from PIL import ImageFont  # type: ignore

    candidates = [
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
        if bold
        else "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "C:/Windows/Fonts/meiryob.ttc" if bold else "C:/Windows/Fonts/meiryo.ttc",
        "C:/Windows/Fonts/msgothic.ttc",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=size)
            except Exception:
                continue
    return ImageFont.load_default()


def generate_daily_card(
    p: Dict[str, Any], daily_num: int, out_path: str
) -> Optional[str]:
    """Generate a sharp Wordle/Pokénator-style 1200x630 base-stat quiz card."""
    try:
        from PIL import Image, ImageDraw  # type: ignore
    except Exception as e:
        print("  [image] Pillow unavailable, skipping image:", e)
        return None

    W, H = 1200, 630
    img = Image.new("RGB", (W, H), (255, 255, 255))
    draw = ImageDraw.Draw(img)

    f_logo = _load_font(34, bold=True)
    f_tag = _load_font(22, bold=True)
    f_title = _load_font(34, bold=True)
    f_sub = _load_font(22, bold=False)
    f_stat = _load_font(24, bold=True)
    f_bst = _load_font(44, bold=True)

    # Top minimal header bar
    draw.rectangle([(0, 0), (W, 84)], fill=(23, 23, 23))
    draw.text((48, 22), "POKÉNATOR", fill=(255, 255, 255), font=f_logo)
    draw.text(
        (930, 28), f"DAILY #{daily_num}", fill=(212, 212, 212), font=f_tag
    )

    # Headline
    draw.text(
        (48, 114),
        "ヒント 1：種族値だけでこのポケモンを当てられる？",
        fill=(23, 23, 23),
        font=f_title,
    )

    # Left card: Stat bars
    box_x0, box_y0, box_x1, box_y1 = 48, 180, 790, 535
    draw.rounded_rectangle(
        [(box_x0, box_y0), (box_x1, box_y1)],
        radius=12,
        fill=(250, 250, 250),
        outline=(212, 212, 212),
        width=2,
    )

    bar_left = box_x0 + 185
    bar_max_w = 460
    row_y = box_y0 + 30
    for idx, (short_key, jp_name) in enumerate(STAT_META):
        val = int(p["stats"][idx])
        pct = min(1.0, val / 180.0)
        draw.text(
            (box_x0 + 28, row_y + 2),
            f"{short_key}  {jp_name}",
            fill=(64, 64, 64),
            font=f_stat,
        )
        # Track
        draw.rectangle(
            [(bar_left, row_y + 8), (bar_left + bar_max_w, row_y + 28)],
            fill=(229, 229, 229),
        )
        # Fill
        fill_w = max(8, int(bar_max_w * pct))
        draw.rectangle(
            [(bar_left, row_y + 8), (bar_left + fill_w, row_y + 28)],
            fill=(23, 23, 23),
        )
        # Value
        draw.text(
            (bar_left + bar_max_w + 22, row_y + 2),
            f"{val:>3}",
            fill=(23, 23, 23),
            font=f_stat,
        )
        row_y += 52

    # Right summary card: BST & EV & Steps
    rx0, ry0, rx1, ry1 = 820, 180, 1152, 535
    draw.rounded_rectangle(
        [(rx0, ry0), (rx1, ry1)],
        radius=12,
        fill=(255, 255, 255),
        outline=(23, 23, 23),
        width=2,
    )
    draw.text((rx0 + 28, ry0 + 28), "合計種族値", fill=(115, 115, 115), font=f_sub)
    draw.text((rx0 + 28, ry0 + 60), str(p["bst"]), fill=(23, 23, 23), font=f_bst)

    draw.line([(rx0 + 28, ry0 + 132), (rx1 - 28, ry0 + 132)], fill=(229, 229, 229), width=2)

    draw.text((rx0 + 28, ry0 + 152), "倒したときの努力値", fill=(115, 115, 115), font=f_sub)
    draw.text((rx0 + 28, ry0 + 188), p["ev"], fill=(23, 23, 23), font=f_stat)

    draw.line([(rx0 + 28, ry0 + 242), (rx1 - 28, ry0 + 242)], fill=(229, 229, 229), width=2)

    # 1..6 step tiles preview
    draw.text((rx0 + 28, ry0 + 260), "全6ヒント", fill=(115, 115, 115), font=f_sub)
    tx = rx0 + 28
    ty = ry0 + 294
    for step in range(1, 7):
        fill_bg = (23, 23, 23) if step == 1 else (245, 245, 245)
        fill_fg = (255, 255, 255) if step == 1 else (163, 163, 163)
        draw.rounded_rectangle(
            [(tx, ty), (tx + 40, ty + 40)],
            radius=6,
            fill=fill_bg,
            outline=(212, 212, 212) if step > 1 else (23, 23, 23),
            width=2,
        )
        draw.text((tx + 13, ty + 7), str(step), fill=fill_fg, font=f_tag)
        tx += 47

    # Footer
    draw.text(
        (48, 566),
        f"解答＆全1,025種クイズ → {SITE_URL}",
        fill=(115, 115, 115),
        font=f_sub,
    )

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    img.save(out_path, "PNG")
    return out_path


def _http_json(
    url: str,
    method: str = "GET",
    headers: Optional[Dict[str, str]] = None,
    json_body: Optional[Dict[str, Any]] = None,
    form_body: Optional[Dict[str, Any]] = None,
    raw_body: Optional[bytes] = None,
) -> Dict[str, Any]:
    hdrs = {"User-Agent": UA}
    if headers:
        hdrs.update(headers)
    data = None
    if json_body is not None:
        data = json.dumps(json_body).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
    elif form_body is not None:
        data = urllib.parse.urlencode(form_body).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/x-www-form-urlencoded")
    elif raw_body is not None:
        data = raw_body
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = ""
        try:
            body = e.read().decode("utf-8", errors="replace")
        except Exception:
            pass
        raise RuntimeError(f"HTTP {e.code} {e.reason}: {body}") from e


def _bluesky_facets(text: str) -> List[Dict[str, Any]]:
    facets: List[Dict[str, Any]] = []
    for m in re.finditer(r"https?://[^\s]+", text):
        start = len(text[: m.start()].encode("utf-8"))
        end = len(text[: m.end()].encode("utf-8"))
        facets.append(
            {
                "index": {"byteStart": start, "byteEnd": end},
                "features": [
                    {"$type": "app.bsky.richtext.facet#link", "uri": m.group(0)}
                ],
            }
        )
    for m in re.finditer(r"#([^\s#]+)", text):
        start = len(text[: m.start()].encode("utf-8"))
        end = len(text[: m.end()].encode("utf-8"))
        facets.append(
            {
                "index": {"byteStart": start, "byteEnd": end},
                "features": [
                    {"$type": "app.bsky.richtext.facet#tag", "tag": m.group(1)}
                ],
            }
        )
    return facets


def post_to_bluesky(
    text: str,
    image_path: Optional[str] = None,
    link_card: Optional[Dict[str, str]] = None,
) -> str:
    handle = os.environ.get("BLUESKY_HANDLE", "").strip().lstrip("@")
    password = os.environ.get("BLUESKY_APP_PASSWORD", "").strip()
    if not handle or not password:
        raise RuntimeError("BLUESKY_HANDLE / BLUESKY_APP_PASSWORD が未設定です。")

    session = _http_json(
        "https://bsky.social/xrpc/com.atproto.server.createSession",
        method="POST",
        json_body={"identifier": handle, "password": password},
    )
    did = session["did"]
    jwt = session["accessJwt"]
    auth_hdr = {"Authorization": "Bearer " + jwt}

    embed: Optional[Dict[str, Any]] = None
    if image_path and os.path.exists(image_path):
        with open(image_path, "rb") as f:
            blob_resp = _http_json(
                "https://bsky.social/xrpc/com.atproto.repo.uploadBlob",
                method="POST",
                headers={**auth_hdr, "Content-Type": "image/png"},
                raw_body=f.read(),
            )
        embed = {
            "$type": "app.bsky.embed.images",
            "images": [
                {
                    "alt": "POKÉNATOR 今日のポケモン種族値クイズ",
                    "image": blob_resp["blob"],
                }
            ],
        }
    elif link_card:
        embed = {
            "$type": "app.bsky.embed.external",
            "external": {
                "uri": link_card["uri"],
                "title": link_card["title"],
                "description": link_card["description"],
            },
        }

    now_iso = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
    record: Dict[str, Any] = {
        "$type": "app.bsky.feed.post",
        "text": text,
        "createdAt": now_iso,
        "langs": ["ja"],
    }
    facets = _bluesky_facets(text)
    if facets:
        record["facets"] = facets
    if embed:
        record["embed"] = embed

    res = _http_json(
        "https://bsky.social/xrpc/com.atproto.repo.createRecord",
        method="POST",
        headers=auth_hdr,
        json_body={
            "repo": did,
            "collection": "app.bsky.feed.post",
            "record": record,
        },
    )
    rkey = res["uri"].rsplit("/", 1)[-1]
    return f"https://bsky.app/profile/{handle}/post/{rkey}"


def post_to_threads(text: str, link_url: Optional[str] = None) -> str:
    token = os.environ.get("THREADS_ACCESS_TOKEN", "").strip()
    if not token:
        raise RuntimeError("THREADS_ACCESS_TOKEN が未設定です。")

    me = _http_json(
        "https://graph.threads.net/v1.0/me?fields=id,username&access_token="
        + urllib.parse.quote(token, safe="")
    )
    uid = str(me["id"])
    print(f"  [threads] authenticated as @{me.get('username', '?')} (id={uid})")

    base_payload: Dict[str, Any] = {
        "media_type": "TEXT",
        "text": text,
        "access_token": token,
    }
    endpoint = f"https://graph.threads.net/v1.0/{uid}/threads"
    if link_url:
        try:
            created = _http_json(
                endpoint,
                method="POST",
                form_body={**base_payload, "link_attachment": link_url},
            )
        except Exception as e:
            print("  [threads] link_attachment failed, retrying plain text:", e)
            created = _http_json(endpoint, method="POST", form_body=base_payload)
    else:
        created = _http_json(endpoint, method="POST", form_body=base_payload)
    creation_id = created["id"]

    time.sleep(3)

    published = _http_json(
        f"https://graph.threads.net/v1.0/{uid}/threads_publish",
        method="POST",
        form_body={"creation_id": creation_id, "access_token": token},
    )
    return f"https://www.threads.net/t/{published['id']}"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["daily", "hint", "auto"], default="auto")
    ap.add_argument(
        "--platform", choices=["all", "bluesky", "threads"], default="all"
    )
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    mode = args.mode
    if mode == "auto":
        jst_hour = (datetime.datetime.utcnow() + datetime.timedelta(hours=9)).hour
        mode = "daily" if jst_hour < 15 else "hint"

    all_pokemon = load_pokemon()
    if not all_pokemon:
        sys.exit("src/data/pokemon.json is empty.")

    today = jst_today()
    daily_num = get_daily_number(today)
    target = pick_daily_pokemon(all_pokemon, today)

    image_path: Optional[str] = None
    link_url = SITE_URL + "/"
    link_card: Optional[Dict[str, str]] = None

    if mode == "daily":
        text = build_daily_text(target, daily_num)
        image_path = generate_daily_card(
            target,
            daily_num,
            os.path.join(os.path.dirname(__file__), "..", "preview_daily.png"),
        )
        link_card = {
            "uri": link_url,
            "title": f"POKÉNATOR #{daily_num}｜種族値から当てるポケモン推理クイズ",
            "description": f"合計種族値 {target['bst']} / 努力値 {target['ev']} — このポケモンはだ〜れだ？",
        }
    else:
        text = build_hint_text(target, daily_num)
        link_card = {
            "uri": link_url,
            "title": f"POKÉNATOR #{daily_num}｜今夜の追加ヒント",
            "description": "覚える技・世代・タイプから今日のポケモンを推理しよう！",
        }

    print(f"=== SNS POST ({mode} / {args.platform} / target=No.{target['id']}) ===")
    print(text)
    print("link:", link_url, "| image:", image_path or "link card")

    if args.dry_run:
        print("(dry-run: not posted)")
        return

    targets = ["bluesky", "threads"] if args.platform == "all" else [args.platform]
    errors = []

    if "bluesky" in targets:
        if os.environ.get("BLUESKY_HANDLE") and os.environ.get("BLUESKY_APP_PASSWORD"):
            try:
                url = post_to_bluesky(text, image_path=image_path, link_card=link_card)
                print("[bluesky] Posted:", url)
            except Exception as e:
                print("[bluesky] ERROR:", e)
                errors.append(f"bluesky: {e}")
        else:
            print("[bluesky] Skipped (BLUESKY_HANDLE / BLUESKY_APP_PASSWORD not set)")

    if "threads" in targets:
        if os.environ.get("THREADS_ACCESS_TOKEN"):
            try:
                url = post_to_threads(text, link_url=link_url)
                print("[threads] Posted:", url)
            except Exception as e:
                print("[threads] ERROR:", e)
                errors.append(f"threads: {e}")
        else:
            print("[threads] Skipped (THREADS_ACCESS_TOKEN not set)")

    if errors:
        sys.exit("One or more platforms failed: " + "; ".join(errors))


if __name__ == "__main__":
    main()
