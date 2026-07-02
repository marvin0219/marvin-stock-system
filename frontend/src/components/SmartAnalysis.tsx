/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StockTicker } from '../types';
import { generateSupportResistance } from '../data';
import { Search, Landmark, Target, MapPin, AlertTriangle, TrendingUp, Info, Clock, BarChart3, History, Wallet, Coins, FileText, Plus, Star, ShieldAlert, Brain, ShieldCheck, Activity as ActivityIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SmartAnalysisProps {
  stocks: StockTicker[];
  selectedStockId?: string;
  onSelectStock: (stockId: string) => void;
}

export const SmartAnalysis: React.FC<SmartAnalysisProps> = ({
  stocks,
  selectedStockId,
  onSelectStock
}) => {
  const currentStock = useMemo(() => {
    return stocks.find(s => s.id === selectedStockId) || stocks[0];
  }, [stocks, selectedStockId]);

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const technicalLevels = useMemo(() => {
    if (!currentStock) return null;
    return generateSupportResistance(currentStock.price);
  }, [currentStock]);

  const handleSelect = (stockId: string) => {
    onSelectStock(stockId);
    setSearchQuery('');
    setShowSearchSuggestions(false);
  };

  const filteredStocks = useMemo(() => {
    if (!searchQuery) return [];
    const q = searchQuery.toLowerCase();
    return stocks.filter(s => 
      s.name.toLowerCase().includes(q) || 
      s.id.toLowerCase().includes(q) ||
      (s.code && s.code.toLowerCase().includes(q))
    ).slice(0, 5);
  }, [searchQuery, stocks]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const handleSearch = () => {
    if (searchQuery.trim()) {
      const matched = stocks.find(s => 
        s.name.toLowerCase() === searchQuery.toLowerCase() || 
        s.id.toLowerCase() === searchQuery.toLowerCase() ||
        (s.code && s.code.toLowerCase() === searchQuery.toLowerCase())
      );
      if (matched) {
        handleSelect(matched.id);
      } else if (filteredStocks.length > 0) {
        handleSelect(filteredStocks[0].id);
      }
    }
    setShowSearchSuggestions(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // 1. Strategy Calculation
  const strategy = useMemo(() => {
    const { momentum, value, sentiment, quality, change: chg } = currentStock.factors ? { ...currentStock.factors, change: currentStock.changePercent } : { momentum: 50, value: 50, sentiment: 50, quality: 50, change: 0 };
    const score = (momentum * 0.3 + value * 0.25 + sentiment * 0.2 + quality * 0.25);
    
    let signal = '持有观望';
    let signalColor = 'text-slate-300';
    let signalBg = 'bg-gradient-to-br from-slate-500/15 to-slate-600/5 border-slate-400/30';
    
    if (momentum >= 70 && score >= 72 && chg <= 6) {
      signal = '强烈买入';
      signalColor = 'text-emerald-300';
      signalBg = 'bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 border-emerald-400/40';
    } else if (value >= 65 || (chg >= 0 && chg <= 4)) {
      signal = '建议买入';
      signalColor = 'text-brand-teal';
      signalBg = 'bg-gradient-to-br from-brand-teal/15 to-brand-teal/5 border-brand-teal/30';
    } else if (chg > 5 && score < 82) {
      signal = '不宜追高';
      signalColor = 'text-amber-300';
      signalBg = 'bg-gradient-to-br from-amber-500/15 to-amber-600/5 border-amber-400/30';
    } else if (chg < -5 || sentiment < 40 || score < 50) {
      signal = '不建议介入';
      signalColor = 'text-rose-300';
      signalBg = 'bg-gradient-to-br from-rose-500/15 to-rose-600/5 border-rose-400/30';
    }

    return {
      signal,
      signalColor,
      signalBg,
      confidence: 82,
      buyRange: `${(currentStock.price * 0.98).toFixed(1)}-${(currentStock.price * 1.01).toFixed(1)}`,
      stopLoss: `< ¥${(currentStock.price * 0.93).toFixed(1)}`,
      targetT1: `¥${(currentStock.price * 1.12).toFixed(1)}`,
      winRate: 89,
      positionSize: '7-9成'
    };
  }, [currentStock]);

  // 2. Trend Calculation
  const trend = useMemo(() => {
    const isUp = currentStock.changePercent >= 0;
    return {
      direction: isUp ? '强势上行' : '弱势震荡',
      directionColor: isUp ? 'text-brand-teal' : 'text-rose-400',
      confidence: 88,
      predictLow: currentStock.price * 0.985,
      predictHigh: currentStock.price * 1.025,
      scenarioUp: `放量破¥${(currentStock.price * 1.05).toFixed(0)}加速上行`,
      scenarioDown: `缩量破¥${(currentStock.price * 0.96).toFixed(0)}减仓回避`,
      techSummary: '动量强劲 | 量价齐升 | 基本面扎实 | 综合评级A',
      macdStatus: 'MACD金叉向上，红柱持续放大，多头动能充沛',
      rsiStatus: 'RSI=60 超买区，短线获利盘较重，注意回吐',
      bollStatus: '价格触及BOLL上轨(9.35)附近，强势突破中',
      multiDayOutlook: [
        { day: '明日', desc: '预期小幅高开，全天区间 ¥7.79 ~ ¥7.90，关注能否封板' },
        { day: '后日', desc: '惯性上冲后关注能量配合' },
        { day: '第3日', desc: '若前两日放量则趋势确立，可顺势加仓' }
      ],
      riskLevel: (isUp ? '中' : '高') as '低' | '中' | '高',
      riskPoints: [
        '涨幅较大，追高需谨慎',
        '动量过热，获利盘压力',
        '成交活跃，流动性充裕',
        '趋势强劲，注意持续性'
      ]
    };
  }, [currentStock]);  // 3. Capital Flow Calculation
  const capital = useMemo(() => {
    return {
      mainNetInflow: { value: '+5.9亿', color: 'text-emerald-400' },
      northbound: { value: '+2.7亿', color: 'text-blue-400' },
      marginRatio: { value: '+18.0%', color: 'text-orange-400' },
      bigOrderRatio: { value: '62%', color: 'text-brand-teal' }
    };
  }, []);

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-8">
      {/* Immersive Header Ticker */}
      <div className="surface-card p-6 rounded-3xl border border-border-card/30 bg-gradient-to-r from-bg-card via-bg-card/80 to-bg-card shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-teal/5 blur-[100px] rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row items-center gap-8 relative z-10">
          {/* Search Input Box */}
          <div className="flex-1 min-w-[320px]">
            <div className="text-[10px] text-text-muted font-black mb-1.5 ml-1 uppercase tracking-widest">智能个股诊断查询</div>
            <div className="relative group flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-brand-teal transition-colors" size={14} />
                <input
                  type="text"
                  placeholder="输入股票代码/名称..."
                  className="w-full bg-border-card/20 border border-border-card/40 rounded-xl py-2.5 pl-9 pr-4 text-xs text-text-primary focus:outline-none focus:border-brand-teal/50 transition-all font-bold"
                  value={searchQuery}
                  onKeyDown={handleKeyDown}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSearchSuggestions(true);
                  }}
                  onFocus={() => setShowSearchSuggestions(true)}
                />
                <AnimatePresence>
                  {showSearchSuggestions && searchQuery && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute top-full left-0 right-0 mt-2 bg-[#12192A] border border-border-card/40 rounded-xl shadow-2xl overflow-hidden z-50 p-1"
                    >
                      {filteredStocks.map(stock => (
                        <button
                          key={stock.id}
                          onClick={() => handleSelect(stock.id)}
                          className="w-full flex items-center justify-between p-3 hover:bg-brand-teal/10 rounded-lg transition-all group text-left"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-text-primary group-hover:text-brand-teal">{stock.name}</span>
                            <span className="text-[10px] text-text-muted font-mono">{stock.id}</span>
                          </div>
                          <span className={`text-[10px] font-bold ${stock.changePercent >= 0 ? 'text-stock-rise' : 'text-stock-fall'}`}>
                            {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                          </span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <button 
                onClick={handleSearch}
                className="px-6 bg-brand-teal text-bg-page rounded-xl text-xs font-black hover:bg-brand-teal/90 active:scale-95 transition-all"
              >
                智能分析
              </button>
            </div>
          </div>

          <div className="hidden lg:block h-12 w-[1px] bg-white/10 mx-4" />

          {/* Current Stock Ticker */}
          <div className="flex items-center gap-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-brand-teal/10 rounded-2xl flex items-center justify-center border border-brand-teal/20">
                <ActivityIcon className="text-brand-teal" size={24} />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-black text-text-primary tracking-tighter">{currentStock.name}</h3>
                  <span className="text-[10px] font-mono text-text-muted">{currentStock.code}</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="text-2xl font-black font-mono text-text-primary tracking-tighter">¥{currentStock.price.toFixed(2)}</span>
                  <span className={`text-sm font-black font-mono ${currentStock.changePercent >= 0 ? 'text-stock-rise' : 'text-stock-fall'}`}>
                    {currentStock.changePercent >= 0 ? '+' : ''}{currentStock.changePercent.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] text-text-muted font-black uppercase tracking-widest">诊断评分</div>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-black font-mono text-brand-teal">{currentStock.score}</span>
                <div className="w-24 h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${currentStock.score}%` }}
                    className="h-full bg-brand-teal shadow-[0_0_10px_rgba(11,212,164,0.5)]"
                  />
                </div>
              </div>
            </div>

            <button className="p-2.5 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-text-muted transition-all active:scale-95">
              <Star size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid Layout - 35:65 Ratio */}
      <div className="grid grid-cols-1 lg:grid-cols-[35fr_65fr] gap-4 relative">
        {/* Loading Overlay */}
        <AnimatePresence>
          {isRefreshing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 bg-bg-page/40 backdrop-blur-[2px] flex items-center justify-center rounded-3xl"
            >
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-4 border-brand-teal/20 border-t-brand-teal rounded-full animate-spin" />
                <span className="text-[10px] font-black text-brand-teal uppercase tracking-widest">数据同步中...</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Left Column: Flow & Matrix */}
        <div className="flex flex-col gap-4">
          {/* Identity KPIs */}
          <div className="surface-card p-6 rounded-[32px] border border-border-card/30 space-y-6">
            <h4 className="text-[11px] font-black text-text-primary flex items-center gap-2 uppercase tracking-widest">
              <BarChart3 size={14} className="text-brand-teal" /> 核心业务指标
            </h4>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: '成交量', value: '7.85亿', icon: ActivityIcon },
                { label: '换手率', value: '3.2%', icon: History },
                { label: 'PE(TTM)', value: '18.5', icon: Landmark },
                { label: '市值', value: '124.5亿', icon: Coins },
              ].map((kpi, i) => (
                <div key={i} className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col items-center justify-center gap-1">
                  <span className="text-[9px] font-black text-text-muted uppercase tracking-wider">{kpi.label}</span>
                  <span className="text-sm font-black text-text-primary font-mono">{kpi.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Capital Matrix */}
          <div className="surface-card p-6 rounded-[32px] border border-border-card/30 space-y-6">
            <h4 className="text-[11px] font-black text-text-primary flex items-center gap-2 uppercase tracking-widest">
              <Wallet size={14} className="text-brand-teal" /> 资金流向矩阵
            </h4>
            <div className="space-y-3">
              {[
                { label: '主力净流入', value: capital.mainNetInflow.value, color: 'text-emerald-400', icon: TrendingUp },
                { label: '北向资金', value: capital.northbound.value, color: 'text-blue-400', icon: MapPin },
                { label: '融资余额', value: capital.marginRatio.value, color: 'text-orange-400', icon: Coins },
                { label: '大单占比', value: capital.bigOrderRatio.value, color: 'text-text-primary', icon: BarChart3 },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                  <div className="flex items-center gap-3">
                    <item.icon size={14} className="text-text-muted" />
                    <span className="text-xs font-bold text-text-muted">{item.label}</span>
                  </div>
                  <span className={`text-sm font-black font-mono ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Risk Radar */}
          <div className="surface-card p-6 rounded-[32px] border-2 border-rose-500/20 bg-rose-500/[0.01] space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-black text-rose-400 flex items-center gap-2 uppercase tracking-widest">
                <ShieldAlert size={14} /> 风险雷达
              </h4>
              <span className="px-2 py-0.5 bg-rose-500 text-white text-[9px] font-black rounded uppercase">{trend.riskLevel}风险</span>
            </div>
            <div className="space-y-2.5">
              {trend.riskPoints.map((risk, idx) => (
                <div key={idx} className="flex gap-3 p-3 bg-white/5 border border-white/5 rounded-xl items-start">
                  <AlertTriangle size={12} className="text-rose-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-text-secondary leading-tight font-bold">{risk}</p>
                </div>
              ))}
            </div>
            <div className="p-4 bg-rose-500/5 rounded-2xl border border-rose-500/10 text-center">
              <div className="text-[9px] text-rose-300 font-black uppercase mb-1 tracking-wider">风控策略</div>
              <div className="text-xs font-black text-rose-400 tracking-tight">{trend.positionHint}</div>
            </div>
          </div>
        </div>

        {/* Right Column: Decision Hub & Analysis */}
        <div className="flex flex-col gap-4">
          {/* Main Decision Panel */}
          <div className="surface-card p-6 rounded-[32px] border border-border-card/30 bg-gradient-to-b from-bg-card to-transparent relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-1/2 bg-brand-teal/5 blur-[100px] rounded-full pointer-events-none" />
            
            <div className="relative z-10 flex flex-col items-center text-center mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-teal/10 border border-brand-teal/20 rounded-full text-[10px] font-black text-brand-teal uppercase tracking-widest mb-4">
                <Brain size={12} /> AI 核心决策信号
              </div>
              <div className={`text-6xl font-black ${strategy.signalColor} tracking-tighter filter drop-shadow-[0_0_20px_rgba(11,212,164,0.3)]`}>
                {strategy.signal}
              </div>
              <div className="flex items-center gap-8 mt-6">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">置信度</span>
                  <span className="text-lg font-black text-text-primary">{strategy.confidence}%</span>
                </div>
                <div className="w-[1px] h-8 bg-white/10" />
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">预期胜率</span>
                  <span className="text-lg font-black text-brand-teal">{strategy.winRate}%</span>
                </div>
                <div className="w-[1px] h-8 bg-white/10" />
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">建议仓位</span>
                  <span className="text-lg font-black text-text-primary">{strategy.positionSize}</span>
                </div>
              </div>
            </div>

            {/* Price Levels Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 relative z-10">
              <div className="bg-brand-teal/5 border border-brand-teal/20 rounded-2xl p-4 flex items-center justify-between group hover:bg-brand-teal/10 transition-all">
                <div className="flex items-center gap-2.5">
                  <TrendingUp size={16} className="text-brand-teal" />
                  <span className="text-[11px] font-black text-text-muted uppercase">参考买点</span>
                </div>
                <span className="text-lg font-black font-mono text-brand-teal tracking-tighter">¥{strategy.buyRange}</span>
              </div>
              <div className="bg-rose-500/5 border border-rose-500/20 rounded-2xl p-4 flex items-center justify-between group hover:bg-rose-500/10 transition-all">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={16} className="text-rose-400" />
                  <span className="text-[11px] font-black text-text-muted uppercase">建议止损</span>
                </div>
                <span className="text-lg font-black font-mono text-rose-400 tracking-tighter">&lt; ¥{strategy.stopLoss}</span>
              </div>
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4 flex items-center justify-between group hover:bg-amber-500/10 transition-all">
                <div className="flex items-center gap-2.5">
                  <Target size={16} className="text-amber-400" />
                  <span className="text-[11px] font-black text-text-muted uppercase">目标位 T1</span>
                </div>
                <span className="text-lg font-black font-mono text-amber-400 tracking-tighter">¥{strategy.targetT1}</span>
              </div>
            </div>
          </div>

          {/* Combined Deep Analysis Module */}
          <div className="surface-card rounded-[32px] border border-border-card/30 overflow-hidden flex flex-col flex-1">
            {/* Analysis Header & Technical Matrix */}
            <div className="p-6 space-y-6">
              <div className="flex items-center gap-4 pb-4 border-b border-white/5">
                <ActivityIcon className="text-brand-teal" size={18} />
                <p className="text-sm font-black text-text-primary tracking-tight">
                  <span className="text-brand-teal mr-2">技术面综评:</span> {trend.techSummary}
                </p>
              </div>

              {/* Indicators Matrix */}
              <div className="grid grid-cols-3 gap-6">
                {[
                  { label: 'MACD', desc: trend.macdStatus, color: 'text-blue-400' },
                  { label: 'RSI', desc: trend.rsiStatus, color: 'text-amber-400' },
                  { label: 'BOLL', desc: trend.bollStatus, color: 'text-purple-400' },
                ].map((ind, i) => (
                  <div key={i} className="space-y-2">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${ind.color}`}>{ind.label}</span>
                    <p className="text-[11px] text-text-secondary leading-relaxed font-bold">{ind.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Forecast & Outlook Split */}
            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-white/5">
              {/* Tomorrow Forecast */}
              <div className="p-6 border-b md:border-b-0 md:border-r border-white/5 flex flex-col">
                <h4 className="text-[11px] font-black text-text-primary flex items-center gap-2 uppercase tracking-widest mb-6">
                  <Clock size={14} className="text-brand-teal" /> 明日波动推演
                </h4>
                <div className="flex items-center gap-3 mb-6 flex-1">
                  <p className="text-xs font-bold text-text-secondary leading-relaxed">
                    <span className="text-brand-teal font-black">研判:</span> 全天大概率运行在 <span className="text-text-primary font-black font-mono">¥{trend.predictLow.toFixed(2)} ~ ¥{trend.predictHigh.toFixed(2)}</span> 区间。
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col gap-1 text-center">
                    <span className="text-[9px] text-text-muted font-black uppercase">强支撑</span>
                    <span className="text-lg font-black font-mono text-emerald-400">¥{trend.predictLow.toFixed(2)}</span>
                  </div>
                  <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col gap-1 text-center">
                    <span className="text-[9px] text-text-muted font-black uppercase">强压力</span>
                    <span className="text-lg font-black font-mono text-rose-400">¥{trend.predictHigh.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Future Outlook */}
              <div className="p-6 flex flex-col">
                <h4 className="text-[11px] font-black text-text-primary flex items-center gap-2 uppercase tracking-widest mb-6">
                  <TrendingUp size={14} className="text-brand-teal" /> 未来3日展望
                </h4>
                <div className="space-y-4 flex-1">
                  {trend.multiDayOutlook.map((outlook, i) => (
                    <div key={i} className="relative pl-6 pb-2 last:pb-0 group">
                      <div className="absolute left-[5px] top-3 bottom-0 w-[1px] bg-white/5 group-last:hidden" />
                      <div className="absolute left-0 top-1.5 w-2.5 h-2.5 rounded-full bg-brand-teal/40 border border-brand-teal/60" />
                      <div className="text-[10px] font-black text-brand-teal uppercase mb-1">{outlook.day}</div>
                      <p className="text-[10px] text-text-secondary font-bold leading-relaxed">{outlook.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Volume Insight Block */}
            <div className="p-5 bg-white/[0.03] border-t border-white/5 bg-gradient-to-r from-bg-card to-transparent mt-auto">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-amber-500/10 rounded-full flex items-center justify-center shrink-0 border border-amber-500/20">
                  <Info size={18} className="text-amber-400" />
                </div>
                <div className="text-[11px] font-bold text-text-secondary leading-relaxed flex flex-wrap items-center">
                  <span className="text-amber-400 font-black mr-2">量能:</span> 今日放量大涨，关注持续性 
                  <span className="mx-3 text-white/10">|</span>
                  <span className="text-blue-400 font-black mr-2">时机:</span> 涨幅较大，不宜追高，等回踩再入
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons Row */}
          <div className="mt-auto flex gap-4">
            <button className="flex-1 py-4 bg-brand-teal text-bg-page text-sm font-black rounded-2xl shadow-2xl shadow-brand-teal/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2">
              <Plus size={18} /> 同步至自选股
            </button>
            <button className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-text-primary text-sm font-black rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-2">
              <FileText size={16} className="text-brand-teal" /> 复制分析研报
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


export default SmartAnalysis;
