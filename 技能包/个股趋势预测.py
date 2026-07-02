"""
个股趋势预测 技能包 v2
======================
分析型技能包 — 输入个股日线+60分钟线+大盘+板块+情绪数据，输出趋势判断+操作建议

依赖: pandas, numpy
作者: 胖胖 🐾

v2 升级内容：
- 新增 RSI(6/12/24) 指标（超买超卖）
- 新增 KDJ(9/3/3) 指标（短线金叉死叉）
- 新增 BOLL(20,2) 布林带（波动率支撑压力）
- 新增 60分钟线多周期共振分析（自动集成，提高确定性）
- 新增 sentiment 情绪接口（新闻/公告/资金流）
- 权重重平衡：MA20%/MACD12%/量价15%/K线8%/RSI8%/KDJ7%/BOLL5%/大盘15%/板块10%
"""

import pandas as pd
import numpy as np
from typing import Optional


# ============================================================
# 一、技术指标计算
# ============================================================

def _calc_ma(df: pd.DataFrame) -> pd.DataFrame:
    """计算均线：MA5/MA10/MA20/MA60/MA120"""
    df = df.copy()
    df['MA5'] = df['收盘'].rolling(5).mean()
    df['MA10'] = df['收盘'].rolling(10).mean()
    df['MA20'] = df['收盘'].rolling(20).mean()
    df['MA60'] = df['收盘'].rolling(60).mean()
    df['MA120'] = df['收盘'].rolling(120).mean()
    return df


def _calc_macd(df: pd.DataFrame) -> pd.DataFrame:
    """计算 MACD：DIF / DEA / 柱状图"""
    df = df.copy()
    ema12 = df['收盘'].ewm(span=12).mean()
    ema26 = df['收盘'].ewm(span=26).mean()
    df['DIF'] = ema12 - ema26
    df['DEA'] = df['DIF'].ewm(span=9).mean()
    df['MACD柱'] = (df['DIF'] - df['DEA']) * 2
    return df


def _calc_rsi(df: pd.DataFrame) -> pd.DataFrame:
    """计算 RSI(6/12/24)：相对强弱指标"""
    df = df.copy()

    def _rsi_calc(series: pd.Series, period: int) -> pd.Series:
        delta = series.diff()
        gain = delta.where(delta > 0, 0.0)
        loss = (-delta).where(delta < 0, 0.0)

        avg_gain = gain.ewm(alpha=1/period, min_periods=period).mean()
        avg_loss = loss.ewm(alpha=1/period, min_periods=period).mean()

        rs = avg_gain / (avg_loss + 1e-10)
        rsi = 100 - (100 / (1 + rs))
        return rsi

    df['RSI6'] = _rsi_calc(df['收盘'], 6)
    df['RSI12'] = _rsi_calc(df['收盘'], 12)
    df['RSI24'] = _rsi_calc(df['收盘'], 24)
    return df


def _calc_kdj(df: pd.DataFrame) -> pd.DataFrame:
    """计算 KDJ(9/3/3)：随机指标"""
    df = df.copy()

    n = 9
    m1 = 3
    m2 = 3

    # 计算RSV
    low_n = df['最低'].rolling(n).min()
    high_n = df['最高'].rolling(n).max()
    high_n = high_n.replace(0, np.nan)  # 避免除零

    df['KDJ_RSV'] = (df['收盘'] - low_n) / (high_n - low_n + 1e-10) * 100

    # 计算 K 值
    k_values = [50.0]  # 初始值
    for i in range(1, len(df)):
        if not pd.isna(df['KDJ_RSV'].iloc[i]):
            new_k = (2 * k_values[-1] + df['KDJ_RSV'].iloc[i]) / m1
            k_values.append(new_k)
        else:
            k_values.append(k_values[-1])
    df['KDJ_K'] = k_values[:len(df)]

    # 计算 D 值
    d_values = [50.0]
    for i in range(1, len(df)):
        if not pd.isna(df['KDJ_K'].iloc[i]):
            new_d = (2 * d_values[-1] + df['KDJ_K'].iloc[i]) / m2
            d_values.append(new_d)
        else:
            d_values.append(d_values[-1])
    df['KDJ_D'] = d_values[:len(df)]

    # J = 3K - 2D
    df['KDJ_J'] = 3 * df['KDJ_K'] - 2 * df['KDJ_D']
    return df


def _calc_boll(df: pd.DataFrame) -> pd.DataFrame:
    """计算 BOLL(20, 2)：布林带"""
    df = df.copy()

    period = 20
    std_mult = 2

    df['BOLL_MID'] = df['收盘'].rolling(period).mean()
    std = df['收盘'].rolling(period).std()
    df['BOLL_UP'] = df['BOLL_MID'] + std_mult * std
    df['BOLL_DOWN'] = df['BOLL_MID'] - std_mult * std

    # %B 指标：衡量价格在布林带中的位置 (0~1之间，超过1为突破上轨，低于0为跌破下轨)
    boll_width = df['BOLL_UP'] - df['BOLL_DOWN']
    boll_width = boll_width.replace(0, np.nan)
    df['BOLL_B'] = (df['收盘'] - df['BOLL_DOWN']) / boll_width

    return df


def _calc_volume_metrics(df: pd.DataFrame) -> pd.DataFrame:
    """计算量相关指标"""
    df = df.copy()
    df['VOL_MA5'] = df['成交量'].rolling(5).mean()
    df['VOL_MA20'] = df['成交量'].rolling(20).mean()
    df['均量比'] = df['成交量'] / df['VOL_MA20']
    df['上涨放量'] = np.where(df['收盘'] >= df['开盘'],
                           df['成交量'] / df['VOL_MA5'], np.nan)
    df['下跌缩量'] = np.where(df['收盘'] < df['开盘'],
                           df['成交量'] / df['VOL_MA5'], np.nan)
    return df


def _calc_candle_features(df: pd.DataFrame) -> pd.DataFrame:
    """计算K线形态特征"""
    df = df.copy()
    df['实体'] = df['收盘'] - df['开盘']
    df['上影线'] = df['最高'] - df[['收盘', '开盘']].max(axis=1)
    df['下影线'] = df[['收盘', '开盘']].min(axis=1) - df['最低']
    df['实体比例'] = abs(df['实体']) / (df['最高'] - df['最低'] + 1e-10)
    df['阳线'] = df['收盘'] >= df['开盘']
    df['连续阳线'] = 0
    df['连续阴线'] = 0

    consecutive_up = 0
    consecutive_down = 0
    for i in range(len(df)):
        if df['阳线'].iloc[i]:
            if i > 0 and df['阳线'].iloc[i - 1]:
                consecutive_up += 1
            else:
                consecutive_up = 1
            consecutive_down = 0
        else:
            if i > 0 and not df['阳线'].iloc[i - 1]:
                consecutive_down += 1
            else:
                consecutive_down = 1
            consecutive_up = 0
        df.loc[df.index[i], '连续阳线'] = consecutive_up
        df.loc[df.index[i], '连续阴线'] = consecutive_down

    df['涨跌幅'] = df['收盘'].pct_change() * 100
    return df


def _prepare_data_daily(df: pd.DataFrame) -> pd.DataFrame:
    """日线完整的数据预处理流水线"""
    df = df.copy()
    df = _calc_ma(df)
    df = _calc_macd(df)
    df = _calc_rsi(df)
    df = _calc_kdj(df)
    df = _calc_boll(df)
    df = _calc_volume_metrics(df)
    df = _calc_candle_features(df)
    return df


def _prepare_data_60min(df_60m: pd.DataFrame) -> pd.DataFrame:
    """60分钟线数据预处理（精简版：只算核心指标）"""
    df = df_60m.copy()
    df = _calc_ma(df)
    df = _calc_macd(df)
    df = _calc_candle_features(df)
    return df


# ============================================================
# 二、各维度评分函数（权重重平衡后）
# ============================================================

