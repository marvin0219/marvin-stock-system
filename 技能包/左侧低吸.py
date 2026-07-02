#!/usr/bin/env python3
"""
左侧低吸模型 v1.0
策略类型：左侧布局
目标：捕捉长期横盘后的底部异动、突破前高后的横盘震荡

核心逻辑：
1. 横盘识别（60-120天振幅<30%，或突破前高后回踩确认）
2. 地量检测（成交量萎缩到近期低点）
3. 放量异动（突然放量+收阳，但可能还没突破）
4. 位置判断（在箱体下沿/中轨，或前高支撑位）
"""
import sys, os, pandas as pd, numpy as np

def calc_ma(df, p=[5,10,20,60,120]):
    for x in p: df[f'MA{x}'] = df['收盘'].rolling(x).mean()
    return df

def calc_macd(df):
    e12=df['收盘'].ewm(span=12,adjust=False).mean()
    e26=df['收盘'].ewm(span=26,adjust=False).mean()
    df['MACD_DIF']=e12-e26; df['MACD_DEA']=df['MACD_DIF'].ewm(span=9,adjust=False).mean()
    df['MACD_HIST']=(df['MACD_DIF']-df['MACD_DEA'])*2; return df

def calc_rsi(df,p=14):
    d=df['收盘'].diff(); g=d.where(d>0,0).rolling(p).mean(); l=(-d.where(d<0,0)).rolling(p).mean()
    df[f'RSI{p}']=100-100/(1+g/l); return df

SCORE_THRESHOLD = 60

