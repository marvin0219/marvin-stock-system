#!/usr/bin/env python3
"""
大盘温度计 v1.0
功能：检测大盘（上证指数）的当前状态
输出：温度值(0-100) + 操作建议 + 关键指标
"""
import pandas as pd, numpy as np
from datetime import datetime, timedelta

def calc_ma(df, p=[5,10,20,60]):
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
def calc_kdj(df, n=9):
    """计算KDJ指标"""
    low_n = df['最低'].rolling(n).min()
    high_n = df['最高'].rolling(n).max()
    rsv = (df['收盘'] - low_n) / (high_n - low_n) * 100
    df['KDJ_K'] = rsv.ewm(com=2, adjust=False).mean()
    df['KDJ_D'] = df['KDJ_K'].ewm(com=2, adjust=False).mean()
    df['KDJ_J'] = 3 * df['KDJ_K'] - 2 * df['KDJ_D']
    return df

def score_market(temp_df):
    """对大盘进行评分，返回(温度值, 诊断报告)"""
    df = temp_df.copy()
    df = calc_ma(df); df = calc_macd(df); df = calc_rsi(df); df = calc_kdj(df)
    
    today = df.iloc[-1]
    close = today['收盘']
    temp = 50  # 默认常温50度
    details = []
    signals = []  # 信号列表
    
    # ══════════════════════════════════════════
    # 1. 趋势温度（均线系统）— 30分权重
    # ══════════════════════════════════════════
    ma5, ma10, ma20, ma60 = today['MA5'], today['MA10'], today['MA20'], today['MA60']
    ma_score = 0
    
    if pd.notna(ma5) and pd.notna(ma10) and pd.notna(ma20) and pd.notna(ma60):
        # 多头排列
        if ma5 > ma10 > ma20 > ma60:
            ma_score = 30
            signals.append("✅ 均线多头排列")
        elif ma5 > ma10 > ma20:
            ma_score = 22
            signals.append("✅ MA5>MA10>MA20（短中期多头）")
        elif ma5 > ma10:
            ma_score = 15
            signals.append("⚠️ 仅短期均线多头")
        elif ma10 > ma20 > ma60:
            ma_score = 12
            signals.append("⚠️ 中长期均线多头，短期走弱")
        elif ma5 < ma10 < ma20 < ma60:
            ma_score = 0
            signals.append("❌ 均线空头排列")
        else:
            ma_score = 8
            signals.append("⚠️ 均线纠缠")
    
    # 价格相对均线位置
    if pd.notna(ma60):
        dist_ma60 = (close / ma60 - 1) * 100
        if dist_ma60 > 15:
            ma_score -= 5; signals.append(f"⚠️ 偏离MA60达{dist_ma60:.0f}%（偏高）")
        elif dist_ma60 < -10:
            ma_score -= 3; signals.append(f"⚠️ 偏离MA60{dist_ma60:.0f}%（偏低）")
    
    temp += (ma_score - 15)  # 以15为基准偏移
    details.append(f"趋势温度：{ma_score}/30分")
    
    # ══════════════════════════════════════════
    # 2. 动能温度（MACD）— 20分权重
    # ══════════════════════════════════════════
    macd_score = 10  # 默认中性
    hist = today['MACD_HIST']
    
    if pd.notna(hist):
        h1 = df.iloc[-2]['MACD_HIST']
        h2 = df.iloc[-3]['MACD_HIST']
        
        if hist > 0 and hist > h1 > h2:
            macd_score = 20
            signals.append("✅ MACD红柱持续扩大（动能强）")
        elif hist > 0 and hist > h1:
            macd_score = 16
            signals.append("✅ MACD红柱扩大")
        elif hist > 0:
            macd_score = 12
            signals.append("✅ MACD红柱（动能偏多）")
        elif hist < h1 < h2:
            macd_score = 0
            signals.append("❌ MACD绿柱持续扩大（动能弱）")
        elif hist < h1:
            macd_score = 4
            signals.append("❌ MACD绿柱扩大")
        elif hist < 0:
            macd_score = 6
            signals.append("⚠️ MACD绿柱")

    temp += (macd_score - 10)
    details.append(f"动能温度：{macd_score}/20分")
    
    # ══════════════════════════════════════════
    # 3. 超买超卖（RSI）— 20分权重
    # ══════════════════════════════════════════
    rsi_score = 10
    rsi = today['RSI14']
    
    if pd.notna(rsi):
        if rsi > 80:
            rsi_score = 0
            signals.append(f"🔥 RSI={rsi:.0f}（极度超买，注意回调风险）")
        elif rsi > 70:
            rsi_score = 5
            signals.append(f"⚠️ RSI={rsi:.0f}（超买区）")
        elif 50 <= rsi <= 70:
            rsi_score = 15
            signals.append(f"✅ RSI={rsi:.0f}（健康偏多）")
        elif 30 <= rsi < 50:
            rsi_score = 12
            signals.append(f"✅ RSI={rsi:.0f}（中性偏弱）")
        elif rsi < 20:
            rsi_score = 0
            signals.append(f"❄️ RSI={rsi:.0f}（极度超卖，可能见底）")
        else:
            rsi_score = 5
            signals.append(f"⚠️ RSI={rsi:.0f}（超卖区）")
    
    temp += (rsi_score - 10)
    details.append(f"RSI温度：{rsi_score}/20分（RSI={rsi:.0f}）")
    
    # KDJ辅助判断（不占权重，只做预警）
    kdj_signal = ""
    if 'KDJ_K' in df.columns and pd.notna(today['KDJ_K']):
        k, d_val, j = today['KDJ_K'], today['KDJ_D'], today['KDJ_J']
        if k > 80 and d_val > 70:
            kdj_signal = "⚠️ KDJ超买区"
            if temp >= 60: temp -= 3  # KDJ确认超买时降温
        elif k < 20 and d_val < 30:
            kdj_signal = "✅ KDJ超卖区"
            if temp <= 40: temp += 3  # KDJ确认超卖时升温
        if j > 100:
            kdj_signal = "⚠️ KDJ_J>100，极端超买"
            temp -= 5
        elif j < 0:
            kdj_signal = "✅ KDJ_J<0，极端超卖"
            temp += 5
    if kdj_signal:
        signals.append(kdj_signal)
    
    # ══════════════════════════════════════════
    # 4. 量价关系 — 15分权重
    # ══════════════════════════════════════════
    vol_score = 7
    vol_today = today['成交量']
    vol_yest = df.iloc[-2]['成交量']
    vr = vol_today / vol_yest if vol_yest > 0 else 1
    vol_ma20 = df.tail(20)['成交量'].mean()
    vr20 = vol_today / vol_ma20 if vol_ma20 > 0 else 1
    
    # 近期涨跌幅
    ret_1d = (close / df.iloc[-2]['收盘'] - 1) * 100
    ret_5d = (close / df.iloc[-6]['收盘'] - 1) * 100 if len(df) >= 6 else 0
    
    # 放量上涨 = 健康
    if vr > 1.3 and ret_1d > 0:
        vol_score = 13
        signals.append(f"✅ 放量上涨（量比{vr:.2f}）")
    # 缩量上涨 = 异常（量价背离）
    elif vr < 0.8 and ret_1d > 0:
        vol_score = 5
        signals.append(f"⚠️ 缩量上涨（量比{vr:.2f}），量价背离")
    # 放量下跌 = 恐慌
    elif vr > 1.3 and ret_1d < 0:
        vol_score = 2
        signals.append(f"❌ 放量下跌（量比{vr:.2f}），抛压大")
    # 缩量下跌 = 正常回调
    elif vr < 0.8 and ret_1d < 0:
        vol_score = 10
        signals.append(f"✅ 缩量下跌（量比{vr:.2f}），正常回调")
    
    # 均量比加分
    if vr20 > 1.5 and ret_5d > 0:
        vol_score += 2
    elif vr20 < 0.5 and ret_5d < 0:
        vol_score += 2; signals.append("✅ 量能极度萎缩，可能见底")
    
    # 量价背离检测：价格/均量偏离检测
    divergence_warn = ""
    if len(df) >= 20:
        # 近10天涨幅 vs 近10天均量变化
        ret_10d = (close / df.iloc[-11]['收盘'] - 1) * 100 if len(df) >= 11 else 0
        vol_10d_early = df.tail(20).iloc[:10]['成交量'].mean()
        vol_10d_late = df.tail(10)['成交量'].mean()
        vol_change = (vol_10d_late / vol_10d_early - 1) * 100 if vol_10d_early > 0 else 0
        
        # 价格涨但量缩 → 量价背离（顶部预警）
        if ret_10d > 3 and vol_change < -15:
            divergence_warn = f"⚠️ 量价背离：近10日涨{ret_10d:.1f}%但量缩{abs(vol_change):.0f}%"
            temp -= 8
        # 价格跌但量缩 → 缩量调整，可能是底部
        elif ret_10d < -3 and vol_change < -15:
            divergence_warn = f"✅ 缩量调整：近10日跌{abs(ret_10d):.1f}%且量缩{abs(vol_change):.0f}%"
            temp += 5
    
    vol_score = min(vol_score, 15)
    temp += (vol_score - 7)
    details.append(f"量价温度：{vol_score}/15分（量比{vr:.2f}，{ret_1d:+.1f}%）")
    
    # ── 低位企稳检测（30-50°C的小低点识别） ──
    bottom_signals = 0
    if 30 <= temp <= 55:
        if 'KDJ_J' in df.columns and pd.notna(today['KDJ_J']) and today['KDJ_J'] < 0:
            bottom_signals += 1
        if pd.notna(hist) and hist < 0 and hist > df.iloc[-2]['MACD_HIST']:
            bottom_signals += 1
        if vr20 < 0.6:
            bottom_signals += 1
        if pd.notna(rsi) and rsi < 35:
            bottom_signals += 1
        if pd.notna(ma60) and abs((close/ma60-1)*100) < 2:
            bottom_signals += 1
        if bottom_signals >= 2:
            temp += 8
            signals.append(f"🟢 低位企稳信号（{bottom_signals}/5项确认）")
        elif bottom_signals >= 1:
            temp += 3
            signals.append(f"🟡 低位迹象（{bottom_signals}/5项）")
    
    # ══════════════════════════════════════════
    # 5. 波动率 — 15分权重
    # ══════════════════════════════════════════
    vola_score = 7
    
    if len(df) >= 20:
        d20 = df.tail(20)
        amp = (d20['最高'].max() / d20['最低'].min() - 1) * 100
        # 最近5天波动
        d5 = df.tail(5)
        amp5 = (d5['最高'].max() / d5['最低'].min() - 1) * 100
        
        if amp < 5:
            vola_score = 12
            signals.append(f"✅ 20日振幅{amp:.1f}%（低波动，平稳）")
        elif amp < 10:
            vola_score = 10
            signals.append(f"✅ 20日振幅{amp:.1f}%（正常波动）")
        elif amp < 15:
            vola_score = 7
            signals.append(f"⚠️ 20日振幅{amp:.1f}%（波动加大）")
        else:
            vola_score = 3
            signals.append(f"❌ 20日振幅{amp:.1f}%（剧烈波动，风险高）")
        
        if amp5 > 8:
            vola_score -= 3
    
    temp += (vola_score - 7)
    details.append(f"波动温度：{vola_score}/15分")
    
    # ══════════════════════════════════════════
    # 最终计算
    # ══════════════════════════════════════════
    temp = max(0, min(100, int(temp)))
    
    # 温度等级
    if temp >= 80:
        level = "🔥 沸点（极度超买，回调风险极高）"
        action = "减仓为主，不加仓。随时准备防御"
    elif temp >= 70:
        level = "⚠️ 高温预警（超买区，谨慎）"
        action = "持有不加仓，逢高可减仓"
    elif temp >= 55:
        level = "🌡️ 高温（看多，正常持有）"
        action = "正常持股，不加仓"
    elif temp >= 40:
        level = "🌤️ 常温（中性，观望）"
        action = "持有观望，不追高"
    elif temp >= 25:
        level = "🌥️ 低温（偏空，观望）"
        action = "等待企稳，关注低位信号"
    else:
        level = "❄️ 冰点（极度超卖，底部区域）"
        action = "空仓观望，或轻仓试探"
    
    return temp, {
        '温度': temp,
        '等级': level,
        '操作建议': action,
        '详细': details,
        '信号': signals,
        '收盘': close,
        '均线': {'MA5': f"{ma5:.1f}" if pd.notna(ma5) else 'N/A', 
                 'MA10': f"{ma10:.1f}" if pd.notna(ma10) else 'N/A',
                 'MA20': f"{ma20:.1f}" if pd.notna(ma20) else 'N/A',
                 'MA60': f"{ma60:.1f}" if pd.notna(ma60) else 'N/A'},
        '指标': {'RSI14': f"{rsi:.1f}" if pd.notna(rsi) else 'N/A',
                 '量比': f"{vr:.2f}",
                 '20日振幅': f"{(d20['最高'].max()/d20['最低'].min()-1)*100:.1f}%" if len(df)>=20 else 'N/A'}
    }