def _score_ma_system(df: pd.DataFrame) -> dict:
    """
    均线系统评分（权重20%）
    判断点：排列、偏离度、斜率、金叉死叉
    返回: {score, 趋势方向, 支撑位列表, 压力位列表, 理由}
    """
    if len(df) < 20:
        return {"score": 50, "趋势方向": "未知", "支撑位": [], "压力位": [],
                "理由": "数据不足"}

    last = df.iloc[-1]
    close = last['收盘']

    ma5, ma10, ma20, ma60 = last['MA5'], last['MA10'], last['MA20'], last['MA60']

    if all(pd.notna(x) for x in [ma5, ma10, ma20, ma60]):
        is_bull = (ma5 > ma10 > ma20 > ma60)
        is_bear = (ma5 < ma10 < ma20 < ma60)
    elif all(pd.notna(x) for x in [ma5, ma10, ma20]):
        is_bull = (ma5 > ma10 > ma20)
        is_bear = (ma5 < ma10 < ma20)
    else:
        is_bull = False
        is_bear = False

    deviations = {}
    for name, val in [('MA5', ma5), ('MA10', ma10), ('MA20', ma20),
                       ('MA60', ma60), ('MA120', last.get('MA120', np.nan))]:
        if pd.notna(val) and val > 0:
            deviations[name] = (close - val) / val * 100

    def ma_slope(ma_name: str) -> float:
        vals = df[ma_name].dropna().tail(5).values
        if len(vals) < 5:
            return 0.0
        return (vals[-1] - vals[0]) / vals[0] * 100

    slope5 = ma_slope('MA5')
    slope10 = ma_slope('MA10')
    slope20 = ma_slope('MA20')

    cross_score = 0
    for short_ma, long_ma in [('MA5', 'MA10'), ('MA5', 'MA20'), ('MA10', 'MA20')]:
        if short_ma in df.columns and long_ma in df.columns:
            short_vals = df[short_ma].dropna().tail(3).values
            long_vals = df[long_ma].dropna().tail(3).values
            if len(short_vals) >= 2 and len(long_vals) >= 2:
                if short_vals[-2] <= long_vals[-2] and short_vals[-1] > long_vals[-1]:
                    cross_score += 1
                if short_vals[-2] >= long_vals[-2] and short_vals[-1] < long_vals[-1]:
                    cross_score -= 1

    score = 50

    if is_bull:
        score += 14
    elif is_bear:
        score -= 14

    dev5 = deviations.get('MA5', 0)
    dev20 = deviations.get('MA20', 0)

    if dev5 > 0:
        score += 4
    else:
        score -= 4

    if dev20 > 0:
        score += 4
    else:
        score -= 4

    if slope5 > 0.5:
        score += 4
    elif slope5 < -0.5:
        score -= 4
    if slope20 > 0.3:
        score += 4
    elif slope20 < -0.3:
        score -= 4

    score += cross_score * 4

    if abs(dev5) > 15:
        score -= 4
    if abs(dev20) > 20:
        score -= 3

    score = max(0, min(100, score))

    trend = "震荡"
    if is_bull and slope20 > 0:
        trend = "上升"
    elif is_bear and slope20 < 0:
        trend = "下降"
    elif is_bull:
        trend = "偏多震荡"
    elif is_bear:
        trend = "偏空震荡"

    support = []
    resistance = []

    for name, val in [('MA20', ma20), ('MA60', ma60), ('MA120', last.get('MA120', np.nan)),
                       ('MA10', ma10), ('MA5', ma5)]:
        if pd.notna(val) and val > 0:
            dist = (val - close) / close * 100
            entry = {"名称": name, "价格": round(val, 2), "距离%": round(dist, 1)}
            if val < close:
                support.append(entry)
            elif val > close:
                resistance.append(entry)

    support.sort(key=lambda x: x['距离%'], reverse=True)
    resistance.sort(key=lambda x: x['距离%'])

    reasons = []
    if is_bull:
        reasons.append("均线多头排列")
    elif is_bear:
        reasons.append("均线空头排列")
    if cross_score > 0:
        reasons.append(f"近期出现{cross_score}次金叉信号")
    elif cross_score < 0:
        reasons.append(f"近期出现{abs(cross_score)}次死叉信号")
    if slope20 > 0.5:
        reasons.append("中期均线向上发散")
    elif slope20 < -0.5:
        reasons.append("中期均线向下发散")
    if not reasons:
        reasons.append("均线系统无明显指向")

    return {
        "score": score,
        "趋势方向": trend,
        "支撑位": support,
        "压力位": resistance,
        "理由": "；".join(reasons),
    }


def _score_macd(df: pd.DataFrame) -> dict:
    """
    MACD分析评分（权重12%）
    判断点：DIF/DEA位置、柱状趋势、背离
    """
    if 'DIF' not in df.columns or len(df) < 26:
        return {"score": 50, "理由": "数据不足", "信号": "未知"}

    last = df.iloc[-1]
    prev = df.iloc[-2] if len(df) >= 2 else last

    dif, dea, hist = last['DIF'], last['DEA'], last['MACD柱']
    dif_prev, dea_prev, hist_prev = prev['DIF'], prev['DEA'], prev['MACD柱']

    score = 50

    if dif > dea:
        score += 8
        if dif_prev <= dea_prev:
            score += 4
    else:
        score -= 8
        if dif_prev >= dea_prev:
            score -= 4

    if hist > hist_prev:
        score += 4
    elif hist < hist_prev:
        score -= 4

    if hist > 0:
        score += 4
    else:
        score -= 4

    divergence = "无背离"
    recent = df.tail(20).dropna(subset=['DIF', '收盘'])
    if len(recent) >= 10:
        price_high_idx = recent['收盘'].idxmax()
        dif_high_idx = recent['DIF'].idxmax()
        price_low_idx = recent['收盘'].idxmin()
        dif_low_idx = recent['DIF'].idxmin()

        if price_high_idx == recent.index[-1] or price_high_idx == recent.index[-2]:
            if dif_high_idx < price_high_idx and recent.loc[price_high_idx, 'DIF'] < recent.loc[dif_high_idx, 'DIF']:
                divergence = "顶背离"
                score -= 12

        if price_low_idx == recent.index[-1] or price_low_idx == recent.index[-2]:
            if dif_low_idx < price_low_idx and recent.loc[price_low_idx, 'DIF'] > recent.loc[dif_low_idx, 'DIF']:
                divergence = "底背离"
                score += 12

    score = max(0, min(100, score))

    if dif > dea and hist > 0 and hist > hist_prev:
        signal = "强势多头"
    elif dif > dea and hist > 0:
        signal = "多头"
    elif dif < dea and hist < 0 and hist < hist_prev:
        signal = "强势空头"
    elif dif < dea and hist < 0:
        signal = "空头"
    elif dif > dea and hist < 0:
        signal = "空头衰减"
    elif dif < dea and hist > 0:
        signal = "多头衰减"
    else:
        signal = "黏合"

    reasons = [f"MACD{signal}"]
    if divergence != "无背离":
        reasons.append(f"出现{divergence}")

    return {
        "score": score,
        "信号": signal,
        "背离": divergence,
        "理由": "；".join(reasons),
    }


