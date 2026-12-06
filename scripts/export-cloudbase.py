#!/usr/bin/env python3
"""从 CloudBase（PostgreSQL）导出庭院数据，产出 dump.json。

用法：
    python3 scripts/export-cloudbase.py                    # 默认环境
    python3 scripts/export-cloudbase.py --env <envId>      # 指定环境
    python3 scripts/export-cloudbase.py --out dump.json

前提：本机已 `tcb login`，且 cloudbase/ 目录下的配置可用。
导出后交给 scripts/build-data.py 转成服务器要的 data/*.json。
"""
import argparse
import json
import subprocess
import sys
import time

DEFAULT_ENV = "cssly-d1gmi4ctxa813545e"
CLOUDBASE_DIR = "cloudbase"

QUERIES = {
    "treasure": """
        SELECT row_to_json(t) AS v FROM (
          SELECT revision, state FROM garden_treasure WHERE owner = 'garden-shared'
        ) t
    """,
    "garden": """
        SELECT row_to_json(t) AS v FROM (
          SELECT planted_at, revision FROM garden WHERE id = 1
        ) t
    """,
    "chimes": """
        SELECT COALESCE(json_agg(row_to_json(t) ORDER BY slot), '[]'::json) AS v FROM (
          SELECT id, slot, text, shape, owner_key AS owner FROM garden_chimes
        ) t
    """,
    "archive": """
        SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t."archivedAt" DESC), '[]'::json) AS v FROM (
          SELECT id, text, archived_at AS "archivedAt" FROM garden_chime_archive
        ) t
    """,
    "barrage": """
        SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t."createdAt" DESC), '[]'::json) AS v FROM (
          SELECT id, text, created_at AS "createdAt"
          FROM garden_barrage ORDER BY created_at DESC LIMIT 50
        ) t
    """,
    "comments": """
        SELECT COALESCE(json_agg(row_to_json(t) ORDER BY created_at DESC), '[]'::json) AS v FROM (
          SELECT id, name, content, created_at
          FROM comments ORDER BY created_at DESC LIMIT 50
        ) t
    """,
}


def run_sql(env, sql, attempts=3):
    """调 tcb 执行 SQL，返回第一行第一列（已解析成 Python 对象）。

    tcb 的 PG 接口偶发 socket hang up / 超时，重试三次；业务错误不重试。
    """
    last = None
    for attempt in range(1, attempts + 1):
        proc = subprocess.run(
            ["tcb", "db", "execute", "-e", env, "--sql", sql, "--json"],
            cwd=CLOUDBASE_DIR,
            capture_output=True,
            text=True,
        )
        if proc.returncode == 0:
            break
        last = proc.stderr.strip() or proc.stdout.strip()
        if "PGExecuteSqlError" in last:
            raise RuntimeError(f"tcb 执行失败：{last}")
        if attempt < attempts:
            print(f"    第 {attempt} 次失败，重试…", file=sys.stderr)
            time.sleep(2 * attempt)
    else:
        raise RuntimeError(f"tcb 执行失败：{last}")

    raw = proc.stdout
    start = raw.find("{")
    if start < 0:
        raise RuntimeError(f"无法解析 tcb 输出：{raw[:300]}")

    rows = json.loads(raw[start:])["data"]["Rows"]
    if not rows:
        return None

    # tcb 把每行序列化成数组，单行单列就是 ["<值>"]，而值本身往往还是 JSON 字符串。
    # 先剥掉行数组，再把字符串解析成对象；数组型结果（chimes 等）到这里就是 list。
    value = json.loads(rows[0])
    if isinstance(value, list) and len(value) == 1:
        value = value[0]
    while isinstance(value, str):
        value = json.loads(value)
    return value


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--env", default=DEFAULT_ENV)
    parser.add_argument("--out", default="dump.json")
    args = parser.parse_args()

    dump = {}
    for name, sql in QUERIES.items():
        try:
            value = run_sql(args.env, sql)
        except Exception as error:  # noqa: BLE001
            print(f"  导出 {name} 失败：{error}", file=sys.stderr)
            value = None
        # run_sql 已经剥到最终形态：treasure / garden 是 dict，其余是 list。
        if name in ("treasure", "garden"):
            if isinstance(value, list):
                value = value[0] if value else None
        elif not isinstance(value, list):
            value = []
        dump[name] = value

    if not dump.get("treasure"):
        print("致命：没取到宝箱数据，检查 owner 是否为 garden-shared", file=sys.stderr)
        return 1
    if not dump.get("garden"):
        print("致命：没取到庭院数据，检查 garden 表是否有 id = 1 的行", file=sys.stderr)
        return 1

    with open(args.out, "w", encoding="utf-8") as handle:
        json.dump(dump, handle, ensure_ascii=False, indent=2)

    state = dump["treasure"]["state"]
    print(f"已写入 {args.out}")
    print(f"  沙币 {state.get('coins')} · 挖掘 {state.get('digs')} · revision {dump['treasure']['revision']}")
    print(f"  风铃 {len(dump['chimes'] or [])} 只 · 归档 {len(dump['archive'] or [])} 条 · 弹幕 {len(dump['barrage'] or [])} 条")
    print(f"  评论 {len(dump['comments'] or [])} 条")
    return 0


if __name__ == "__main__":
    sys.exit(main())
