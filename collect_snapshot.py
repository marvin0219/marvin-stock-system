#!/usr/bin/env python3.13
"""
MARVIN 数据快照采集
一次性拉取全量行情（指数+个股+板块），保存为本地 CSV，供看盘时读取。

用法：python collect_snapshot.py
定时：建议每日 11:30 和 15:00 收盘后各运行一次
"""

import csv, json, os, time
from datetime import datetime, date
from pathlib import Path

STORE_DIR = Path(__file__).parent / "store"
SNAPSHOT_DIR = STORE_DIR / "snapshots"
SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)

today = date.today().strftime("%Y-%m-%d")

def log(msg):
    print(f"  [{datetime.now().strftime('%H:%M:%S')}] {msg}")

def save_csv(filename, rows, fieldnames):
    filepath = SNAPSHOT_DIR / filename
    with open(filepath, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    return filepath

# ═══════════════════════════════════════
# 1. 指数行情
# ═══════════════════════════════════════

def collect_indices():
    log("采集指数行情...")
    import akshare as ak
    df = ak.stock_zh_index_spot_sina()
    targets = {"sh000001": "上证指数", "sz399001": "深证成指", "sz399006": "创业板指", "sh000688": "科创50"}
    rows = []
    for _, row in df.iterrows():
        code = row["代码"]
        if code not in targets:
            continue
        rows.append({
            "code": code, "name": targets[code],
            "price": row["最新价"], "change": row["涨跌额"], "changePercent": row["涨跌幅"],
            "open": row["今开"], "high": row["最高"], "low": row["最低"],
            "volume": row["成交量"], "amount": row["成交额"],
            "date": today,
        })
    path = save_csv(f"indices_{today}.csv", rows, rows[0].keys())
    log(f"  指数: {len(rows)} 条 → {path}")
    return rows

# ═══════════════════════════════════════
# 2. 主板个股行情（过滤科创/创业/北证/ST）
# ═══════════════════════════════════════

def collect_stocks():
    log("采集主板个股行情（排除300/301/688/689/bj/ST）...")
    import akshare as ak

    df = ak.stock_zh_a_spot()
    log(f"  全量: {len(df)} 只")

    rows = []
    for _, row in df.iterrows():
        code = str(row["代码"])
        name = str(row["名称"])

        # 过滤：只保留主板 60xxxx 和 00xxxx
        if code.startswith("bj"):  # 北证 skip
            continue
        # Sina代码格式：sh600xxx, sz00xxxx
        if "600" in code or "601" in code or "603" in code or "605" in code:
            pass  # 沪主板
        elif "00" in code and not code.startswith("sz300") and not code.startswith("sz301"):
            pass  # 深主板（排除创业板 300/301）
        else:
            continue

        if "ST" in name:
            continue

        rows.append({
            "id": code,
            "name": name,
            "code": code,
            "price": row["最新价"],
            "change": row["涨跌额"],
            "changePercent": row["涨跌幅"],
            "open": row["今开"], "high": row["最高"], "low": row["最低"],
            "volume": row["成交量"], "turnover": row["成交额"],
            "date": today,
        })

    log(f"  主板: {len(rows)} 只（已过滤创业/科创/北证/ST）")
    path = save_csv(f"stocks_{today}.csv", rows, rows[0].keys() if rows else [])
    log(f"  → {path}")
    return rows

# ═══════════════════════════════════════
# 2.5 行业成分股映射（用于个股行业分类）
# ═══════════════════════════════════════

def collect_stock_sector_map():
    log("采集行业成分股映射...")
    import akshare as ak
    from concurrent.futures import ThreadPoolExecutor, as_completed

    # 先获取所有行业名称
    try:
        industry_df = ak.stock_board_industry_name_em()
        industry_names = industry_df["板块名称"].tolist()
        log(f"  行业总数: {len(industry_names)}")
    except Exception as e:
        log(f"  ⚠️ 获取行业列表失败: {e}")
        return {}

    # 并行获取每个行业的成分股
    sector_map = {}
    failed = 0

    def fetch_sector(name):
        try:
            df = ak.stock_board_industry_cons_em(symbol=name)
            codes = df["代码"].tolist()
            return name, codes
        except Exception:
            return name, []

    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = {executor.submit(fetch_sector, name): name for name in industry_names}
        for i, future in enumerate(as_completed(futures)):
            name, codes = future.result()
            if codes:
                sector_map[name] = codes
            else:
                failed += 1
            if (i + 1) % 10 == 0:
                log(f"  进度: {i+1}/{len(industry_names)}")

    log(f"  行业成分映射: {len(sector_map)} 个行业, {failed} 个获取失败")

    # 保存为 CSV
    rows = []
    for sector_name, codes in sector_map.items():
        for code in codes:
            rows.append({"code": code, "sector": sector_name})
    path = save_csv(f"stock_sectors_{today}.csv", rows, ["code", "sector"])
    log(f"  成分股映射 → {path} ({len(rows)} 条)")
    return sector_map

# ═══════════════════════════════════════
# 3. 板块行情
# ═══════════════════════════════════════

def collect_sectors():
    log("采集行业板块...")
    import akshare as ak
    df = ak.stock_sector_spot()
    rows = []
    for _, row in df.iterrows():
        rows.append({
            "name": row["板块"], "changePercent": row["涨跌幅"],
            "leadStock": row.get("股票名称", ""), "leadStockChange": row.get("个股-涨跌幅", 0),
            "turnover": row.get("总成交额", 0),
        })
    path = save_csv(f"sectors_{today}.csv", rows, rows[0].keys())
    log(f"  板块: {len(rows)} 个 → {path}")
    return rows

# ═══════════════════════════════════════
# 主流程
# ═══════════════════════════════════════

if __name__ == "__main__":
    print("=" * 50)
    print(f"MARVIN 数据快照采集 — {today}")
    print("=" * 50)

    t0 = time.time()

    indices = collect_indices()
    stocks = collect_stocks()
    sectors = collect_sectors()
    stock_sectors = collect_stock_sector_map()  # 股票↔行业映射

    # 保存元数据
    meta = {
        "date": today,
        "indices": len(indices),
        "stocks": len(stocks),
        "sectors": len(sectors),
        "stock_sectors": len(stock_sectors),
        "duration": round(time.time() - t0, 1),
    }
    with open(SNAPSHOT_DIR / "meta.json", "w") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    print(f"\n{'=' * 50}")
    print(f"采集完成！")
    print(f"  指数: {len(indices)}  个股: {len(stocks)}  板块: {len(sectors)}")
    print(f"  耗时: {meta['duration']}s")
    print(f"  目录: {SNAPSHOT_DIR}")
    print(f"{'=' * 50}")