def _score_rsi(df: pd.DataFrame) -> dict:
    """
    RSI评分（权重8%）
    判断点：RSI6/RSI12位置（超买>80/超卖<20）、RSI排列、RSI拐点
    """
    if 'RSI6' not in df.columns or len(df) < 24:
        return {"score": 50, "理由": "数据不足", "信号": "未知"}

    last = df.iloc[-1]
    prev = df.iloc[-2] if len(df) >= 2 else last

    rsi6 = last.get('RSI6')
    rsi12 = last.get('RSI12')
    rsi24 = last.get('RSI24')
    rsi6_prev = prev.get('RSI6')

    if any(pd.isna(v) for v in [rsi6, rsi12]):
        return {"score": 50, "理由": "RSI数据不足", "信号": "未知"}

    score = 50
    signals = []

    # RSI6 超买超卖判断
    if rsi6 >= 80:
        score -= 12
        signals.append("RSI6超买")
    elif rsi6 >= 70:
        score -= 6
        signals.append("RSI6偏高")
    elif rsi6 <= 20:
        score += 12
        signals.append("RSI6超卖(反弹机会)")
    elif rsi6 <= 30:
        score += 6
        signals.append("RSI6偏低")

    # RSI 排列判断（多头排列：RSI6>RSI12>RSI24）
    if pd.notna(rsi24):
        if rsi6 > rsi12 > rsi24:
            score += 8
            signals.append("RSI多头排列")
        elif rsi6 < rsi12 < rsi24:
            score -= 8
            signals.append("RSI空头排列")

    # RSI6 拐点检测（从超卖区回升 或 从超买区回落）
    if pd.notna(rsi6_prev):
        if rsi6_prev <= 30 and rsi6 > 35:
            score += 6
            signals.append("RSI6从超卖区回升")
        elif rsi6_prev >= 70 and rsi6 < 65:
            score -= 6
            signals.append("RSI6从超买区回落")

    # RSI 与价格背离
    recent = df.tail(15).dropna(subset=['RSI6', '收盘'])
    if len(recent) >= 8:
        price_now = last['收盘']
        price_recent_max = recent.iloc[:-1]['收盘'].max()
        rsi_now = rsi6
        rsi_recent_max = recent.iloc[:-1]['RSI6'].max()

        # 价格新高但RSI未新高 → 顶背离
        if price_now >= price_recent_max and rsi_now < rsi_recent_max * 0.95:
            score -= 6
            signals.append("RSI顶背离")

        # 价格新低但RSI未新低 → 底背离
        price_recent_min = recent.iloc[:-1]['收盘'].min()
        rsi_recent_min = recent.iloc[:-1]['RSI6'].min()
        if price_now <= price_recent_min and rsi_now > rsi_recent_min * 1.05:
            score += 6
            signals.append("RSI底背离")

    score = max(0, min(100, score))
    reason = "；".join(signals) if signals else f"RSI6={rsi6:.1f}(中性)"

    return {
        "score": score,
        "RSI6": round(rsi6, 1),
        "RSI12": round(float(rsi12), 1) if pd.notna(rsi12) else None,
        "信号": signals,
        "理由": reason,
    }


def _score_kdj(df: pd.DataFrame) -> dict:
    """
    KDJ评分（权重7%）
    判断点：K/D金叉死叉、J值超买超卖、KDJ排列
    """
    if 'KDJ_K' not in df.columns or len(df) < 18:
        return {"score": 50, "理由": "数据不足", "信号": "未知"}

    last = df.iloc[-1]
    prev = df.iloc[-2] if len(df) >= 2 else last

    k_val = last['KDJ_K']
    d_val = last['KDJ_D']
    j_val = last['KDJ_J']
    k_prev = prev['KDJ_K']
    d_prev = prev['KDJ_D']

    if any(pd.isna(v) for v in [k_val, d_val, j_val]):
        return {"score": 50, "理由": "KDJ数据不足", "信号": "未知"}

    score = 50
    signals = []

    # K/D 金叉死叉
    if k_val > d_val:
        if k_prev <= d_prev:
            score += 10
            signals.append("KDJ金叉")
        else:
            score += 4
            signals.append("KDJ多头")
    else:
        if k_prev >= d_prev:
            score -= 10
            signals.append("KDJ死叉")
        else:
            score -= 4
            signals.append("KDJ空头")

    # J 值超买超卖
    if j_val >= 90:
        score -= 6
        signals.append(f"J={j_val:.0f}(超买)")
    elif j_val >= 80:
        score -= 3
        signals.append(f"J={j_val:.0f}(偏高)")
    elif j_val <= 0:
        score += 8
        signals.append(f"J={j_val:.0f}(极端超卖)")
    elif j_val <= 10:
        score += 5
        signals.append(f"J={j_val:.0f}(超卖)")

    # KDJ 排列
    if 20 < k_val < 80 and 20 < d_val < 80:
        if k_val > d_val and abs(j_val) < 30:
            score += 3  # 稳健多头

    # K/D 在低位金叉（强买入信号）
    if k_prev <= 20 and d_prev <= 20 and k_val > d_val:
        score += 4
        signals.append("低位金叉(强信号)")

    # K/D 在高位死叉（强卖出信号）
    if k_prev >= 80 and d_prev >= 80 and k_val < d_val:
        score -= 4
        signals.append("高位死叉(强信号)")

    score = max(0, min(100, score))
    reason = "；".join(signals) if signals else f"K={k_val:.1f}/D={d_val:.1f}(中性)"

    return {
        "score": score,
        "K": round(k_val, 1),
        "D": round(d_val, 1),
        "J": round(j_val, 1),
        "信号": signals,
        "理由": reason,
    }


def _score_boll(df: pd.DataFrame) -> dict:
    """
    BOLL布林带评分（权重5%）
    判断点：价格与轨道关系、带宽变化、%B指标
    """
    if 'BOLL_UP' not in df.columns or len(df) < 22:
        return {"score": 50, "理由": "数据不足", "状态": "未知"}

    last = df.iloc[-1]
    close = last['收盘']
    boll_up = last['BOLL_UP']
    boll_mid = last['BOLL_MID']
    boll_down = last['BOLL_DOWN']
    boll_b = last.get('BOLL_B')

    if any(pd.isna(v) for v in [boll_up, boll_mid, boll_down]):
        return {"score": 50, "理由": "BOLL数据不足", "状态": "未知"}

    score = 50
    signals = []
    extra_support = None
    extra_resistance = None

    # 价格与轨道的关系
    band_range = boll_up - boll_down
    if band_range > 0:
        pos_in_band = (close - boll_down) / band_range  # 0~1

        if close > boll_up:
            # 突破上轨
            score += 3  # 强势但可能回调
            signals.append("突破上轨")
            extra_resistance = {"名称": "BOLL上轨", "价格": round(boll_up, 2)}
        elif close < boll_down:
            # 跌破下轨
            score -= 3  # 弱势但可能反弹
            signals.append("跌破下轨")
            extra_support = {"名称": "BOLL下轨", "价格": round(boll_down, 2)}
        elif pos_in_band > 0.75:
            score += 3
            signals.append("接近上轨(偏强)")
        elif pos_in_band < 0.25:
            score -= 3
            signals.append("接近下轨(偏弱)")
        elif pos_in_band > 0.55:
            score += 1
        elif pos_in_band < 0.45:
            score -= 1

    # %B 指标
    if pd.notna(boll_b):
        if boll_b > 1.05:
            signals.append("%B>1(强势)")
        elif boll_b < -0.05:
            signals.append("%B<0(弱势)")

    # 带宽变化（收口 vs 开口）— 波动率预警
    if len(df) >= 23:
        prev_boll_up = df.iloc[-2]['BOLL_UP']
        prev_boll_down = df.iloc[-2]['BOLL_DOWN']
        current_width = band_range
        prev_width = prev_boll_up - prev_boll_down

        if prev_width > 0:
            width_ratio = current_width / prev_width
            if width_ratio < 0.85:
                signals.append("布林收口(变盘前兆)")
            elif width_ratio > 1.2:
                signals.append("布林开口(方向选择)")

    score = max(0, min(100, score))
    reason = "；".join(signals) if signals else f"在中轨附近(中性)"

    result = {
        "score": score,
        "状态": reason,
        "理由": reason,
    }
    if extra_support:
        close = df.iloc[-1]['收盘']
        extra_support['距离%'] = round((extra_support['价格'] - close) / close * 100, 1)
        result["额外支撑"] = extra_support
    if extra_resistance:
        close = df.iloc[-1]['收盘']
        extra_resistance['距离%'] = round((extra_resistance['价格'] - close) / close * 100, 1)
        result["额外压力"] = extra_resistance

    return result


