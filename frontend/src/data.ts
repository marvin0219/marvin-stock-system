/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MarketIndex, StockTicker, SectorItem, NewsItem, MarketLimits } from './types';

export const INITIAL_INDICES: MarketIndex[] = [
  {
    id: 'sh',
    name: '上证指数',
    code: '000001.SH',
    value: 3245.85,
    change: 18.52,
    changePercent: 0.57,
    high: 3256.12,
    low: 3221.40,
    volume: '3428.5亿',
    sparkline: [3221, 3230, 3225, 3238, 3242, 3249, 3240, 3245, 3248, 3245.85]
  },
  {
    id: 'sz',
    name: '深证成指',
    code: '399001.SZ',
    value: 10452.32,
    change: 82.50,
    changePercent: 0.80,
    high: 10490.15,
    low: 10325.40,
    volume: '4250.2亿',
    sparkline: [10325, 10360, 10340, 10390, 10420, 10410, 10450, 10430, 10460, 10452.32]
  },
  {
    id: 'cyb',
    name: '创业板指',
    code: '399006.SZ',
    value: 2110.45,
    change: 25.32,
    changePercent: 1.21,
    high: 2125.60,
    low: 2080.12,
    volume: '1980.1亿',
    sparkline: [2080, 2095, 2088, 2102, 2115, 2100, 2120, 2112, 2118, 2110.45]
  },
  {
    id: 'kc50',
    name: '科创50',
    code: '000688.SH',
    value: 948.12,
    change: 14.28,
    changePercent: 1.53,
    high: 955.40,
    low: 931.25,
    volume: '562.4亿',
    sparkline: [931, 936, 934, 942, 945, 938, 951, 946, 950, 948.12]
  }
];

export const INITIAL_SECTORS: SectorItem[] = [
  { id: 'sec_1', name: '半导体芯片', changePercent: 2.85, leadStock: '中芯国际', leadStockChange: 4.12, capitalInflow: '24.8亿' },
  { id: 'sec_2', name: '人工智能AI', changePercent: 2.41, leadStock: '科大讯飞', leadStockChange: 5.62, capitalInflow: '18.2亿' },
  { id: 'sec_3', name: '新能源汽车', changePercent: 1.15, leadStock: '宁德时代', leadStockChange: 1.85, capitalInflow: '12.5亿' },
  { id: 'sec_4', name: '白酒消费', changePercent: -0.42, leadStock: '贵州茅台', leadStockChange: -0.31, capitalInflow: '-3.1亿' },
  { id: 'sec_5', name: '生物医药', changePercent: 0.95, leadStock: '迈瑞医疗', leadStockChange: 2.15, capitalInflow: '6.8亿' },
  { id: 'sec_6', name: '中信证券/券商', changePercent: 1.78, leadStock: '东方财富', leadStockChange: 3.24, capitalInflow: '15.4亿' },
  { id: 'sec_7', name: '煤炭电力', changePercent: -0.85, leadStock: '长江电力', leadStockChange: -0.52, capitalInflow: '-4.6亿' },
  { id: 'sec_8', name: '军工装备', changePercent: 1.22, leadStock: '中航光电', leadStockChange: 2.45, capitalInflow: '5.2亿' }
];

export const INITIAL_NEWS: NewsItem[] = [
  { id: 'news_1', title: '【利好】六部门联合发文，出台人工智能高水平应用支持政策，加速算力网络建设', time: '11:20', source: '财联社', sentiment: 'positive', impact: 'high' },
  { id: 'news_2', title: '商务部：上周全国食用农产品市场价格环比比前一周下降0.5%', time: '11:05', source: '新华社', sentiment: 'neutral', impact: 'low' },
  { id: 'news_3', title: '多家新能源车企发布6月交付数据：比亚迪再创历史新高，蔚来小鹏环比大增', time: '10:45', source: '证券时报', sentiment: 'positive', impact: 'medium' },
  { id: 'news_4', title: '【预警】某大宗商品供应链企业暴雷，部分银行信托敞口受波及，券商提示防范非银债权风险', time: '10:15', source: '第一财经', sentiment: 'negative', impact: 'high' },
  { id: 'news_5', title: '半导体晶圆代工巨头宣布三季度订单全满，部分先进制程价格拟上调3%-5%', time: '09:42', source: '财联社', sentiment: 'positive', impact: 'high' },
  { id: 'news_6', title: '主力资金早盘净流入半导体、计算机和通信板块，净流出医药生物、银行板块', time: '09:35', source: '同花顺', sentiment: 'neutral', impact: 'medium' }
];