def score(df, code='', name=''):
    """左侧低吸评分函数"""
    if len(df) < 120: return 0, ["数据不足需120天+"]

    df = df.copy()
    df = calc_ma(df); df = calc_macd(df); df = calc_rsi(df)
    today = df.iloc[-1]
    close = today['收盘']
    reasons = []
    score_val = 0

    # ══════════════════════════════════════════════════
    # 第一步：横盘形态识别
    # ══════════════════════════════════════════════════

    # 1.1 近60天振幅（判断是否横盘）
    d60 = df.tail(60)
    amp_60 = (d60['最高'].max() / d60['最低'].min() - 1) * 100
    
    # 1.2 近120天振幅
    d120 = df.tail(120)
    amp_120 = (d120['最高'].max() / d120['最低'].min() - 1) * 100

    # 1.3 判断形态类型
    # 横盘（振幅<30%）给高分，宽幅箱体震荡也能接受
    is_sideways = amp_60 < 30
    is_wide_sideways = amp_120 < 50 and amp_60 < 35
    is_big_box = amp_60 < 80  # 宽幅箱体（振幅30-80%）也能接受
    
    # 1.4 突破前高后横盘
    high_60 = d60['最高'].max()
    high_60_idx = d60['最高'].idxmax()
    days_since_high = len(df) - df.index.get_loc(high_60_idx) - 1
    near_high = (close / high_60) > 0.90 and days_since_high > 10

    # 1.5 大涨后回调企稳
    has_rallied = False
    is_stabilizing = False
    if len(df) >= 60:
        d30_early = df.tail(60).iloc[:30]
        d30_late = df.tail(30)
        early_high = d30_early['最高'].max()
        early_close_avg = d30_early['收盘'].mean()
        late_close_avg = d30_late['收盘'].mean()
        has_rallied = (early_high / d30_early.iloc[0]['收盘'] - 1) > 0.10
        if has_rallied:
            vol_early_avg = d30_early['成交量'].mean()
            vol_late_avg = d30_late['成交量'].mean()
            price_change = (late_close_avg / early_close_avg - 1) * 100
            vol_shrink = vol_late_avg < vol_early_avg * 0.80
            is_stabilizing = price_change > -5 and vol_shrink

    # 在箱体下沿位置，宽幅箱体也能接受
    box_high = d60['最高'].max()
    box_low = d60['最低'].min()
    box_pos = (close - box_low) / (box_high - box_low) * 100 if box_high > box_low else 50

    if not is_sideways and not near_high and not is_stabilizing and not (is_big_box and box_pos < 35):
        return 0, [f"非横盘形态（60日振幅{amp_60:.1f}%，箱体位置{box_pos:.0f}%）"]

    # 加分：横盘越久越好
    if is_wide_sideways:
        score_val += 15
        reasons.append(f"长周期横盘（120日振幅{amp_120:.1f}%）✅")
    elif is_sideways:
        score_val += 10
        reasons.append(f"横盘（60日振幅{amp_60:.1f}%）✅")
    elif is_big_box and box_pos < 35:
        score_val += 8
        reasons.append(f"宽幅箱体下沿（振幅{amp_60:.1f}%，位置{box_pos:.0f}%）✅")

    if near_high:
        score_val += 8
        reasons.append(f"突破前高后横盘（距前高{close/high_60*100:.1f}%）✅")

    if is_stabilizing:
        score_val += 12
        vol_shrink_pct = (1 - vol_late_avg / vol_early_avg) * 100
        reasons.append(f"大涨后缩量企稳（量能萎缩{vol_shrink_pct:.0f}%，价格稳）✅")

    # ══════════════════════════════════════════════════
    # 第二步：量能检测
    # ══════════════════════════════════════════════════

    # 2.1 当前量比（今天/昨天）
    vol_today = today['成交量']
    vol_yest = df.iloc[-2]['成交量']
    daily_vr = vol_today / vol_yest if vol_yest > 0 else 1

    # 2.2 均量比（今天/20日均量）
    vol_ma20 = df.tail(20)['成交量'].mean()
    vol_ratio_20 = vol_today / vol_ma20 if vol_ma20 > 0 else 1

    # 2.3 地量检测：近20天最低量
    vol_min_20 = df.tail(20)['成交量'].min()
    is_ground_vol = vol_today <= vol_min_20 * 1.1  # 接近地量
    recent_vol_min = df.tail(60)['成交量'].min()
    is_extreme_ground = vol_ma20 < df.tail(60)['成交量'].mean() * 0.6  # 20日均量大幅萎缩

    # 加分：地量
    if is_extreme_ground:
        score_val += 12
        reasons.append("量能极度萎缩（20日均量低于60日均量60%）✅")
    elif is_ground_vol:
        score_val += 8
        reasons.append("量能萎缩至近期低点✅")

    # 2.4 放量异动
    is_surge = daily_vr >= 1.5  # 今天相对昨天放量50%+
    is_vol_break = vol_ratio_20 >= 1.3  # 今天超过20日均量30%+

    if is_surge:
        score_val += 10
        reasons.append(f"放量异动（日量比{daily_vr:.2f}）✅")
        if daily_vr >= 2.5:
            score_val += 5
            reasons.append(f"巨量异动（日量比{daily_vr:.2f}）✅✅")
    if is_vol_break:
        score_val += 5
        reasons.append(f"超过20日均量{vol_ratio_20:.2f}倍✅")

    # ══════════════════════════════════════════════════
    # 第三步：位置判断
    # ══════════════════════════════════════════════════

    # 3.1 在箱体中的位置
    box_high = d60['最高'].max()
    box_low = d60['最低'].min()
    box_pos = (close - box_low) / (box_high - box_low) * 100 if box_high > box_low else 50

    # 靠近箱体下沿（<30%位置）→ 低吸好位置
    if box_pos < 30:
        score_val += 12
        reasons.append(f"在箱体下沿（位置{box_pos:.0f}%）✅")
    elif box_pos < 50:
        score_val += 8
        reasons.append(f"在箱体中轨下方（位置{box_pos:.0f}%）✅")
    elif is_stabilizing and box_pos < 70:
        score_val += 5
        reasons.append(f"回调企稳中位（位置{box_pos:.0f}%）✅")
    elif box_pos > 80:
        score_val -= 10
        reasons.append(f"在箱体上沿（位置{box_pos:.0f}%），追高风险⚠️")

    # 3.2 均线支撑
    ma5, ma10, ma20, ma60 = today['MA5'], today['MA10'], today['MA20'], today['MA60']
    
    # 检查是否在MA60附近获得支撑
    if pd.notna(ma60):
        dist_ma60 = (close / ma60 - 1) * 100
        if -3 < dist_ma60 < 3:
            score_val += 10
            reasons.append(f"在MA60附近（偏离{dist_ma60:.1f}%）✅")
        elif -8 < dist_ma60 <= -3:
            score_val += 5
            reasons.append(f"略低于MA60（{dist_ma60:.1f}%），可能是过度反应✅")
        elif dist_ma60 < -8:
            score_val -= 5
            reasons.append(f"跌破MA60超8%（{dist_ma60:.1f}%），趋势走弱⚠️")

    # 检查是否站上MA5/MA10（短期企稳）
    if pd.notna(ma5) and close > ma5:
        score_val += 5
        reasons.append("站上MA5✅")
    if pd.notna(ma10) and close > ma10:
        score_val += 5
        reasons.append("站上MA10✅")

    # ══════════════════════════════════════════════════
    # 第四步：K线形态确认
    # ══════════════════════════════════════════════════

    # 4.1 今天收阳
    is_up = today['收盘'] > today['开盘']
    if is_up:
        score_val += 5
        reasons.append("收阳✅")
    else:
        # 允许假阴真阳
        if today['收盘'] > df.iloc[-2]['收盘']:
            score_val += 3
            reasons.append("假阴真阳⚠️")
        else:
            score_val -= 5
            reasons.append("收阴❌")

    # 4.2 长下影线（底部有承接）
    shadow_bottom = (min(today['收盘'], today['开盘']) - today['最低']) / (today['最高'] - today['最低']) if (today['最高'] - today['最低']) > 0 else 0
    if shadow_bottom > 0.5:
        score_val += 8
        reasons.append("长下影线（底部有承接）✅")

    # 4.3 阳包阴
    if len(df) >= 2 and is_up:
        yest = df.iloc[-2]
        if today['收盘'] > yest['最高'] and today['开盘'] < yest['最低']:
            score_val += 10
            reasons.append("阳包阴✅✅")

    # ══════════════════════════════════════════════════
    # 第五步：MACD辅助
    # ══════════════════════════════════════════════════

    hist = today['MACD_HIST']
    if pd.notna(hist):
        if hist > 0 and hist > df.iloc[-2]['MACD_HIST']:
            score_val += 5
            reasons.append("MACD红柱放大✅")
        elif hist > 0:
            score_val += 3
            reasons.append("MACD红柱✅")
        elif hist > df.iloc[-2]['MACD_HIST']:
            score_val += 3
            reasons.append("MACD绿柱缩短✅")

    # ══════════════════════════════════════════════════
    # 第六步：减分项
    # ══════════════════════════════════════════════════

    # 6.1 已经涨太多了
    d5_low = df.tail(5)['最低'].min()
    if (close / d5_low - 1) * 100 > 10:
        score_val -= 10
        reasons.append(f"近5日涨{((close/d5_low-1)*100):.1f}%，短期超买⚠️")

    # 6.2 均线空头排列（底部箱体下沿时，均线空头是正常的左侧形态，减轻扣分）
    if pd.notna(ma5) and pd.notna(ma10) and pd.notna(ma20):
        if ma5 < ma10 < ma20:
            # 在箱体下沿时，均线空头是正常的，扣分减半
            if box_pos < 30:
                score_val -= 5
                reasons.append("均线空头（箱体下沿，正常左侧形态）⚠️")
            else:
                score_val -= 10
                reasons.append("均线空头排列❌")
        elif ma5 < ma10:
            score_val -= 5
            reasons.append("短期均线空头⚠️")

    score_val = max(0, min(100, score_val))
    return score_val, reasons