def _score_volume(df: pd.DataFrame) -> dict:
    """
    量价关系分析评分（权重15%）
    判断点：量价配合/背离、成交量异动、上涨放量比
    """
    if len(df) < 20:
        return {"score": 50, "理由": "数据不足"}

    last = df.iloc[-1]
    prev = df.iloc[-2] if len(df) >= 2 else last
    last_3d = df.tail(3)
    last_10d = df.tail(10)

    vol_today = last['成交量']
    vol_ma5 = df.tail(5)['成交量'].mean()
    vol_ma20 = df.tail(20)['成交量'].mean()
    vol_ratio = vol_today / vol_ma20 if vol_ma20 > 0 else 1.0

    score = 50
    reasons = []

    price_up = last['收盘'] >= last['开盘']

    if price_up and vol_ratio > 1.2:
        score += 8
        reasons.append("放量上涨")
    elif price_up and vol_ratio < 0.8:
        score += 3
        reasons.append("缩量上涨(抛压轻)")
    elif not price_up and vol_ratio > 1.2:
        score -= 8
        reasons.append("放量下跌(恐慌)")
    elif not price_up and vol_ratio < 0.8:
        score -= 3
        reasons.append("缩量下跌(观望)")

    if len(last_10d) >= 5:
        price_trend = last_10d['收盘'].pct_change().mean()
        vol_trend = last_10d['成交量'].pct_change().mean()
        if price_trend > 0.005 and vol_trend < -0.02:
            score -= 6
            reasons.append("量价背离(价涨量缩)")
        elif price_trend < -0.005 and vol_trend > 0.02:
            score -= 6
            reasons.append("量价背离(价跌量增)")

    if vol_ratio > 2.0:
        score += 4
        reasons.append(f"成交量异动(均量比{vol_ratio:.1f}倍)")
    if vol_ratio < 0.3:
        score -= 3
        reasons.append("成交量极度萎缩")

    vol_trend_3d = last_3d['成交量'].pct_change().mean()
    price_trend_3d = last_3d['收盘'].pct_change().mean()
    if vol_trend_3d > 0.05 and price_trend_3d > 0.01:
        score += 4
        reasons.append("连续放量上涨")
    elif vol_trend_3d > 0.05 and price_trend_3d < -0.01:
        score -= 4
        reasons.append("连续放量下跌")

    score = max(0, min(100, score))
    if not reasons:
        reasons.append("量能正常")

    return {
        "score": score,
        "均量比": round(vol_ratio, 2),
        "理由": "；".join(reasons),
    }


def _score_candle_patterns(df: pd.DataFrame) -> dict:
    """
    K线形态评分（权重8%）
    判断点：阳包阴、长影线、十字星、连续阳线/阴线
    """
    if len(df) < 5:
        return {"score": 50, "理由": "数据不足"}

    last = df.iloc[-1]
    prev = df.iloc[-2] if len(df) >= 2 else last
    last_5d = df.tail(5)

    score = 50
    reasons = []
    signals = []

    close, open_ = last['收盘'], last['开盘']
    high, low = last['最高'], last['最低']
    entity = last['实体']
    upper_shadow = last['上影线']
    lower_shadow = last['下影线']
    total_range = high - low

    if len(df) >= 2:
        prev_close, prev_open = prev['收盘'], prev['开盘']
        if (close > open_ and prev_close < prev_open and
            close >= prev_open and open_ <= prev_close):
            score += 12
            reasons.append("阳包阴(看涨)")
            signals.append("阳包阴")
        elif (close < open_ and prev_close > prev_open and
              close <= prev_open and open_ >= prev_close):
            score -= 12
            reasons.append("阴包阳(看跌)")
            signals.append("阴包阳")

    if total_range > 0:
        upper_ratio = upper_shadow / total_range
        lower_ratio = lower_shadow / total_range

        if upper_ratio > 0.6 and entity >= 0:
            score -= 8
            reasons.append("长上影线(上方抛压)")
            signals.append("长上影线")
        if lower_ratio > 0.6 and entity <= 0:
            score += 8
            reasons.append("长下影线(下方承接)")
            signals.append("长下影线")

    if total_range > 0:
        entity_ratio = abs(entity) / total_range
        if entity_ratio < 0.1 and total_range > 0:
            if last_5d['收盘'].iloc[-1] > last_5d['收盘'].iloc[0]:
                score -= 4
                reasons.append("高位十字星(变盘信号)")
                signals.append("高位十字星")
            else:
                score += 4
                reasons.append("低位十字星(反转可能)")
                signals.append("低位十字星")

    consecutive_up = last['连续阳线']
    consecutive_down = last['连续阴线']

    if consecutive_up >= 3:
        score += min(consecutive_up * 2.5, 8)
        reasons.append(f"连续{int(consecutive_up)}根阳线(强势)")
        signals.append("连续阳线")
    elif consecutive_down >= 3:
        score -= min(consecutive_down * 2.5, 8)
        reasons.append(f"连续{int(consecutive_down)}根阴线(弱势)")
        signals.append("连续阴线")

    if total_range > 0:
        body_ratio = abs(entity) / total_range
        if body_ratio > 0.7:
            if entity > 0:
                score += 4
                reasons.append("光头光脚阳线(强势)")
            else:
                score -= 4
                reasons.append("光头光脚阴线(弱势)")

    score = max(0, min(100, score))
    if not reasons:
        reasons.append("K线形态无明显信号")

    return {
        "score": score,
        "信号": signals,
        "理由": "；".join(reasons),
    }


def _multi_period_resonance(df_daily: pd.DataFrame,
                            df_60m: Optional[pd.DataFrame]) -> dict:
    """
    多周期共振分析（日线 + 60分钟线）
    综合两个周期的一致性来修正趋势强度

    参数:
        df_daily: 日线数据（已预处理）
        df_60m: 60分钟线数据（可选，列名同日线）

    返回:
        {共振分数, 共振描述, 各周期趋势}
    """
    if df_60m is None or len(df_60m) < 40:
        # 无60分钟数据时返回中性
        return {
            "共振分": 50,
            "共振描述": "无60分钟数据",
            "日线上趋势": "未知",
            "60分钟趋势": "未知",
            "共振等级": "无数据",
        }

    try:
        df60 = _prepare_data_60min(df_60m)
    except Exception:
        return {
            "共振分": 50,
            "共振描述": "60分钟数据解析失败",
            "日线上趋势": "未知",
            "60分钟趋势": "未知",
            "共振等级": "异常",
        }

    # —— 日线趋势 ——
    daily_ma = _score_ma_system(df_daily)
    daily_trend = daily_ma.get('趋势方向', '震荡')
    daily_macd = _score_macd(df_daily)
    daily_signal = daily_macd.get('信号', '黏合')

    # —— 60分钟趋势 ——
    ma60_result = _score_ma_system(df60)
    macd60_result = _score_macd(df60)
    candle60_result = _score_candle_patterns(df60)

    trend_60m = ma60_result.get('趋势方向', '震荡')
    signal_60m = macd60_result.get('信号', '黏合')

    # —— 共振判定 ——
    resonance_score = 50
    descriptions = []

    # 将趋势统一为多/空/震荡
    def _trend_dir(t: str) -> str:
        if t in ('上升', '偏多震荡'):
            return '多'
        elif t in ('下降', '偏空震荡'):
            return '空'
        return '中'

    def _macd_dir(s: str) -> str:
        if s in ('强势多头', '多头'):
            return '多'
        elif s in ('强势空头', '空头'):
            return '空'
        return '中'

    daily_dir = _trend_dir(daily_trend)
    daily_mdir = _macd_dir(daily_signal)
    dir_60m = _trend_dir(trend_60m)
    mdir_60m = _macd_dir(signal_60m)

    up_count = sum([1 for d in [daily_dir, daily_mdir, dir_60m, mdir_60m] if d == '多'])
    down_count = sum([1 for d in [daily_dir, daily_mdir, dir_60m, mdir_60m] if d == '空'])

    # 核心共振逻辑
    if up_count >= 3:
        resonance_score = 82
        descriptions.append("多周期看涨共振")
        level = "强烈看涨"
    elif down_count >= 3:
        resonance_score = 18
        descriptions.append("多周期看跌共振")
        level = "强烈看跌"
    elif up_count == down_count:
        resonance_score = 50
        descriptions.append("多空分歧")
        level = "分歧"
    elif up_count > down_count:
        resonance_score = 65
        descriptions.append("偏向看涨(部分共振)")
        level = "偏多"
    else:
        resonance_score = 35
        descriptions.append("偏向看跌(部分共振)")
        level = "偏空"

    # 特殊共振场景加分/减分
    # 日线上行 + 60分钟也上行 = 高确定性
    if daily_dir == '多' and dir_60m == '多':
        if resonance_score < 75:
            resonance_score += 5
        descriptions.append("双周期趋势一致向上")

    # 日线上行但60分钟死叉 = 短期可能回调
    if daily_dir == '多' and mdir_60m == '空':
        if resonance_score > 45:
            resonance_score -= 8
        descriptions.append("日线偏多但60分钟转弱(短期回调风险)")

    # 日线下行但60分钟金叉 = 短期反弹可能
    if daily_dir == '空' and dir_60m == '多':
        if resonance_score < 55:
            resonance_score += 8
        descriptions.append("日线偏弱但60分钟走强(短期反弹可能)")

    # 60分钟顶背离提前预警
    macd60_divergence = macd60_result.get('背离', '无背离')
    if macd60_divergence == '顶背离' and daily_dir == '多':
        resonance_score -= 6
        descriptions.append("60分钟出现顶背离预警")
    elif macd60_divergence == '底背离' and daily_dir == '空':
        resonance_score += 6
        descriptions.append("60分钟出现底背离信号")

    resonance_score = max(10, min(90, resonance_score))

    return {
        "共振分": int(resonance_score),
        "共振描述": "；".join(descriptions),
        "日线上趋势": daily_trend,
        "日线MACD": daily_signal,
        "60分钟趋势": trend_60m,
        "60分钟MACD": signal_60m,
        "共振等级": level,
    }


