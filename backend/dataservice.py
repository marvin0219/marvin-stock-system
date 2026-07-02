#!/usr/bin/env python3.13
"""
MARVIN 数据服务模块 v2
数据来源：本地 CSV 快照（每日收盘后更新）+ 新闻实时刷新

架构：
  - 股票/指数/板块 → 从 store/snapshots/ 读取本地 CSV（毫秒响应）
  - 新闻 → 实时调 AkShare（缓存 15 分钟）
  - 涨跌停 → 从本地股票数据统计
"""

import csv
import json
import os
import time
import random
import threading
from datetime import datetime, date
from pathlib import Path

BACKEND_DIR = Path(__file__).parent
STORE_DIR = BACKEND_DIR.parent / "store"
SNAPSHOT_DIR = STORE_DIR / "snapshots"

SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)

# ── 最新快照日期 ──
def _latest_snapshot_date():
    """找最新的数据快照日期"""
    files = sorted(SNAPSHOT_DIR.glob("stocks_*.csv"), reverse=True)
    for f in files:
        d = f.stem.replace("stocks_", "")
        if d:
            return d
    return date.today().strftime("%Y-%m-%d")

_LATEST_DATE = None

def _get_date():
    global _LATEST_DATE
    if _LATEST_DATE is None:
        _LATEST_DATE = _latest_snapshot_date()
    return _LATEST_DATE

# ── 缓存（新闻用） ──
_cache_store: dict = {}
_cache_lock = threading.Lock()

def _now_ts():
    return time.time()

def _cached_get(key):
    with _cache_lock:
        e = _cache_store.get(key)
        if e and (_now_ts() - e["ts"]) < 900:  # 15min
            return e["data"]
    return None

def _cached_set(key, data):
    with _cache_lock:
        _cache_store[key] = {"ts": _now_ts(), "data": data}

# ── CSV 读取工具 ──

def _read_csv(filename):
    filepath = SNAPSHOT_DIR / filename
    if not filepath.exists():
        return []
    with open(filepath, "r", encoding="utf-8") as f:
        return list(csv.DictReader(f))

def _gen_sparkline(open_p, close_p, count=10):
    try:
        o, c = float(open_p or 0), float(close_p or 0)
    except:
        return [0] * count
    if not o or not c or o == 0:
        return [0] * count
    diff = c - o
    step = diff / count
    vals = []
    cur = o
    for _ in range(count):
        cur += step + random.uniform(-abs(diff) * 0.3, abs(diff) * 0.3)
        vals.append(round(cur, 2))
    return vals

def _format_amount(v):
    try:
        v = float(v)
    except:
        return str(v)
    if v >= 1e12:
        return f"{v/1e12:.1f}万亿"
    if v >= 1e8:
        return f"{v/1e8:.1f}亿"
    if v >= 1e4:
        return f"{v/1e4:.1f}万"
    return str(v)

# ═══════════════════════════════════════
# 本地数据加载（全局缓存，避免重复读文件）
# ═══════════════════════════════════════
_INDICES_CACHE = None
_SPOT_CACHE = None
_SECTORS_CACHE = None
_SECTOR_MAP_CACHE = None  # stock code → sector name
_CACHE_TS = 0

def _build_sector_map():
    """从 stock_sectors 快照构建 股票代码→行业 映射
    支持双向匹配：短代码(600233) 和 完整代码(sh600233)"""
    date_str = _get_date()
    rows = _read_csv(f"stock_sectors_{date_str}.csv")
    mapping = {}
    for row in rows:
        code = row.get("code", "").strip()
        sector = row.get("sector", "").strip()
        if code and sector:
            # 同时存储短代码和完整代码格式的映射
            mapping[code] = sector  # 短代码: 600233
            # 推断完整代码格式
            if code.startswith("6"):
                mapping[f"sh{code}"] = sector
            elif code.startswith(("0", "3")):
                mapping[f"sz{code}"] = sector
            else:
                mapping[f"sh{code}"] = sector
                mapping[f"sz{code}"] = sector
    return mapping

def _refresh_if_needed():
    global _INDICES_CACHE, _SPOT_CACHE, _SECTORS_CACHE, _SECTOR_MAP_CACHE, _CACHE_TS
    now = time.time()
    if _SPOT_CACHE and (now - _CACHE_TS) < 300:  # 5分钟
        return
    date_str = _get_date()
    _INDICES_CACHE = _read_csv(f"indices_{date_str}.csv")
    _SPOT_CACHE = _read_csv(f"stocks_{date_str}.csv")
    _SECTORS_CACHE = _read_csv(f"sectors_{date_str}.csv")
    _SECTOR_MAP_CACHE = _build_sector_map()
    _CACHE_TS = now

def invalidate_cache(category=None):
    global _INDICES_CACHE, _SPOT_CACHE, _SECTORS_CACHE, _CACHE_TS
    _INDICES_CACHE = None
    _SPOT_CACHE = None
    _SECTORS_CACHE = None
    _CACHE_TS = 0

