/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MarketIndex {
  id: string;
  name: string;
  code: string;
  value: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  volume: string; // e.g. "320.5亿" or "3205万"
  sparkline: number[];
}

export interface StockTicker {
  id: string;
  name: string;
  code: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number; // in shares
  turnover: string; // Turnover money in CNY e.g. "4.5亿"
  pe: number; // P/E Ratio
  pb: number; // P/B Ratio
  dividendYield: number; // Dividend Yield %
  marketCap: string; // Market cap in CNY e.g. "3200亿"
  sector: string;
  sparkline: number[];
  factors: {
    value: number;      // 估值
    growth: number;     // 成长
    quality: number;    // 质量
    momentum: number;   // 动量
    sentiment: number;  // 情绪
  };
  score: number; // Multi-factor final score out of 100
}

export interface SectorItem {
  id: string;
  name: string;
  changePercent: number;
  leadStock: string;
  leadStockChange: number;
  capitalInflow: string; // e.g. "12.5亿"
}

export interface NewsItem {
  id: string;
  title: string;
  time: string;
  source: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  impact: 'high' | 'medium' | 'low';
}

export interface WatchlistItem {
  id: string;
  stockId: string;
  stockName: string;
  stockCode: string;
  addedPrice: number;
  currentPrice: number;
  alertPriceUpper?: number;
  alertPriceLower?: number;
}

export interface TimelineEvent {
  id: string;
  date: string;
  type: 'manual' | 'ai' | 'buy' | 'add' | 'sell' | 'alert';
  title: string;
  content: string;
}

export interface StockReview {
  stockId: string;
  buyLogic: string;
  currentJudgment: string;
  nextWeekFocus: string;
  riskTips: string;
  lastReviewDate: string;
  timeline: TimelineEvent[];
}

export interface ModelStats {
  totalPicks: number;
  winRate: number;
  avgProfit: number;
  maxProfit: number;
  maxLoss: number;
  monthlyTrend: { date: string; profit: number }[];
}

export interface ClosedPosition {
  id: string;
  name: string;
  code: string;
  source: string;
  buyDate: string;
  buyPrice: number;
  sellDate: string;
  sellPrice: number;
  amount: number;
  profitRate: number;
  profitAmount: number;
  reason: 'profit' | 'loss' | 'manual';
}

export interface PortfolioStock extends StockTicker {
  costPrice: number;
  amount: number;
  targetPrice: number;
  stopLossPrice: number;
  positionStatus: 'holding' | 'profit' | 'loss';
  addedDate: string;
  source: 'multi-factor' | 'trend' | 'volume' | 'ai' | 'manual';
  modelScore: number;
}

export interface MarketLimits {
  upLimit: number;      // 涨停家数
  downLimit: number;    // 跌停家数
  riseCount: number;    // 上涨家数
  fallCount: number;    // 下跌家数
  neutralCount: number; // 平盘家数
}

export interface AlertLog {
  id: string;
  time: string;
  stockName: string;
  stockCode: string;
  message: string;
  type: 'rise' | 'fall';
}

export interface StrategyOutput {
  signal: string;        // 交易信号（5级）
  signalColor: string;    // 信号颜色
  signalBg: string;       // 信号背景渐变
  confidence: number;     // 置信度
  buyRange: string;       // 建议买入区间
  stopLoss: string;       // 止损位
  targetT1: string;       // 目标位
  winRate: number;        // 胜率
  positionSize: string;    // 建议仓位
}

export interface TrendOutput {
  direction: string;      // 趋势方向
  directionColor: string;  // 方向颜色
  confidence: number;     // 置信度
  predictLow: number;     // 预测低点
  predictHigh: number;    // 预测高点
  scenarioUp: string;     // 上涨场景
  scenarioDown: string;   // 下跌场景
  techSummary: string;    // 技术面综合评价
  macdStatus: string;     // MACD状态
  rsiStatus: string;      // RSI状态
  bollStatus: string;     // BOLL状态
  multiDayOutlook: string[]; // 未来3日预判
  riskLevel: '低' | '中' | '高'; // 风险等级
  positionHint: string;   // 建仓建议
  keyEvents: string[];    // 关键事件
}

export interface CapitalOutput {
  mainNetInflow: { value: string; color: string; desc: string };
  northbound: { value: string; color: string; desc: string };
  marginRatio: { value: string; color: string; desc: string };
  bigOrderRatio: { value: string; color: string; desc: string };
}