def _score_market_environment(market: Optional[dict]) -> dict:
    """
    大盘环境配合评分（权重15%）
    根据大盘温度判断是否适合操作
    """
    if not market:
        return {"score": 60, "理由": "无大盘数据(默认中性)", "等级": "未知"}

    temp = market.get('温度', 50)
    level = market.get('等级', '常温')
    trend = market.get('趋势判断', '震荡')

    score = 50

    if 40 <= temp <= 75:
        score += 15
    elif 30 <= temp <= 85:
        score += 5
    elif temp > 85:
        score -= 15
        score -= 5
    elif temp < 20:
        score -= 15
        score -= 5

    if level in ('冰点', '低温'):
        score -= 10
    elif level == '高温':
        score -= 5
    elif level == '沸点':
        score -= 15

    score = max(0, min(100, score))

    reasons = []
    if 40 <= temp <= 75:
        reasons.append(f"大盘温度{temp}(适宜)")
    elif temp > 75:
        reasons.append(f"大盘温度{temp}(偏热)")
    elif temp < 30:
        reasons.append(f"大盘温度{temp}(偏冷)")

    if not reasons:
        reasons.append(f"大盘温度{temp}(中性)")

    return {
        "score": score,
        "等级": level,
        "理由": "；".join(reasons),
    }


def _score_sector_environment(sector: Optional[dict], df: pd.DataFrame = None) -> dict:
    """
    板块背景评分（权重10%）
    板块排名、板块内对比
    """
    if not sector:
        return {"score": 60, "理由": "无板块数据(默认中性)", "板块名称": "未知"}

    rank = sector.get('板块排名', 25)
    strength = sector.get('综合强度', 50)
    sector_name = sector.get('板块名称', '未知')

    score = 50

    if rank <= 5:
        score += 16
    elif rank <= 10:
        score += 11
    elif rank <= 20:
        score += 6
    elif rank >= 40:
        score -= 13
    elif rank >= 30:
        score -= 5

    if strength >= 70:
        score += 8
    elif strength <= 30:
        score -= 8

    daily_change = sector.get('今日涨幅', 0)
    if daily_change > 3:
        score += 4
    elif daily_change < -3:
        score -= 4

    score = max(0, min(100, score))

    reasons = []
    if rank <= 10:
        reasons.append(f"板块排名第{rank}(强势)")
    elif rank >= 40:
        reasons.append(f"板块排名第{rank}(弱势)")
    else:
        reasons.append(f"板块排名第{rank}")

    if strength >= 70:
        reasons.append("板块综合强度高")
    elif strength <= 30:
        reasons.append("板块综合强度低")

    return {
        "score": score,
        "板块名称": sector_name,
        "理由": "；".join(reasons),
    }


def _apply_sentiment(sentiment: Optional[dict],
                      base_scores: dict) -> dict:
    """
    应用情绪数据对基础评分进行微调（可选增强）

    参数:
        sentiment: 情绪数据字典
            { "新闻情绪": 0-100, "公告信号": "利好/利空/中性",
              "资金流向": float(-1到1), "热搜排名": int, "热度变化": str }
        base_scores: 当前各维度的基准分
    返回:
        修正后的 scores 字典（原地修改并返回）
    """
    if not sentiment or not isinstance(sentiment, dict):
        return base_scores

    adjustments = {}
    adj_reasons = []

    # 新闻情绪
    news_sentiment = sentiment.get('新闻情绪', 50)
    if isinstance(news_sentiment, (int, float)) and news_sentiment != 50:
        if news_sentiment >= 70:
            adjustments['板块配合度'] = 5
            adj_reasons.append(f"新闻面积极({news_sentiment})")
        elif news_sentiment <= 30:
            adjustments['板块配合度'] = -5
            adj_reasons.append(f"新闻面消极({news_sentiment})")

    # 公告信号
    announcement = sentiment.get('公告信号', '中性')
    if announcement == '利好':
        adjustments['技术面评分'] = 3
        adj_reasons.append("公告利好")
    elif announcement == '利空':
        adjustments['技术面评分'] = -3
        adjustments['风险等级加成'] = 1
        adj_reasons.append("公告利空")

    # 资金流向
    fund_flow = sentiment.get('资金流向', 0)
    if isinstance(fund_flow, (int, float)):
        if fund_flow > 0.3:
            adjustments['量价评分'] = 5
            adj_reasons.append("主力净流入")
        elif fund_flow < -0.3:
            adjustments['量价评分'] = -5
            adj_reasons.append("主力净流出")

    # 热搜 + 热度变化
    hot_rank = sentiment.get('热搜排名', 999)
    heat_trend = sentiment.get('热度变化', '平稳')
    if isinstance(hot_rank, (int, float)) and hot_rank <= 10:
        if heat_trend in ('上升', '飙升'):
            adjustments['短期概率加成'] = 5
            adj_reasons.append(f"热搜第{int(hot_rank)}位且热度上升")
        elif heat_trend == '下降':
            adjustments['短期概率加成'] = -3
            adj_reasons.append(f"热搜第{int(hot_rank)}位但热度下降")

    # 应用调整
    for key, val in adjustments.items():
        if key in base_scores and key.endswith(('评分', '度')):
            old = base_scores[key]
            base_scores[key] = max(0, min(100, old + val))
        elif key in base_scores:
            old = base_scores[key]
            base_scores[key] = max(0, min(100, old + val))

    if adj_reasons:
        base_scores['_情绪调整'] = "；".join(adj_reasons)

    return base_scores


# ============================================================
# 三、综合判断与输出生成
# ============================================================

def _determine_overall_trend(ma_result: dict, macd_result: dict,
                              rsi_result: dict, kdj_result: dict,
                              volume_result: dict, candle_result: dict,
                              boll_result: dict,
                              resonance: dict) -> tuple:
    """综合判定趋势方向（含全部新指标）"""
    up_count = 0
    down_count = 0

    # 均线
    ma_trend = ma_result.get('趋势方向', '震荡')
    if ma_trend in ('上升', '偏多震荡'):
        up_count += 1.5
    elif ma_trend in ('下降', '偏空震荡'):
        down_count += 1.5

    # MACD
    macd_signal = macd_result.get('信号', '黏合')
    if macd_signal in ('强势多头', '多头'):
        up_count += 1.5
    elif macd_signal in ('强势空头', '空头'):
        down_count += 1.5

    # RSI
    rsi_signals = rsi_result.get('信号', [])
    if isinstance(rsi_signals, list):
        has_rsi_buy = any(s in ('RSI6超卖(反弹机会)', 'RSI6从超卖区回升',
                                'RSI底背离', 'RSI多头排列') for s in rsi_signals)
        has_rsi_sell = any(s in ('RSI6超买', 'RSI6偏高', 'RSI6从超买区回落',
                                  'RSI顶背离', 'RSI空头排列') for s in rsi_signals)
        if has_rsi_buy:
            up_count += 0.8
        if has_rsi_sell:
            down_count += 0.8

    # KDJ
    kdj_signals = kdj_result.get('信号', [])
    if isinstance(kdj_signals, list):
        has_kdj_buy = any('金叉' in s and '死叉' not in s for s in kdj_signals)
        has_kdj_sell = any('死叉' in s for s in kdj_signals)
        if has_kdj_buy:
            up_count += 0.7
        if has_kdj_sell:
            down_count += 0.7

    # 量价
    vol_score = volume_result.get('score', 50)
    if vol_score >= 60:
        up_count += 1.0
    elif vol_score <= 40:
        down_count += 1.0

    # K线
    candle_score = candle_result.get('score', 50)
    if candle_score >= 60:
        up_count += 0.8
    elif candle_score <= 40:
        down_count += 0.8

    # BOLL
    boll_status = boll_result.get('状态', '')
    boll_state = boll_result.get('状态', '')
    if '突破上轨' in boll_state or '偏强' in boll_state:
        up_count += 0.5
    elif '跌破下轨' in boll_state or '偏弱' in boll_state:
        down_count += 0.5

    # 多周期共振加权（权重更高）
    res_level = resonance.get('共振等级', '')
    res_score = resonance.get('共振分', 50)
    if res_level in ('强烈看涨', '偏多'):
        up_count += 1.5
    elif res_level in ('强烈看跌', '偏空'):
        down_count += 1.5
    elif res_level == '分歧':
        pass  # 分歧不加减

    total = up_count + down_count
    if total == 0:
        return "震荡"

    up_pct = up_count / (up_count + down_count)

    if up_pct >= 0.62:
        return "上升"
    elif down_count / (up_count + down_count) >= 0.62:
        return "下降"
    else:
        return "震荡"