# ═══════════════════════════════════════
# 1. 指数行情（本地）
# ═══════════════════════════════════════

_INDEX_ID_MAP = {
    "sh000001": ("sh", "上证指数"),
    "sz399001": ("sz", "深证成指"),
    "sz399006": ("cyb", "创业板指"),
    "sh000688": ("kc50", "科创50"),
}

def get_indices():
    _refresh_if_needed()
    result = []
    for row in (_INDICES_CACHE or []):
        code = row.get("code", "")
        if code not in _INDEX_ID_MAP:
            continue
        idx_id, name = _INDEX_ID_MAP[code]
        price = float(row.get("price", 0) or 0)
        result.append({
            "id": idx_id, "name": name, "code": code,
            "value": round(price, 2),
            "change": round(float(row.get("change", 0) or 0), 2),
            "changePercent": round(float(row.get("changePercent", 0) or 0), 2),
            "high": round(float(row.get("high", 0) or 0), 2),
            "low": round(float(row.get("low", 0) or 0), 2),
            "volume": row.get("volume", ""),
            "sparkline": _gen_sparkline(row.get("open", 0), price),
        })
    return result

# ═══════════════════════════════════════
# 2. 主板个股行情（本地）
# ═══════════════════════════════════════

def _score_stock(row, price, change_pct):
    """基于行情数据生成多因子评分（0-100）和因子分项"""
    code = (row.get("code", "") or "").strip()
    vol = float(row.get("volume", 0) or 0)
    turnover = float(row.get("turnover", 0) or 0)
    open_p = float(row.get("open", 0) or 0)
    high_p = float(row.get("high", 0) or 0)
    low_p = float(row.get("low", 0) or 0)
    name = (row.get("name", "") or "").strip()

    # 估值因子：基于价格区间
    price_val = min(100, max(20, 100 - (price / 200) * 80)) if price > 0 else 50
    # 成长因子：基于涨跌幅
    growth_val = min(100, max(20, 50 + change_pct * 4))
    # 质量因子：基于成交量活跃度
    quality_val = min(100, max(20, 50 + (vol / 50000000) * 20)) if vol > 0 else 40
    # 动量因子：基于当日涨跌和高低点
    momentum = 0
    if open_p > 0 and price > open_p:
        momentum += 30  # 收阳
    if high_p > 0 and low_p > 0 and high_p != low_p:
        pos_in_range = (price - low_p) / (high_p - low_p) if high_p != low_p else 0.5
        momentum += pos_in_range * 30
    if change_pct > 0:
        momentum += min(20, change_pct * 2)
    momentum_val = min(100, max(20, 40 + momentum))
    # 情绪因子：基于换手率和涨跌
    sentiment_val = min(100, max(20, 50 + change_pct * 3 + (turnover / 1e9) * 5))

    # 综合评分
    total = (price_val * 1.2 + growth_val * 1.5 + quality_val * 1.0 + momentum_val * 1.3 + sentiment_val * 1.0) / 6.0
    score = max(1, min(99, round(total)))

    return {
        "value": round(price_val),
        "growth": round(growth_val),
        "quality": round(quality_val),
        "momentum": round(momentum_val),
        "sentiment": round(sentiment_val),
    }, score

def get_spot_data(force_refresh=False):
    _refresh_if_needed()
    records = []
    for row in (_SPOT_CACHE or []):
        price = float(row.get("price", 0) or 0)
        change_pct = float(row.get("changePercent", 0) or 0)
        code = (row.get("code", "") or "").strip()

        # 行业映射
        sector = _SECTOR_MAP_CACHE.get(code, "") if _SECTOR_MAP_CACHE else ""

        # 因子评分
        factors, score = _score_stock(row, price, change_pct)

        records.append({
            "id": row.get("id", ""),
            "name": row.get("name", ""),
            "code": row.get("code", ""),
            "price": round(price, 2),
            "change": round(float(row.get("change", 0) or 0), 2),
            "changePercent": round(change_pct, 2),
            "volume": int(float(row.get("volume", 0) or 0)),
            "turnover": _format_amount(row.get("turnover", 0)),
            "pe": 0, "pb": 0, "dividendYield": 0, "marketCap": "",
            "sector": sector,
            "high": round(float(row.get("high", 0) or 0), 2),
            "low": round(float(row.get("low", 0) or 0), 2),
            "sparkline": _gen_sparkline(row.get("open", 0), price),
            "factors": factors,
            "score": score,
        })
    return records

# ═══════════════════════════════════════
# 3. 板块行情（本地）
# ═══════════════════════════════════════

def get_sectors():
    _refresh_if_needed()
    return [{
        "id": f"sec_{r.get('name','')}",
        "name": r.get("name", ""),
        "changePercent": round(float(r.get("changePercent", 0) or 0), 2),
        "leadStock": r.get("leadStock", ""),
        "leadStockChange": round(float(r.get("leadStockChange", 0) or 0), 2),
        "capitalInflow": _format_amount(r.get("turnover", 0)),
    } for r in (_SECTORS_CACHE or [])]