export const INITIAL_STOCKS: StockTicker[] = [
  {
    id: '601138',
    name: '工业富联',
    code: '601138.SH',
    price: 24.35,
    change: 1.15,
    changePercent: 4.96,
    volume: 45800000,
    turnover: '11.1亿',
    pe: 15.2,
    pb: 2.9,
    dividendYield: 3.12,
    marketCap: '4836亿',
    sector: '人工智能AI',
    sparkline: [23.1, 23.4, 23.2, 23.7, 24.0, 23.8, 24.2, 23.9, 24.1, 24.35],
    factors: { value: 95, growth: 97, quality: 96, momentum: 94, sentiment: 98 },
    score: 96
  },
  {
    id: '600519',
    name: '贵州茅台',
    code: '600519.SH',
    price: 1545.00,
    change: 12.50,
    changePercent: 0.81,
    volume: 1820000,
    turnover: '28.1亿',
    pe: 25.4,
    pb: 6.8,
    dividendYield: 2.85,
    marketCap: '1.94万亿',
    sector: '白酒消费',
    sparkline: [1532, 1538, 1540, 1537, 1542, 1539, 1545, 1542, 1548, 1545.00],
    factors: { value: 92, growth: 94, quality: 98, momentum: 88, sentiment: 95 },
    score: 94
  },
  {
    id: '300750',
    name: '宁德时代',
    code: '300750.SZ',
    price: 185.50,
    change: 3.38,
    changePercent: 1.85,
    volume: 12450000,
    turnover: '23.1亿',
    pe: 16.8,
    pb: 4.2,
    dividendYield: 1.95,
    marketCap: '8150亿',
    sector: '新能源汽车',
    sparkline: [181.2, 182.5, 181.9, 183.0, 184.2, 183.5, 184.8, 183.9, 185.0, 185.50],
    factors: { value: 85, growth: 95, quality: 90, momentum: 40, sentiment: 50 },
    score: 88
  },
  {
    id: '002475',
    name: '立讯精密',
    code: '002475.SZ',
    price: 32.15,
    change: 1.12,
    changePercent: 3.61,
    volume: 32100000,
    turnover: '10.3亿',
    pe: 19.5,
    pb: 3.8,
    dividendYield: 0.85,
    marketCap: '2280亿',
    sector: '半导体芯片',
    sparkline: [30.5, 30.9, 31.2, 30.8, 31.5, 31.1, 31.8, 31.4, 32.0, 32.15],
    factors: { value: 82, growth: 92, quality: 85, momentum: 45, sentiment: 45 },
    score: 85
  },
  {
    id: '002594',
    name: '比亚迪',
    code: '002594.SZ',
    price: 248.12,
    change: 5.82,
    changePercent: 2.40,
    volume: 8120000,
    turnover: '20.1亿',
    pe: 18.2,
    pb: 4.8,
    dividendYield: 1.25,
    marketCap: '7220亿',
    sector: '新能源汽车',
    sparkline: [241.5, 243.0, 242.1, 244.5, 246.0, 245.2, 247.1, 245.9, 247.8, 248.12],
    factors: { value: 80, growth: 88, quality: 85, momentum: 50, sentiment: 50 },
    score: 82
  },
  {
    id: '688981',
    name: '中芯国际',
    code: '688981.SH',
    price: 52.80,
    change: 2.09,
    changePercent: 4.12,
    volume: 24500000,
    turnover: '12.9亿',
    pe: 45.1,
    pb: 3.1,
    dividendYield: 0.50,
    marketCap: '4185亿',
    sector: '半导体芯片',
    sparkline: [50.5, 51.2, 50.8, 51.6, 52.1, 51.5, 52.5, 52.0, 52.6, 52.80],
    factors: { value: 45, growth: 85, quality: 72, momentum: 90, sentiment: 25 },
    score: 75
  },
  {
    id: '002230',
    name: '科大讯飞',
    code: '002230.SZ',
    price: 45.12,
    change: 2.40,
    changePercent: 5.62,
    volume: 18500000,
    turnover: '8.3亿',
    pe: 95.4,
    pb: 4.5,
    dividendYield: 0.22,
    marketCap: '1043亿',
    sector: '人工智能AI',
    sparkline: [42.5, 43.1, 42.8, 43.6, 44.2, 43.5, 44.8, 44.1, 44.9, 45.12],
    factors: { value: 30, growth: 95, quality: 65, momentum: 88, sentiment: 30 },
    score: 73
  },
  {
    id: '002415',
    name: '海康威视',
    code: '002415.SZ',
    price: 34.20,
    change: 0.45,
    changePercent: 1.33,
    volume: 15400000,
    turnover: '5.2亿',
    pe: 18.5,
    pb: 3.2,
    dividendYield: 2.15,
    marketCap: '3200亿',
    sector: '人工智能AI',
    sparkline: [33.5, 33.8, 33.6, 34.0, 34.2, 33.9, 34.3, 34.1, 34.2, 34.20],
    factors: { value: 85, growth: 45, quality: 80, momentum: 20, sentiment: 30 },
    score: 71
  },
  {
    id: '603259',
    name: '药明康德',
    code: '603259.SH',
    price: 55.42,
    change: -1.25,
    changePercent: -2.21,
    volume: 12400000,
    turnover: '6.8亿',
    pe: 14.2,
    pb: 2.5,
    dividendYield: 1.85,
    marketCap: '1640亿',
    sector: '生物医药',
    sparkline: [56.5, 56.1, 56.4, 55.8, 56.0, 55.5, 55.9, 55.3, 55.6, 55.42],
    factors: { value: 80, growth: 35, quality: 75, momentum: 15, sentiment: 40 },
    score: 70
  },
  {
    id: '600036',
    name: '招商银行',
    code: '600036.SH',
    price: 32.15,
    change: 0.15,
    changePercent: 0.47,
    volume: 22400000,
    turnover: '7.2亿',
    pe: 5.8,
    pb: 0.78,
    dividendYield: 6.10,
    marketCap: '8105亿',
    sector: '白酒消费',
    sparkline: [31.9, 32.0, 31.8, 32.1, 32.2, 32.0, 32.3, 32.1, 32.2, 32.15],
    factors: { value: 92, growth: 38, quality: 85, momentum: 48, sentiment: 52 },
    score: 66
  }
];

