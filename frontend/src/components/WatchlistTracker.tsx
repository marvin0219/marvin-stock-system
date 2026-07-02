/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { StockTicker, PortfolioStock, StockReview, TimelineEvent, ModelStats, ClosedPosition } from '../types';
import { 
  Bell, Trash2, Edit3, Bookmark, AlertCircle, Save, Sparkles, 
  AlertOctagon, Landmark, Search, TrendingUp, TrendingDown, 
  Wallet, PieChart, Activity, Clock, ChevronRight, CheckCircle2,
  AlertTriangle, History, Target, ShieldAlert, Trophy, Medal, Award, Zap, Info
} from 'lucide-react';
import { motion, AnimatePresence, useSpring, useTransform } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

// Counter component for summary numbers
const ScrollingValue: React.FC<{ value: number; prefix?: string; suffix?: string; isCurrency?: boolean; className?: string }> = ({ 
  value, prefix = '', suffix = '', isCurrency = false, className = ''
}) => {
  const spring = useSpring(0, { stiffness: 40, damping: 20 });
  const displayValue = useTransform(spring, (latest) => {
    const formatted = isCurrency 
      ? latest.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
      : latest.toFixed(1);
    return `${prefix}${formatted}${suffix}`;
  });

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  return <motion.span className={className}>{displayValue}</motion.span>;
};

interface WatchlistTrackerProps {
  stocks: StockTicker[];
  watchlistIds: string[];
  onRemoveWatchlist: (stockId: string) => void;
  onAnalyzeStock: (stock: StockTicker) => void;
}

// Initial Mock Portfolio Data
const MOCK_PORTFOLIO: PortfolioStock[] = [
  {
    id: '300750', name: '宁德时代', code: '300750.SZ', price: 185.50, change: 4.2, changePercent: 2.32,
    volume: 120000, turnover: '22.5亿', pe: 18.5, pb: 4.2, dividendYield: 1.2, marketCap: '8200亿',
    sector: '锂电池', sparkline: [180, 182, 185, 183, 185], factors: { value: 65, growth: 88, quality: 92, momentum: 75, sentiment: 80 },
    score: 85, costPrice: 165.20, amount: 1000, targetPrice: 210.00, stopLossPrice: 160.00, positionStatus: 'holding', addedDate: '2026-06-08',
    source: 'trend', modelScore: 82
  },
  {
    id: '600519', name: '贵州茅台', code: '600519.SH', price: 1545.00, change: -12.5, changePercent: -0.8,
    volume: 8000, turnover: '12.4亿', pe: 24.5, pb: 8.2, dividendYield: 2.5, marketCap: '1.9万亿',
    sector: '白酒', sparkline: [1560, 1555, 1550, 1545, 1545], factors: { value: 70, growth: 60, quality: 98, momentum: 45, sentiment: 55 },
    score: 72, costPrice: 1580.00, amount: 100, targetPrice: 1800.00, stopLossPrice: 1500.00, positionStatus: 'holding', addedDate: '2026-06-15',
    source: 'manual', modelScore: 75
  },
  {
    id: '601138', name: '工业富联', code: '601138.SH', price: 25.60, change: 0.8, changePercent: 3.2,
    volume: 450000, turnover: '11.5亿', pe: 12.5, pb: 2.1, dividendYield: 3.2, marketCap: '5200亿',
    sector: 'AI算力', sparkline: [22, 23, 24, 25, 25.6], factors: { value: 75, growth: 92, quality: 85, momentum: 88, sentiment: 90 },
    score: 92, costPrice: 22.00, amount: 5000, targetPrice: 32.00, stopLossPrice: 21.00, positionStatus: 'holding', addedDate: '2026-06-05',
    source: 'multi-factor', modelScore: 92
  }
];

const MOCK_MODEL_STATS: ModelStats = {
  totalPicks: 28,
  winRate: 71.4,
  avgProfit: 8.2,
  maxProfit: 32.5,
  maxLoss: -12.1,
  monthlyTrend: Array.from({ length: 30 }, (_, i) => ({
    date: `06-${i + 1}`,
    profit: Math.sin(i / 5) * 5 + (i * 0.8)
  }))
};

