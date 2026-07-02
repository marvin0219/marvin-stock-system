#!/usr/bin/env python3
"""
模型基类 - 所有选股模型的接口规范
每个模型只需实现 score(df, code, name) 方法
"""

import os
import sys
import pandas as pd


# ============================================================
# 模型接口规范
# ============================================================

def score(df, code, name):
    """
    模型评分函数（每个模型必须实现这个接口）
    参数：
        df: 股票历史数据DataFrame（含：日期,开盘,收盘,最高,最低,成交量）
        code: 股票代码（6位数字字符串）
        name: 股票名称
    返回：
        (分数, 原因描述)
        分数: 0-100，>=80分为高分推荐
    """
    raise NotImplementedError("每个模型必须实现 score() 方法")


# ============================================================
# 模型加载器
# ============================================================

def load_model(model_name):
    """
    动态加载指定模型
    model_name: 模型文件名（不含.py后缀）
    返回：模型模块（含score函数）
    """
    models_dir = os.path.join(os.path.dirname(__file__), '.')
    sys.path.insert(0, models_dir)

    # 动态导入
    import importlib
    mod = importlib.import_module(model_name)
    return mod


def list_models():
    """列出所有可用模型（扫描models/目录）"""
    models_dir = os.path.dirname(__file__)
    models = []
    for f in sorted(os.listdir(models_dir)):
        if f.endswith('.py') and f not in ('__init__.py', '模型基类.py'):
            models.append(f.replace('.py', ''))
    return models


# ============================================================
# 通用技术指标计算函数（供各模型复用）
# ============================================================

def calc_ma(df, periods=[5, 10, 20, 60]):
    """计算移动平均线，结果追加到df（会修改传入的df）"""
    for p in periods:
        df[f'MA{p}'] = df['收盘'].rolling(p).mean()
    return df


def calc_macd(df, fast=12, slow=26, signal=9):
    """计算MACD指标"""
    ema_fast = df['收盘'].ewm(span=fast, adjust=False).mean()
    ema_slow = df['收盘'].ewm(span=slow, adjust=False).mean()
    df['MACD_DIF'] = ema_fast - ema_slow
    df['MACD_DEA'] = df['MACD_DIF'].ewm(span=signal, adjust=False).mean()
    df['MACD_HIST'] = 2 * (df['MACD_DIF'] - df['MACD_DEA'])
    return df


def calc_rsi(df, period=14):
    """计算RSI指标"""
    delta = df['收盘'].diff()
    gain = delta.where(delta > 0, 0).rolling(period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(period).mean()
    rs = gain / loss
    df[f'RSI{period}'] = 100 - (100 / (1 + rs))
    return df


def calc_volume_ma(df, period=5):
    """计算成交量均线"""
    df[f'VOL_MA{period}'] = df['成交量'].rolling(period).mean()
    return df


def is_recent_golden_cross(df, short_period=5, long_period=20, lookback=5):
    """
    判断是否近期出现金叉（短均线向上穿过长均线）
    lookback: 最近N天内查找
    返回：True/False, 金叉天数
    """
    if len(df) < long_period + lookback:
        return False, -1

    df = calc_ma(df, [short_period, long_period])
    recent = df.tail(lookback).copy()

    for i in range(len(recent)):
        idx = len(df) - lookback + i
        if idx < 1:
            continue
        # 昨天短均线 <= 长均线，今天短均线 > 长均线 → 金叉
        if (df.iloc[idx-1][f'MA{short_period}'] <= df.iloc[idx-1][f'MA{long_period}'] and
            df.iloc[idx][f'MA{short_period}'] > df.iloc[idx][f'MA{long_period}']):
            days_ago = lookback - i - 1
            return True, days_ago

    return False, -1


def is_breakout(df, n=60):
    """
    判断是否在n日内创阶段新高（突破）
    返回：True/False, 突破力度描述
    """
    if len(df) < n:
        return False, ""
    recent_high = df.iloc[-1]['最高']
    period_high = df.tail(n).iloc[:-1]['最高'].max()  # 不含今天
    if recent_high >= period_high * 0.998:  # 允许0.2%误差
        strength = (recent_high / period_high - 1) * 100
        return True, f"突破{n}日高点，力度{strength:.1f}%"
    return False, ""


# ============================================================
# 评分工具函数
# ============================================================

def clamp_score(raw_score, min_score=0, max_score=100):
    """将原始分数限制在[min, max]区间"""
    return max(min_score, min(max_score, raw_score))


def describe_trend(df, days=[5, 20, 60]):
    """
    描述股票近期走势
    返回：趋势描述字符串
    """
    if len(df) < max(days):
        return "数据不足"

    latest = df.iloc[-1]['收盘']
    desc = []
    for d in days:
        if len(df) >= d:
            old_price = df.iloc[-d]['收盘']
            pct = (latest / old_price - 1) * 100
            desc.append(f"{d}日{'涨' if pct >= 0 else '跌'}{abs(pct):.1f}%")
    return "，".join(desc)