# ── 主函数：获取大盘数据并输出温度 ──
if __name__ == '__main__':
    import akshare as ak
    
    print("=" * 60)
    print("📊 大盘温度计 v1.0")
    print("=" * 60)
    
    # 获取上证指数数据（用专用指数接口）
    df = ak.stock_zh_index_daily(symbol="sh000001")
    df = df.rename(columns={'date':'日期','open':'开盘','close':'收盘','high':'最高','low':'最低','volume':'成交量'})
    df['日期'] = pd.to_datetime(df['日期'])
    df = df.sort_values('日期').reset_index(drop=True)
    # 取近180天
    df = df.tail(180).reset_index(drop=True)
    
    temp, report = score_market(df)
    
    print(f"\n📈 上证指数：{report['收盘']:.2f}")
    print(f"📅 数据范围：{df.iloc[0]['日期'].strftime('%Y-%m-%d')} ~ {df.iloc[-1]['日期'].strftime('%Y-%m-%d')}")
    print(f"\n{'='*60}")
    print(f"🌡️  大盘温度：{temp}°C  {report['等级']}")
    print(f"{'='*60}")
    print(f"\n💡 操作建议：{report['操作建议']}")
    
    print(f"\n📋 技术指标：")
    print(f"  MA5={report['均线']['MA5']}  MA10={report['均线']['MA10']}  MA20={report['均线']['MA20']}  MA60={report['均线']['MA60']}")
    print(f"  RSI14={report['指标']['RSI14']}  量比={report['指标']['量比']}  20日振幅={report['指标']['20日振幅']}")
    
    print(f"\n🔍 详细诊断：")
    for d in report['详细']:
        print(f"  · {d}")
    
    print(f"\n📡 关键信号：")
    for s in report['信号']:
        print(f"  {s}")
    
    print(f"\n{'='*60}")
    print("测试完成！")