export const INITIAL_LIMITS: MarketLimits = {
  upLimit: 58,
  downLimit: 8,
  riseCount: 3120,
  fallCount: 1540,
  neutralCount: 420
};

// Generates real-time A-share price fluctuations keeping prices realistic
// In A-share, price change limit is +/- 10% (or +/- 20% for 科创板/创业板, but we keep it small per tick)
export function tickStockData(stocks: StockTicker[]): StockTicker[] {
  return stocks.map(stock => {
    // 0.5% max change per tick
    const isUp = Math.random() > 0.48; // slight upward bias to keep market interesting
    const percentChange = (Math.random() * 0.4) / 100; // max 0.4% fluctuation
    const factor = isUp ? 1 + percentChange : 1 - percentChange;
    const oldPrice = stock.price;
    const newPrice = Math.round(oldPrice * factor * 100) / 100;
    
    // Cap A-share day limits around +/- 10% (from some baseline, we'll just let it drift)
    const basePrice = oldPrice; // simplify
    const change = Math.round((newPrice - basePrice + stock.change) * 100) / 100;
    
    // Recompute percent change based on baseline
    const referencePrice = stock.price - stock.change;
    const newChangePercent = Math.round((change / referencePrice) * 10000) / 100;
    
    const newSparkline = [...stock.sparkline.slice(1), newPrice];

    return {
      ...stock,
      price: newPrice,
      change,
      changePercent: newChangePercent,
      sparkline: newSparkline
    };
  });
}

export function tickIndices(indices: MarketIndex[], stocks: StockTicker[]): MarketIndex[] {
  // Let indices react to stock movements
  return indices.map(idx => {
    let weightChange = 0;
    if (idx.id === 'sh') {
      // Sh index reflects SH stocks like Guizhou Moutai, Semiconductor, Merchants Bank, Yangtze Power
      const shStocks = stocks.filter(s => s.code.endsWith('.SH'));
      const avgChange = shStocks.reduce((sum, s) => sum + s.changePercent, 0) / (shStocks.length || 1);
      weightChange = avgChange;
    } else if (idx.id === 'sz') {
      const szStocks = stocks.filter(s => s.code.endsWith('.SZ'));
      const avgChange = szStocks.reduce((sum, s) => sum + s.changePercent, 0) / (szStocks.length || 1);
      weightChange = avgChange;
    } else if (idx.id === 'cyb') {
      // Cyb is dominated by CATL, East Wealth, Mindray
      const cybHeavy = stocks.filter(s => s.id === '300750' || s.id === '300059' || s.id === '300760');
      const avgChange = cybHeavy.reduce((sum, s) => sum + s.changePercent, 0) / cybHeavy.length;
      weightChange = avgChange * 0.8 + (Math.random() - 0.5) * 0.2;
    } else {
      // 科创50 dominated by SMIC and AI Tech
      const kcHeavy = stocks.filter(s => s.id === '688981' || s.id === '601138');
      const avgChange = kcHeavy.reduce((sum, s) => sum + s.changePercent, 0) / (kcHeavy.length || 1);
      weightChange = avgChange * 0.9 + (Math.random() - 0.5) * 0.1;
    }

    const baselineVal = idx.value - idx.change;
    const newChangePercent = idx.changePercent + weightChange * 0.05; // smooth updates
    const newChange = Math.round(baselineVal * (newChangePercent / 100) * 100) / 100;
    const newValue = Math.round((baselineVal + newChange) * 100) / 100;
    const newSparkline = [...idx.sparkline.slice(1), newValue];

    return {
      ...idx,
      value: newValue,
      change: newChange,
      changePercent: Math.round(newChangePercent * 100) / 100,
      sparkline: newSparkline
    };
  });
}

export function generateSupportResistance(price: number) {
  const r1 = Math.round(price * 1.03 * 100) / 100;
  const r2 = Math.round(price * 1.07 * 100) / 100;
  const s1 = Math.round(price * 0.97 * 100) / 100;
  const s2 = Math.round(price * 0.93 * 100) / 100;
  return { r1, r2, s1, s2 };
}
