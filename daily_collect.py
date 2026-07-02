#!/usr/bin/env python3.13
"""
MARVIN 每日数据采集脚本
收盘后（15:30+）运行，下载当日行情保存到 store/history/ 目录。

用法：
    python3 daily_collect.py              # 采集今日全部数据
    python3 daily_collect.py --top 200    # 只采集成交额前200的股票
    python3 daily_collect.py --code 600519  # 采集指定股票
    python3 daily_collect.py --indices    # 只采集指数数据

数据存储：
    store/history/
    ├── indices/
    │   └── 2026-07-01.csv       ← 每日指数快照
    ├── klines/
    │   ├── 600519.csv           ← 个股日线（增量追加）
    │   └── ...
    └── metadata.json            ← 元数据（最后更新、覆盖范围等）
"""

import os
import sys
import json
import argparse
import time
from datetime import datetime, date
from pathlib import Path

# ── 路径设置 ──
BACKEND_DIR = Path(__file__).parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

STORE_DIR = Path(__file__).parent / "store"
HISTORY_DIR = STORE_DIR / "history"
INDICES_DIR = HISTORY_DIR / "indices"
KLINES_DIR = HISTORY_DIR / "klines"

for d in [STORE_DIR, HISTORY_DIR, INDICES_DIR, KLINES_DIR]:
    d.mkdir(parents=True, exist_ok=True)

META_FILE = HISTORY_DIR / "metadata.json"

# ── 工具函数 ──

def log(msg):
    ts = datetime.now().strftime("%H:%M:%S")
    print(f"  [{ts}] {msg}")


def load_meta():
    if META_FILE.exists():
        with open(META_FILE, "r") as f:
            return json.load(f)
    return {"last_run": None, "stock_count": 0, "index_count": 0}


def save_meta(meta):
    with open(META_FILE, "w") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)


def is_trading_day():
    """简单判断是否交易日（周末跳过）"""
    today = date.today()
    if today.weekday() >= 5:  # 周六日
        return False
    # TODO: 检查节假日日历
    return True


# ── 采集函数 ──

def collect_indices():
    """采集指数日线（增量追加）"""
    log("采集指数日线...")
    try:
        import akshare as ak
        today_str = date.today().strftime("%Y-%m-%d")

        # 指数列表
        indices_map = {
            "000001": "上证指数",
            "399001": "深证成指",
            "399006": "创业板指",
            "000688": "科创50",
        }

        records = []
        for code, name in indices_map.items():
            try:
                df = ak.stock_zh_index_daily_em(symbol=code)
                if df is not None and not df.empty:
                    last_row = df.iloc[-1]
                    records.append({
                        "date": str(last_row["date"]),
                        "code": code,
                        "name": name,
                        "open": float(last_row["open"]),
                        "high": float(last_row["high"]),
                        "low": float(last_row["low"]),
                        "close": float(last_row["close"]),
                        "volume": float(last_row["volume"]),
                        "amount": float(last_row["outstanding_share"]) if "outstanding_share" in last_row else 0,
                    })
                    log(f"  {name}({code}): {last_row['close']}")
                time.sleep(0.5)
            except Exception as e:
                log(f"  {name}({code}): 获取失败 - {e}")

        if records:
            filepath = INDICES_DIR / f"{today_str}.csv"
            import csv
            with open(filepath, "w", newline="", encoding="utf-8") as f:
                writer = csv.DictWriter(f, fieldnames=records[0].keys())
                writer.writeheader()
                writer.writerows(records)
            log(f"  指数数据已保存: {filepath} ({len(records)} 条)")
        return len(records)
    except ImportError:
        log("  AkShare 未安装，跳过指数采集")
        return 0


