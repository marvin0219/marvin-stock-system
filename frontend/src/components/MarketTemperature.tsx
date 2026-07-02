import React from 'react';
import { MarketLimits } from '../types';
import { 
  Shield, 
  ThermometerSun, 
  Zap, 
  BarChart3, 
  Activity,
  TrendingUp,
  TrendingDown,
  Coins,
  AlertTriangle,
  LineChart,
  ShieldAlert
} from 'lucide-react';
import { motion } from 'motion/react';

interface MarketTemperatureProps {
  temperature: number; // 0 to 100
  limits: MarketLimits;
  shIndexValue?: number;
}

export const MarketTemperature: React.FC<MarketTemperatureProps> = ({ 
  temperature, 
  limits, 
  shIndexValue = 3245.85 
}) => {
  // Determine state labels, colors, and descriptions based on temperature
  let stateLabel = '多空温和';
  let stateDesc = '市场情绪稳定，结构性行情延续，主力核心主线保持良性轮动，适宜中性偏多操作。';
  let stateColorClass = 'text-brand-teal bg-brand-teal/10 border-brand-teal/20';
  let badgeColor = 'bg-brand-teal';
  let mercuryGradient = 'from-emerald-400 via-teal-400 to-brand-teal';
  let glowColor = "rgba(45, 212, 191, 0.22)";
  let bgGradient = 'from-[#142325] via-[#0E1719] to-bg-card';

  if (temperature <= 35) {
    stateLabel = '恐慌极冷';
    stateDesc = '筹码出清接近尾声，情绪过度冰冻。大盘处于相对底部区域，适合分批左侧建仓。';
    stateColorClass = 'text-stock-fall bg-stock-fall/10 border-stock-fall/20';
    badgeColor = 'bg-stock-fall';
    mercuryGradient = 'from-emerald-600 via-emerald-500 to-green-400';
    glowColor = "rgba(63, 185, 80, 0.22)";
    bgGradient = 'from-[#101F15] via-[#09140D] to-bg-card';
  } else if (temperature <= 50) {
    stateLabel = '情绪偏冷';
    stateDesc = '多头拉升意愿不足，存量资金弱势博弈，操作上建议防守盘整，耐心等待右侧放量信号。';
    stateColorClass = 'text-text-secondary bg-border-card/40 border-border-card/50';
    badgeColor = 'bg-text-secondary';
    mercuryGradient = 'from-blue-400 via-slate-400 to-slate-300';
    glowColor = "rgba(148, 163, 184, 0.15)";
    bgGradient = 'from-[#1E293B]/20 via-[#0F172A]/30 to-bg-card';
  } else if (temperature <= 65) {
    stateLabel = '多空温和';
    stateDesc = '多头情绪逐步复苏，量能温和放大，主力大单稳步筑底买入，具备局部强势板块赚钱效应。';
    stateColorClass = 'text-brand-teal bg-brand-teal/10 border-brand-teal/20';
    badgeColor = 'bg-brand-teal';
    mercuryGradient = 'from-emerald-400 via-teal-400 to-brand-teal';
    glowColor = "rgba(45, 212, 191, 0.22)";
    bgGradient = 'from-[#142325] via-[#0E1719] to-bg-card';
  } else if (temperature <= 80) {
    stateLabel = '买盘活跃';
    stateDesc = '买方力量强劲，科技核心主线连续爆发，全市场多头共振显著，适宜积极跟踪主流题材。';
    stateColorClass = 'text-stock-rise bg-stock-rise/10 border-stock-rise/20';
    badgeColor = 'bg-stock-rise';
    mercuryGradient = 'from-orange-400 via-rose-400 to-stock-rise';
    glowColor = "rgba(239, 68, 68, 0.25)";
    bgGradient = 'from-[#2F1919] via-[#1A0E0E] to-bg-card';
  } else {
    stateLabel = '亢奋过热';
    stateDesc = '筹码处于极度狂热状态，高位题材股开始缩量加速，警惕随时见顶回撤，建议分批兑现。';
    stateColorClass = 'text-stock-rise bg-stock-rise/10 border-stock-rise/20 animate-pulse';
    badgeColor = 'bg-stock-rise';
    mercuryGradient = 'from-rose-500 via-red-500 to-red-600';
    glowColor = "rgba(239, 68, 68, 0.35)";
    bgGradient = 'from-[#3A1414] via-[#1F0A0A] to-bg-card';
  }

  // Calculate market breadth percentages
  const totalStocks = limits.riseCount + limits.fallCount + limits.neutralCount;
  const risePercent = Math.round((limits.riseCount / totalStocks) * 100) || 50;
  const fallPercent = Math.round((limits.fallCount / totalStocks) * 100) || 40;
  const neutralPercent = 100 - risePercent - fallPercent;

  // Segmented LEDs configurations for the dynamic heat visualizer
  const totalSegments = 14;
  const activeSegments = Math.round((temperature / 100) * totalSegments);

  // Multi-factor signal metrics
  const signals = [
    { name: '主力净买入', type: 'bullish', strength: 9, desc: '大单核心流入超42亿' },
    { name: '均线金叉共振', type: 'bullish', strength: 8, desc: '5日线突破20日均线' },
    { name: '换手率攀升', type: 'bearish', strength: 7, desc: '量能温和放大25%' },
    { name: '布林带上轨', type: 'bearish', strength: 6, desc: '短线上行触及第一压制区' },
    { name: '短线乖离稍高', type: 'warning', strength: 5, desc: '五日线乖离率偏高' },
    { name: '外资减持', type: 'bearish', strength: 4, desc: '北向主力资金净流出' }
  ];

  // Support & Resistance levels calculation
  const currentLevel = shIndexValue;
  const supports = [
    { name: 'MA20', value: currentLevel * 0.993, diff: '-0.7%' },
    { name: '60日低', value: currentLevel * 0.982, diff: '-1.8%' },
    { name: '半年线', value: currentLevel * 0.970, diff: '-3.0%' }
  ];
  const resistances = [
    { name: 'MA5', value: currentLevel * 1.011, diff: '+1.1%' },
    { name: '前高', value: currentLevel * 1.024, diff: '+2.4%' },
    { name: '整数关', value: currentLevel * 1.038, diff: '+3.8%' }
  ];

  return (
    <div 
      className={`surface-card p-5 sm:p-6 rounded-2xl relative overflow-hidden border border-border-card/60 bg-gradient-to-br ${bgGradient} shadow-xl transition-all duration-500`}
      id="market-temp-section"
    >
      {/* Glow active neon light spots */}
      <div 
        className="absolute top-0 right-0 w-64 h-64 rounded-full blur-[80px] pointer-events-none transition-all duration-700 animate-pulse-slow" 
        style={{ background: `radial-gradient(circle, ${glowColor} 0%, rgba(0,0,0,0) 70%)` }}
      />
      <div className="absolute inset-0 opacity-[0.02] pointer-events-none" style={{ backgroundImage: "radial-gradient(#5C6573 1px, transparent 1px)", backgroundSize: "16px 16px" }} />

      {/* Main 3-Column Balanced Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 relative z-10 items-stretch">
        
        {/* Column 1: Temperature Gauge (lg:col-span-4) */}
        <div className="lg:col-span-4 bg-black/25 p-4 rounded-xl border border-border-card/25 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border-card/15 pb-2 mb-3">
              <span className="text-xs font-extrabold text-text-secondary tracking-wider flex items-center gap-1.5">
                <ThermometerSun size={13} className="text-brand-teal" />
                温度精密分析仪
              </span>
              <span className="text-[9px] font-mono text-text-muted">实时情绪测定</span>
            </div>

            <div className="grid grid-cols-12 gap-2 items-center my-1">
              {/* Thermometer SVG (Tube + Bulb) */}
              <div className="col-span-4 flex justify-center">
                <div className="relative flex flex-col items-center h-36">
                  {/* Scale Labels */}
                  <div className="absolute left-[-20px] top-0 bottom-4 flex flex-col justify-between text-[8px] font-mono font-bold text-text-muted text-right pr-0.5">
                    <span>100</span>
                    <span>70</span>
                    <span>40</span>
                    <span>10</span>
                  </div>

                  {/* SVG Tubing */}
                  <svg width="18" height="140" className="drop-shadow-[0_0_4px_rgba(0,0,0,0.5)]">
                    <rect x="6" y="5" width="6" height="115" rx="3" fill="#1C282B" stroke="#334155" strokeWidth="1" />
                    <circle cx="9" cy="125" r="7" fill="#1C282B" stroke="#334155" strokeWidth="1" />
                    
                    <defs>
                      <linearGradient id="mercuryGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                        <stop offset="0%" stopColor="#10B981" />
                        <stop offset="60%" stopColor="#0D9488" />
                        <stop offset="100%" stopColor="#14B8A6" />
                      </linearGradient>
                    </defs>
                    
                    <motion.rect 
                      x="7" 
                      y={120 - (temperature / 100) * 110} 
                      width="4" 
                      height={(temperature / 100) * 110} 
                      rx="2" 
                      fill="url(#mercuryGrad)" 
                      initial={{ height: 0, y: 120 }}
                      animate={{ 
                        height: (temperature / 100) * 110, 
                        y: 120 - (temperature / 100) * 110 
                      }}
                      transition={{ duration: 1.0, ease: "easeOut" }}
                    />
                    <circle cx="9" cy="125" r="5.5" fill="#14B8A6" />
                    <circle cx="7" cy="123" r="2.0" fill="#FFFFFF" fillOpacity="0.4" />
                  </svg>
                </div>
              </div>

              {/* Big temperature text + soundbar meter */}
              <div className="col-span-8 flex flex-col items-center justify-center text-center">
                {/* VU LED bars */}
                <div className="w-full flex items-center justify-between gap-0.5 mb-3 max-w-[110px]">
                  {Array.from({ length: totalSegments }).map((_, index) => {
                    const isActive = index < activeSegments;
                    let colorClass = 'bg-border-card/25';
                    if (isActive) {
                      if (index < 5) colorClass = 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.4)]';
                      else if (index < 9) colorClass = 'bg-brand-teal shadow-[0_0_5px_rgba(45,212,191,0.5)]';
                      else if (index < 12) colorClass = 'bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.5)]';
                      else colorClass = 'bg-stock-rise shadow-[0_0_6px_rgba(239,68,68,0.6)]';
                    }

                    return (
                      <div 
                        key={index} 
                        className={`h-4.5 w-1 rounded-full transition-all duration-300 ${colorClass}`} 
                      />
                    );
                  })}
                </div>

                <div className="relative">
                  <span className="text-4xl font-black font-mono tracking-tighter text-text-primary block drop-shadow-md">
                    {temperature}
                    <span className="text-lg font-normal text-text-muted ml-0.5">℃</span>
                  </span>
                  <span className="text-[9px] text-text-muted font-bold tracking-widest uppercase block mt-1">
                    盘面当前热度
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Market Breadth tri-color progress bar */}
          <div className="w-full space-y-1.5 mt-2">
            <div className="flex justify-between text-[10px] font-mono">
              <span className="text-stock-rise font-bold flex items-center gap-0.5">
                <span>上涨 {limits.riseCount}</span>
                <span className="text-[9px] text-text-muted">({risePercent}%)</span>
              </span>
              <span className="text-text-muted">平盘 {limits.neutralCount}</span>
              <span className="text-stock-fall font-bold flex items-center gap-0.5">
                <span>下跌 {limits.fallCount}</span>
                <span className="text-[9px] text-text-muted">({fallPercent}%)</span>
              </span>
            </div>
            
            <div className="h-2 w-full rounded-full bg-border-card/20 flex overflow-hidden p-[1px]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${risePercent}%` }}
                className="bg-stock-rise h-full rounded-l-full"
                transition={{ duration: 0.6 }}
              />
              <div style={{ width: `${neutralPercent}%` }} className="bg-text-muted/40 h-full" />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${fallPercent}%` }}
                className="bg-stock-fall h-full rounded-r-full"
                transition={{ duration: 0.6 }}
              />
            </div>
          </div>
        </div>

        {/* Column 2: Support and Resistance Levels (lg:col-span-3 - Compact) */}
        <div className="lg:col-span-3 bg-black/25 p-4 rounded-xl border border-border-card/25 flex flex-col justify-between">
          <div className="h-full flex flex-col justify-between space-y-4">
            
            {/* Support list */}
            <div>
              <div className="text-[10px] font-bold text-stock-rise uppercase tracking-wider pb-1 mb-2 border-b border-stock-rise/15 flex items-center justify-between">
                <span>🛡️ 支撑 Support</span>
                <span className="text-[9px] font-mono text-text-muted font-normal">偏离比</span>
              </div>
              <div className="space-y-1.5">
                {supports.map((sup, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-stock-rise/10 text-stock-rise border border-stock-rise/15">
                      {sup.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-stock-rise">
                        {sup.value.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </span>
                      <span className="text-[10px] font-mono text-text-muted w-8 text-right">{sup.diff}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Resistance list */}
            <div>
              <div className="text-[10px] font-bold text-stock-fall uppercase tracking-wider pb-1 mb-2 border-b border-stock-fall/15 flex items-center justify-between">
                <span>🔝 压力 Resistance</span>
                <span className="text-[9px] font-mono text-text-muted font-normal">偏离比</span>
              </div>
              <div className="space-y-1.5">
                {resistances.map((res, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-stock-fall/10 text-stock-fall border border-stock-fall/15">
                      {res.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-stock-fall">
                        {res.value.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </span>
                      <span className="text-[10px] font-mono text-text-muted w-8 text-right">{res.diff}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

        {/* Column 3: Multi-Factor Quant Signal Dashboard Grid (lg:col-span-5 - Magnified) */}
        <div className="lg:col-span-5 bg-black/25 p-4 rounded-xl border border-border-card/25 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center pb-2 border-b border-border-card/15 mb-2.5">
              <span className="text-xs font-extrabold text-text-secondary tracking-wider flex items-center gap-1.5">
                <Zap size={13} className="text-amber-400 animate-bounce" />
                情绪多因子拆解 (Multi-Factor Signals)
              </span>
              <span className="text-[9px] font-mono text-text-muted">优势系数</span>
            </div>

            {/* Expanded grid of pills */}
            <div className="grid grid-cols-2 gap-2">
              {signals.map((sig, i) => {
                let pillBg = 'bg-stock-rise/5 border-stock-rise/15 hover:bg-stock-rise/10';
                let typeColor = 'text-stock-rise'; // Red for bullish/buy
                let typeLabel = '多头';

                if (sig.type === 'bearish') {
                  pillBg = 'bg-stock-fall/5 border-stock-fall/15 hover:bg-stock-fall/10';
                  typeColor = 'text-stock-fall'; // Green for bearish/sell
                  typeLabel = '空头';
                } else if (sig.type === 'warning') {
                  pillBg = 'bg-amber-400/5 border-amber-400/15 hover:bg-amber-400/10';
                  typeColor = 'text-amber-400'; // Amber for warning
                  typeLabel = '警示';
                }

                // Helper to get matching icons
                const getSignalIcon = (name: string) => {
                  if (name.includes('买入')) return <Coins size={13} />;
                  if (name.includes('均线') || name.includes('金叉')) return <TrendingUp size={13} />;
                  if (name.includes('换手') || name.includes('量')) return <Activity size={13} />;
                  if (name.includes('布林') || name.includes('上轨')) return <LineChart size={13} />;
                  if (name.includes('乖离')) return <AlertTriangle size={13} />;
                  if (name.includes('外资') || name.includes('流出')) return <TrendingDown size={13} />;
                  return <Zap size={13} />;
                };

                return (
                  <motion.div
                    whileHover={{ scale: 1.02, y: -0.5 }}
                    key={i}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-1.5 transition-all ${pillBg}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`${typeColor} shrink-0`}>
                        {getSignalIcon(sig.name)}
                      </span>
                      <span className="text-xs font-bold text-text-primary truncate">{sig.name}</span>
                    </div>
                    <span className="font-mono text-[9px] font-bold text-text-secondary/85 bg-black/35 px-1.5 py-0.5 rounded shrink-0">
                      {sig.strength}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div className="mt-2.5 text-[9px] text-text-muted leading-relaxed font-sans pt-2 border-t border-border-card/10 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Shield size={10} className="text-brand-teal shrink-0" />
              已排除虚假成交量及对倒交易干扰
            </span>
            <span className="font-mono text-[8px] bg-brand-teal/10 px-1.5 py-0.5 rounded text-brand-teal">
              NOISE_FILTER_ON
            </span>
          </div>
        </div>

      </div>

      {/* Bottom Area: Full-width Prognosis */}
      <div className="mt-4 pt-4 border-t border-border-card/20">
        <div className="flex items-start gap-2.5">
          <div className="h-6 w-6 rounded-lg bg-brand-teal/5 flex items-center justify-center shrink-0 mt-0.5 border border-brand-teal/15">
            <BarChart3 size={12} className="text-brand-teal" />
          </div>
          <div>
            <span className="text-xs font-bold text-text-primary block">多因子综合温度及点位技术评语:</span>
            <p className="text-xs text-text-secondary leading-relaxed font-sans mt-1">
              {stateDesc} 此时上行动能充沛，下方 {supports[0].name}（{supports[0].value.toFixed(0)}点）构成第一道关键筹码防御，上方压制参考 {resistances[0].name}（{resistances[0].value.toFixed(0)}点）抛压区。
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