const MOCK_CLOSED_POSITIONS: ClosedPosition[] = [
  {
    id: 'h1', name: '中芯国际', code: '688981.SH', source: 'multi-factor',
    buyDate: '2026-06-05', buyPrice: 18.5, sellDate: '2026-06-20', sellPrice: 21.8,
    amount: 500, profitRate: 18.3, profitAmount: 1650, reason: 'profit'
  },
  {
    id: 'h2', name: '中国平安', code: '601318.SH', source: 'manual',
    buyDate: '2026-06-03', buyPrice: 52.0, sellDate: '2026-06-10', sellPrice: 49.3,
    amount: 300, profitRate: -5.2, profitAmount: -810, reason: 'loss'
  },
  {
    id: 'h3', name: '比亚迪', code: '002594.SZ', source: 'trend',
    buyDate: '2026-05-15', buyPrice: 210.5, sellDate: '2026-06-10', sellPrice: 278.9,
    amount: 200, profitRate: 32.5, profitAmount: 13680, reason: 'profit'
  }
];

const SourceTag: React.FC<{ source: string; onClick?: () => void; active?: boolean }> = ({ source, onClick, active }) => {
  const config: Record<string, { label: string; style: string }> = {
    'multi-factor': { label: '🤖 多因子', style: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' },
    'trend': { label: '📈 趋势突破', style: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
    'volume': { label: '💥 量能异动', style: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
    'ai': { label: '🤖 AI推荐', style: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    'manual': { label: '✍️ 手动', style: 'bg-gray-500/10 text-gray-400 border-gray-500/20' }
  };

  const { label, style } = config[source] || config['manual'];
  return (
    <button 
      onClick={(e) => { e.stopPropagation(); onClick?.(); }}
      className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border whitespace-nowrap transition-all ${style} ${
        active ? 'ring-2 ring-brand-teal ring-offset-2 ring-offset-bg-page scale-110' : 'hover:scale-105 active:scale-95'
      }`}
    >
      {label}
    </button>
  );
};

const MOCK_REVIEWS: Record<string, StockReview> = {
  '601138': {
    stockId: '601138',
    buyLogic: 'AI算力龙头，一季报业绩超预期，机构持续增仓，估值仍有修复空间。',
    currentJudgment: '均线多头排列，量价配合健康。短期KDJ处于高位，需注意潜在回调风险。',
    nextWeekFocus: '关注能否放量突破32.00前高，若突破则打开新上行空间。',
    riskTips: '大盘若出现系统性调整，可能回踩24.50支撑位。',
    lastReviewDate: '2026-06-28',
    timeline: [
      { id: 't1', date: '2026-06-28', type: 'manual', title: '手动复盘', content: '更新了当前判断：KDJ指标进入超买区，建议持股观望，不宜追高。' },
      { id: 't2', date: '2026-06-25', type: 'ai', title: 'AI深度复盘', content: '系统自动识别该股处于主升浪阶段，多头能量充沛，建议继续持有。' },
      { id: 't3', date: '2026-06-05', type: 'buy', title: '首次建仓', content: '买入5000股，成本价¥22.00，总金额¥11.0万。' }
    ]
  }
};

export const WatchlistTracker: React.FC<WatchlistTrackerProps> = ({
  stocks,
  watchlistIds,
  onRemoveWatchlist,
  onAnalyzeStock,
}) => {
  const [portfolio, setPortfolio] = useState<PortfolioStock[]>(MOCK_PORTFOLIO);
  const [reviews, setReviews] = useState<Record<string, StockReview>>(MOCK_REVIEWS);
  const [filterStatus, setFilterStatus] = useState<'all' | 'holding' | 'profit' | 'loss' | 'history'>('all');
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'review' | 'history'>('review');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [selectedStockId, setSelectedStockId] = useState<string | null>(MOCK_PORTFOLIO[2].id);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);

  // Simulated dynamic stats based on source
  const currentModelStats = useMemo(() => {
    if (!selectedSource) return MOCK_MODEL_STATS;
    // Mocking different stats for different sources
    if (selectedSource === 'multi-factor') return { ...MOCK_MODEL_STATS, winRate: 83.3, totalPicks: 12, avgProfit: 12.5 };
    if (selectedSource === 'trend') return { ...MOCK_MODEL_STATS, winRate: 75.0, totalPicks: 8, avgProfit: 9.1 };
    return { ...MOCK_MODEL_STATS, winRate: 40.0, totalPicks: 5, avgProfit: -2.4 };
  }, [selectedSource]);

  // Win rate color logic
  const getWinRateColor = (rate: number) => {
    if (rate >= 70) return 'text-rose-500'; // Using rose-500 for "Hot/High" in this theme's context, or standard emerald
    if (rate >= 50) return 'text-amber-500';
    return 'text-emerald-500'; // Standard Green for growth/success
  };

  // The prompt requested: >=70 Green, 50-70 Yellow, <50 Red. 
  // Note: In our current theme, rose-500 is often used for "Up" and emerald-500 for "Down" (Chinese market style). 
  // I will follow the prompt's literal color names: Green (#22C55E), Yellow (#F59E0B), Red (#EF4444).
  const winRateColor = currentModelStats.winRate >= 70 ? 'text-[#22C55E]' : 
                       currentModelStats.winRate >= 50 ? 'text-[#F59E0B]' : 'text-[#EF4444]';
  const winRateLabel = currentModelStats.winRate >= 70 ? '优秀' : 
                        currentModelStats.winRate >= 50 ? '良好' : '需优化';
  const winRateBg = currentModelStats.winRate >= 70 ? 'bg-[#22C55E]/10 text-[#22C55E]' : 
                     currentModelStats.winRate >= 50 ? 'bg-[#F59E0B]/10 text-[#F59E0B]' : 'bg-[#EF4444]/10 text-[#EF4444]';

  const handleSearch = () => {
    setIsSearching(true);
    setTimeout(() => setIsSearching(false), 600);
  };

  // Summary Calculations
  const summary = useMemo(() => {
    const totalAssets = portfolio.reduce((acc, s) => acc + s.price * s.amount, 0);
    const totalCost = portfolio.reduce((acc, s) => acc + s.costPrice * s.amount, 0);
    const dailyPnL = portfolio.reduce((acc, s) => acc + s.change * s.amount, 0);
    const totalProfitRate = totalCost > 0 ? ((totalAssets - totalCost) / totalCost) * 100 : 0;
    const warningCount = portfolio.filter(s => s.price <= s.stopLossPrice * 1.03).length;
    
    return { totalAssets, dailyPnL, totalProfitRate, count: portfolio.length, warningCount };
  }, [portfolio]);

  const filteredPortfolio = useMemo(() => {
    return portfolio.filter(s => {
      const matchesSearch = s.name.includes(searchQuery) || s.code.includes(searchQuery);
      const matchesFilter = filterStatus === 'all' || s.positionStatus === filterStatus;
      const matchesSource = !selectedSource || s.source === selectedSource;
      return matchesSearch && matchesFilter && matchesSource;
    });
  }, [portfolio, searchQuery, filterStatus, selectedSource]);

  const filteredHistory = useMemo(() => {
    return MOCK_CLOSED_POSITIONS.filter(p => !selectedSource || p.source === selectedSource);
  }, [selectedSource]);

  const selectedStock = useMemo(() => {
    return portfolio.find(s => s.id === selectedStockId);
  }, [portfolio, selectedStockId]);

  const selectedReview = useMemo(() => {
    return selectedStockId ? reviews[selectedStockId] : null;
  }, [reviews, selectedStockId]);

  const handleAiReview = async (stockId: string) => {
    setIsAiAnalyzing(true);
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const newEvent: TimelineEvent = {
      id: Date.now().toString(),
      date: new Date().toISOString().split('T')[0],
      type: 'ai',
      title: '🤖 AI深度复盘',
      content: 'AI多维度量化分析完成。当前技术指标呈现金叉，资金面大幅流入，建议维持关注。'
    };

    setReviews(prev => {
      const existing = prev[stockId] || {
        stockId, buyLogic: '', currentJudgment: '', nextWeekFocus: '', riskTips: '', lastReviewDate: '', timeline: []
      };
      return {
        ...prev,
        [stockId]: {
          ...existing,
          lastReviewDate: new Date().toISOString().split('T')[0],
          timeline: [newEvent, ...existing.timeline]
        }
      };
    });
    setIsAiAnalyzing(false);
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Portfolio Summary Card */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card p-6 rounded-2xl border border-white/5 bg-gradient-to-br from-bg-page to-brand-teal/5 shadow-2xl relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-96 h-full bg-brand-teal/5 blur-3xl rounded-full -mr-20 -mt-10" />
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-text-muted text-[10px] font-black uppercase tracking-widest">
              <Wallet size={14} className="text-brand-teal" />
              总资产净值
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black font-mono text-text-primary">¥</span>
              <ScrollingValue value={summary.totalAssets} isCurrency className="text-4xl font-black font-mono text-text-primary tracking-tighter" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-text-muted text-[10px] font-black uppercase tracking-widest">
              <Activity size={14} className="text-brand-teal" />
              今日盈亏
            </div>
            <div className={`flex items-baseline gap-1 font-mono font-black ${summary.dailyPnL >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
              <span className="text-2xl">{summary.dailyPnL >= 0 ? '+' : ''}</span>
              <ScrollingValue value={summary.dailyPnL} isCurrency className="text-3xl tracking-tighter" />
              {summary.dailyPnL >= 0 ? <TrendingUp size={16} className="ml-1" /> : <TrendingDown size={16} className="ml-1" />}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-text-muted text-[10px] font-black uppercase tracking-widest">
              <PieChart size={14} className="text-brand-teal" />
              总收益率
            </div>
            <div className={`flex items-baseline gap-1 font-mono font-black ${summary.totalProfitRate >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
              <ScrollingValue value={summary.totalProfitRate} suffix="%" className="text-3xl tracking-tighter" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-text-muted text-[10px] font-black uppercase tracking-widest">
              <History size={14} className="text-brand-teal" />
              持仓状态
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black font-mono text-text-primary">{summary.count}只</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${summary.warningCount > 0 ? 'bg-amber-500/20 text-amber-500 animate-pulse' : 'bg-emerald-500/10 text-emerald-500'}`}>
                {summary.warningCount}只预警中
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* 1.5. Model Performance Banner */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-10 gap-4 bg-gradient-to-br from-white/[0.03] to-white/[0.01] rounded-2xl border border-white/5 p-4 overflow-hidden relative"
      >
        <div className="md:col-span-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Trophy size={16} className="text-amber-400" />
              <h4 className="text-[11px] font-black text-text-primary uppercase tracking-widest">
                {selectedSource ? `${selectedSource === 'multi-factor' ? '多因子模型' : selectedSource === 'trend' ? '趋势突破' : '模型'} 实战战绩` : '选股模型实战战绩 (历史累计)'}
              </h4>
              {selectedSource && <span className="text-[9px] px-1.5 py-0.5 bg-brand-teal/10 text-brand-teal rounded font-bold">筛选中</span>}
            </div>
            {selectedSource && (
              <button 
                onClick={() => setSelectedSource(null)}
                className="text-[10px] font-black text-text-muted hover:text-rose-500 transition-colors flex items-center gap-1"
              >
                <Trash2 size={12} />
                清除来源筛选
              </button>
            )}
          </div>
          <div className="grid grid-cols-5 gap-2">
            <div className="space-y-1">
              <div className="text-[9px] text-text-muted font-black uppercase">总选股数</div>
              <div className="text-lg font-black font-mono text-text-primary">{currentModelStats.totalPicks}只</div>
            </div>
            <div className="space-y-1">
              <div className="text-[9px] text-text-muted font-black uppercase">历史胜率</div>
              <div className="flex items-baseline gap-1">
                <div className={`text-lg font-black font-mono ${winRateColor}`}>{currentModelStats.winRate}%</div>
                <span className={`text-[8px] px-1 rounded font-black ${winRateBg}`}>{winRateLabel}</span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[9px] text-text-muted font-black uppercase">平均收益</div>
              <div className="text-lg font-black font-mono text-rose-500">+{currentModelStats.avgProfit}%</div>
            </div>
            <div className="space-y-1">
              <div className="text-[9px] text-text-muted font-black uppercase">最大盈利</div>
              <div className="text-lg font-black font-mono text-rose-500">+{currentModelStats.maxProfit}%</div>
            </div>
            <div className="space-y-1">
              <div className="text-[9px] text-text-muted font-black uppercase">最大亏损</div>
              <div className="text-lg font-black font-mono text-emerald-500">{currentModelStats.maxLoss}%</div>
            </div>
          </div>
        </div>
        
        <div className="md:col-span-4 h-24 relative">
          <div className="absolute top-0 left-0 text-[10px] text-text-muted font-black uppercase">近30日收益走势</div>
          <div className="absolute top-0 right-0 text-[10px] font-mono text-rose-500 font-black">+24.6%</div>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={MOCK_MODEL_STATS.monthlyTrend}>
              <defs>
                <linearGradient id="profitGradient" x1="0" y2="1">
                  <stop offset="5%" stopColor="#4DE2D6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#4DE2D6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <Area 
                type="monotone" 
                dataKey="profit" 
                stroke="#4DE2D6" 
                fillOpacity={1} 
                fill="url(#profitGradient)" 
                strokeWidth={2}
                animationDuration={1500}
              />
              <Tooltip 
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-bg-page/90 border border-white/10 p-2 rounded-lg shadow-xl backdrop-blur-md">
                        <p className="text-[9px] font-mono text-text-muted">{payload[0].payload.date}</p>
                        <p className="text-xs font-mono text-rose-500 font-black">+{payload[0].value?.toString()}%</p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* 2. Filter & Search Bar */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white/5 p-2 rounded-2xl border border-white/5">
        <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 w-full md:w-auto">
          {['all', 'holding', 'profit', 'loss', 'history'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status as any)}
              className={`relative px-4 py-2 text-xs font-black rounded-lg transition-all flex-1 md:flex-none ${
                filterStatus === status ? 'text-bg-page' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              <span className="relative z-10">
                {status === 'all' ? '全部' : 
                 status === 'holding' ? '持仓中' : 
                 status === 'profit' ? '已止盈' : 
                 status === 'loss' ? '已止损' : '全部历史'}
                <span className="ml-1 opacity-60 text-[9px]">
                  ({status === 'history' ? MOCK_CLOSED_POSITIONS.length : portfolio.filter(s => status === 'all' || s.positionStatus === status).length})
                </span>
              </span>
              {filterStatus === status && (
                <motion.div 
                  layoutId="filter-pill"
                  className="absolute inset-0 bg-brand-teal rounded-lg shadow-lg shadow-brand-teal/20"
                />
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={14} />
            <input 
              type="text" 
              placeholder="搜索股票名称/代码..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="w-full bg-white/5 border border-white/10 rounded-l-xl py-2 pl-10 pr-4 text-xs text-text-primary focus:outline-none focus:border-brand-teal transition-all"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={isSearching}
            className="bg-brand-teal text-bg-page px-4 py-2 rounded-r-xl text-xs font-black hover:bg-brand-teal/90 transition-all active:scale-95 disabled:opacity-50 min-w-[70px]"
          >
            {isSearching ? '查询中' : '查询'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* 3. Enhanced Table List */}
        <div className="surface-card p-5 rounded-2xl lg:col-span-2 border border-white/5 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-sm font-black font-display text-text-primary uppercase tracking-[0.1em] flex items-center gap-2">
              <Bookmark size={18} className="text-brand-teal" />
              精选持仓管理中心
            </h3>
            <button className="text-[11px] font-black text-brand-teal hover:bg-brand-teal/10 px-3 py-1.5 rounded-lg border border-brand-teal/20 transition-all">
              + 添加持仓
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="pb-4 text-[10px] font-black text-text-muted uppercase tracking-widest">股票/来源</th>
                  <th className="pb-4 text-right text-[10px] font-black text-text-muted uppercase tracking-widest">现价/成本</th>
                  <th className="pb-4 text-right text-[10px] font-black text-text-muted uppercase tracking-widest">持仓盈亏</th>
                  <th className="pb-4 text-center text-[10px] font-black text-text-muted uppercase tracking-widest">预警进度 (TP/SL)</th>
                  <th className="pb-4 text-right text-[10px] font-black text-text-muted uppercase tracking-widest">操作</th>
                </tr>
              </thead>
              <tbody>
                {filterStatus === 'history' ? (
                  MOCK_CLOSED_POSITIONS.map((record) => (
                    <tr key={record.id} className="border-b border-white/5 hover:bg-white/[0.01] transition-all">
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs bg-white/5 text-text-muted">
                            {record.name[0]}
                          </div>
                          <div>
                            <span className="text-xs font-black text-text-primary block">{record.name}</span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[9px] font-mono text-text-muted/60">{record.code}</span>
                              <SourceTag 
                                source={record.source} 
                                onClick={() => setSelectedSource(record.source)}
                                active={selectedSource === record.source}
                              />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 text-right">
                        <div className="font-mono">
                          <div className="text-xs font-black text-text-primary">¥{record.sellPrice.toFixed(2)}</div>
                          <div className="text-[10px] text-text-muted">买入: ¥{record.buyPrice.toFixed(2)}</div>
                        </div>
                      </td>
                      <td className="py-4 text-right">
                        <div className={`font-mono font-black ${record.profitRate >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                          <div className="text-xs">{record.profitRate >= 0 ? '+' : ''}¥{record.profitAmount.toLocaleString()}</div>
                          <div className="text-[10px]">{record.profitRate >= 0 ? '+' : ''}{record.profitRate.toFixed(2)}%</div>
                        </div>
                      </td>
                      <td className="py-4 text-center">
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          record.reason === 'profit' ? 'bg-rose-500/10 text-rose-500' : 
                          record.reason === 'loss' ? 'bg-emerald-500/10 text-emerald-500' : 
                          'bg-white/10 text-text-muted'
                        }`}>
                          {record.reason === 'profit' ? '止盈出局' : record.reason === 'loss' ? '止损离场' : '手动清仓'}
                        </span>
                      </td>
                      <td className="py-4 text-right">
                        <span className="text-[9px] font-mono text-text-muted uppercase">周期: 15天</span>
                      </td>
                    </tr>
                  ))
                ) : filteredPortfolio.map((stock) => {
                  const profit = (stock.price - stock.costPrice) * stock.amount;
                  const profitPercent = ((stock.price - stock.costPrice) / stock.costPrice) * 100;
                  const isProfit = profit >= 0;
                  
                  // Progress calculations
                  const tpProgress = Math.min(100, Math.max(0, ((stock.price - stock.costPrice) / (stock.targetPrice - stock.costPrice)) * 100));
                  const slDistance = ((stock.price - stock.stopLossPrice) / stock.price) * 100;
                  const isDanger = stock.price <= stock.stopLossPrice * 1.02;

                  return (
                    <motion.tr
                      key={stock.id}
                      layout
                      onClick={() => {
                        setSelectedStockId(stock.id);
                        setRightTab('review');
                      }}
                      className={`group border-b border-white/5 transition-all cursor-pointer ${
                        selectedStockId === stock.id ? 'bg-brand-teal/[0.03]' : 'hover:bg-white/[0.02]'
                      } ${isDanger ? 'bg-rose-500/[0.02]' : ''}`}
                    >
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs ${
                            selectedStockId === stock.id ? 'bg-brand-teal text-bg-page' : 'bg-white/5 text-text-muted'
                          }`}>
                            {stock.name[0]}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-text-primary block group-hover:text-brand-teal transition-colors">{stock.name}</span>
                              <span className={`text-[9px] font-black ${stock.modelScore >= 90 ? 'text-amber-500' : 'text-text-muted'}`}>
                                {stock.modelScore}分
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[9px] font-mono text-text-muted/60">{stock.code}</span>
                              <SourceTag 
                                source={stock.source} 
                                onClick={() => setSelectedSource(stock.source)}
                                active={selectedSource === stock.source}
                              />
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 text-right">
                        <div className="font-mono">
                          <div className={`text-xs font-black ${stock.change >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>¥{stock.price.toFixed(2)}</div>
                          <div className="text-[10px] text-text-muted">成本: ¥{stock.costPrice.toFixed(2)}</div>
                        </div>
                      </td>

                      <td className="py-4 text-right">
                        <div className={`font-mono font-black ${isProfit ? 'text-rose-500' : 'text-emerald-500'}`}>
                          <div className="text-xs">{isProfit ? '+' : ''}¥{Math.abs(profit).toLocaleString()}</div>
                          <div className="text-[10px]">{isProfit ? '+' : ''}{profitPercent.toFixed(2)}%</div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="space-y-2 max-w-[140px] mx-auto">
                          {/* TP Bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[8px] font-black uppercase text-text-muted">
                              <span>止盈进度</span>
                              <span className="text-amber-500">{tpProgress.toFixed(0)}%</span>
                            </div>
                            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${tpProgress}%` }}
                                className="h-full bg-gradient-to-r from-amber-500/40 to-amber-500 rounded-full"
                              />
                            </div>
                          </div>
                          {/* SL Bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[8px] font-black uppercase text-text-muted">
                              <span>止损距离</span>
                              <span className={isDanger ? 'text-rose-500 animate-pulse' : 'text-emerald-500'}>{slDistance.toFixed(1)}%</span>
                            </div>
                            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.max(10, 100 - slDistance)}%` }}
                                className={`h-full rounded-full ${isDanger ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`}
                              />
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                          <button 
                            className="p-1.5 hover:bg-white/10 rounded-lg text-text-muted hover:text-brand-teal transition-all"
                            title="修改预警"
                          >
                            <Bell size={14} />
                          </button>
                          <button 
                            className="p-1.5 hover:bg-white/10 rounded-lg text-text-muted hover:text-rose-500 transition-all"
                            title="移出自选"
                            onClick={(e) => { e.stopPropagation(); onRemoveWatchlist(stock.id); }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Structured Review Card & History Tab */}
        <div className="lg:col-span-1 space-y-6">
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setRightTab('review')}
              className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${
                rightTab === 'review' ? 'bg-white/10 text-text-primary shadow-lg' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              复盘详情
            </button>
            <button
              onClick={() => setRightTab('history')}
              className={`flex-1 py-2 text-xs font-black rounded-lg transition-all ${
                rightTab === 'history' ? 'bg-white/10 text-text-primary shadow-lg' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              历史战绩
            </button>
          </div>

          <AnimatePresence mode="wait">
            {rightTab === 'review' ? (
              selectedStock ? (
                <motion.div
                  key={`review-${selectedStock.id}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="surface-card p-6 rounded-2xl border border-white/5 h-[620px] flex flex-col bg-gradient-to-b from-white/[0.02] to-transparent"
                >
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h3 className="text-lg font-black font-display text-text-primary flex items-center gap-2">
                        <History size={18} className="text-brand-teal" />
                        复盘: {selectedStock.name}
                      </h3>
                      <p className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1">
                        最后更新: {selectedReview?.lastReviewDate || '从未复盘'}
                      </p>
                    </div>
                    <button 
                      onClick={() => handleAiReview(selectedStock.id)}
                      disabled={isAiAnalyzing}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-2 transition-all shadow-lg ${
                        isAiAnalyzing 
                          ? 'bg-white/10 text-text-muted' 
                          : 'bg-gradient-to-r from-brand-teal to-cyan-600 text-bg-page hover:scale-105 active:scale-95 shadow-brand-teal/20'
                      }`}
                    >
                      <Sparkles size={14} className={isAiAnalyzing ? 'animate-spin' : ''} />
                      {isAiAnalyzing ? 'AI复盘' : '🤖 AI深度复盘'}
                    </button>
                  </div>

                  {/* Key Metrics Mini Grid */}
                  <div className="grid grid-cols-3 gap-2 mb-6">
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                      <div className="text-[9px] text-text-muted font-black uppercase mb-1">当前状态</div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                        <span className="text-xs font-black text-text-primary">持仓中</span>
                      </div>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                      <div className="text-[9px] text-text-muted font-black uppercase mb-1">持仓收益</div>
                      <span className={`text-xs font-black ${selectedStock.price >= selectedStock.costPrice ? 'text-rose-500' : 'text-emerald-500'}`}>
                        {selectedStock.price >= selectedStock.costPrice ? '+' : ''}
                        {((selectedStock.price - selectedStock.costPrice) / selectedStock.costPrice * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                      <div className="text-[9px] text-text-muted font-black uppercase mb-1">持仓周期</div>
                      <span className="text-xs font-black text-text-primary">23天</span>
                    </div>
                  </div>

                  {/* Structured Content Area */}
                  <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar">
                    {/* Review Template Fields */}
                    <div className="space-y-4">
                      <div className="group">
                        <div className="flex items-center gap-2 mb-2">
                          <Target size={14} className="text-brand-teal" />
                          <span className="text-[11px] font-black text-text-primary uppercase">💡 买入逻辑</span>
                        </div>
                        <div className="p-3 bg-white/5 rounded-xl border border-white/5 hover:border-brand-teal/20 transition-all text-xs text-text-secondary leading-relaxed font-bold">
                          {selectedReview?.buyLogic || '暂无数据，点击编辑添加...'}
                        </div>
                      </div>
                      
                      <div className="group">
                        <div className="flex items-center gap-2 mb-2">
                          <Activity size={14} className="text-amber-500" />
                          <span className="text-[11px] font-black text-text-primary uppercase">📊 当前判断</span>
                        </div>
                        <div className="p-3 bg-white/5 rounded-xl border border-white/5 hover:border-brand-teal/20 transition-all text-xs text-text-secondary leading-relaxed font-bold">
                          {selectedReview?.currentJudgment || '暂无数据...'}
                        </div>
                      </div>

                      <div className="group">
                        <div className="flex items-center gap-2 mb-2">
                          <ShieldAlert size={14} className="text-rose-500" />
                          <span className="text-[11px] font-black text-text-primary uppercase">⚠️ 风险提示</span>
                        </div>
                        <div className="p-3 bg-rose-500/5 rounded-xl border border-rose-500/10 hover:border-rose-500/30 transition-all text-xs text-rose-500/80 leading-relaxed font-bold">
                          {selectedReview?.riskTips || '暂无数据...'}
                        </div>
                      </div>
                    </div>

                    {/* Timeline */}
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <History size={14} className="text-brand-teal" />
                        <span className="text-[11px] font-black text-text-primary uppercase tracking-widest">操作记录时间线</span>
                      </div>
                      <div className="space-y-4 relative before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[1px] before:bg-white/10">
                        {(selectedReview?.timeline || []).map((event) => (
                          <div key={event.id} className="relative pl-7 group/event">
                            <div className={`absolute left-0 top-1.5 w-4 h-4 rounded-full border-2 border-bg-page z-10 transition-colors ${
                              event.type === 'ai' ? 'bg-brand-teal shadow-[0_0_8px_rgba(77,226,214,0.4)]' :
                              event.type === 'manual' ? 'bg-amber-400' :
                              'bg-white/20'
                            }`} />
                            <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 hover:bg-white/5 transition-all">
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-[10px] font-black text-text-primary">{event.title}</span>
                                <span className="text-[9px] font-mono text-text-muted">{event.date}</span>
                              </div>
                              <p className="text-[10px] text-text-muted leading-relaxed font-bold">{event.content}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="surface-card p-12 rounded-2xl border border-white/5 border-dashed flex flex-col items-center justify-center h-[620px] text-center">
                  <Bookmark size={48} className="text-white/5 mb-4" />
                  <p className="text-sm font-black text-text-muted">请从左侧列表选择一只股票查看复盘详情</p>
                </div>
              )
            ) : (
              <motion.div
                key="history-tab"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="surface-card p-6 rounded-2xl border border-white/5 h-[620px] flex flex-col bg-gradient-to-b from-white/[0.02] to-transparent"
              >
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-sm font-black font-display text-text-primary uppercase tracking-[0.1em] flex items-center gap-2">
                    <Medal size={18} className="text-amber-400" />
                    历史平仓战绩
                  </h3>
                  <div className="text-[10px] font-mono text-text-muted font-bold">总计: 28笔</div>
                </div>

                {/* Model Comparison Cards */}
                <div className="grid grid-cols-2 gap-2 mb-6">
                  {[
                    { label: '多因子', source: 'multi-factor', winRate: 83.3, icon: Zap, color: 'text-cyan-400' },
                    { label: '趋势突破', source: 'trend', winRate: 75.0, icon: TrendingUp, color: 'text-blue-400' },
                    { label: '量能异动', source: 'volume', winRate: 66.7, icon: Activity, color: 'text-purple-400' },
                    { label: '手动添加', source: 'manual', winRate: 40.0, icon: Edit3, color: 'text-gray-400' }
                  ].map(m => {
                    const colorClass = m.winRate >= 70 ? 'border-emerald-500' : m.winRate >= 50 ? 'border-amber-500' : 'border-rose-500';
                    const textColor = m.winRate >= 70 ? 'text-[#22C55E]' : m.winRate >= 50 ? 'text-[#F59E0B]' : 'text-[#EF4444]';
                    return (
                      <button
                        key={m.source}
                        onClick={() => setSelectedSource(m.source)}
                        className={`p-3 bg-white/5 rounded-xl border-l-4 transition-all text-left hover:bg-white/10 ${colorClass} ${selectedSource === m.source ? 'ring-1 ring-brand-teal' : ''}`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <m.icon size={12} className={m.color} />
                          <span className={`text-[10px] font-black font-mono ${textColor}`}>{m.winRate}%</span>
                        </div>
                        <div className="text-[10px] font-black text-text-primary">{m.label}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                  {filteredHistory.map((record) => (
                    <div 
                      key={record.id}
                      className={`relative p-4 rounded-xl border border-white/5 overflow-hidden transition-all hover:bg-white/5 ${
                        record.profitRate >= 0 ? 'bg-rose-500/[0.02]' : 'bg-emerald-500/[0.02]'
                      }`}
                    >
                      <div className={`absolute left-0 top-0 bottom-0 w-1 ${record.profitRate >= 0 ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-text-primary">{record.name}</span>
                            <SourceTag 
                              source={record.source} 
                              onClick={() => setSelectedSource(record.source)}
                              active={selectedSource === record.source}
                            />
                          </div>
                          <span className="text-[9px] font-mono text-text-muted/60">{record.code}</span>
                        </div>
                        <div className={`text-sm font-black font-mono ${record.profitRate >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                          {record.profitRate >= 0 ? '+' : ''}{record.profitRate}%
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <div className="text-[9px] text-text-muted font-black uppercase">买入详情</div>
                          <div className="text-[10px] text-text-secondary font-bold">{record.buyDate} @ ¥{record.buyPrice}</div>
                        </div>
                        <div className="space-y-1 text-right">
                          <div className="text-[9px] text-text-muted font-black uppercase">卖出详情</div>
                          <div className="text-[10px] text-text-secondary font-bold">{record.sellDate} @ ¥{record.sellPrice}</div>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-white/5 flex justify-between items-center">
                        <span className="text-[9px] text-text-muted font-black uppercase">
                          平仓原因: <span className="text-text-primary">{record.reason === 'profit' ? '止盈目标达成' : record.reason === 'loss' ? '触发止损' : '手动调仓'}</span>
                        </span>
                        <div className={`text-[10px] font-black font-mono ${record.profitAmount >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                          {record.profitAmount >= 0 ? '+' : ''}¥{record.profitAmount}
                        </div>
                      </div>
                    </div>
                  ))}
                  {filteredHistory.length === 0 && (
                    <div className="text-center py-20 text-text-muted text-[11px] font-black italic">
                      <Info size={24} className="mx-auto mb-2 opacity-20" />
                      当前筛选条件下暂无历史记录
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center gap-3 text-[10px] text-text-muted italic">
                  <Award size={14} className="text-amber-400 shrink-0" />
                  <span>胜不骄，败不馁。每一笔闭环交易都是成长的养料。</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
