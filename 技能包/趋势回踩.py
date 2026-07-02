"""
趋势回踩模型 v6.6
作者：胖胖 🐾
日期：2026-06-28

核心逻辑：
1. 检测"放量突破"信号（量比≥1.3 + 收阳 + 站上MA5/MA10）
2. 检查突破前15天是否有"缩量回踩"或"横盘"特征
3. 多项技术指标综合评分，阈值70分

v6.6 改动（2026-06-28）：
  - 分级高点处罚：距60天高点<3%扣25分，3-5%扣15分，5-10%扣5分
  - 测试脚本加入冷却期7天（上次买点后7天内不重复触发）

v6.5 改动（2026-06-28）：
  - 趋势过滤：多头排列+10，空头排列-15
  - 加强缩量回踩：阶梯式缩量+18，普通缩量+12，略有缩量+5
  - 减少"略有缩量"加分（原+8→+5）

v6.4 A方案改动（2026-06-28）：
  - "已从最近低点涨太多"阈值从10%提高到20%
"""

import pandas as pd
import numpy as np


# ── 技术指标辅助函数 ──────────────────────────────────────────

def _ensure_indicators(df):
    """确保 df 包含所需技术指标（缺失时自动计算）"""
    if 'MA5' not in df.columns:
        for p in [5, 10, 20]:
            df[f'MA{p}'] = df['收盘'].rolling(p).mean()

    if 'MACD_DIF' not in df.columns:
        ema12 = df['收盘'].ewm(span=12, adjust=False).mean()
        ema26 = df['收盘'].ewm(span=26, adjust=False).mean()
        df['MACD_DIF'] = ema12 - ema26
        df['MACD_DEA'] = df['MACD_DIF'].ewm(span=9, adjust=False).mean()
        df['MACD_HIST'] = (df['MACD_DIF'] - df['MACD_DEA']) * 2

    if 'RSI14' not in df.columns:
        delta = df['收盘'].diff()
        gain = delta.where(delta > 0, 0).rolling(14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(14).mean()
        rs = gain / loss
        df['RSI14'] = 100 - (100 / (1 + rs))

    return df


# ── 评分主函数 ────────────────────────────────────────────────

def score(df, code='', name='', market_temp=None):
    """
    对一只股票当天是否值得买入进行评分。
    
    返回：(分数 0-100, 评分原因列表, 模式类型)
    
    模式类型：
      - "缩量回踩+放量突破"：最优形态
      - "横盘+放量突破"：次优形态
      - "略有缩量+放量突破"：一般形态
      - "放量突破"：纯放量，无回踩/横盘特征
    """
    if len(df) < 60:
        return 0, ["数据不足（需要至少60天）"], "未知"

    df = _ensure_indicators(df)

    today   = df.iloc[-1]
    yesterday = df.iloc[-2]

    # ════════════════════════════════════════════════════════════
    # 第一步：硬条件检查（不满足直接返回0分）
    # ════════════════════════════════════════════════════════════

    # H1: 今天必须放量（量比 ≥ 1.3）
    vol_ratio = today['成交量'] / yesterday['成交量'] if yesterday['成交量'] > 0 else 1
    if vol_ratio < 1.3:
        return 0, [f"❌ 今天未放量（量比={vol_ratio:.2f}<1.3）"], "非买点"

    # H2: 今天必须收阳（或假阴真阳）
    if today['收盘'] <= today['开盘'] and today['收盘'] <= yesterday['收盘']:
        return 0, ["❌ 今天未上涨"], "非买点"

    # H3: 今天必须站上 MA5 或 MA10
    on_ma = ''
    if not pd.isna(today['MA5']) and today['收盘'] > today['MA5']:
        on_ma = 'MA5'
    elif not pd.isna(today['MA10']) and today['收盘'] > today['MA10']:
        on_ma = 'MA10'
    else:
        return 0, ["❌ 今天未站上MA5/MA10"], "非买点"

    # H4: 不能是光脚阴线
    if today['收盘'] <= today['最低'] * 1.002:
        return 0, ["❌ 光脚阴线（收盘价接近最低价）"], "非买点"

    # ════════════════════════════════════════════════════════════
    # 第二步：基础分 + 形态识别（缩量回踩 / 横盘）
    # ════════════════════════════════════════════════════════════

    reasons = [
        f"✅ 今天放量突破（量比={vol_ratio:.2f}）",
        f"✅ 站上{on_ma}"
    ]

    score_val = 60   # 基础分：满足硬条件
    pattern = "放量突破"

    # 检查突破前15天的量价形态（需要至少16根K线）
    if len(df) >= 16:
        # 最近15天 = df.iloc[-16 : -1]（不含今天）
        prev_15 = df.iloc[-16:-1]

        # 判断缩量回踩
        vol_first_5 = prev_15.iloc[:5]['成交量'].mean()
        vol_last_5  = prev_15.iloc[-5:]['成交量'].mean()

        # 检查后5天是否阶梯式缩量（每天 < 前一天）
        last5_vol = prev_15.iloc[-5:]['成交量'].tolist()
        is_stair_down = all(last5_vol[i] < last5_vol[i-1] for i in range(1, len(last5_vol)))

        # 检查缩量期间价格是否也在阴跌（量缩+价跌 ≠ 健康回踩）
        price_first_5 = prev_15.iloc[:5]['收盘'].mean()
        price_last_5  = prev_15.iloc[-5:]['收盘'].mean()
        is_price_falling = price_last_5 < price_first_5 * 0.95    # 价格跌了5%以上
        # 阴跌 = 缩量+价跌+股价在MA20下方（上行趋势中的回踩不算阴跌）
        is_below_ma20 = not pd.isna(today['MA20']) and today['收盘'] < today['MA20']
        is_dead_cat = is_price_falling and is_below_ma20

        if vol_last_5 < vol_first_5 * 0.85:        # 整体缩量 > 15%
            if is_stair_down:
                score_val += 18                     # 阶梯缩量，最优
                reasons.append(f"✅ 突破前阶梯式缩量回踩（后5/前5均量={vol_last_5/vol_first_5:.2f}）")
            else:
                score_val += 12                     # 普通缩量
                reasons.append(f"✅ 突破前缩量回踩（后5/前5均量={vol_last_5/vol_first_5:.2f}，非阶梯式）")
            pattern = "缩量回踩+放量突破"

        elif vol_last_5 < vol_first_5:              # 略有缩量
            score_val += 5
            reasons.append(f"⚠️ 突破前略有缩量（后5/前5均量={vol_last_5/vol_first_5:.2f}）")
            pattern = "略有缩量+放量突破"

        else:                                       # 没缩量，检查是否横盘
            hi = prev_15['最高'].max()
            lo = prev_15['最低'].min()
            swing_pct = (hi / lo - 1) * 100

            if swing_pct < 15:                      # 波动 < 15%
                score_val += 10
                reasons.append(f"✅ 横盘突破（波动幅度={swing_pct:.1f}%）")
                pattern = "横盘+放量突破"
            else:
                reasons.append(f"⚠️ 突破前未缩量也未横盘（后5/前5均量={vol_last_5/vol_first_5:.2f}, 波动={swing_pct:.1f}%）")

        # 缩量+价格明显下跌+在均线下方 → 阴跌，不是健康回踩
        if is_dead_cat and vol_last_5 < vol_first_5:
            penalty = 15
            score_val -= penalty
            reasons.insert(-1, f"⚠️ 缩量阴跌（收盘{ today['收盘']:.2f}<MA20 {today['MA20']:.2f}，后5/前5均价={price_last_5/price_first_5:.2f}）")

        # 检查是否破位
        prev_15_low = prev_15['最低'].min()
        if yesterday['收盘'] < prev_15_low * 0.95:
            score_val -= 10
            reasons.append(f"⚠️ 回踩破位（昨收/{prev_15_low:.2f}={yesterday['收盘']/prev_15_low:.2f}）")
        else:
            reasons.append("✅ 未破位")

    # ════════════════════════════════════════════════════════════
    # 第三步：加分项
    # ════════════════════════════════════════════════════════════

    # 量能质量
    if vol_ratio >= 2.0:
        score_val += 10
        reasons.append(f"✅ 量能充足（量比={vol_ratio:.2f}≥2.0）")
    elif vol_ratio >= 1.5:
        score_val += 7
        reasons.append(f"✅ 量能良好（量比={vol_ratio:.2f}≥1.5）")

    # 均线系统（趋势过滤）
    ma5, ma10, ma20 = today['MA5'], today['MA10'], today['MA20']
    if not pd.isna(ma5) and not pd.isna(ma10) and not pd.isna(ma20):
        if ma5 > ma10 > ma20:
            score_val += 10
            reasons.append("✅ 均线多头排列（MA5>MA10>MA20）")
        elif ma5 > ma10:
            score_val += 5
            reasons.append("✅ 均线多头（MA5>MA10）")
        elif ma5 < ma10 < ma20:
            score_val -= 15
            reasons.append("⚠️ 均线空头排列（MA5<MA10<MA20），趋势不好")
        elif ma5 < ma10:
            score_val -= 5
            reasons.append("⚠️ 均线空头（MA5<MA10）")
    elif not pd.isna(ma5) and not pd.isna(ma10):
        if ma5 > ma10:
            score_val += 5
            reasons.append("✅ 均线多头（MA5>MA10）")
        else:
            score_val -= 5
            reasons.append("⚠️ 均线空头（MA5<MA10）")

    # MACD 动能
    if not pd.isna(today['MACD_HIST']):
        if today['MACD_HIST'] > 0 and today['MACD_HIST'] > yesterday['MACD_HIST']:
            score_val += 5
            reasons.append("✅ MACD红柱放大")
        elif today['MACD_HIST'] < 0 and today['MACD_HIST'] > yesterday['MACD_HIST']:
            score_val += 3
            reasons.append("✅ MACD绿柱缩短")

    # RSI 位置
    if not pd.isna(today['RSI14']):
        if 40 <= today['RSI14'] <= 60:
            score_val += 5
            reasons.append(f"✅ RSI在健康区间（40-60，当前={today['RSI14']:.1f}）")
        elif today['RSI14'] < 30:
            score_val += 3
            reasons.append(f"✅ RSI超卖（<30，当前={today['RSI14']:.1f}）")

    # 突破强度：收盘价在K线上半段
    candle_range = today['最高'] - today['最低']
    if candle_range > 0:
        close_pos = (today['收盘'] - today['最低']) / candle_range
        if close_pos >= 0.5:
            score_val += 5
            reasons.append(f"✅ 突破强度强（收盘在K线上半段，位置={close_pos:.2f}）")

    # ════════════════════════════════════════════════════════════
    # 第四步：减分项
    # ════════════════════════════════════════════════════════════

    # 昨天也是放量日 → 减10
    if len(df) >= 3:
        two_days_ago = df.iloc[-3]
        yesterday_vr = yesterday['成交量'] / two_days_ago['成交量'] if two_days_ago['成交量'] > 0 else 1
        if yesterday_vr >= 1.3:
            score_val -= 10
            reasons.append(f"⚠️ 昨天也是放量日（昨量比={yesterday_vr:.2f}），可能连续突破")

    # 离最近10天低点太远（涨太多）→ 减15
    if len(df) >= 11:
        low_10d = df.iloc[-11:-1]['最低'].min()
        gain_from_low = (today['收盘'] / low_10d - 1) * 100
        if gain_from_low > 20:
            score_val -= 15
            reasons.append(f"⚠️ 已从最近低点涨{gain_from_low:.1f}%，不是好买点")

    # 离60天高点太近 → 分级处罚
    if len(df) >= 60:
        high_60d = df.iloc[-61:-1]['最高'].max()         # 前60天（不含今天）
        dist_to_high = (today['收盘'] / high_60d - 1) * 100

        if dist_to_high > -3:                             # < 3% = 极高风险
            score_val -= 25
            reasons.append(f"⚠️ 离60天高点极近（{dist_to_high:.1f}%），可能是阶段高点")
        elif dist_to_high > -5:                           # 3-5%
            score_val -= 15
            reasons.append(f"⚠️ 离60天高点太近（{dist_to_high:.1f}%）")
        elif dist_to_high > -10:                          # 5-10%
            score_val -= 5
            reasons.append(f"⚠️ 离60天高点较近（{dist_to_high:.1f}%）")

    score_val = max(0, min(100, score_val))
    return score_val, reasons, pattern


# ── 自测 ──────────────────────────────────────────────────────

if __name__ == '__main__':
    import akshare as ak
    from datetime import datetime, timedelta

    df = ak.stock_zh_a_hist(
        symbol="601118", period="daily",
        start_date=(datetime.now() - timedelta(days=365)).strftime('%Y%m%d'),
        end_date=datetime.now().strftime('%Y%m%d'),
        adjust="qfq"
    )
    df['日期'] = pd.to_datetime(df['日期'])
    df = df.sort_values('日期').reset_index(drop=True)

    s, reasons, p = score(df)
    print(f"最新评分：{s}分 | 模式：{p}")
    for r in reasons:
        print(f"  {r}")
