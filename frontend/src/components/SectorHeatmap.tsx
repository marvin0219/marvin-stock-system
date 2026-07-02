import React from 'react';
import { SectorItem } from '../types';
import { Landmark, Sparkles, Flame, TrendingUp, TrendingDown, Snowflake, RotateCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SectorHeatmapProps {
  sectors: SectorItem[];
}

export const SectorHeatmap: React.FC<SectorHeatmapProps> = ({ sectors }) => {
  // Gainers (sorted descending)
  const gainers = [...sectors].sort((a, b) => b.changePercent - a.changePercent);
  // Losers (sorted ascending)
  const losers = [...sectors].sort((a, b) => a.changePercent - b.changePercent);

  const hottestSector = gainers[0];
  const coldestSector = losers[0];

  const [showLoser, setShowLoser] = React.useState(false);
  const [isAutoPlay, setIsAutoPlay] = React.useState(true);

  React.useEffect(() => {
    if (!isAutoPlay) return;
    const timer = setInterval(() => {
      setShowLoser(prev => !prev);
    }, 5000);
    return () => clearInterval(timer);
  }, [isAutoPlay]);

  // Selected state settings
  const activeSector = showLoser ? coldestSector : hottestSector;
  const isUp = activeSector.changePercent >= 0;

  return (
    <div className="surface-card p-5 rounded-2xl w-full flex flex-col" id="sector-heatmap-section">
      {/* Title Header */}
      <div className="flex justify-between items-center mb-5 pb-3 border-b border-border-card/30">
        <div>
          <h3 className="text-sm font-bold font-display text-text-primary uppercase tracking-wider flex items-center gap-2">
            <Sparkles size={16} className="text-brand-teal" />
            行业板块行情热力透视
          </h3>
          <span className="text-[11px] text-text-muted mt-0.5 block">核心板块实时强弱排序与主力资金流向看板</span>
        </div>
      </div>

      {/* Main Single Row Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Left Column: Flippable Leader/Loser Sector Magnified Card (lg:col-span-4) */}
        {activeSector && (
          <motion.div 
            whileHover={{ y: -2, scale: 1.01 }}
            className={`lg:col-span-4 flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br transition-all duration-500 relative overflow-hidden shadow-lg min-h-[220px] ${
              showLoser 
                ? 'from-stock-fall/15 via-stock-fall/5 to-black/30 border-stock-fall/25 shadow-stock-fall/5' 
                : 'from-stock-rise/15 via-stock-rise/5 to-black/30 border-stock-rise/25 shadow-stock-rise/5'
            }`}
          >
            {/* Background decorative watermark */}
            <div className={`absolute -right-6 -bottom-6 pointer-events-none transition-colors duration-500 ${
              showLoser ? 'text-stock-fall/10' : 'text-stock-rise/10'
            }`}>
              {showLoser ? <Snowflake size={140} strokeWidth={1} /> : <Flame size={140} strokeWidth={1} />}
            </div>

            {/* Card Header Row with State Title and Switchers */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <AnimatePresence mode="wait">
                <motion.div
                  key={showLoser ? 'loser' : 'winner'}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center"
                >
                  <span className={`flex items-center gap-1 text-[10px] font-black text-white px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                    showLoser ? 'bg-stock-fall animate-pulse' : 'bg-stock-rise animate-pulse'
                  }`}>
                    {showLoser ? <Snowflake size={10} /> : <Flame size={10} />}
                    {showLoser ? '今日领跌王' : '今日领涨王'}
                  </span>
                </motion.div>
              </AnimatePresence>

              {/* Toggle switch controls */}
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Auto play indicator */}
                <motion.div 
                  animate={{ rotate: isAutoPlay ? 360 : 0 }}
                  transition={isAutoPlay ? { repeat: Infinity, duration: 6, ease: "linear" } : {}}
                  onClick={() => setIsAutoPlay(prev => !prev)}
                  title={isAutoPlay ? "自动轮播中，点击暂停" : "自动轮播已暂停，点击开启"}
                  className="cursor-pointer text-text-muted hover:text-text-primary p-1 rounded-md hover:bg-black/20"
                >
                  <RotateCw size={10} className={isAutoPlay ? 'text-brand-teal' : 'opacity-40'} />
                </motion.div>

                {/* Micro Tabs */}
                <div className="flex items-center bg-black/45 p-0.5 rounded-lg border border-border-card/30 text-[10px]">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowLoser(false);
                      setIsAutoPlay(false);
                    }}
                    className={`px-2 py-0.5 rounded-md font-bold transition-all ${
                      !showLoser 
                        ? 'bg-stock-rise text-white shadow-md' 
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    领涨
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowLoser(true);
                      setIsAutoPlay(false);
                    }}
                    className={`px-2 py-0.5 rounded-md font-bold transition-all ${
                      showLoser 
                        ? 'bg-stock-fall text-white shadow-md' 
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    领跌
                  </button>
                </div>
              </div>
            </div>

            {/* Core Stats Content Area */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSector.id}
                initial={{ opacity: 0, x: showLoser ? 8 : -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: showLoser ? -8 : 8 }}
                transition={{ duration: 0.25 }}
                className="relative z-10 my-auto py-2"
              >
                <h4 className="text-2.5xl font-black text-text-primary tracking-tight">
                  {activeSector.name}
                </h4>
                <span className="text-xs text-text-muted font-mono block mt-1">
                  {showLoser ? '抛压相对显著 · 建议规避高估值' : '主力流入居首 · 领涨A股市场'}
                </span>

                <div className="my-3.5 flex items-baseline gap-1.5">
                  <span className={`text-3.5xl font-mono font-black tracking-tighter leading-none ${
                    isUp ? 'text-stock-rise' : 'text-stock-fall'
                  }`}>
                    {isUp ? '+' : ''}{activeSector.changePercent.toFixed(2)}%
                  </span>
                  <span className="text-[10px] text-text-muted font-bold tracking-wider">今日涨跌</span>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Bottom Sector Details Card Footer */}
            <div className={`pt-3 border-t space-y-2 text-xs font-mono relative z-10 transition-colors duration-500 ${
              showLoser ? 'border-stock-fall/15' : 'border-stock-rise/15'
            }`}>
              <div className="flex justify-between">
                <span className="text-text-muted">{showLoser ? '领跌龙头:' : '领涨龙头:'}</span>
                <span className={`font-black ${showLoser ? 'text-stock-fall' : 'text-stock-rise'}`}>
                  {activeSector.leadStock} ({activeSector.leadStockChange >= 0 ? '+' : ''}{activeSector.leadStockChange.toFixed(2)}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">主力买卖额:</span>
                <span className="text-text-primary font-bold">{activeSector.capitalInflow}</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Middle Column: Gainers List (lg:col-span-4) */}
        <div className="lg:col-span-4 flex flex-col bg-black/15 p-4 rounded-xl border border-border-card/30 justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border-card/20">
              <TrendingUp size={14} className="text-stock-rise" />
              <span className="text-xs font-extrabold text-stock-rise tracking-wider uppercase">
                行业板块涨幅榜
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-card/25">
                    <th className="py-1.5 text-[10px] font-bold text-text-muted tracking-wider uppercase">板块名称</th>
                    <th className="py-1.5 text-right text-[10px] font-bold text-text-muted tracking-wider uppercase">涨跌幅</th>
                    <th className="py-1.5 text-right text-[10px] font-bold text-text-muted tracking-wider uppercase">主力流入</th>
                  </tr>
                </thead>
                <tbody>
                  {gainers.slice(0, 5).map((sector, index) => {
                    const isUp = sector.changePercent >= 0;
                    return (
                      <tr 
                        key={sector.id} 
                        className="border-b border-border-card/15 hover:bg-border-card/10 transition-colors"
                      >
                        <td className="py-2 text-xs font-bold text-text-primary flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-stock-rise shrink-0" />
                          <span className="truncate max-w-[85px]">{sector.name}</span>
                        </td>
                        <td className="py-2 text-right font-mono text-xs font-bold">
                          <span className="text-stock-rise">
                            +{sector.changePercent.toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-2 text-right font-mono text-xs">
                          <span className="inline-flex items-center gap-0.5 font-bold text-stock-rise">
                            <Landmark size={10} className="opacity-60" />
                            {sector.capitalInflow}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Losers List (lg:col-span-4) */}
        <div className="lg:col-span-4 flex flex-col bg-black/15 p-4 rounded-xl border border-border-card/30 justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border-card/20">
              <TrendingDown size={14} className="text-stock-fall" />
              <span className="text-xs font-extrabold text-stock-fall tracking-wider uppercase">
                行业板块跌幅榜
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-card/25">
                    <th className="py-1.5 text-[10px] font-bold text-text-muted tracking-wider uppercase">板块名称</th>
                    <th className="py-1.5 text-right text-[10px] font-bold text-text-muted tracking-wider uppercase">涨跌幅</th>
                    <th className="py-1.5 text-right text-[10px] font-bold text-text-muted tracking-wider uppercase">主力流入</th>
                  </tr>
                </thead>
                <tbody>
                  {losers.slice(0, 5).map((sector, index) => {
                    const isUp = sector.changePercent >= 0;
                    return (
                      <tr 
                        key={sector.id} 
                        className="border-b border-border-card/15 hover:bg-border-card/10 transition-colors"
                      >
                        <td className="py-2 text-xs font-bold text-text-primary flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-stock-fall shrink-0" />
                          <span className="truncate max-w-[85px]">{sector.name}</span>
                        </td>
                        <td className="py-2 text-right font-mono text-xs font-bold">
                          <span className={isUp ? 'text-stock-rise' : 'text-stock-fall'}>
                            {isUp ? '+' : ''}{sector.changePercent.toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-2 text-right font-mono text-xs">
                          <span className={`inline-flex items-center gap-0.5 font-bold ${isUp ? 'text-stock-rise' : 'text-stock-fall'}`}>
                            <Landmark size={10} className="opacity-60" />
                            {sector.capitalInflow}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
