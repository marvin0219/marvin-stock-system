
#!/usr/bin/env python3
"""
模型：V形反转（含黄金坑）v3.4
策略类型：左侧抄底
目标：捕捉深度回调后的反转机会
优化（v3.4）：
- RSI>65拒（原55，放宽10分，信号+50~100%）
- 反弹>20%拒（原15%，放宽5%）
- 反弹>15%扣分（原10%）
- 风险>30%扣20分/>20%扣10分（原25%/10%）
"""

import sys, os
import pandas as pd
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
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

# 参数
MA_PERIODS = [5, 10, 20, 60]
VOLUME_MA_PERIOD = 5
SCORE_THRESHOLD = 55  # 入选阈值（v3.2最佳配置，全量回测T+10胜率61.0%）


def _find_golden_pit(df, window=120):  # 窗口从60扩大到120日，捕捉更长期的坑
    """
    识别黄金坑（修正版v2.0）
    返回：(pit_date, pit_price, drop_pct, rebound_pct, high_date, high_price)
    """
    if len(df) < window:
        return None, None, 0, 0, None, None
    
    recent = df.tail(window).copy()
    
    # 1. 找前期高点（window日内的前80%时间段）
    search_range = int(len(recent) * 0.8)
    if search_range < 10:
        return None, None, 0, 0, None, None
    
    high_idx = recent.iloc[:search_range]['最高'].idxmax()
    high_date = recent.loc[high_idx, '日期']
    high_price = recent.loc[high_idx, '最高']
    
    # 2. 找高点后的最低点（坑底）
    post_high = recent.loc[high_idx:]
    if len(post_high) < 5:
        return None, None, 0, 0, None, None
    
    pit_idx = post_high['收盘'].idxmin()
    pit_date = post_high.loc[pit_idx, '日期']
    pit_price = post_high.loc[pit_idx, '收盘']
    
    # 3. 计算跌幅（高点→坑底）
    drop_pct = (pit_price / high_price - 1) if high_price > 0 else 0
    
    # 4. 计算反弹幅度（坑底→当前）
    current_price = recent.iloc[-1]['收盘']
    rebound_pct = (current_price / pit_price - 1) if pit_price > 0 else 0
    
    return pit_date, pit_price, drop_pct, rebound_pct, high_date, high_price