def _calculate_tech_score(scores: dict) -> int:
    """计算技术面综合评分（新权重体系）

    MA均线: 20%, MACD: 12%, RSI: 8%, KDJ: 7%,
    BOLL: 5%, 量价: 15%, K线: 8%
    大盘: 15%, 板块: 10% (外部传入)
    """
    tech_weight_sum = 0.20 + 0.12 + 0.08 + 0.07 + 0.05 + 0.15 + 0.08  # 0.75

    tech_score = (
        scores.get('均线评分', 50) * 0.20 +
        scores.get('MACD评分', 50) * 0.12 +
        scores.get('RSI评分', 50) * 0.08 +
        scores.get('KDJ评分', 50) * 0.07 +
        scores.get('BOLL评分', 50) * 0.05 +
        scores.get('量价评分', 50) * 0.15 +
        scores.get('K线评分', 50) * 0.08
    ) / tech_weight_sum

    return int(round(max(0, min(100, tech_score))))


def _predict_short_term(df: pd.DataFrame, ma_result: dict,
                         macd_result: dict, volume_result: dict,
                         candle_result: dict, rsi_result: dict,
                         kdj_result: dict, boll_result: dict,
                         resonance: dict, sentiment: Optional[dict]) -> dict:
    """
    短期预测（1-3天）v2 — 含所有指标
    """
    if len(df) < 5:
        return {"方向": "未知", "概率": 50, "理由": "数据不足"}

    last = df.iloc[-1]
    close = last['收盘']

    buy_signals = []
    sell_signals = []

    # ── 均线 ──
    if pd.notna(last['MA5']) and close > last['MA5']:
        buy_signals.append("站上MA5")
    elif pd.notna(last['MA5']) and close < last['MA5']:
        sell_signals.append("跌破MA5")

    # ── MACD ──
    if macd_result.get('信号') in ('强势多头', '多头'):
        buy_signals.append("MACD多头")
    elif macd_result.get('信号') in ('强势空头', '空头'):
        sell_signals.append("MACD空头")
    if len(df) >= 3:
        dif_vals = df['DIF'].dropna().tail(3).values
        dea_vals = df['DEA'].dropna().tail(3).values
        if len(dif_vals) >= 2 and len(dea_vals) >= 2:
            if dif_vals[-2] <= dea_vals[-2] and dif_vals[-1] > dea_vals[-1]:
                buy_signals.append("MACD金叉")
            if dif_vals[-2] >= dea_vals[-2] and dif_vals[-1] < dea_vals[-1]:
                sell_signals.append("MACD死叉")

    # ── RSI ──
    rsi_sigs = rsi_result.get('信号', [])
    if isinstance(rsi_sigs, list):
        for sig in rsi_sigs:
            if '超卖' in sig or '回升' in sig or '底背离' in sig:
                buy_signals.append(sig)
            elif '超买' in sig or '回落' in sig or '顶背离' in sig:
                sell_signals.append(sig)

    # ── KDJ ──
    kdj_sigs = kdj_result.get('信号', [])
    if isinstance(kdj_sigs, list):
        for sig in kdj_sigs:
            if '金叉' in sig and '死叉' not in sig:
                buy_signals.append(sig)
            if '死叉' in sig:
                sell_signals.append(sig)

    # ── BOLL ──
    boll_status = boll_result.get('状态', '')
    if '跌破下轨' in boll_status:
        buy_signals.append("BOLL超卖反弹")
    if '突破上轨' in boll_status:
        sell_signals.append("BOLL超买回调")

    # ── 量价 ──
    vol_ratio = volume_result.get('均量比', 1.0)
    if close >= last['开盘'] and vol_ratio > 1.2:
        buy_signals.append("放量上涨")
    elif close < last['开盘'] and vol_ratio > 1.2:
        sell_signals.append("放量下跌")

    # ── K线 ──
    candle_signals = candle_result.get('信号', [])
    if isinstance(candle_signals, list):
        for sig in candle_signals:
            if sig in ('阳包阴', '长下影线', '连续阳线', '低位十字星'):
                buy_signals.append(sig)
            if sig in ('阴包阳', '长上影线', '高位十字星', '连续阴线'):
                sell_signals.append(sig)

    # ── 多周期共振 ──
    res_level = resonance.get('共振等级', '')
    if res_level == '强烈看涨':
        buy_signals.insert(0, "多周期共振看涨")
    elif res_level == '强烈看跌':
        sell_signals.insert(0, "多周期共振看跌")
    elif res_level == '偏多':
        buy_signals.append("多周期偏多")
    elif res_level == '偏空':
        sell_signals.append("多周期偏空")

    # ── 综合判断 ──
    buy_weight = len(buy_signals)
    sell_weight = len(sell_signals)

    probability_base = 50
    if buy_weight > sell_weight + 1:
        direction = "看涨"
        probability_base = 52 + min(buy_weight * 4, 28)
    elif sell_weight > buy_weight + 1:
        direction = "看跌"
        probability_base = 52 + min(sell_weight * 4, 28)
    else:
        direction = "震荡"
        probability_base = 48

    probability = min(88, max(28, int(probability_base)))

    # 情绪调整
    if sentiment:
        news_sent = sentiment.get('新闻情绪', 50)
        if isinstance(news_sent, (int, float)):
            if direction == "看涨" and news_sent >= 70:
                probability = min(probability + 5, 88)
            elif direction == "看跌" and news_sent <= 30:
                probability = min(probability + 5, 88)

    reason_parts = []
    if buy_signals:
        reason_parts.append("看涨:" + ",".join(buy_signals[:4]))
    if sell_signals:
        reason_parts.append("看跌:" + ",".join(sell_signals[:4]))

    return {
        "方向": direction,
        "概率": probability,
        "理由": "；".join(reason_parts) if reason_parts else "短期信号不明确",
    }