def collect_stock_klines(top_n=500):
    """采集个股日线（增量追加到各股票 CSV）"""
    log(f"采集个股日线（取成交额前 {top_n} 只）...")

    try:
        import akshare as ak
        import pandas

        # 获取全量行情以筛选活跃股
        log("  获取全量行情...")
        df_spot = ak.stock_zh_a_spot_em()
        if df_spot is None or df_spot.empty:
            log("  全量行情获取失败，终止")
            return 0

        # 按成交额排序取前 N
        df_spot = df_spot.sort_values("成交额", ascending=False)
        df_spot = df_spot.head(top_n)

        total = 0
        errors = 0

        for idx, row in df_spot.iterrows():
            code = str(row["代码"])
            name = str(row["名称"])

            # 跳过特定板块
            if code.startswith("3") or code.startswith("688") or code.startswith("8"):
                continue
            if "ST" in name:
                continue

            kline_path = KLINES_DIR / f"{code}.csv"

            # 增量逻辑：如果已有历史文件，只补最新几天
            existing_dates = set()
            if kline_path.exists():
                try:
                    existing = pandas.read_csv(kline_path)
                    if "日期" in existing.columns:
                        existing_dates = set(existing["日期"].astype(str))
                except:
                    pass

            try:
                df = ak.stock_zh_a_hist(
                    symbol=code,
                    period="daily",
                    start_date="20250101",
                    end_date=date.today().strftime("%Y%m%d"),
                    adjust="",
                )
                if df is None or df.empty:
                    continue

                # 如果是增量更新，找到新数据
                if existing_dates and "日期" in df.columns:
                    new_data = df[~df["日期"].astype(str).isin(existing_dates)]
                    if new_data.empty:
                        continue
                    # 追加到现有文件
                    new_data.to_csv(kline_path, mode="a", header=False, index=False, encoding="utf-8")
                    added = len(new_data)
                else:
                    # 首次下载，全量保存
                    df.to_csv(kline_path, index=False, encoding="utf-8")
                    added = len(df)

                total += 1
                if total % 50 == 0:
                    log(f"  已完成: {total} 只 (错误: {errors})")

            except Exception as e:
                errors += 1
                if errors <= 3:
                    log(f"  {code} {name}: 下载失败 - {e}")

            time.sleep(0.3)  # 控制频率

        log(f"  个股采集完成: 成功 {total} 只, 错误 {errors}")
        return total

    except ImportError:
        log("  AkShare 未安装，跳过个股采集")
        return 0


def clean_old_data(days=90):
    """清理超过指定天数的旧数据"""
    log(f"清理超过 {days} 天的旧数据...")
    removed = 0
    cutoff = date.today()
    from datetime import timedelta
    cutoff = date.today() - timedelta(days=days)

    # 清理指数快照
    if INDICES_DIR.exists():
        for f in INDICES_DIR.glob("*.csv"):
            try:
                fdate = date.fromisoformat(f.stem)
                if fdate < cutoff:
                    f.unlink()
                    removed += 1
            except:
                pass

    log(f"  清理完成: 删除 {removed} 个旧文件")


# ── 主程序 ──

def main():
    parser = argparse.ArgumentParser(description="MARVIN 每日数据采集")
    parser.add_argument("--indices", action="store_true", help="只采集指数数据")
    parser.add_argument("--top", type=int, default=500, help="采集成交额前 N 只股票（默认500）")
    parser.add_argument("--code", type=str, help="采集指定股票代码")
    parser.add_argument("--clean", type=int, help="清理超过 N 天的旧数据")
    parser.add_argument("--force", action="store_true", help="跳过交易日检查强制运行")
    args = parser.parse_args()

    print("=" * 50)
    print("MARVIN 每日数据采集")
    print(f"时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"数据目录: {HISTORY_DIR}")
    print("=" * 50)

    if not args.force and not is_trading_day():
        print("\n⚠️  今天不是交易日（周末），使用 --force 强制运行\n")
        return

    meta = load_meta()
    print(f"\n上次运行: {meta.get('last_run', '首次运行')}")

    if args.clean:
        clean_old_data(args.clean)
        return

    if args.code:
        # 单独采集一只股票
        log(f"单独采集: {args.code}")
        sys.path.insert(0, str(BACKEND_DIR))
        try:
            import dataservice as ds
            count = ds.download_daily_kline(args.code)
            log(f"  完成: {count} 条")
        except Exception as e:
            log(f"  失败: {e}")
        return

    index_count = 0
    stock_count = 0

    # 1. 采集指数
    if not args.code:
        index_count = collect_indices()

    # 2. 采集个股（除非只采集指数）
    if not args.indices and not args.code:
        stock_count = collect_stock_klines(top_n=args.top)

    # 3. 更新元数据
    meta["last_run"] = datetime.now().isoformat()
    meta["stock_count"] = meta.get("stock_count", 0) + stock_count
    meta["index_count"] = meta.get("index_count", 0) + index_count
    save_meta(meta)

    # 4. 打印统计
    print(f"\n{'=' * 50}")
    print(f"采集完成!")
    print(f"  指数: {index_count} 条")
    print(f"  个股: {stock_count} 只")
    print(f"  数据目录: {HISTORY_DIR}")
    disk_usage = sum(f.stat().st_size for f in HISTORY_DIR.rglob("*") if f.is_file())
    print(f"  磁盘占用: {disk_usage / 1024 / 1024:.1f} MB")
    print(f"{'=' * 50}")


if __name__ == "__main__":
    main()