# ═══════════════════════════════════════
# 4. 涨跌停统计（本地）
# ═══════════════════════════════════════

def get_limits():
    spot = get_spot_data()
    up = sum(1 for s in spot if s["changePercent"] >= 9.9)
    down = sum(1 for s in spot if s["changePercent"] <= -9.9)
    rise = sum(1 for s in spot if s["changePercent"] > 0)
    fall = sum(1 for s in spot if s["changePercent"] < 0)
    return {"upLimit": up, "downLimit": down, "riseCount": rise, "fallCount": fall, "neutralCount": len(spot)-rise-fall}

# ═══════════════════════════════════════
# 5. 财经新闻（实时，缓存15分钟）
# ═══════════════════════════════════════

def get_news(limit=20):
    cached = _cached_get("news")
    if cached:
        return cached[:limit]

    import akshare as ak
    try:
        df = ak.stock_news_em()
        items = []
        for _, row in df.head(30).iterrows():
            t = row.get("新闻标题", "")
            items.append({
                "id": f"n{id(row)}",
                "title": t,
                "time": str(row.get("发布时间", "")),
                "source": str(row.get("文章来源", "未知")),
                "sentiment": "positive" if any(w in t for w in ["利好","大涨","突破","增长"]) else
                             "negative" if any(w in t for w in ["利空","下跌","暴雷","预警","亏损"]) else "neutral",
                "impact": "high" if any(w in t for w in ["政策","央行","利好"]) else "medium",
            })
        _cached_set("news", items)
        return items[:limit]
    except Exception as e:
        print(f"[News] fetch failed: {e}")
        return []

# ═══════════════════════════════════════
# 6. 个股分析
# ═══════════════════════════════════════

def get_stock_analysis(stock_id: str):
    spot = get_spot_data()
    stock = next((s for s in spot if s["id"] == stock_id), None)
    if not stock:
        return None
    price = stock["price"]
    return {
        "stockId": stock_id, "stockName": stock["name"], "stockCode": stock_id,
        "currentPrice": price,
        "supportResistance": {"r2": round(price*1.07,2), "r1": round(price*1.03,2), "s1": round(price*0.97,2), "s2": round(price*0.93,2)},
        "technical": {"ma":{"score":0,"status":"N/A","description":"需历史数据"}, "macd":{"score":0,"status":"N/A","description":"需历史数据"}, "rsi":{"score":0,"status":"N/A","description":"需历史数据"}},
        "factors": {"value":0,"growth":0,"quality":0,"momentum":0,"sentiment":0},
        "overallScore": 0, "recommendation": "数据不足", "confidenceRate": 0,
    }

# ═══════════════════════════════════════
# 7. 本地存储
# ═══════════════════════════════════════

_PORTFOLIO_FILE = STORE_DIR / "portfolio.json"
_REVIEWS_FILE = STORE_DIR / "reviews.json"

def load_portfolio():
    if _PORTFOLIO_FILE.exists():
        with open(_PORTFOLIO_FILE, "r") as f:
            return json.load(f)
    return []

def save_portfolio(data):
    with open(_PORTFOLIO_FILE, "w") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def load_reviews():
    if _REVIEWS_FILE.exists():
        with open(_REVIEWS_FILE, "r") as f:
            return json.load(f)
    return {}

def save_review(stock_id, review_data):
    reviews = load_reviews()
    reviews[stock_id] = review_data
    with open(_REVIEWS_FILE, "w") as f:
        json.dump(reviews, f, ensure_ascii=False, indent=2)

# ── 测试 ──
if __name__ == "__main__":
    print("=" * 50)
    print("MARVIN 数据服务 v2 — 本地模式")
    print(f"快照日期: {_get_date()}")
    print("=" * 50)

    t0 = time.time()
    indices = get_indices()
    for i in indices:
        print(f"  {i['name']}: {i['value']} ({i['changePercent']:+.2f}%)")
    print(f"  ⏱ {time.time()-t0:.3f}s")

    t0 = time.time()
    spot = get_spot_data()
    top = sorted(spot, key=lambda x: x["changePercent"], reverse=True)[:3]
    print(f"\n  个股: {len(spot)} 只 | 涨幅前3:")
    for s in top:
        print(f"    {s['id']} {s['name']}: {s['price']} ({s['changePercent']:+.2f}%)")
    print(f"  ⏱ {time.time()-t0:.3f}s")

    t0 = time.time()
    sectors = get_sectors()
    print(f"\n  板块: {len(sectors)} 个 | 前3:")
    for s in sorted(sectors, key=lambda x: x["changePercent"], reverse=True)[:3]:
        print(f"    {s['name']}: {s['changePercent']:+.2f}%")
    print(f"  ⏱ {time.time()-t0:.3f}s")

    print(f"\n✅ 全部从本地读取，毫秒级响应")