def _generate_action_suggestion(trend: str, strength: int,
                                  short_term: dict,
                                  risk_level: str,
                                  ma_result: dict,
                                  market_score: int,
                                  resonance: dict) -> dict:
    """生成操作建议 v2"""
    direction = short_term.get('方向', '震荡')
    probability = short_term.get('概率', 50)

    # 操作建议判定
    res_level = resonance.get('共振等级', '')

    if trend == "上升" and direction == "看涨" and probability >= 58:
        if risk_level == "低":
            action = "买入"
            price_advice = "可考虑现价介入"
        else:
            action = "持有"
            price_advice = "等待回调"
    elif trend == "上升" and risk_level == "低":
        action = "持有"
        price_advice = "沿均线持有"
    elif trend == "下降" or direction == "看跌":
        if risk_level == "低":
            action = "卖出"
            price_advice = "建议减仓"
        else:
            action = "卖出"
            price_advice = "建议及时止损"
    elif trend == "震荡" and direction == "看涨":
        action = "持有"
        price_advice = "高抛低吸"
    elif trend == "震荡" and direction == "看跌":
        action = "观望"
        price_advice = "等待方向明朗"
    elif res_level in ('强烈看跌', '偏空') and probability >= 55:
        action = "减仓"
        price_advice = "多周期看跌共振，建议减仓避险"
    elif market_score < 30:
        action = "观望"
        price_advice = "大盘环境较差，谨慎操作"
    else:
        action = "持有"
        price_advice = "当前持有，等待明确信号"

    supports = ma_result.get('支撑位', [])
    resistances = ma_result.get('压力位', [])

    if action == "买入" and supports:
        price_advice = f"回踩{supports[-1]['名称']}({supports[-1]['价格']:.1f})可介入"
    elif action == "持有" and supports and resistances:
        price_advice = (f"区间操作：支撑{supports[-1]['名称']}({supports[-1]['价格']:.1f})"
                        f"~压力{resistances[0]['名称']}({resistances[0]['价格']:.1f})")
    elif action == "卖出":
        if supports:
            price_advice = f"跌破{supports[-1]['名称']}({supports[-1]['价格']:.1f})建议止损"
        else:
            price_advice = "建议减仓"

    return {
        "操作": action,
        "建议价位": price_advice,
    }


def _assess_risk(trend: str, ma_result: dict, volume_result: dict,
                  market_score: int, df: pd.DataFrame,
                  candle_result: dict = None,
                  rsi_result: dict = None,
                  kdj_result: dict = None,
                  macd_result: dict = None,
                  boll_result: dict = None) -> dict:
    """风险评估 v2 — 含全部新指标"""
    if candle_result is None:
        candle_result = {"信号": []}
    if rsi_result is None:
        rsi_result = {}
    if kdj_result is None:
        kdj_result = {}
    if macd_result is None:
        macd_result = {}
    if boll_result is None:
        boll_result = {}

    if len(df) < 5:
        return {"等级": "中", "提示": "数据不足"}

    last = df.iloc[-1]
    close = last['收盘']

    risk_points = 0
    risk_reasons = []

    # 1. 偏离MA60过大
    if pd.notna(last.get('MA60')):
        dev60 = (close - last['MA60']) / last['MA60'] * 100
        if abs(dev60) > 30:
            risk_points += 2
            risk_reasons.append(f"偏离MA60超{abs(dev60):.0f}%")
        elif abs(dev60) > 20:
            risk_points += 1
            risk_reasons.append(f"偏离MA60约{abs(dev60):.0f}%")

    # 2. 成交量异常
    vol_ratio = volume_result.get('均量比', 1.0)
    if vol_ratio > 3:
        risk_points += 1
        risk_reasons.append("成交量异常放大")

    # 3. MACD顶背离
    macd_div = macd_result.get('背离', '无背离')
    if '顶背离' in macd_div:
        risk_points += 2
        risk_reasons.append("MACD顶背离")

    # 4. 大盘环境
    if market_score < 30:
        risk_points += 1
        risk_reasons.append("大盘环境差")

    # 5. 趋势方向
    if trend == "下降":
        risk_points += 1
        if not risk_reasons:
            risk_reasons.append("处于下降趋势")

    # 6. RSI超买未回
    rsi6 = rsi_result.get('RSI6')
    if pd.notna(rsi6) and rsi6 >= 78:
        risk_points += 1
        risk_reasons.append(f"RSI6={rsi6:.0f}(超买区)")

    # 7. KDJ高位钝化
    kj = kdj_result.get('J')
    if pd.notna(kj) and kj >= 95:
        risk_points += 1
        risk_reasons.append(f"KDJ-J={kj:.0f}(严重超买)")

    # 8. BOLL突破上轨后回落风险
    boll_state = boll_result.get('状态', '')
    if '突破上轨' in boll_state:
        risk_points += 0.5
        risk_reasons.append("突破布林带上轨")

    # 9. 连续下跌
    if '连续阴线' in str(candle_result.get('信号', '')):
        pass

    if risk_points >= 3.5:
        level = "高"
        primary = risk_reasons[0] if risk_reasons else "多项风险触发"
    elif risk_points >= 1:
        level = "中"
        primary = risk_reasons[0] if risk_reasons else "存在一定风险"
    else:
        level = "低"
        primary = "各指标正常"

    return {
        "等级": level,
        "提示": primary if risk_reasons else "风险较低",
    }


# ============================================================
# 四、主函数
# ============================================================

def analyze(df: pd.DataFrame,
            code: str = "",
            name: str = "",
            market: dict = None,
            sector: dict = None,
            kline_60min: pd.DataFrame = None,
            sentiment: dict = None) -> dict:
    """
    个股趋势综合分析 v2

    参数:
        df: 日线数据（至少60天，推荐120天）
            列名: 日期, 开盘, 收盘, 最高, 最低, 成交量
        code: 股票代码（可选）
        name: 股票名称（可选）
        market: 大盘环境数据（可选）
            {"温度": int(0-100), "等级": str, "趋势判断": str, "收盘价": float}
        sector: 板块数据（可选）
            {"板块名称": str, "今日涨幅": float, "板块排名": int, "综合强度": int}
        kline_60min: 60分钟K线数据（推荐提供，格式同日线）
            提供后将做多周期共振分析，显著提升预测准确性
        sentiment: 情绪数据（可选）
            {"新闻情绪": int(0-100), "公告信号": str, "资金流向": float(-1~1),
             "热搜排名": int, "热度变化": str}

    返回:
        见需求文档第三节输出格式（扩展版）
    """
    # ── 1. 数据校验 ──
    if not isinstance(df, pd.DataFrame):
        return {"error": "输入必须是DataFrame"}
    if len(df) < 60:
        return {"error": f"数据不足，至少需要60天，当前{len(df)}天"}
    if '收盘' not in df.columns or '成交量' not in df.columns:
        return {"error": "缺少必要列：收盘, 成交量"}

    # ── 2. 数据清洗 ──
    if '日期' in df.columns:
        df = df.sort_values('日期').reset_index(drop=True)

    # ── 3. 计算技术指标 ──
    df = _prepare_data_daily(df)

    # ── 4. 各维度评分 ──
    ma_result = _score_ma_system(df)
    macd_result = _score_macd(df)
    rsi_result = _score_rsi(df)
    kdj_result = _score_kdj(df)
    boll_result = _score_boll(df)
    volume_result = _score_volume(df)
    candle_result = _score_candle_patterns(df)
    market_result = _score_market_environment(market)
    sector_result = _score_sector_environment(sector, df)

    # ── 5. 多周期共振 ──
    resonance = _multi_period_resonance(df, kline_60min)

    # ── 6. 综合趋势判断（含全部指标） ──
    overall_trend = _determine_overall_trend(
        ma_result, macd_result, rsi_result, kdj_result,
        volume_result, candle_result, boll_result, resonance
    )

    # ── 7. 技术面评分（新权重） ──
    raw_scores = {
        '均线评分': ma_result['score'],
        'MACD评分': macd_result['score'],
        'RSI评分': rsi_result['score'],
        'KDJ评分': kdj_result['score'],
        'BOLL评分': boll_result['score'],
        '量价评分': volume_result['score'],
        'K线评分': candle_result['score'],
    }

    # 应用情绪微调
    if sentiment:
        raw_scores = _apply_sentiment(sentiment, raw_scores)

    tech_score = _calculate_tech_score(raw_scores)

    # 趋势强度（含大盘和板块）
    trend_strength = int(round(
        tech_score * 0.75 +
        market_result['score'] * 0.15 +
        sector_result['score'] * 0.10
    ))
    trend_strength = max(0, min(100, trend_strength))

    # ── 8. 短期预测 ──
    short_term = _predict_short_term(
        df, ma_result, macd_result, volume_result,
        candle_result, rsi_result, kdj_result, boll_result,
        resonance, sentiment
    )

    # ── 9. 风险评估 ──
    risk = _assess_risk(
        overall_trend, ma_result, volume_result,
        market_result['score'], df,
        candle_result=candle_result,
        rsi_result=rsi_result,
        kdj_result=kdj_result,
        macd_result=macd_result,
        boll_result=boll_result,
    )

    # ── 10. 操作建议 ──
    action = _generate_action_suggestion(
        overall_trend, trend_strength,
        short_term, risk['等级'],
        ma_result, market_result['score'],
        resonance
    )

    # ── 11. 构建输出 ──
    supports = ma_result.get('支撑位', [])
    resistances = ma_result.get('压力位', [])

    # 合并BOLL的支撑/压力
    if boll_result.get('额外支撑'):
        supports.append(boll_result['额外支撑'])
    if boll_result.get('额外压力'):
        resistances.append(boll_result['额外压力'])

    supports.sort(key=lambda x: x['距离%'], reverse=True)
    resistances.sort(key=lambda x: x['距离%'])

    result = {
        "code": code,
        "name": name,

        # 趋势判断
        "趋势方向": overall_trend,
        "趋势强度": trend_strength,

        # 关键位
        "支撑位": supports[:5],
        "压力位": resistances[:5],

        # 短期预测
        "短期方向": short_term['方向'],
        "短期概率": short_term['概率'],
        "短期理由": short_term['理由'],

        # 操作建议
        "操作建议": action['操作'],
        "建议价位": action['建议价位'],

        # 风险
        "风险等级": risk['等级'],
        "风险提示": risk['提示'],

        # 各维度评分
        "技术面评分": tech_score,
        "大盘配合度": market_result['score'],
        "板块配合度": sector_result['score'],

        # 多周期共振信息
        "共振等级": resonance.get('共振等级', '未知'),
        "共振描述": resonance.get('共振描述', ''),

        # 明细
        "_明细": {
            "均线系统": ma_result,
            "MACD": macd_result,
            "RSI": rsi_result,
            "KDJ": kdj_result,
            "BOLL": boll_result,
            "量价关系": volume_result,
            "K线形态": candle_result,
            "大盘环境": market_result,
            "板块背景": sector_result,
            "多周期共振": resonance,
        },
    }

    # 如果有情绪数据，加入明细
    if sentiment:
        result["_明细"]["情绪"] = sentiment
        emotion_note = raw_scores.pop('_情绪调整', None)
        if emotion_note:
            result["情绪影响"] = emotion_note

    return result


