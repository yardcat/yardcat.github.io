#!/usr/bin/env python3
"""把 CloudBase 的导出结果转成自建服务器要的 data/*.json。

用法：
    python3 scripts/build-data.py dump.json            # 写入 data/
    python3 scripts/build-data.py dump.json --out /opt/garden/data

dump.json 由 scripts/export-cloudbase.py 生成，结构：
    { treasure: {revision, state}, garden: {plantedAt, revision},
      chimes: [...], archive: [...], barrage: [...], comments: [...] }

三个产物与 server/file-kv.js 的 key 一一对应：
    treasure.json  {revision, state}
    garden.json    {plantedAt, revision, chimes, archive, barrage}
    comments.json  [...]
"""
import argparse
import json
import pathlib


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dump", help="导出文件路径")
    parser.add_argument("--out", default="data", help="输出目录，默认 data/")
    args = parser.parse_args()

    dump = json.loads(pathlib.Path(args.dump).read_text(encoding="utf-8"))
    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    treasure = dump["treasure"]
    garden_row = dump["garden"]
    garden = {
        "plantedAt": garden_row["plantedAt"],
        "revision": garden_row["revision"],
        "chimes": dump.get("chimes") or [],
        "archive": dump.get("archive") or [],
        "barrage": dump.get("barrage") or [],
    }
    comments = dump.get("comments") or []

    files = {
        "treasure.json": {"revision": treasure["revision"], "state": treasure["state"]},
        "garden.json": garden,
        "comments.json": comments,
    }

    for name, payload in files.items():
        text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        target = out / name
        target.write_text(text, encoding="utf-8")
        print(f"{target}  {len(text.encode()):>6} B")

    state = treasure["state"]
    print("\n摘要：")
    print(f"  沙币 {state.get('coins')} · 挖掘 {state.get('digs')} · revision {treasure['revision']}")
    print(f"  物品 {len(state.get('items') or {})} 类 · 道具 {len(state.get('goods') or {})} 件")
    print(f"  风铃 {len(garden['chimes'])} 只 · 归档 {len(garden['archive'])} 条 · 弹幕 {len(garden['barrage'])} 条")
    print(f"  评论 {len(comments)} 条")


if __name__ == "__main__":
    main()