def score(df, code, name):
    """
    V形反转评分函数
    返回：(score, details) 或 None（被过滤）
    """
    min_len = max(MA_PERIODS) + 60 + 10  # 需要足够历史数据找坑
    if len(df) < min_len:
        return 0, "数据不足"
    
    df = df.copy()
    df = calc_ma(df, MA_PERIODS)
    df = calc_volume_ma(df, VOLUME_MA_PERIOD)
    df = calc_macd(df)
    df = calc_rsi(df)
    
    latest = df.iloc[-1]
    close = latest['收盘']
    score_val = 0
    reasons = []
    
    # 1. 硬性过滤
    # 1.1 成交额
    if '成交额' in df.columns:
        avg_amount = df.tail(20)['成交额'].mean()
        if avg_amount < 5000e4:  # 5000万
            return 0, f"日均成交额{avg_amount/1e4:.0f}万，过低❌"
    
    # 1.2 ST、退市
    if 'name' in df.columns and df['name'].iloc[-1] and 'ST' in str(df['name'].iloc[-1]):
        return 0, "ST股票❌"
    
    # 2. 黄金坑识别
    result = _find_golden_pit(df)
    if result[0] is None:
        return 0, "未找到黄金坑❌"
    
    pit_date, pit_price, drop_pct, rebound_pct, high_date, high_price = result
    
    # 检查跌幅是否合理（15-50%，放松到15%以捕捉短期调整）
    if drop_pct > -0.15:  # 跌幅不足15%，可能是假坑
        return 0, f"跌幅{abs(drop_pct)*100:.1f}%不足15%，非黄金坑❌"
    elif drop_pct < -0.50:  # 跌幅超过50%，可能基本面有问题
        score_val -= 10
        reasons.append(f"跌幅{abs(drop_pct)*100:.1f}%过度（>50%），基本面风险⚠️")
    else:
        # 跌幅15-50%，给分
        if drop_pct < -0.40:
            score_val += 25
            reasons.append(f"黄金坑跌幅{abs(drop_pct)*100:.1f}%（40-50%）✅")
        elif drop_pct < -0.30:
            score_val += 30
            reasons.append(f"黄金坑跌幅{abs(drop_pct)*100:.1f}%（30-40%，最佳）✅")
        elif drop_pct < -0.20:
            score_val += 25
            reasons.append(f"黄金坑跌幅{abs(drop_pct)*100:.1f}%（20-30%）✅")
        else:
            score_val += 20
            reasons.append(f"黄金坑跌幅{abs(drop_pct)*100:.1f}%（15-20%，浅坑）✅")
    
    # 3. 坑底特征确认
    # 3.1 地量
    if len(df) >= 5:
        vol_ma5 = df[f'VOL_MA{VOLUME_MA_PERIOD}'].iloc[-1]
        vol_ma20 = df[f'VOL_MA{VOLUME_MA_PERIOD}'].iloc[-20] if len(df) >= 20 else vol_ma5
        if pd.notna(vol_ma5) and pd.notna(vol_ma20):
            if vol_ma5 < vol_ma20 * 0.6:
                score_val += 10
                reasons.append("坑底地量确认✅")
            elif vol_ma5 < vol_ma20 * 0.8:
                score_val += 5
                reasons.append("坑底缩量⚠️")
    
    # 3.2 RSI超卖（放宽版：从55放宽到65，捕捉更多底部信号）
    rsi = latest['RSI14']
    if pd.notna(rsi):
        if rsi > 65:  # 从55放宽到65
            return 0, f"RSI={rsi:.1f}>65，非超卖❌"
        elif rsi < 30:
            score_val += 15
            reasons.append(f"RSI={rsi:.1f}超卖✅")
        elif rsi < 40:
            score_val += 10
            reasons.append(f"RSI={rsi:.1f}偏低✅")
        elif rsi < 50:
            score_val += 5
            reasons.append(f"RSI={rsi:.1f}中性⚠️")
    
    # 4. 反转确认
    # 4.0 反弹幅度检查（放宽版：从15%放宽到20%）
    if rebound_pct > 0.20:  # 从15%放宽到20%
        return 0, f"距坑底反弹{rebound_pct*100:.1f}%>20%，追高风险❌"
    elif rebound_pct > 0.15:  # 从10%放宽到15%
        score_val -= 5
        reasons.append(f"距坑底反弹{rebound_pct*100:.1f}%（偏高）⚠️")
    else:
        reasons.append(f"距坑底反弹{rebound_pct*100:.1f}%（安全）✅")
    
    # 4.1 连续上涨确认（关键！真反转需要连续2-3天确认）
    if len(df) >= 3:
        day1_up = df.iloc[-1]['收盘'] > df.iloc[-1]['开盘']  # 当天上涨
        day2_up = df.iloc[-2]['收盘'] > df.iloc[-2]['开盘']  # 昨天上涨
        day3_up = df.iloc[-3]['收盘'] > df.iloc[-3]['开盘']  # 前天上涨
        
        if day1_up and day2_up:
            score_val += 20
            reasons.append("连续2天上涨✅")
            if day3_up:
                score_val += 10
                reasons.append("连续3天上涨✅✅")
        elif day1_up:
            score_val += 5
            reasons.append("仅今天上涨⚠️")
        else:
            score_val -= 10
            reasons.append("今天未上涨❌")
    
    # 4.2 连续放量确认
    if len(df) >= 3:
        vol_ma5 = df[f'VOL_MA{VOLUME_MA_PERIOD}'].iloc[-1]
        vol_ratio_today = df.iloc[-1]['成交量'] / vol_ma5 if pd.notna(vol_ma5) and vol_ma5 > 0 else 0
        vol_ratio_yest = df.iloc[-2]['成交量'] / df[f'VOL_MA{VOLUME_MA_PERIOD}'].iloc[-2] if pd.notna(df[f'VOL_MA{VOLUME_MA_PERIOD}'].iloc[-2]) else 0
        
        if vol_ratio_today >= 1.2 and vol_ratio_yest >= 1.2:
            score_val += 15
            reasons.append("连续2天放量✅")
        elif vol_ratio_today >= 1.5:
            score_val += 10
            reasons.append("今天放量✅")
        elif vol_ratio_today >= 1.2:
            score_val += 5
            reasons.append("今天温和放量⚠️")
        else:
            reasons.append(f"量比{vol_ratio_today:.2f}偏低⚠️")
    
    # 4.3 突破MA5
    ma5 = latest[f'MA{MA_PERIODS[0]}']
    if pd.notna(ma5):
        if close > ma5:
            score_val += 10
            reasons.append("突破MA5✅")
            
            # MA5走平/上翘
            if len(df) >= 2:
                ma5_prev = df.iloc[-2][f'MA{MA_PERIODS[0]}']
                if pd.notna(ma5_prev) and ma5 >= ma5_prev:
                    score_val += 5
                    reasons.append("MA5走平/上翘✅")
        else:
            reasons.append("未突破MA5⚠️")
    
    # 4.4 MACD
    hist = latest['MACD_HIST']
    if pd.notna(hist):
        if hist > 0:
            score_val += 5
            reasons.append("MACD红柱✅")
        else:
            # 检查是否绿柱缩短
            if len(df) >= 2:
                hist_prev = df.iloc[-2]['MACD_HIST']
                if pd.notna(hist_prev) and hist > hist_prev:
                    score_val += 5
                    reasons.append("MACD绿柱缩短✅")
    
    # 5. 风险控制
    # 5.1 距坑底涨幅（同步放宽）
    if rebound_pct > 0.30:
        score_val -= 20
        reasons.append(f"距坑底涨幅{rebound_pct*100:.1f}%>30%，追高风险❌")
    elif rebound_pct > 0.20:
        score_val -= 10
        reasons.append(f"距坑底涨幅{rebound_pct*100:.1f}%>20%，谨慎⚠️")
    
    # 5.2 大盘环境（简化：检查MA20方向）
    if len(df) >= 20:
        ma20_slope = (df.iloc[-1][f'MA{MA_PERIODS[2]}'] - df.iloc[-20][f'MA{MA_PERIODS[2]}']) / 20
        if ma20_slope < 0:
            score_val -= 10  # 降低惩罚（从-15降到-10），因为左侧抄底本来就是在下跌中找机会
            reasons.append("大盘MA20向下，环境差⚠️")
    
    # 汇总
    score_val = max(0, min(100, int(score_val)))  # 封顶0-100
    trend = describe_trend(df)
    reason_str = f"总分{score_val} | 黄金坑：{high_date}→{pit_date}跌幅{abs(drop_pct)*100:.1f}%，坑底→当前反弹{rebound_pct*100:.1f}% | " + "，".join(reasons) + f" | {trend}"
    
    # 计算止损价（坑底价格 * 0.97，跌破-3%止损）
    stop_loss_price = pit_price * 0.97
    reason_str += f" | 止损价：{stop_loss_price:.2f}（-3%）"
    
    if score_val >= SCORE_THRESHOLD:
        return score_val, reason_str
    else:
        return score_val, reason_str


if __name__ == '__main__':
    print("=== V形反转模型 v2.0 ===")
    # 测试代码在后面添加