# ============================================================
# 五、辅助函数
# ============================================================

def analyze_from_db(db_path: str = None,
                    code: str = "",
                    name: str = "",
                    market: dict = None,
                    sector: dict = None,
                    kline_60min: pd.DataFrame = None,
                    sentiment: dict = None,
                    days: int = 250) -> dict:
    """从 baostock 缓存 DB 读取日线并分析"""
    import sqlite3
    import os

    if db_path is None:
        for candidate in [
            "大A/cache/stock_data_cache.db",
            "cache/stock_data_cache.db",
            "data/stock_cache.db",
            "stock_data.db",
        ]:
            if os.path.exists(candidate):
                db_path = candidate
                break

    if not db_path or not os.path.exists(db_path):
        return {"error": f"数据库文件不存在: {db_path}"}

    try:
        conn = sqlite3.connect(db_path)
        code_variants = [
            f"sh.{code}", f"sz.{code}",
            code, f"{code}",
        ]
        query = """
            SELECT date as "日期", open as "开盘", close as "收盘",
                   high as "最高", low as "最低", volume as "成交量"
            FROM stock_daily
            WHERE code = ?
            ORDER BY date DESC
            LIMIT ?
        """

        data = None
        for c in code_variants:
            df = pd.read_sql(query, conn, params=(c, days))
            if len(df) >= 60:
                data = df
                break
        conn.close()

        if data is None or len(data) < 60:
            return {"error": f"未找到 {code} 的日线数据或数据不足"}

        data = data.sort_values('日期').reset_index(drop=True)
        return analyze(data, code=code, name=name, market=market, sector=sector,
                      kline_60min=kline_60min, sentiment=sentiment)

    except Exception as e:
        return {"error": f"读取数据库失败: {str(e)}"}


def analyze_from_df(df: pd.DataFrame,
                    code: str = "",
                    name: str = "",
                    market: dict = None,
                    sector: dict = None,
                    kline_60min: pd.DataFrame = None,
                    sentiment: dict = None) -> dict:
    """传入DataFrame进行分析，自动标准化列名"""
    df = df.copy()

    col_map = {
        'date': '日期', 'Date': '日期', 'DATE': '日期',
        'open': '开盘', 'Open': '开盘', 'OPEN': '开盘',
        'close': '收盘', 'Close': '收盘', 'CLOSE': '收盘',
        'high': '最高', 'High': '最高', 'HIGH': '最高',
        'low': '最低', 'Low': '最低', 'LOW': '最低',
        'volume': '成交量', 'Volume': '成交量', 'VOLUME': '成交量',
        'vol': '成交量', 'Vol': '成交量',
    }

    df.rename(columns=col_map, inplace=True)

    required = ['收盘', '成交量']
    for col in required:
        if col not in df.columns:
            return {"error": f"缺少必要列: {col}"}

    return analyze(df, code=code, name=name, market=market, sector=sector,
                   kline_60min=kline_60min, sentiment=sentiment)


# ============================================================
# 六、自测
# ============================================================

if __name__ == "__main__":
    print("=" * 64)
    print("📊 个股趋势预测 技能包 v2 - 自测")
    print("=" * 64)

    np.random.seed(42)
    n = 200
    base_price = 100.0
    prices = [base_price]
    for i in range(1, n):
        change = np.random.normal(0.0005, 0.02)
        prices.append(prices[-1] * (1 + change))

    test_df = pd.DataFrame({
        "日期": pd.date_range(start="2025-12-01", periods=n),
        "开盘": [p * (1 + np.random.normal(0, 0.005)) for p in prices],
        "收盘": prices,
        "最高": [p * (1 + abs(np.random.normal(0, 0.01))) for p in prices],
        "最低": [p * (1 - abs(np.random.normal(0, 0.01))) for p in prices],
        "成交量": np.random.randint(500000, 5000000, n),
    })

    # 模拟60分钟线数据
    n60 = 240  # 约10个交易日的60分钟数据
    base_price_60 = prices[-n60] if n60 < n else 95.0
    prices_60 = [base_price_60]
    for i in range(1, n60):
        change_60 = np.random.normal(0.0002, 0.015)
        prices_60.append(prices_60[-1] * (1 + change_60))

    test_df_60m = pd.DataFrame({
        "日期": pd.date_range(start="2026-06-19 09:30", periods=n60, freq='h'),
        "开盘": [p * (1 + np.random.normal(0, 0.002)) for p in prices_60],
        "收盘": prices_60,
        "最高": [p * (1 + abs(np.random.normal(0, 0.005))) for p in prices_60],
        "最低": [p * (1 - abs(np.random.normal(0, 0.005))) for p in prices_60],
        "成交量": np.random.randint(200000, 1500000, n60),
    })

    test_market = {"温度": 56, "等级": "常温", "趋势判断": "短期向上", "收盘价": 4073.90}
    test_sector = {"板块名称": "白酒", "今日涨幅": 1.20, "板块排名": 3, "综合强度": 62}

    print("\n--- 测试1: 全功能测试（含60分钟共振+情绪） ---")
    result = analyze(test_df, code="600519", name="贵州茅台",
                     market=test_market, sector=test_sector,
                     kline_60min=test_df_60m,
                     sentiment={"新闻情绪": 68, "公告信号": "利好",
                               "资金流向": 0.5, "热搜排名": 8, "热度变化": "上升"})
    
    import json
    output = json.dumps(result, ensure_ascii=False, indent=2, default=str)
    print(output)

    print("\n--- 测试2: 仅日线（无60分钟） ---")
    result2 = analyze(test_df, code="600519", name="贵州茅台",
                      market=test_market, sector=test_sector)
    print(f"趋势方向: {result2['趋势方向']}")
    print(f"趋势强度: {result2['趋势强度']}")
    print(f"共振等级: {result2['共振等级']}")
    print(f"短期方向: {result2['短期方向']}")
    print(f"操作建议: {result2['操作建议']}")
    print(f"风险等级: {result2['风险等级']}")
    print(f"技术面评分: {result2['技术面评分']}")

    print("\n✅ 所有自测完成！")
