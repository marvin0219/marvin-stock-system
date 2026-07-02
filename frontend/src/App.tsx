/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, useTransition } from 'react';
import {
  INITIAL_INDICES,
  INITIAL_SECTORS,
  INITIAL_NEWS,
  INITIAL_STOCKS,
  INITIAL_LIMITS,
  tickStockData,
  tickIndices
} from './data';
import { MarketIndex, StockTicker, SectorItem, NewsItem, MarketLimits } from './types';
import { KpiCard } from './components/KpiCard';
import { MarketTemperature } from './components/MarketTemperature';
import { SectorHeatmap } from './components/SectorHeatmap';
import { StockSelector } from './components/StockSelector';
import { SmartAnalysis } from './components/SmartAnalysis';
import { MarketMonitor } from './components/MarketMonitor';
import { WatchlistTracker } from './components/WatchlistTracker';
import { UnifiedAnalysisCard } from './components/UnifiedAnalysisCard';
import {
  Compass,
  SlidersHorizontal,
  Brain,
  Activity,
  Bookmark,
  Clock,
  Sparkles,
  TrendingUp,
  RefreshCw,
  Thermometer,
  BarChart3,
  ArrowUpDown,
  ShieldAlert,
  AreaChart
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type TabID = 'overview' | 'screener' | 'diagnostics' | 'monitor' | 'watchlist';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabID>('overview');
  const [, startTransition] = useTransition();

  // Core market states
  const [stocks, setStocks] = useState<StockTicker[]>(INITIAL_STOCKS);
  const [indices, setIndices] = useState<MarketIndex[]>(INITIAL_INDICES);
  const [sectors, setSectors] = useState<SectorItem[]>(INITIAL_SECTORS);
  const [news] = useState<NewsItem[]>(INITIAL_NEWS);
  const [limits, setLimits] = useState<MarketLimits>(INITIAL_LIMITS);

  // User Watchlist & Active diagnostics state
  const [watchlistIds, setWatchlistIds] = useState<string[]>(['300750', '600519', '601138']);
  const [selectedStockId, setSelectedStockId] = useState<string>('300750');

  // Real-time market tick timer (simulating actual stock fluctuations)
  useEffect(() => {
    const timer = setInterval(() => {
      // Tick stock price
      setStocks(prevStocks => {
        const nextStocks = tickStockData(prevStocks);
        
        // Dynamically compute limits based on ticked stock performance
        const riseCount = nextStocks.filter(s => s.changePercent > 0).length * 350 + 1500;
        const fallCount = nextStocks.filter(s => s.changePercent < 0).length * 350 + 1000;
        const neutralCount = 420 + Math.floor((Math.random() - 0.5) * 50);
        const upLimit = nextStocks.filter(s => s.changePercent >= 8.5).length * 8 + 35;
        const downLimit = nextStocks.filter(s => s.changePercent <= -8.5).length * 2 + 5;

        setLimits({
          riseCount,
          fallCount,
          neutralCount,
          upLimit,
          downLimit
        });

        // Trigger updates to sector changes
        setSectors(prevSectors => {
          return prevSectors.map(sec => {
            // Sector change is tied to average of stock changes in that sector
            const matchedStocks = nextStocks.filter(s => s.sector === sec.name || sec.name.includes(s.sector));
            if (matchedStocks.length === 0) return sec;
            const avgChange = matchedStocks.reduce((sum, s) => sum + s.changePercent, 0) / matchedStocks.length;
            const flowFactor = avgChange >= 0 ? '+' : '-';
            const inflowVal = Math.abs(Math.round(avgChange * 5 * 100) / 100);
            
            return {
              ...sec,
              changePercent: Math.round(avgChange * 100) / 100,
              leadStockChange: matchedStocks[0].changePercent,
              capitalInflow: `${flowFactor}${inflowVal}亿`
            };
          });
        });

        return nextStocks;
      });

      // Tick indices
      setIndices(prevIndices => tickIndices(prevIndices, stocks));

    }, 5000);

    return () => clearInterval(timer);
  }, [stocks]);

  // Compute dynamic market temperature based on index averages (scale 0 - 100)
  const marketTemperature = useMemo(() => {
    // base on avg percentage change of the four core indices
    const avgChange = indices.reduce((sum, idx) => sum + idx.changePercent, 0) / indices.length;
    // Map avg change from range [-2%, +2%] to [10, 90] temperature range
    let temp = Math.round(50 + avgChange * 15);
    temp = Math.max(12, Math.min(temp, 96));
    return temp;
  }, [indices]);

  const handleToggleWatchlist = (stockId: string) => {
    setWatchlistIds(prev => {
      if (prev.includes(stockId)) {
        return prev.filter(id => id !== stockId);
      } else {
        return [...prev, stockId];
      }
    });
  };

  const handleAnalyzeStock = (stock: StockTicker) => {
    setSelectedStockId(stock.id);
    setActiveTab('diagnostics');
  };

  const currentLocalTimeStr = useMemo(() => {
    return "2026-06-30T11:30:00 [午盘收分/实时仿真中]";
  }, []);

  const getTemperatureBadge = (temp: number) => {
    if (temp > 70) {
      return (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-stock-rise/10 text-stock-rise border border-stock-rise/15">
          🔥 高温 · 看多
        </span>
      );
    } else if (temp >= 55) {
      return (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500/10 text-amber-500 border border-amber-500/15">
          ⚠️ 偏热
        </span>
      );
    } else if (temp >= 40) {
      return (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-slate-500/10 text-slate-400 border border-slate-500/15">
          🌡️ 常温
        </span>
      );
    } else if (temp >= 25) {
      return (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-blue-500/10 text-blue-400 border border-blue-500/15">
          ❄️ 偏冷
        </span>
      );
    } else {
      return (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-blue-500/10 text-blue-400 border border-blue-500/15">
          🧊 冰点
        </span>
      );
    }
  };

  return (
    <div className="min-h-screen bg-bg-page text-text-primary relative overflow-hidden font-sans">
      
      {/* Absolute Decorative Ambient Background Glow Orbs */}
      <div className="absolute top-0 left-1/4 w-[400px] h-[400px] rounded-full bg-brand-teal/5 blur-[120px] pointer-events-none animate-float" />
      <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full bg-stock-rise/3 blur-[140px] pointer-events-none animate-float" style={{ animationDelay: '3s' }} />

      {/* Grain overlay for paper-like high end touch */}
      <div className="absolute inset-0 grain-overlay pointer-events-none" />

      {/* Primary Global Navigation Header */}
      <header className="sticky top-0 z-50 bg-bg-page/75 backdrop-blur-xl border-b border-border-card/55 transition-all">
        <div className="max-w-7xl mx-auto px-5 lg:px-10 xl:px-14 py-3.5 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            {/* Logo element with nice glowing teal backdrop */}
            <div className="h-8.5 w-8.5 rounded-xl bg-gradient-to-tr from-brand-teal to-brand-teal/40 p-0.5 flex items-center justify-center glow-teal-sm shadow-[0_0_15px_-3px_rgba(77,226,214,0.4)]">
              <TrendingUp size={18} className="text-bg-page font-extrabold stroke-[2.5]" />
            </div>
            <div>
              <span className="text-sm font-bold font-display text-text-primary uppercase tracking-wider block">
                Meridian 盘后智能量化系统
              </span>
              <span className="text-[10px] text-text-muted font-mono block">QUANTITATIVE DECISION TERMINAL</span>
            </div>
          </div>

          {/* Localized A-share Market Status Indicator */}
          <div className="flex items-center space-x-4">
            <div className="hidden md:flex items-center space-x-2 text-[11px] text-text-secondary bg-border-card/45 px-3 py-1.5 rounded-xl border border-border-card/40">
              <Clock size={12} className="text-brand-teal animate-spin" style={{ animationDuration: '6s' }} />
              <span className="font-mono">{currentLocalTimeStr}</span>
            </div>
            <button
              onClick={() => {
                // Forced manual reload trigger simulation
                setStocks(tickStockData(stocks));
                setIndices(tickIndices(indices, stocks));
              }}
              className="p-2 rounded-xl bg-border-card/30 hover:bg-border-card/80 border border-border-card/50 text-text-secondary hover:text-text-primary transition-all cursor-pointer"
              title="手动刷新行盘"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>
      </header>

      {/* Dynamic Nav Tabs Navigation Bar */}
      <nav className="sticky top-[61px] z-40 bg-bg-page/40 backdrop-blur-xl border-b border-border-card/40 py-1 overflow-x-auto">
        <div className="max-w-7xl mx-auto px-5 lg:px-10 xl:px-14 flex items-center justify-start space-x-1.5">
          {[
            { id: 'overview', name: '大盘总览', icon: <Compass size={14} /> },
            { id: 'screener', name: '选股中心', icon: <SlidersHorizontal size={14} /> },
            { id: 'diagnostics', name: '智能分析', icon: <Brain size={14} /> },
            { id: 'monitor', name: '市场监控', icon: <Activity size={14} /> },
            { id: 'watchlist', name: '精选跟踪', icon: <Bookmark size={14} /> }
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                id={`nav-tab-${tab.id}`}
                key={tab.id}
                onClick={() => {
                  startTransition(() => {
                    setActiveTab(tab.id as TabID);
                  });
                }}
                className={`px-4 py-2 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all relative shrink-0 ${
                  isActive
                    ? 'text-brand-teal font-extrabold bg-brand-teal/5'
                    : 'text-text-secondary hover:text-text-primary hover:bg-border-card/15'
                }`}
              >
                {tab.icon}
                {tab.name}
                
                {/* Dynamic bottom highlighted indicator line */}
                {isActive && (
                  <motion.div
                    layoutId="active-tab-line"
                    className="absolute bottom-0 left-3 right-3 h-0.5 bg-brand-teal rounded-full"
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Workspace Stage */}
      <main className="px-5 lg:px-10 xl:px-14 py-6 lg:py-8 max-w-7xl mx-auto relative z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          >
            {activeTab === 'overview' && (
              <div className="space-y-6">
                
                {/* 1. Customized Core Index Tickers Grid (4 cards) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 lg:gap-4">
                  
                  {/* Card 1: 大盘温度 */}
                  <motion.div
                    id="kpi-card-temp"
                    whileHover={{ y: -3, scale: 1.01 }}
                    className="surface-card p-4 rounded-2xl cursor-pointer transition-all duration-300 relative overflow-hidden hover:border-brand-teal/40"
                  >
                    {/* Decorative background icon - Thermometer */}
                    <div className="absolute -right-2 -top-2 text-text-primary/3 pointer-events-none">
                      <Thermometer size={84} strokeWidth={2.2} />
                    </div>

                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-[11px] font-semibold text-text-secondary tracking-[0.08em] uppercase block">
                          大盘温度
                        </span>
                        <span className="text-xs font-mono text-text-muted">Sentiment Temp</span>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between mt-3 relative z-10">
                      <span className="text-2xl font-bold font-mono text-text-primary tracking-tight">
                        {marketTemperature}°C
                      </span>
                      
                      <div className="flex items-center space-x-1">
                        {getTemperatureBadge(marketTemperature)}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-border-card/40 text-[10px] text-text-secondary font-mono">
                      <div>
                        <span className="text-text-muted">最高温度: </span>
                        <span>96°C</span>
                      </div>
                      <div className="text-right">
                        <span className="text-text-muted">冰点边界: </span>
                        <span>12°C</span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Card 2: 深证成指 */}
                  {indices[1] && (
                    <motion.div
                      id="kpi-card-sz"
                      whileHover={{ y: -3, scale: 1.01 }}
                      onClick={() => handleAnalyzeStock(stocks[0])}
                      className="surface-card p-4 rounded-2xl cursor-pointer transition-all duration-300 relative overflow-hidden hover:border-brand-teal/40"
                    >
                      <div className="absolute -right-2 -top-2 text-text-primary/3 pointer-events-none">
                        <TrendingUp size={84} strokeWidth={2.2} />
                      </div>

                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <span className="text-[11px] font-semibold text-text-secondary tracking-[0.08em] uppercase block">
                            {indices[1].name}
                          </span>
                          <span className="text-xs font-mono text-text-muted">{indices[1].code}</span>
                        </div>
                      </div>

                      <div className="flex items-baseline justify-between mt-3 relative z-10">
                        <span className="text-2xl font-bold font-mono text-text-primary tracking-tight">
                          {indices[1].value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        
                        <div className={`flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          indices[1].change >= 0 ? 'bg-stock-rise/10 text-stock-rise' : 'bg-stock-fall/10 text-stock-fall'
                        }`}>
                          <span>{indices[1].change >= 0 ? '↗' : '↘'}</span>
                          <span>{indices[1].change >= 0 ? '+' : ''}{indices[1].changePercent.toFixed(2)}%</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-border-card/40 text-[10px] text-text-secondary font-mono">
                        <div>
                          <span className="text-text-muted">最高: </span>
                          <span className={indices[1].change >= 0 ? 'text-stock-rise' : 'text-text-secondary'}>{indices[1].high.toFixed(1)}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-text-muted">成交: </span>
                          <span>{indices[1].volume}</span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Card 3: 大基金持股 */}
                  {indices[2] && (
                    <motion.div
                      id="kpi-card-big-fund"
                      whileHover={{ y: -3, scale: 1.01 }}
                      onClick={() => handleAnalyzeStock(stocks[0])}
                      className="surface-card p-4 rounded-2xl cursor-pointer transition-all duration-300 relative overflow-hidden hover:border-brand-teal/40"
                    >
                      <div className="absolute -right-2 -top-2 text-text-primary/3 pointer-events-none">
                        <BarChart3 size={84} strokeWidth={2.2} />
                      </div>

                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <span className="text-[11px] font-semibold text-text-secondary tracking-[0.08em] uppercase block">
                            大基金持股
                          </span>
                          <span className="text-xs font-mono text-text-muted">801222.EI</span>
                        </div>
                      </div>

                      <div className="flex items-baseline justify-between mt-3 relative z-10">
                        <span className="text-2xl font-bold font-mono text-text-primary tracking-tight">
                          {indices[2].value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        
                        <div className={`flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          indices[2].change >= 0 ? 'bg-stock-rise/10 text-stock-rise' : 'bg-stock-fall/10 text-stock-fall'
                        }`}>
                          <span>{indices[2].change >= 0 ? '↗' : '↘'}</span>
                          <span>{indices[2].change >= 0 ? '+' : ''}{indices[2].changePercent.toFixed(2)}%</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-border-card/40 text-[10px] text-text-secondary font-mono">
                        <div>
                          <span className="text-text-muted">更新时间: </span>
                          <span>11:30</span>
                        </div>
                        <div className="text-right">
                          <span className="text-text-muted">板块代码: </span>
                          <span>801222.EI</span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Card 4: 涨跌停家数 */}
                  <motion.div
                    id="kpi-card-limit-up-down"
                    whileHover={{ y: -3, scale: 1.01 }}
                    onClick={() => handleAnalyzeStock(stocks[0])}
                    className="surface-card p-4 rounded-2xl cursor-pointer transition-all duration-300 relative overflow-hidden hover:border-brand-teal/40"
                  >
                    <div className="absolute -right-2 -top-2 text-text-primary/3 pointer-events-none">
                      <ArrowUpDown size={84} strokeWidth={2.2} />
                    </div>

                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-[11px] font-semibold text-text-secondary tracking-[0.08em] uppercase block">
                          涨跌停
                        </span>
                        <span className="text-xs font-mono text-text-muted">Limit Up / Down</span>
                      </div>
                      
                      <div className="flex items-center gap-1 z-10">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-stock-rise/10 text-stock-rise border border-stock-rise/15">
                          涨停
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-stock-fall/10 text-stock-fall border border-stock-fall/15">
                          跌停
                        </span>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between mt-3 relative z-10">
                      <div className="text-2xl font-bold font-mono tracking-tight flex items-center">
                        <span className="text-stock-rise">{limits.upLimit}</span>
                        <span className="text-text-muted/50 mx-2 text-xl font-normal">/</span>
                        <span className="text-stock-fall">{limits.downLimit}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-4.5 pt-3 border-t border-border-card/40 text-[10px] text-text-secondary font-mono">
                      <div>
                        <span className="text-text-muted">封板磁强: </span>
                        <span className="text-stock-rise font-semibold">极高</span>
                      </div>
                      <div className="text-right">
                        <span className="text-text-muted">封板成功率: </span>
                        <span>82.4%</span>
                      </div>
                    </div>
                  </motion.div>

                </div>

                {/* 2. Today's Focus Summary Strip */}
                <div className="border-l-4 border-amber-500 bg-amber-500/5 px-4 py-2.5 rounded-r-xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-500 font-extrabold text-xs shrink-0 tracking-wider">今日关注：</span>
                    <span className="text-xs text-text-primary font-medium leading-relaxed">
                      大盘在 3200 点上方反复震荡洗盘，主力资金于半导体、人工智能等硬科技核心方向共振吸筹，量能平稳健康。
                    </span>
                  </div>
                  <span className="text-[10px] text-text-muted font-mono shrink-0">11:35 盘中发布</span>
                </div>

                {/* 3. Unified Analysis Card */}
                <UnifiedAnalysisCard temperature={marketTemperature} />

                {/* 4. Middle Panel: Temperature Gauge & Technical Levels (Merged single row) */}
                <MarketTemperature
                  temperature={marketTemperature}
                  limits={limits}
                  shIndexValue={indices[0]?.value || 3245.85}
                />

                {/* 5. Sectors Flow Panel (Full width, contains highlighted card + lists in single row) */}
                <SectorHeatmap sectors={sectors} />

                {/* 6. Bottom Quick Overview Summary Section */}
                <div className="surface-card p-5 rounded-2xl flex flex-col md:flex-row justify-between items-center gap-4 border border-border-card/60">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-brand-teal/10 flex items-center justify-center text-brand-teal">
                      <Sparkles size={16} className="animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider">今日盘后面板综评</h4>
                      <p className="text-[11px] text-text-muted leading-relaxed mt-0.5">
                        主要行业半导体板块大幅放量筑底，大盘多空温度计处于健康暖流阶段，具备局部的短线题材轮动炒作机会。
                      </p>
                    </div>
                  </div>
                  <button
                    disabled
                    className="px-4 py-2 bg-border-card/30 text-text-muted font-bold text-xs rounded-xl border border-border-card/40 cursor-not-allowed shrink-0"
                    title="选股中心开发中，敬请期待"
                  >
                    前往选股中心 (开发中)
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'screener' && (
              <StockSelector
                stocks={stocks}
                watchlistIds={watchlistIds}
                onToggleWatchlist={handleToggleWatchlist}
                onAnalyzeStock={handleAnalyzeStock}
              />
            )}

            {activeTab === 'diagnostics' && (
              <SmartAnalysis
                stocks={stocks}
                selectedStockId={selectedStockId}
                onSelectStock={setSelectedStockId}
              />
            )}

            {activeTab === 'monitor' && (
              <MarketMonitor
                news={news}
                limits={limits}
                onNavigate={setActiveTab}
                onSelectStock={setSelectedStockId}
              />
            )}

            {activeTab === 'watchlist' && (
              <WatchlistTracker
                stocks={stocks}
                watchlistIds={watchlistIds}
                onRemoveWatchlist={handleToggleWatchlist}
                onAnalyzeStock={handleAnalyzeStock}
                onAddAlertLog={(msg) => console.log('LogAlert:', msg)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Global Status Bar Footer */}
      <footer className="mt-12 border-t border-border-card/30 bg-bg-page/50 backdrop-blur-md py-4 text-center text-[10px] text-text-muted font-mono tracking-wider">
        <p>© 2026 MERIDIAN FINANCIAL QUANT STATION · DESIGNED ACCORDING TO SPECIFICATIONS · VER. 1.0.0</p>
      </footer>
    </div>
  );
}
