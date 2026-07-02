#!/usr/bin/env python3
"""
模型：右侧趋势跟踪（重构版 v3.1）
优化：
  1. 加入日量比（今天/昨天）与均量双指标
  2. 加入阶梯式缩量回踩检测
  3. 加入阴跌检测（价跌+量缩+在MA20下）
  4. 加入昨天放量日检测
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
# ── 内联工具函数（原模型基类） ──

def calc_ma(df, periods=[5, 10, 20, 60]):
    """计算移动平均线，结果追加到df（会修改传入的df）"""
    for p in periods:
        df[f'MA{p}'] = df['收盘'].rolling(p).mean()
    return df



def calc_volume_ma(df, period=5):
    """计算成交量均线"""
    df[f'VOL_MA{period}'] = df['成交量'].rolling(period).mean()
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


# ── 模型核心逻辑 ──
import pandas as pd
import numpy as np

MA_PERIODS = [5, 10, 20, 60]
VOLUME_MA_PERIOD = 20
SCORE_THRESHOLD = 80
if os.getenv('SCORE_THRESHOLD'):
    SCORE_THRESHOLD = int(os.getenv('SCORE_THRESHOLD'))

def _calc_slope(df, col, n=5):
    recent = df.tail(n)
    if len(recent) < 2: return 0
    x = np.arange(len(recent))
    y = recent[col].values
    slope = np.polyfit(x, y, 1)[0]
    mean_val = y.mean()
    return slope / mean_val if mean_val != 0 else 0

def _volume_quality(df, n=5):
    recent = df.tail(n + 1).iloc[:-1].copy()
    if len(recent) < 2: return 0
    recent['涨跌'] = recent['收盘'].diff()
    up_vol = recent[recent['涨跌'] > 0]['成交量'].mean()
    down_vol = recent[recent['涨跌'] < 0]['成交量'].mean()
    if pd.isna(up_vol) or pd.isna(down_vol) or down_vol == 0: return 0
    ratio = up_vol / down_vol
    if ratio >= 1.5: return 1.0
    elif ratio >= 1.0: return 0.5
    return 0

def _recent_golden_cross(df, lookback=5):
    for i in range(1, lookback + 1):
        if len(df) < i + 2: return False
        prev = df.iloc[-i-1]
        curr = df.iloc[-i]
        if pd.isna(prev['MACD_DIF']) or pd.isna(prev['MACD_DEA']): continue
        if prev['MACD_DIF'] <= prev['MACD_DEA'] and curr['MACD_DIF'] > curr['MACD_DEA']:
            return True
    return False

def _platform_breakout(df, n=5):
    if len(df) < n + 1: return False
    recent = df.tail(n)
    prev_high = recent.iloc[:-1]['最高'].max()
    today = df.iloc[-1]
    return today['收盘'] >= prev_high * 0.998 or today['最高'] >= prev_high

# ── 新增辅助函数 ───────────────────────────────────────────

def _daily_vol_ratio(df):
    """日量比（今天成交量/昨天成交量）"""
    if len(df) < 2: return 1.0
    yesterday_vol = df.iloc[-2]['成交量']
    return df.iloc[-1]['成交量'] / yesterday_vol if yesterday_vol > 0 else 1.0

def _stair_step_contraction(df, n=5):
    """检查最近n天是否阶梯式缩量（每天量 < 前一天）"""
    if len(df) < n + 1: return False, 1.0
    recent = df.tail(n + 1).iloc[:-1]  # 不含今天的n天
    vols = recent['成交量'].tolist()
    is_stair = all(vols[i] < vols[i-1] for i in range(1, len(vols)))
    ratio = vols[-1] / vols[0] if vols[0] > 0 else 1.0
    return is_stair, ratio

def _is_dead_cat_bounce(df, lookback=5):
    """阴跌检测：最近N天缩量+价跌+收盘在MA20下方"""
    if len(df) < lookback + 1: return False
    recent = df.tail(lookback + 1).iloc[:-1]
    # 价格在跌
    price_first = recent.iloc[0]['收盘']
    price_last  = recent.iloc[-1]['收盘']
    price_down = price_last < price_first * 0.95  # 跌了5%以上
    # 缩量
    vol_first = recent.iloc[0]['成交量']
    vol_last  = recent.iloc[-1]['成交量']
    vol_down = vol_last <= vol_first  # 缩量
    # 在MA20下方
    below_ma20 = df.iloc[-1]['收盘'] < df.iloc[-1]['MA20'] if 'MA20' in df.columns else False
    return price_down and vol_down and below_ma20

def _detect_trend_stage(df, ma_values, ma_prev):
    close = df.iloc[-1]['收盘']
    # 多头排列天数
    bullish_days = 0
    for i in range(len(df) - 1, max(0, len(df) - 60), -1):
        d = df.iloc[i]
        m5, m10, m20, m60 = d[f'MA{MA_PERIODS[0]}'], d[f'MA{MA_PERIODS[1]}'], d[f'MA{MA_PERIODS[2]}'], d[f'MA{MA_PERIODS[3]}']
        if pd.notna(m5) and pd.notna(m10) and pd.notna(m20) and pd.notna(m60):
            if m5 > m10 > m20 > m60:
                bullish_days += 1
            else:
                break
        else:
            break
    # 从60日最低涨幅
    if len(df) >= 60:
        recent_low = df.tail(60)['最低'].min()
    else:
        recent_low = df.iloc[-1]['最低']
    ret_from_low = (close / recent_low - 1) if recent_low > 0 else 0
    # 从120日最低涨幅
    if len(df) >= 120:
        low_120d = df.tail(120)['最低'].min()
    else:
        low_120d = recent_low
    ret_from_120d_low = (close / low_120d - 1) if low_120d > 0 else 0
    # MA60斜率
    ma60_slope = _calc_slope(df, 'MA60', 20)
    # 量价背离检测
    volume_ma = df.iloc[-1][f'VOL_MA{VOLUME_MA_PERIOD}']
    volume_ratio = df.iloc[-1]['成交量'] / volume_ma if pd.notna(volume_ma) and volume_ma > 0 else 1.0
    recent_3d = df.tail(4).iloc[:-1]
    is_exhausted = False
    if len(recent_3d) >= 2:
        avg_ret_3d = recent_3d['收盘'].pct_change().mean()
        high_shadow = ((recent_3d['最高'] - recent_3d[['收盘','开盘']].max(axis=1)) / recent_3d['最高']).mean()
        is_exhausted = (volume_ratio > 1.3 and avg_ret_3d < 0.005) or high_shadow > 0.035
    vq = _volume_quality(df, 10)
    # 趋势阶段判断（复刻原版）
    if bullish_days <= 3 and ret_from_120d_low < 1.5:
        stage = 'early'
    elif bullish_days <= 3 and ret_from_120d_low >= 1.5:
        stage = 'mid'
    elif ret_from_low > 1.20 and ma60_slope < 0.003:
        stage = 'late'
    elif ret_from_low > 0.80 and is_exhausted:
        stage = 'late'
    elif ret_from_120d_low > 2.0:
        stage = 'late'
    elif bullish_days > 20 and ret_from_low > 0.50:
        stage = 'mid'
    elif ret_from_low < 0.80:
        stage = 'early' if bullish_days <= 10 else 'mid'
    else:
        stage = 'mid'
    return stage, {'bullish_days': bullish_days, 'ret_from_low': ret_from_low,
                   'ret_from_120d_low': ret_from_120d_low, 'ma60_slope': ma60_slope,
                   'exhausted': is_exhausted, 'volume_quality': vq}

def score(df, code, name):
    min_len = max(MA_PERIODS) + max(VOLUME_MA_PERIOD, 30) + 10
    if len(df) < min_len:
        return 0, "数据不足"
    
    df = df.copy()
    df = calc_ma(df, MA_PERIODS)
    df = calc_volume_ma(df, VOLUME_MA_PERIOD)
    df = calc_macd(df)
    df = calc_rsi(df)
    
    latest = df.iloc[-1]
    prev = df.iloc[-2]
    score_val = 0
    reasons = []
    close = latest['收盘']
    ma_values = {p: latest[f'MA{p}'] for p in MA_PERIODS}
    ma_prev = {p: prev[f'MA{p}'] for p in MA_PERIODS}
    
    # ── 硬性过滤 ──
    if len(df) >= 6:
        ret_5d = (close / df.iloc[-6]['收盘'] - 1)
        if ret_5d > 0.18:
            recent_3d = df.tail(4).iloc[:-1]
            if len(recent_3d) >= 2:
                high_shadow = ((recent_3d['最高'] - recent_3d[['收盘','开盘']].max(axis=1)) / recent_3d['最高']).mean()
                avg_body = ((recent_3d['收盘'] - recent_3d['开盘']) / recent_3d['收盘']).mean()
                if high_shadow > 0.03 and avg_body < 0.01:
                    return 0, f"近5日涨幅{ret_5d*100:.1f}%，且高位长上影（赶顶）❌"
            reasons.append(f"近5日涨{ret_5d*100:.1f}%（加速）⚠️")
        elif ret_5d > 0.12:
            reasons.append(f"近5日涨{ret_5d*100:.1f}%（温和加速）⚠️")
        else:
            reasons.append(f"近5日涨{ret_5d*100:.1f}%")
    
    if len(df) >= 21:
        ret_20d = (close / df.iloc[-21]['收盘'] - 1)
        if ret_20d > 0.60:
            return 0, f"近20日涨幅{ret_20d*100:.1f}%，中期过度追高❌"
        reasons.append(f"近20日涨{ret_20d*100:.1f}%")
    
    # 趋势阶段
    stage, stage_detail = _detect_trend_stage(df, ma_values, ma_prev)
    reasons.append(f"趋势阶段：{stage}（多头{stage_detail['bullish_days']}天，距120低点{stage_detail['ret_from_120d_low']*100:.1f}%）")
    
    # ── 1. 均线多头排列与加速（25+5分） ──
    # 方案B：放宽到 MA5>MA10>MA20，MA60作为加分项
    bullish_aligned = (ma_values[5] > ma_values[10] > ma_values[20])
    all_rising = all(ma_values[p] > ma_prev[p] for p in [5, 10, 20])
    if not bullish_aligned: return 0, "均线未多头排列（MA5>MA10>MA20）❌"
    if not all_rising: return 0, "均线未全部向上❌"
    score_val += 20
    reasons.append("MA5>MA10>MA20多头排列且全部向上✅")
    
    # MA60多头排列作为加分（不是硬条件）
    ma60_aligned = (ma_values[20] > ma_values[60]) and (ma_values[60] > ma_prev[60])
    if ma60_aligned:
        score_val += 5
        reasons.append("MA60也在多头排列中✅")
    else:
        reasons.append("MA60尚未完全多头⚠️")
    
    slopes = {p: _calc_slope(df, f'MA{p}', 5) for p in [5, 10, 20]}
    if all(slopes[p] > 0 for p in [5, 10, 20]) and slopes[5] > slopes[10] > slopes[20]:
        score_val += 5
        reasons.append("均线加速（斜率递增）✅")
    
    # ── 2. 趋势位置与回撤健康（15分） ──
    ma5, ma10, ma60 = ma_values[5], ma_values[10], ma_values[60]
    deviation_ma5 = (close / ma5 - 1)
    deviation_ma60 = (close / ma60 - 1)
    
    if stage == 'early':
        if deviation_ma5 <= 0.05:
            score_val += 15; reasons.append(f"贴近MA5（偏离{deviation_ma5*100:.1f}%）✅")
        elif close >= ma5:
            score_val += 12; reasons.append(f"略高MA5（偏离{deviation_ma5*100:.1f}%，主升浪允许）✅")
        else:
            score_val += 8; reasons.append(f"跌破MA5（可观察）⚠️")
        if deviation_ma60 > 0.50: score_val -= 5; reasons.append(f"偏离MA60达{deviation_ma60*100:.1f}%，较高⚠️")
        elif deviation_ma60 > 0.30: reasons.append(f"偏离MA60较高（{deviation_ma60*100:.1f}%）")
        else: score_val += 5; reasons.append(f"偏离MA60适中（{deviation_ma60*100:.1f}%）✅")
    elif stage == 'mid':
        if deviation_ma5 <= 0.03: score_val += 15; reasons.append(f"贴近MA5（偏离{deviation_ma5*100:.1f}%）✅")
        elif deviation_ma5 <= 0.08: score_val += 10; reasons.append(f"略高MA5（偏离{deviation_ma5*100:.1f}%）⚠️")
        else: score_val += 5; reasons.append(f"偏离MA5较大（{deviation_ma5*100:.1f}%）⚠️")
        if deviation_ma60 > 0.40: score_val -= 8; reasons.append(f"偏离MA60达{deviation_ma60*100:.1f}%，追高风险⚠️")
        elif deviation_ma60 > 0.25: reasons.append(f"偏离MA60较高（{deviation_ma60*100:.1f}%）⚠️")
        else: score_val += 5; reasons.append(f"偏离MA60适中（{deviation_ma60*100:.1f}%）✅")
    else:
        if deviation_ma5 <= 0.03: score_val += 15; reasons.append(f"贴近MA5（偏离{deviation_ma5*100:.1f}%）✅")
        elif deviation_ma5 > 0.08: score_val -= 10; reasons.append(f"偏离MA5过大（{deviation_ma5*100:.1f}%），高位❌")
        else: score_val += 5; reasons.append(f"略高MA5（{deviation_ma5*100:.1f}%）⚠️")
        if deviation_ma60 > 0.30: score_val -= 15; reasons.append(f"偏离MA60达{deviation_ma60*100:.1f}%，赶顶❌")
        elif deviation_ma60 > 0.20: score_val -= 5; reasons.append(f"偏离MA60较高（{deviation_ma60*100:.1f}%）⚠️")
        else: score_val += 5; reasons.append(f"偏离MA60适中（{deviation_ma60*100:.1f}%）✅")
    
    recent_low = df.iloc[-3:-1]['最低'].min()
    if close >= ma10 and recent_low >= ma10 * 0.99:
        score_val += 7; reasons.append("未跌破MA10，趋势健康✅")
    
    # ── 3. 量能质量（25分） ──
    vol_ma = latest[f'VOL_MA{VOLUME_MA_PERIOD}']
    daily_vr = _daily_vol_ratio(df)
    vol_ratio = 1.0   # 默认值，避免后续引用未定义
    vq = 0
    
    if pd.notna(vol_ma) and vol_ma > 0:
        vol_ratio = latest['成交量'] / vol_ma  # 均量比（原有的）
        
        # 【新增】日量比检查
        if daily_vr >= 1.3:
            reasons.append(f"日量比{daily_vr:.2f}（今日放量）✅")
        elif daily_vr < 0.8:
            score_val -= 5
            reasons.append(f"日量比{daily_vr:.2f}（今日缩量）⚠️")
        else:
            reasons.append(f"日量比{daily_vr:.2f}")
        
        # 【新增】昨天也是放量日→连续放量，扣分
        if len(df) >= 3:
            yesterday_vr = prev['成交量'] / df.iloc[-3]['成交量'] if df.iloc[-3]['成交量'] > 0 else 1
            if yesterday_vr >= 1.3 and daily_vr >= 1.0:
                score_val -= 5
                reasons.append(f"昨天也放量（昨量比{yesterday_vr:.2f}），连续放量需谨慎⚠️")
        
        # 【新增】阴跌检测
        if _is_dead_cat_bounce(df, 5):
            score_val -= 15
            reasons.append("⚠️ 缩量阴跌（价跌+量缩+<MA20），非健康回踩❌")
        
        # 原有量能评分
        is_stair, stair_ratio = _stair_step_contraction(df, 5)
        if stage == 'early':
            if vol_ratio >= 1.5:
                score_val += 15; reasons.append(f"均量比{vol_ratio:.2f}（放量抢筹）✅")
            elif vol_ratio >= 1.0:
                score_val += 12; reasons.append(f"均量比{vol_ratio:.2f}（温和放量）✅")
            elif vol_ratio >= 0.8:
                is_healthy = (close >= ma10 * 0.99) and (recent_low >= ma10 * 0.98)
                if is_healthy and is_stair:
                    score_val += 15; reasons.append(f"均量比{vol_ratio:.2f}+阶梯式缩量回踩（主升浪健康）✅")
                elif is_healthy:
                    score_val += 12; reasons.append(f"均量比{vol_ratio:.2f}（缩量回踩，健康）✅")
                else:
                    score_val += 5; reasons.append(f"均量比{vol_ratio:.2f}（缩量）⚠️")
            else:
                reasons.append(f"均量比{vol_ratio:.2f}（严重缩量）⚠️")
        elif stage == 'mid':
            if vol_ratio >= 1.5:
                score_val += 15; reasons.append(f"均量比{vol_ratio:.2f}（放量）✅")
            elif vol_ratio >= 1.2:
                score_val += 10; reasons.append(f"均量比{vol_ratio:.2f}（温和）✅")
            elif vol_ratio >= 0.9:
                is_healthy = (close >= ma10 * 0.99)
                if is_healthy and is_stair:
                    score_val += 12; reasons.append(f"均量比{vol_ratio:.2f}+阶梯缩量回踩，健康✅")
                elif is_healthy:
                    score_val += 10; reasons.append(f"均量比{vol_ratio:.2f}（缩量回踩）✅")
                else:
                    score_val += 5; reasons.append(f"均量比{vol_ratio:.2f}（缩量）⚠️")
            else:
                reasons.append(f"均量比{vol_ratio:.2f}（缩量）❌")
        else:  # late
            if vol_ratio >= 1.5:
                if abs((close / prev['收盘'] - 1)) < 0.01:
                    score_val -= 10; reasons.append(f"均量比{vol_ratio:.2f}（高位放量滞涨）❌")
                else:
                    score_val += 5; reasons.append(f"均量比{vol_ratio:.2f}（高位放量，谨慎）⚠️")
            elif vol_ratio >= 1.0:
                score_val += 5; reasons.append(f"均量比{vol_ratio:.2f}（高位持平）⚠️")
            else:
                score_val += 8; reasons.append(f"均量比{vol_ratio:.2f}（高位缩量，未出货）✅")
        
        vq = _volume_quality(df, 5)
        if vq >= 1.0:
            score_val += 5; reasons.append("上涨放量明显✅")
        elif vq >= 0.5:
            score_val += 2; reasons.append("量价一般")
    else:
        reasons.append("成交量均线数据不足❌")
    
    # ── 4. MACD（20分） ──
    hist = latest['MACD_HIST']
    hist_1 = df.iloc[-2]['MACD_HIST']
    hist_2 = df.iloc[-3]['MACD_HIST']
    if pd.isna(hist) or pd.isna(hist_1):
        reasons.append("MACD数据不足❌")
    else:
        expanding = (hist > hist_1 > hist_2)
        golden_cross = _recent_golden_cross(df, 5)
        if expanding and hist > 0:
            score_val += 20; reasons.append("MACD红柱连续扩大✅")
        elif expanding:
            score_val += 15; reasons.append("MACD柱线扩大✅")
        elif golden_cross and hist > 0:
            score_val += 15; reasons.append("MACD近5日金叉✅")
        elif golden_cross:
            score_val += 10; reasons.append("MACD近5日金叉（绿柱）⚠️")
        elif hist > hist_1 and hist > 0:
            score_val += 10; reasons.append("MACD红柱扩大⚠️")
        elif hist > 0:
            if stage == "early":
                score_val += 12; reasons.append("MACD红柱（主升浪回踩）✅")
            else:
                score_val += 5; reasons.append("MACD红柱减弱⚠️")
        else:
            reasons.append("MACD动能不足❌")
    
    # ── 5. RSI（10分） ──
    rsi = latest['RSI14']
    if pd.notna(rsi):
        if stage == 'early':
            if rsi >= 80: score_val += 8; reasons.append(f"RSI={rsi:.1f}（极强势）✅")
            elif rsi >= 70: score_val += 10; reasons.append(f"RSI={rsi:.1f}（强势）✅")
            elif rsi >= 60: score_val += 10; reasons.append(f"RSI={rsi:.1f}（健康强劲）✅")
            elif 50 <= rsi < 60: score_val += 8; reasons.append(f"RSI={rsi:.1f}（健康）✅")
            else: score_val += 3; reasons.append(f"RSI={rsi:.1f}偏弱⚠️")
        elif stage == 'mid':
            if rsi >= 75: score_val -= 5; reasons.append(f"RSI={rsi:.1f}（超买，谨慎）⚠️")
            elif rsi >= 60: score_val += 10; reasons.append(f"RSI={rsi:.1f}（健康）✅")
            elif 50 <= rsi < 60: score_val += 8; reasons.append(f"RSI={rsi:.1f}（健康）✅")
            else: score_val += 3; reasons.append(f"RSI={rsi:.1f}偏弱⚠️")
        else:
            if rsi > 70: score_val -= 10; reasons.append(f"RSI={rsi:.1f}（高位超买）❌")
            elif rsi >= 60: score_val += 5; reasons.append(f"RSI={rsi:.1f}（高位）⚠️")
            elif 45 <= rsi < 60: score_val += 8; reasons.append(f"RSI={rsi:.1f}（健康）✅")
            else: reasons.append(f"RSI={rsi:.1f}（高位转弱）⚠️")
    else:
        reasons.append("RSI数据不足❌")
    
    # ── 6. 价格结构与防追高（10分） ──
    if _platform_breakout(df, 5):
        if stage == 'early': score_val += 10; reasons.append("突破5日平台（主升浪）✅")
        elif stage == 'mid': score_val += 8; reasons.append("突破5日平台✅")
        else: score_val += 3; reasons.append("突破5日平台（谨慎）⚠️")
    
    ytd_ret = (prev['收盘'] / df.iloc[-3]['收盘'] - 1) if len(df) >= 3 else 0
    if ytd_ret < 0.05:
        score_val += 5; reasons.append(f"昨涨{ytd_ret*100:.1f}%（未追涨）✅")
    elif ytd_ret < 0.07:
        reasons.append(f"昨涨{ytd_ret*100:.1f}%⚠️")
    else:
        if stage == 'late':
            score_val -= 15; reasons.append(f"昨涨{ytd_ret*100:.1f}%（高位加速，赶顶）❌")
        else:
            score_val -= 8; reasons.append(f"昨涨{ytd_ret*100:.1f}%（追高风险）⚠️")
    
    # ── 7. 波动率（5分） ──
    if len(df) >= 20:
        recent = df.tail(20)
        amplitude = (recent['最高'].max() / recent['最低'].min() - 1)
        if 0.10 <= amplitude <= 0.50:
            score_val += 5; reasons.append(f"近20日振幅{amplitude*100:.1f}%（适中）✅")
        elif amplitude > 0.50:
            score_val -= 5; reasons.append(f"近20日振幅{amplitude*100:.1f}%（过高）⚠️")
        else:
            reasons.append(f"近20日振幅{amplitude*100:.1f}%（偏低）")
    else:
        reasons.append("振幅数据不足❌")
    
    # ── 8. 主升浪突破加分 ──
    if stage == 'early':
        if _platform_breakout(df, 10) and vol_ratio >= 1.0 and vq >= 0.5:
            score_val += 10; reasons.append("主升浪突破+量能持续✅✅")
        if len(df) >= 4:
            ret_3d = (close / df.iloc[-4]['收盘'] - 1)
            if ret_3d > 0.08 and vol_ratio >= 1.0:
                score_val += 8; reasons.append(f"近3日涨{ret_3d*100:.1f}%（连续大阳）✅")
    
    # ── 汇总限制 ──
    trend = describe_trend(df)
    if stage == "mid" and stage_detail["ret_from_120d_low"] > 1.5:
        score_val = min(score_val, 72)
        reasons.append(f"距120低点涨{stage_detail['ret_from_120d_low']*100:.1f}%，高位mid阶段⚠️")
    if stage == "late":
        score_val = min(score_val, 60)
        reasons.append("高位late阶段，不建议买入❌")
    
    score_val = max(0, min(100, score_val))
    reason_str = f"总分{int(score_val)} | 阶段:{stage} | " + "，".join(reasons) + f" | {trend}"
    return score_val, reason_str

if __name__ == '__main__':
    print("=== 右侧趋势跟踪模型 v3.1 ===")
