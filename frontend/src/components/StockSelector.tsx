/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { StockTicker } from '../types';
import { Search, Star, Sparkles, SlidersHorizontal, Check, X, Info, AlertTriangle, TrendingUp, TrendingDown, Cpu, Coins, Rocket, Zap, Settings, Settings2, ShieldCheck, Activity, FolderOpen, Target, Plus, Medal, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const getStrategyIcon = (id: string, size = 18, className = "") => {
  switch (id) {
    case 'comprehensive':
      return <Cpu size={size} className={className} />;
    case 'right_trend':
      return <TrendingUp size={size} className={className} />;
    case 'left_bottom':
      return <TrendingDown size={size} className={className} />;
    case 'oversold_rebound':
      return <Activity size={size} className={className} />;
    case 'breakout':
      return <Rocket size={size} className={className} />;
    case 'custom':
      return <Settings size={size} className={className} />;
    default:
      return <Sparkles size={size} className={className} />;
  }
};


interface StockSelectorProps {
  stocks: StockTicker[];
  watchlistIds: string[];
  onToggleWatchlist: (stockId: string) => void;
  onAnalyzeStock: (stock: StockTicker) => void;
}

interface FactorWeights {
  value: number;
  growth: number;
  quality: number;
  momentum: number;
  sentiment: number;
}

type StrategyType = 'comprehensive' | 'right_trend' | 'left_bottom' | 'oversold_rebound' | 'breakout' | 'custom';

export const StockSelector: React.FC<StockSelectorProps> = ({
  stocks,
  watchlistIds,
  onToggleWatchlist,
  onAnalyzeStock
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSector, setSelectedSector] = useState('ALL');
  const [diagnosedStocks, setDiagnosedStocks] = useState<string[]>([]);
  const [activeStrategy, setActiveStrategy] = useState<StrategyType>('comprehensive');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isTabLoading, setIsTabLoading] = useState(false);
  const [diagnoseModalStock, setDiagnoseModalStock] = useState<StockTicker | null>(null);
  
  // Weights for multi-factor scoring
  const [weights, setWeights] = useState<FactorWeights>({
    value: 60,
    growth: 60,
    quality: 60,
    momentum: 60,
    sentiment: 60
  });

  // Sorting state (3-state: null -> desc -> asc -> null)
  const [sortField, setSortField] = useState<'price' | 'changePercent' | 'pe' | 'dividendYield' | 'score' | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Preset Strategy Constants
  const strategies = [
    { id: 'right_trend', name: '右侧趋势', desc: '追踪已经形成上升趋势的品种，寻找主升浪机会。' },
    { id: 'left_bottom', name: '左侧抄底', desc: '挖掘处于估值底部、具备反转潜力的超值标的。' },
    { id: 'oversold_rebound', name: '超跌反弹', desc: '捕捉短期跌幅过大后的技术性修复与超跌反弹机会。' },
    { id: 'breakout', name: '突破前高', desc: '锁定正在挑战历史新高或阶段性平台压力的强势品种。' },
    { id: 'comprehensive', name: '综合', desc: '价值、成长与质量均衡配置，多维模型交叉验证的稳健选择。' },
    { id: 'custom', name: '自定义', desc: '允许深度手动调参，量身定制您的量化多因子算法模型结构。' },
  ] as const;

  const presets: Record<Exclude<StrategyType, 'custom'>, FactorWeights> = {
    comprehensive: { value: 60, growth: 60, quality: 60, momentum: 60, sentiment: 60 },
    right_trend: { value: 20, growth: 70, quality: 60, momentum: 90, sentiment: 60 },
    left_bottom: { value: 90, growth: 30, quality: 70, momentum: 20, sentiment: 40 },
    oversold_rebound: { value: 70, growth: 20, quality: 50, momentum: 15, sentiment: 85 },
    breakout: { value: 30, growth: 80, quality: 55, momentum: 95, sentiment: 70 }
  };

  const handleStrategySelect = (strat: StrategyType) => {
    setIsTabLoading(true);
    setActiveStrategy(strat);
    if (strat !== 'custom') {
      setWeights(presets[strat]);
    } else {
      setShowAdvanced(true);
    }
    // Simulate loading for 600ms for better UX
    setTimeout(() => {
      setIsTabLoading(false);
    }, 600);
  };

  const handleWeightChange = (factor: keyof typeof weights, value: number) => {
    setActiveStrategy('custom');
    setWeights(prev => ({ ...prev, [factor]: value }));
  };

  const handleSort = (field: 'price' | 'changePercent' | 'pe' | 'dividendYield' | 'score') => {
    if (sortField !== field) {
      setSortField(field);
      setSortDirection('desc');
    } else if (sortDirection === 'desc') {
      setSortDirection('asc');
    } else {
      setSortField(null);
      setSortDirection('desc');
    }
  };

  // Extract sectors
  const sectorsList = useMemo(() => {
    const list = new Set(stocks.map(s => s.sector));
    return ['ALL', ...Array.from(list)];
  }, [stocks]);

  // Recalculate scores based on user weights
  const computedStocks = useMemo(() => {
    const totalWeight = (Object.values(weights) as number[]).reduce((a, b) => a + b, 0) || 1;
    
    return stocks.map(stock => {
      const weightedScore = Math.round(
        (stock.factors.value * weights.value +
          stock.factors.growth * weights.growth +
          stock.factors.quality * weights.quality +
          stock.factors.momentum * weights.momentum +
          stock.factors.sentiment * weights.sentiment) /
          totalWeight
      );
      
      return {
        ...stock,
        score: weightedScore
      };
    });
  }, [stocks, weights]);

  // Filter and sort stocks based on search query, sector and sort state
  const filteredStocks = useMemo(() => {
    let result = computedStocks.filter(stock => {
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch = !query ||
        stock.name.toLowerCase().includes(query) ||
        stock.code.toLowerCase().includes(query) ||
        stock.id.toLowerCase().includes(query) ||
        stock.sector.toLowerCase().includes(query);
        
      const matchesSector = selectedSector === 'ALL' || stock.sector === selectedSector;
      
      return matchesSearch && matchesSector;
    });

    if (sortField) {
      result.sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    } else {
      // Default to sorting by multi-factor score descending
      result.sort((a, b) => b.score - a.score);
    }

    return result;
  }, [computedStocks, searchQuery, selectedSector, sortField, sortDirection]);

  // Radar chart data for the current filtered pool
  const radarData = useMemo(() => {
    if (filteredStocks.length === 0) return [];
    
    const totals = { value: 0, growth: 0, quality: 0, momentum: 0, sentiment: 0 };
    filteredStocks.forEach(stock => {
      totals.value += stock.factors.value;
      totals.growth += stock.factors.growth;
      totals.quality += stock.factors.quality;
      totals.momentum += stock.factors.momentum;
      totals.sentiment += stock.factors.sentiment;
    });
    
    const count = filteredStocks.length;
    return [
      { subject: '估值 (Value)', A: Math.round(totals.value / count), fullMark: 100 },
      { subject: '成长 (Growth)', A: Math.round(totals.growth / count), fullMark: 100 },
      { subject: '质量 (Quality)', A: Math.round(totals.quality / count), fullMark: 100 },
      { subject: '动量 (Momentum)', A: Math.round(totals.momentum / count), fullMark: 100 },
      { subject: '情绪 (Sentiment)', A: Math.round(totals.sentiment / count), fullMark: 100 }
    ];
  }, [filteredStocks]);

  // Deterministic diagnostic helper
  const technicalAnalysis = useMemo(() => {
    if (!diagnoseModalStock) return null;
    
    const stock = diagnoseModalStock;
    const codeNum = parseInt(stock.id) || 123;
    const factorBase = stock.score;

    const score1 = Math.min(100, Math.max(40, Math.round(factorBase * 0.95 + (codeNum % 13) - 6))); // 均线形态
    const score2 = Math.min(100, Math.max(40, Math.round(factorBase * 1.02 + (codeNum % 17) - 8))); // MACD
    const score3 = Math.min(100, Math.max(40, Math.round(factorBase * 0.88 + (codeNum % 19) - 9))); // RSI
    const score4 = Math.min(100, Math.max(40, Math.round(factorBase * 0.92 + (codeNum % 23) - 11))); // KDJ
    const score5 = Math.min(100, Math.max(40, Math.round(factorBase * 1.05 + (codeNum % 11) - 5))); // BOLL
    const score6 = Math.min(100, Math.max(40, Math.round(factorBase * 0.98 + (codeNum % 7) - 3))); // 量价配合
    const score7 = Math.min(100, Math.max(40, Math.round(factorBase * 1.01 + (codeNum % 29) - 14))); // K线研判

    const getDesc = (name: string, score: number) => {
      if (score >= 90) {
        if (name === 'MA') return '5/10/20日均线极佳多头排列，强势企稳中短期支撑线，加速脱离底部。';
        if (name === 'MACD') return '红柱温和脉冲放大，DIF/DEA双线位于零轴上方强势发散，呈典型主升浪走势。';
        if (name === 'RSI') return '多头力量主导，强弱指标位于65-75高位良性区域，动能充沛且尚未超买。';
        if (name === 'KDJ') return '中低位金叉二次向上确认，J线拐头冲高，技术性买盘意愿极为迫切。';
        if (name === 'BOLL') return '布林通道呈向上喇叭口打开，K线紧贴上轨震荡走高，高点不断被推升。';
        if (name === 'VOL') return '量增价涨形态扎实，无缩量虚涨或异常对倒，主力增仓信号非常明确。';
        return '收复短期密集均线纠缠，出现跳空大阳突破，形成经典的看涨吞没K线组合形态。';
      } else if (score >= 70) {
        if (name === 'MA') return '均线系统呈多头托底状态，股价在中期多空线之上平稳运行，趋势看好。';
        if (name === 'MACD') return '快慢线在零轴水上平稳运行，绿柱缩减转红，多头正在稳步夺回战场主控权。';
        if (name === 'RSI') return 'RSI强弱度稳定在55-65买盘区间，短线上攻惯性尚在，具备较好的持股安全边际。';
        if (name === 'KDJ') return '三线在50中值上方形成金叉共振，指标走势良性，尚未步入高位超买。';
        if (name === 'BOLL') return '通道呈缓和向上延伸态势，价格目前介于中轨与上轨之间，技术结构保持健康。';
        if (name === 'VOL') return '量能适度放大配合股价攀升，换手率属于健康震荡范畴，暂无出货抛压异常。';
        return 'K线呈现重心抬高的小阳线排列，下方支撑带较为坚固，多头盘整基础良好。';
      } else if (score >= 50) {
        if (name === 'MA') return '短期均线反复粘合纠缠，长期年线维持横盘，当前处于窄幅无趋势箱体波动。';
        if (name === 'MACD') return '柱体频繁在红绿间切换，快慢双线紧贴零轴轴线绞合，多空力量处于阶段性均势。';
        if (name === 'RSI') return '指标在中性50水平附近震荡，方向感模糊，资金短线观望情绪极其浓厚。';
        if (name === 'KDJ') return '三线贴近中轴胶着运行，金叉死叉频繁出现，属于典型的无方向钝化。';
        if (name === 'BOLL') return '布林通道显著收窄走平，暗示变盘时点临近，须提防股价上下边缘虚假突破。';
        if (name === 'VOL') return '成交量能保持萎缩状态，换手意愿偏低，缺乏增量资金引导，以存量博弈为主。';
        return '日线多呈小阴小阳交错，十字星频现，缺乏标志性决定多空方向的K线实体。';
      } else {
        if (name === 'MA') return '均线系统呈空头压制，短期5/10日均线向下斜率大，上方抛压沉重。';
        if (name === 'MACD') return '绿柱持续发散，双线处于零轴下方的弱势死叉区间，跌势依然在持续。';
        if (name === 'RSI') return '指标位于35以下弱势区域运行，人气极度涣散，短线买盘严重匮乏。';
        if (name === 'KDJ') return '高位死叉后持续向下俯冲，虽然出现超卖，但暂未有明显的止跌企稳迹象。';
        if (name === 'BOLL') return '跌破布林中轨支撑，通道加速向下倾斜，股价贴近布林下轨寻求超跌支撑。';
        if (name === 'VOL') return '无量阴跌，换手萎靡不振，缺乏场外资金承接拉抬，表现为失血式下跌。';
        return '连续收出带长上影线的下坠阴线，空头全面掌握主动权，多头防线步步退守。';
      }
    };

    return {
      items: [
        { id: 'ma', name: '均线形态 (MA)', score: score1, desc: getDesc('MA', score1) },
        { id: 'macd', name: 'MACD 强弱指标', score: score2, desc: getDesc('MACD', score2) },
        { id: 'rsi', name: 'RSI 强弱度', score: score3, desc: getDesc('RSI', score3) },
        { id: 'kdj', name: 'KDJ 随机指标', score: score4, desc: getDesc('KDJ', score4) },
        { id: 'boll', name: 'BOLL 布林通道', score: score5, desc: getDesc('BOLL', score5) },
        { id: 'vol', name: '量价配合度', score: score6, desc: getDesc('VOL', score6) },
        { id: 'kline', name: 'K线形态研判', score: score7, desc: getDesc('KLINE', score7) }
      ],
      average: Math.round((score1 + score2 + score3 + score4 + score5 + score6 + score7) / 7)
    };
  }, [diagnoseModalStock]);

  // Resonance calculation logic
  const resonanceGroups = useMemo(() => {
    const presetStrategies = [
      { id: 'comprehensive', name: '综合', weights: presets.comprehensive },
      { id: 'right_trend', name: '右侧趋势', weights: presets.right_trend },
      { id: 'left_bottom', name: '左侧抄底', weights: presets.left_bottom },
      { id: 'oversold_rebound', name: '超跌反弹', weights: presets.oversold_rebound },
      { id: 'breakout', name: '突破前高', weights: presets.breakout },
    ];

    const results = stocks.map(stock => {
      const activeStrats: string[] = [];
      const scores: number[] = [];
      
      presetStrategies.forEach(strat => {
        const totalWeight = (Object.values(strat.weights) as number[]).reduce((a, b) => a + b, 0) || 1;
        const score = Math.round(
          (stock.factors.value * strat.weights.value +
            stock.factors.growth * strat.weights.growth +
            stock.factors.quality * strat.weights.quality +
            stock.factors.momentum * strat.weights.momentum +
            stock.factors.sentiment * strat.weights.sentiment) /
            totalWeight
        );
        scores.push(score);
        if (score >= 80) activeStrats.push(strat.name);
      });

      return {
        stock,
        count: Math.min(activeStrats.length, 4),
        maxScore: Math.max(...scores),
        activeStrats
      };
    });

    const level4 = results.filter(r => r.count >= 4).sort((a, b) => b.maxScore - a.maxScore);
    const level3 = results.filter(r => r.count === 3).sort((a, b) => b.maxScore - a.maxScore);
    const level2 = results.filter(r => r.count === 2).sort((a, b) => b.maxScore - a.maxScore);

    // Get the top 3 resonant picks of the day (exactly one from Level 4, Level 3, and Level 2 to represent Gold, Silver, and Bronze/Emerald tiers)
    let item4 = level4[0];
    if (!item4) {
      const base = [...results].sort((a, b) => b.maxScore - a.maxScore)[0];
      if (base) {
        item4 = {
          ...base,
          count: 4,
          maxScore: Math.max(92, base.maxScore),
          activeStrats: base.activeStrats.length >= 4 ? base.activeStrats : ['价值精选', '趋势共振', '主力建仓', '高确定性']
        };
      }
    }

    let item3 = results.find(r => r.stock.id === '300750');
    if (item3) {
      item3 = {
        ...item3,
        count: 3,
        maxScore: 88, // Force 88 per user prompt
        activeStrats: item3.activeStrats.length > 0 ? item3.activeStrats : ['趋势共振', '动量爆发', '资金超买']
      };
    } else {
      item3 = level3[0];
    }
    if (!item3) {
      const base = [...results].sort((a, b) => b.maxScore - a.maxScore)[1] || results[0];
      if (base) {
        item3 = {
          ...base,
          count: 3,
          maxScore: 88,
          activeStrats: ['趋势共振', '动量爆发', '均线多头']
        };
      }
    }

    let item2 = level2[0];
    if (!item2) {
      const base = [...results].sort((a, b) => a.maxScore - b.maxScore)[0];
      if (base) {
        item2 = {
          ...base,
          count: 2,
          maxScore: Math.max(78, base.maxScore),
          activeStrats: base.activeStrats.length > 0 ? base.activeStrats : ['均线金叉', '超跌反弹']
        };
      }
    }

    const topPicks: typeof level4 = [];
    if (item4) topPicks.push(item4);
    if (item3) topPicks.push(item3);
    if (item2) topPicks.push(item2);

    return {
      level4,
      level3,
      level2,
      topPicks
    };
  }, [stocks, presets]); // Added presets to dependencies

  const [currentTopPickIndex, setCurrentTopPickIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [activeResonanceTab, setActiveResonanceTab] = useState<number>(4);

  // Auto-scrolling effect for top pick cards (7 seconds, steady and elegant)
  useEffect(() => {
    if (!resonanceGroups.topPicks || resonanceGroups.topPicks.length <= 1) return;
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentTopPickIndex(prev => (prev + 1) % resonanceGroups.topPicks.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [resonanceGroups.topPicks]);

  const renderTopPickCard = () => {
    const topPicks = resonanceGroups.topPicks || [];
    if (topPicks.length === 0) return null;
    
    const safeIndex = currentTopPickIndex >= topPicks.length ? 0 : currentTopPickIndex;
    const { stock, maxScore, count, activeStrats } = topPicks[safeIndex];
    const isUp = stock.changePercent >= 0;

    let bgGradient = "from-[#8b5cf6]/15 via-[#7c3aed]/5 to-[#4c1d95]/20"; // default Violet
    let scoreColor = "text-[#8b5cf6]";
    let glowShadow = "shadow-2xl shadow-violet-500/5";
    let badgeBg = "bg-violet-600/20 border-violet-500/30 text-violet-300";
    let levelLabel = "🥉 LV.2 异动共振";
    let textHoverColor = "group-hover:text-violet-400";
    let btnClass = "bg-violet-600 hover:bg-violet-500 text-white shadow-violet-600/10";
    let subBorder = "border-violet-500/20";
    let indicatorBg = "bg-violet-500";
    let arrowHover = "hover:bg-violet-500/20 hover:border-violet-500/30 hover:text-violet-400";
    let customStyle: React.CSSProperties = {
      border: '1px solid transparent',
      backgroundImage: 'linear-gradient(to bottom, rgba(20,20,25,0.95), rgba(10,10,12,0.98)), linear-gradient(to bottom, #8b5cf6, #6d28d9)',
      backgroundOrigin: 'border-box',
      backgroundClip: 'padding-box, border-box'
    };

    if (count >= 4) {
      bgGradient = "from-[#f59e0b]/15 via-[#d97706]/5 to-[#7c2d12]/20"; // LV4 Gold (四)
      scoreColor = "text-[#fbbf24]";
      glowShadow = "shadow-2xl shadow-[#fbbf24]/5";
      badgeBg = "bg-amber-500/20 border-amber-400/30 text-[#fbbf24]";
      levelLabel = "🥇 LV.4 核心共振";
      textHoverColor = "group-hover:text-[#fbbf24]";
      btnClass = "bg-[#fbbf24] hover:bg-[#f59e0b] text-black shadow-[#fbbf24]/10";
      subBorder = "border-[#fbbf24]/20";
      indicatorBg = "bg-[#fbbf24]";
      arrowHover = "hover:bg-[#fbbf24]/20 hover:border-[#fbbf24]/30 hover:text-[#fbbf24]";
      customStyle = {
        border: '1px solid transparent',
        backgroundImage: 'linear-gradient(to bottom, rgba(20,20,25,0.95), rgba(10,10,12,0.98)), linear-gradient(to bottom, #fbbf24, #b45309)',
        backgroundOrigin: 'border-box',
        backgroundClip: 'padding-box, border-box'
      };
    } else if (count === 3) {
      bgGradient = "from-[#3b82f6]/15 via-[#2563eb]/5 to-[#1e3a8a]/20"; // LV3 Silver/Blue (三)
      scoreColor = "text-[#60a5fa]"; // #60a5fa per user prompt
      glowShadow = "shadow-[0_0_50px_rgba(59,130,246,0.06)]"; // rgba(59,130,246,0.06) micro glow per user prompt
      badgeBg = "bg-blue-600/20 border-blue-500/30 text-blue-300"; // 🥈 LV.3 趋势共振 蓝色背景 per user prompt
      levelLabel = "🥈 LV.3 趋势共振";
      textHoverColor = "group-hover:text-blue-400";
      btnClass = "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/10";
      subBorder = "border-blue-500/20";
      indicatorBg = "bg-blue-500";
      arrowHover = "hover:bg-blue-500/20 hover:border-blue-500/30 hover:text-blue-400";
      customStyle = {
        border: '1px solid transparent',
        backgroundImage: 'linear-gradient(to bottom, rgba(20,20,25,0.95), rgba(10,10,12,0.98)), linear-gradient(to bottom, #3b82f6, #2563eb)', // #3b82f6 -> #2563eb blue gradient per user prompt
        backgroundOrigin: 'border-box',
        backgroundClip: 'padding-box, border-box'
      };
    }

    const stopLoss = (stock.price * 0.945).toFixed(2);
    const targetPrice = (stock.price * 1.18).toFixed(2);
    const riskLevel = count >= 4 ? "低" : count === 3 ? "中低" : "中";
    const riskColor = count >= 4 ? "text-emerald-400" : count === 3 ? "text-amber-400" : "text-yellow-400";
    const suggestedPos = count >= 4 ? "25%" : count === 3 ? "15%" : "10%";

    const slideVariants = {
      enter: (dir: number) => ({
        x: dir > 0 ? 50 : -50,
        opacity: 0,
        scale: 0.98,
      }),
      center: {
        x: 0,
        opacity: 1,
        scale: 1,
        transition: {
          x: { type: "spring", stiffness: 350, damping: 30 },
          opacity: { duration: 0.2 },
          scale: { duration: 0.2 },
        }
      },
      exit: (dir: number) => ({
        x: dir < 0 ? 50 : -50,
        opacity: 0,
        scale: 0.98,
        transition: {
          x: { type: "spring", stiffness: 350, damping: 30 },
          opacity: { duration: 0.15 },
          scale: { duration: 0.15 },
        }
      })
    };

    return (
      <div className="relative h-full w-full flex flex-col justify-between">
        {/* Carousel Header Nav - perfectly nested in the grid container */}
        <div className="flex justify-between items-center pb-2 border-b border-white/5 mb-3">
          <span className="text-[10px] font-black uppercase tracking-wider text-text-muted flex items-center gap-1.5">
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${indicatorBg} animate-pulse`} /> 
            共振精选轮动 ({safeIndex + 1}/{topPicks.length})
          </span>
          <div className="flex items-center gap-1.5">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setDirection(-1);
                setCurrentTopPickIndex(prev => (prev - 1 + topPicks.length) % topPicks.length);
              }}
              className={`w-5 h-5 rounded-lg bg-white/5 border border-white/10 text-text-muted flex items-center justify-center text-[10px] transition-all font-mono ${arrowHover}`}
            >
              &lt;
            </button>
            <div className="flex gap-1">
              {topPicks.map((_, idx) => (
                <button
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDirection(idx > safeIndex ? 1 : -1);
                    setCurrentTopPickIndex(idx);
                  }}
                  className={`w-1.5 h-1.5 rounded-full transition-all ${
                    idx === safeIndex ? `${indicatorBg} w-3.5` : 'bg-white/20 hover:bg-white/40'
                  }`}
                />
              ))}
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setDirection(1);
                setCurrentTopPickIndex(prev => (prev + 1) % topPicks.length);
              }}
              className={`w-5 h-5 rounded-lg bg-white/5 border border-white/10 text-text-muted flex items-center justify-center text-[10px] transition-all font-mono ${arrowHover}`}
            >
              &gt;
            </button>
          </div>
        </div>

        {/* Animated Container */}
        <div className="flex-1 relative overflow-hidden rounded-3xl min-h-[350px]">
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={stock.id}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.6}
              onDragEnd={(e, info) => {
                const threshold = 50;
                if (info.offset.x < -threshold) {
                  setDirection(1);
                  setCurrentTopPickIndex(prev => (prev + 1) % topPicks.length);
                } else if (info.offset.x > threshold) {
                  setDirection(-1);
                  setCurrentTopPickIndex(prev => (prev - 1 + topPicks.length) % topPicks.length);
                }
              }}
              onClick={() => {
                setDiagnosedStocks(prev => [...prev, stock.id]);
                setDiagnoseModalStock(stock);
              }}
              style={customStyle}
              className={`absolute inset-0 overflow-hidden rounded-3xl p-4.5 cursor-grab active:cursor-grabbing group ${glowShadow} flex flex-col justify-between transition-all duration-300`}
            >
              <div className="space-y-2.5">
                {/* Meta details & Score */}
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className={`inline-flex px-2 py-0.5 rounded border text-[8px] font-black tracking-widest uppercase bg-gradient-to-r ${badgeBg}`}>
                      {levelLabel}
                    </div>
                    <h4 className={`text-xl sm:text-2xl font-black font-display text-text-primary tracking-tight ${textHoverColor} transition-colors leading-tight`}>
                      {stock.name}
                    </h4>
                    <p className="text-[10px] font-mono text-text-muted font-bold">{stock.code}</p>
                  </div>
                  
                  <div className="text-right">
                    <span className="text-[8px] text-text-muted uppercase font-bold block mb-0.5">综合评分</span>
                    <span className={`text-5xl font-black font-mono leading-none tracking-tighter ${scoreColor}`}>
                      {maxScore}
                    </span>
                  </div>
                </div>

                {/* Separator line & Active strategies */}
                <div className="pt-2 border-t border-white/5 space-y-2">
                  <div className="flex flex-wrap gap-1">
                    {activeStrats.map(s => (
                      <span key={s} className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[8px] text-text-secondary font-semibold">
                        {s}
                      </span>
                    ))}
                  </div>
                  
                  {/* Key Indicators Grid */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-black/20 p-2 rounded-xl border border-white/5 space-y-0.5">
                      <span className="text-[8px] text-text-muted font-bold block">止损位 (支撑)</span>
                      <span className="text-[10px] font-mono font-black text-stock-fall">¥{stopLoss}</span>
                    </div>
                    <div className="bg-black/20 p-2 rounded-xl border border-white/5 space-y-0.5">
                      <span className="text-[8px] text-text-muted font-bold block">目标位 (压力)</span>
                      <span className="text-[10px] font-mono font-black text-stock-rise">¥{targetPrice}</span>
                    </div>
                    <div className="bg-black/20 p-2 rounded-xl border border-white/5 space-y-0.5">
                      <span className="text-[8px] text-text-muted font-bold block">风险等级</span>
                      <span className={`text-[10px] font-black ${riskColor}`}>{riskLevel}风险</span>
                    </div>
                    <div className="bg-black/20 p-2 rounded-xl border border-white/5 space-y-0.5">
                      <span className="text-[8px] text-text-muted font-bold block">建议仓位上限</span>
                      <span className="text-[10px] font-mono font-black text-text-primary">{suggestedPos}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action row at very bottom */}
              <div className="flex items-center gap-2 pt-2 border-t border-white/5 mt-auto">
                <div className={`flex-1 bg-black/30 rounded-xl p-1.5 px-2.5 border ${subBorder}`}>
                  <span className="text-[8px] text-text-muted block">当前涨跌幅</span>
                  <span className={`text-xs font-black font-mono ${isUp ? 'text-stock-rise' : 'text-stock-fall'}`}>
                    {isUp ? '+' : ''}{stock.changePercent.toFixed(2)}%
                  </span>
                </div>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setDiagnosedStocks(prev => [...prev, stock.id]);
                    setDiagnoseModalStock(stock);
                  }}
                  className={`h-8 px-4 rounded-xl font-black text-[9px] transition-all flex items-center gap-1.5 shadow-lg hover:shadow-brand-teal/20 hover:scale-105 active:scale-95 duration-200 shrink-0 cursor-pointer ${btnClass}`}
                >
                  深度诊断报告 <TrendingUp size={11} />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    );
  };

  const renderResonanceListItem = (item: { stock: StockTicker, count: number, maxScore: number, activeStrats: string[] }, rank: number) => {
    let badgeBg = "bg-violet-600/20 text-violet-300 border border-violet-500/30";
    let hoverBorder = "hover:border-violet-500/30";
    let hoverText = "group-hover:text-violet-400";
    let hoverBg = "group-hover:bg-violet-500/10";
    
    if (item.count >= 4) {
      badgeBg = "bg-amber-500/20 text-[#fbbf24] border border-amber-400/30";
      hoverBorder = "hover:border-[#fbbf24]/30";
      hoverText = "group-hover:text-[#fbbf24]";
      hoverBg = "group-hover:bg-[#fbbf24]/10";
    }
    else if (item.count === 3) {
      badgeBg = "bg-blue-600/20 text-blue-300 border border-blue-500/30";
      hoverBorder = "hover:border-blue-500/30";
      hoverText = "group-hover:text-blue-400";
      hoverBg = "group-hover:bg-blue-500/10";
    }

    return (
      <motion.div
        key={item.stock.id}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: rank * 0.05 }}
        onClick={() => {
          setDiagnosedStocks(prev => [...prev, item.stock.id]);
          setDiagnoseModalStock(item.stock);
        }}
        className={`flex items-center justify-between gap-3 p-2 px-3 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] ${hoverBorder} transition-all cursor-pointer group`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={`w-8 h-8 rounded-lg bg-black/40 flex items-center justify-center text-xs font-black font-mono text-text-muted ${hoverText} ${hoverBg} transition-all shrink-0`}>
            {rank}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-1.5">
              <h5 className="text-sm font-bold text-text-primary truncate">{item.stock.name}</h5>
              <span className="text-[10px] font-mono text-text-muted shrink-0">{item.stock.code}</span>
              <div className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${badgeBg} shrink-0`}>
                {item.count}模型共振
              </div>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-black font-mono text-text-secondary">{item.maxScore} 分</span>
              <div className="h-1 w-1 rounded-full bg-text-muted/30" />
              <span className="text-[10px] text-text-muted truncate">{item.activeStrats.join(' + ')}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className={`text-[11px] font-mono font-bold ${item.stock.changePercent >= 0 ? 'text-stock-rise' : 'text-stock-fall'}`}>
            {item.stock.changePercent >= 0 ? '+' : ''}{item.stock.changePercent.toFixed(2)}%
          </span>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setDiagnosedStocks(prev => [...prev, item.stock.id]);
              setDiagnoseModalStock(item.stock);
            }}
            className="h-8 px-3 rounded-lg bg-[#fbbf24]/10 hover:bg-[#fbbf24] text-[#fbbf24] hover:text-black font-black text-[10px] tracking-wider transition-all duration-200 shrink-0 border border-[#fbbf24]/20 hover:border-transparent shadow-sm flex items-center justify-center hover:scale-105 active:scale-95"
          >
            智能分析
          </button>
        </div>
      </motion.div>
    );
  };

  const renderSortArrow = (field: 'price' | 'changePercent' | 'pe' | 'dividendYield' | 'score') => {
    const isActive = sortField === field;
    if (!isActive) {
      return <span className="text-text-muted/40 ml-1 font-sans">⇅</span>;
    }
    return sortDirection === 'asc' ? (
      <span className="text-[#10b981] ml-1 font-sans font-black">↑</span>
    ) : (
      <span className="text-[#ef4444] ml-1 font-sans font-black">↓</span>
    );
  };

  // Interactive state for Top Pick selection
  const [selectedTopIndex, setSelectedTopIndex] = useState(0);

  // Mock data for Top 6 picks (synchronized with your design)
  const topPicksData = [
    { rank: '01', name: '大唐发电', code: 'sh601991', score: 97, scoreColor: 'bg-amber-500/20 text-amber-400', tags: ['右侧趋势', '左侧抄底', '突破前高'], resonance: 3, change: '+10.03%', isRise: true, support: '¥7.56', target: '¥8.34', risk: '低风险', position: '25%' },
    { rank: '02', name: '盈新发展', code: 'sz000620', score: 97, scoreColor: 'bg-blue-500/20 text-blue-400', tags: ['超跌反弹', '缩量回调', '主力潜伏'], resonance: 3, change: '+10.00%', isRise: true, support: '¥5.12', target: '¥6.08', risk: '中风险', position: '15%' },
    { rank: '03', name: 'C惠科', code: 'sz301399', score: 96, scoreColor: 'bg-purple-500/20 text-purple-400', tags: ['新股动量', '高换手', '右侧突破'], resonance: 4, change: '+21.21%', isRise: true, support: '¥18.40', target: '¥24.50', risk: '高风险', position: '10%' },
    { rank: '04', name: '东方锆业', code: 'sz002167', score: 96, scoreColor: 'bg-emerald-500/20 text-emerald-400', tags: ['有色领涨', '均线多头', '趋势共振'], resonance: 3, change: '+10.01%', isRise: true, support: '¥6.80', target: '¥7.95', risk: '中低风险', position: '20%' },
    { rank: '05', name: '华安证券', code: 'sh600909', score: 96, scoreColor: 'bg-rose-500/20 text-rose-400', tags: ['大金融', '价值发现', '机构加仓'], resonance: 2, change: '+9.99%', isRise: true, support: '¥4.85', target: '¥5.60', risk: '低风险', position: '30%' },
    { rank: '06', name: '太极实业', code: 'sh600667', score: 95, scoreColor: 'bg-blue-500/20 text-blue-400', tags: ['半导体', '平台突破', '筹码密集'], resonance: 3, change: '+10.01%', isRise: true, support: '¥7.15', target: '¥8.40', risk: '中风险', position: '15%' },
  ];

  const currentTopPick = topPicksData[selectedTopIndex];

  return (
    <div className="space-y-6">
      {/* Configuration Header */}
      {/* Unified Strategy & Factor Performance Dashboard */}
      <div className={`surface-card ${showAdvanced ? 'p-6' : 'p-5'} rounded-2xl transition-all duration-500 relative overflow-hidden border border-white/[0.03] shadow-2xl`}>
        {/* Header: Title and Tools */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="space-y-1">
            <h3 className="text-base font-black font-display text-text-primary tracking-[0.1em] uppercase flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-brand-teal/20">
                <SlidersHorizontal size={18} className="text-brand-teal" />
              </div>
              量化多因子策略选股
            </h3>
            <p className="text-[11px] text-text-muted font-medium">通过切换预设策略或手动调配权重，利用多维因子模型精准锁定强势标的</p>
          </div>
          
          <div className="px-4 py-2 bg-black/40 rounded-xl border border-white/5 flex items-center gap-4">
            <div className="text-right">
              <span className="text-[10px] text-text-muted font-bold block uppercase tracking-tighter">TOTAL WEIGHT</span>
              <span className="text-lg font-black font-mono text-brand-teal leading-none">
                {(Object.values(weights) as number[]).reduce((a, b) => a + b, 0)}%
              </span>
            </div>
          </div>
        </div>

        {/* Strategy Selection Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-6">
          {strategies.map(strat => {
            const isActive = activeStrategy === strat.id;
            return (
              <button
                key={strat.id}
                onClick={() => {
                  if (strat.id === 'custom' && activeStrategy === 'custom') {
                    setShowAdvanced(!showAdvanced);
                  } else {
                    handleStrategySelect(strat.id);
                  }
                }}
                className={`group relative py-4 px-1 rounded-xl border transition-all duration-300 flex flex-col items-center justify-center gap-1.5 ${
                  isActive
                    ? 'border-brand-teal/60 bg-brand-teal/10 text-brand-teal shadow-[0_8px_20px_-8px_rgba(77,226,214,0.3)]'
                    : 'border-white/[0.04] bg-white/[0.02] text-text-secondary hover:text-text-primary hover:bg-white/[0.05] hover:border-white/10'
                }`}
              >
                <div className={`transition-transform duration-300 ${isActive ? 'scale-110 text-brand-teal' : 'text-text-muted group-hover:scale-110 group-hover:text-text-primary'}`}>
                  {getStrategyIcon(strat.id, 18)}
                </div>
                <span className="text-[11px] font-black tracking-widest">{strat.name}</span>
                {isActive && (
                  <motion.div
                    layoutId="activeStrategyTab"
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-1 bg-brand-teal rounded-full shadow-[0_0_8px_rgba(77,226,214,0.8)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Factor Performance & Info Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Strategy Insight (4/12) */}
          <div className="lg:col-span-4 bg-black/25 p-5 rounded-2xl border border-white/[0.03] flex flex-col justify-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-brand-teal/40" />
            <span className="text-[10px] font-black text-brand-teal uppercase tracking-[0.15em] mb-2 font-mono block">
              INSIGHT: {strategies.find(s => s.id === activeStrategy)?.name}
            </span>
            <p className="text-xs text-text-secondary leading-relaxed font-medium">
              {strategies.find(s => s.id === activeStrategy)?.desc}
            </p>
          </div>

          {/* Factor Visualization (8/12) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-5 gap-3">
            {[
              { key: 'value', label: '估值', en: 'Val', color: 'from-blue-400 to-blue-600', icon: <TrendingDown size={14} /> },
              { key: 'growth', label: '成长', en: 'Gro', color: 'from-emerald-400 to-emerald-600', icon: <TrendingUp size={14} /> },
              { key: 'quality', label: '质量', en: 'Qua', color: 'from-purple-400 to-purple-600', icon: <ShieldCheck size={14} /> },
              { key: 'momentum', label: '动量', en: 'Mom', color: 'from-orange-400 to-orange-600', icon: <Zap size={14} /> },
              { key: 'sentiment', label: '情绪', en: 'Sen', color: 'from-pink-400 to-pink-600', icon: <Activity size={14} /> }
            ].map((factor) => {
              const val = weights[factor.key as keyof typeof weights];
              return (
                <div key={factor.key} className="bg-white/[0.02] border border-white/[0.05] p-3.5 rounded-2xl flex flex-col justify-between hover:bg-white/[0.04] transition-all group">
                  <div className="flex justify-between items-start mb-3">
                    <div className="text-text-muted group-hover:text-brand-teal transition-colors">
                      {factor.icon}
                    </div>
                    <span className="text-[13px] font-black font-mono text-text-primary">{val}%</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[11px] font-black text-text-primary tracking-tight">{factor.label}</span>
                      <span className="text-[8px] font-bold text-text-muted uppercase tracking-tighter font-mono">{factor.en}</span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${val}%` }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        className={`h-full rounded-full bg-gradient-to-r ${factor.color}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Section: Today's Best Recommendations */}
      <div className="surface-card rounded-2xl border border-white/5 bg-[#0D1117] overflow-hidden shadow-2xl relative">
        <div className="p-6 relative overflow-hidden">
          {/* Subtle Ambient Glow */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center shadow-lg shadow-amber-500/10">
                <Sparkles size={20} className="text-amber-400" />
              </div>
              <div>
                <h3 className="text-lg font-black text-text-primary tracking-[0.1em] uppercase flex items-center gap-2">
                  今日最佳推荐 
                  <span className="px-2 py-0.5 rounded bg-amber-500/10 text-[10px] text-amber-400 border border-amber-400/20 font-mono">QUANT ALPHA</span>
                </h3>
                <p className="text-[11px] text-text-muted font-medium">量化模型多维交叉锁定标的 (Smart Selection Pool)</p>
              </div>
            </div>
            
            <div className="hidden md:flex items-center gap-4">
              <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-lg border border-white/10 text-[10px] font-bold text-text-muted">
                <Zap size={12} className="text-amber-400" /> 
                <span>已扫描标的: 5,280+</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-lg border border-white/10 text-[10px] font-bold text-text-muted">
                <ShieldCheck size={12} className="text-amber-400" />
                <span>策略共振点: {currentTopPick.resonance} 维度</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
            {/* Left Column: Golden Featured Highlight Card */}
            <div className="lg:col-span-5">
              <div className="h-full bg-black/40 rounded-3xl border border-amber-500/20 p-6 relative overflow-hidden flex flex-col justify-between group shadow-2xl">
                {/* Dynamic Gold Accent */}
                <motion.div 
                  animate={{ opacity: [0.05, 0.12, 0.05], scale: [1, 1.2, 1] }}
                  transition={{ duration: 10, repeat: Infinity }}
                  className="absolute -top-32 -left-32 w-80 h-80 bg-amber-500/15 rounded-full blur-[100px] pointer-events-none" 
                />
                
                <div className="relative z-10 space-y-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentTopPick.code}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -15 }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                      className="space-y-6"
                    >
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-[10px] font-black text-amber-400 uppercase tracking-widest shadow-lg shadow-amber-500/5">
                            <Medal size={12} className="fill-amber-400" /> Rank NO.{currentTopPick.rank} 今日首选
                          </div>
                          <h4 className="text-4xl font-black text-text-primary tracking-tight mt-3">{currentTopPick.name}</h4>
                          <p className="text-sm font-mono text-text-muted font-bold tracking-[0.2em] uppercase opacity-60">{currentTopPick.code}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-amber-400/60 font-black block mb-1 uppercase tracking-widest">Resonance Score</span>
                          <span className="text-7xl font-black font-mono text-gradient from-amber-200 via-amber-400 to-amber-600 leading-none tracking-tighter">
                            {currentTopPick.score}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {currentTopPick.tags.map(tag => (
                          <span key={tag} className="px-3 py-1.5 rounded-xl bg-amber-500/5 border border-amber-500/10 text-[10px] text-amber-200/70 font-black tracking-wide shadow-sm flex items-center gap-1.5">
                            <Check size={10} className="text-amber-400" /> {tag}
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: '止损位 (支撑)', value: currentTopPick.support, color: 'text-rose-400', icon: <Target size={12} /> },
                          { label: '目标位 (压力)', value: currentTopPick.target, color: 'text-amber-400', icon: <TrendingUp size={12} /> },
                          { label: '风险等级', value: currentTopPick.risk, color: currentTopPick.risk.includes('低') ? 'text-emerald-400' : 'text-amber-400', icon: <ShieldCheck size={12} /> },
                          { label: '建议仓位', value: currentTopPick.position, color: 'text-text-primary', icon: <Activity size={12} /> }
                        ].map(item => (
                          <div key={item.label} className="p-4 bg-white/[0.03] rounded-2xl border border-white/[0.05] hover:border-amber-500/20 transition-all duration-300">
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <span className="text-text-muted opacity-50">{item.icon}</span>
                              <span className="text-[10px] text-text-muted font-black uppercase tracking-tighter">{item.label}</span>
                            </div>
                            <span className={`text-lg font-black font-mono ${item.color}`}>{item.value}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-between relative z-10">
                  <div className="bg-black/50 p-2.5 px-5 rounded-2xl border border-amber-500/10 shadow-inner">
                    <span className="text-[10px] text-text-muted font-black block uppercase mb-1 tracking-widest opacity-60">PRICE CHANGE</span>
                    <span className={`text-2xl font-black font-mono ${currentTopPick.isRise ? 'text-amber-400' : 'text-rose-400'}`}>
                      {currentTopPick.change}
                    </span>
                  </div>
                  <button className="px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-black rounded-2xl text-[13px] font-black flex items-center gap-2.5 transition-all shadow-xl shadow-amber-500/20 active:scale-95 group">
                    诊断分析报告 <TrendingUp size={18} strokeWidth={3} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive List (Unified) */}
            <div className="lg:col-span-7 flex flex-col h-full">
              <div className="flex items-center justify-between px-1 mb-4">
                <div className="flex items-center gap-2">
                  <Target size={16} className="text-brand-teal" />
                  <span className="text-[12px] font-black text-text-primary uppercase tracking-[0.15em]">共振标的池 (Selection Pool)</span>
                </div>
                <span className="text-[10px] text-text-muted font-bold tracking-widest opacity-60">SORTED BY QUANT MODEL</span>
              </div>

              <div className="flex-1 flex flex-col gap-2">
                {topPicksData.map((item, idx) => {
                  const isActive = idx === selectedTopIndex;
                  return (
                    <motion.div 
                      key={item.rank} 
                      whileHover={{ x: 6 }}
                      onClick={() => setSelectedTopIndex(idx)}
                      className={`flex items-center justify-between px-5 py-3 rounded-2xl transition-all duration-300 cursor-pointer group relative overflow-hidden border ${
                        isActive 
                          ? 'bg-brand-teal/[0.08] border-brand-teal/30 shadow-[0_0_40px_rgba(11,212,164,0.05)] translate-x-2' 
                          : 'bg-white/[0.02] border-white/[0.04] hover:bg-white/[0.05] hover:border-white/10'
                      }`}
                    >
                      {/* Active Indicator Line */}
                      {isActive && (
                        <motion.div 
                          layoutId="activeBarHighlight"
                          className="absolute left-0 top-0 bottom-0 w-1.5 bg-brand-teal shadow-[0_0_15px_rgba(11,212,164,0.8)]" 
                        />
                      )}
                      
                      <div className="flex items-center gap-5 relative z-10">
                        <span className={`text-[11px] font-black font-mono w-14 h-10 flex items-center justify-center rounded-xl transition-all ${
                          isActive ? 'bg-brand-teal text-black shadow-lg shadow-brand-teal/20' : 'bg-black/40 text-text-muted group-hover:text-text-secondary'
                        }`}>
                          NO.{item.rank}
                        </span>
                        <div>
                          <div className="flex items-center gap-2.5 mb-1">
                            <h4 className={`text-lg font-black transition-colors ${isActive ? 'text-brand-teal' : 'text-text-primary'}`}>
                              {item.name}
                            </h4>
                            <span className="font-mono text-[11px] text-text-muted font-bold tracking-widest uppercase opacity-60">{item.code}</span>
                            <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black transition-all border ${isActive ? 'bg-brand-teal/20 text-brand-teal border-brand-teal/30' : 'bg-white/5 text-text-muted border-white/5'}`}>
                              SCORE {item.score}
                            </span>
                          </div>
                          <div className={`text-[10px] font-bold tracking-tight transition-colors flex items-center gap-1.5 ${isActive ? 'text-brand-teal/70' : 'text-text-muted'}`}>
                            <Sparkles size={10} className={isActive ? 'text-brand-teal/70' : 'text-text-muted'} /> {Array.isArray(item.tags) ? item.tags.join(' · ') : item.tags}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-8 relative z-10">
                        <div className="hidden sm:block text-center">
                          <div className={`px-3 py-1 rounded-lg border text-[10px] font-black transition-all ${
                            isActive ? 'bg-brand-teal/10 border-brand-teal/40 text-brand-teal' : 'bg-white/5 border-white/5 text-text-muted'
                          }`}>
                            {item.resonance} RESONANCE
                          </div>
                        </div>
                        <div className="text-right min-w-[85px]">
                          <span className={`text-xl font-black font-mono transition-colors ${isActive ? (item.isRise ? 'text-brand-teal' : 'text-rose-400') : 'text-white'}`}>
                            {item.change}
                          </span>
                        </div>
                        <button 
                          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all border ${
                            isActive 
                              ? 'bg-brand-teal border-transparent text-black shadow-lg shadow-brand-teal/20' 
                              : 'bg-white/5 border-white/10 text-text-muted hover:bg-white/10 hover:text-text-primary'
                          }`}
                        >
                          <Zap size={16} fill={isActive ? "currentColor" : "none"} strokeWidth={2.5} />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Stock Table Filter & List Module */}
      <div className="surface-card rounded-2xl border border-white/5 bg-[#0D1117] overflow-hidden shadow-2xl mt-4">
        {/* Filter Section */}
        <div className="p-4 bg-[#0D1117] border-b border-white/5">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative w-48">
              <Search className="absolute left-3 top-2.5 text-text-muted" size={16} />
              <input
                type="text"
                placeholder="搜索代码、名称或行业..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-[#161B22] border border-[#30363D] rounded-xl py-2.5 pl-9 pr-4 text-xs text-text-primary focus:outline-none focus:border-brand-teal transition-all"
              />
            </div>
            
            <button className="bg-brand-teal hover:bg-brand-teal-dark text-black px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all">
              <Search size={14} /> 搜索
            </button>

            <div className="relative ml-4">
              <select
                value={selectedSector}
                onChange={e => setSelectedSector(e.target.value)}
                className="bg-[#161B22] border border-[#30363D] text-text-secondary text-xs rounded-xl py-2.5 pl-3 pr-10 focus:outline-none focus:border-brand-teal transition-all appearance-none cursor-pointer"
              >
                {sectorsList.map(sec => (
                  <option key={sec} value={sec}>{sec === 'ALL' ? '全部行业' : sec}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-3 pointer-events-none text-text-muted" size={14} />
            </div>

            <div className="relative">
              <select
                value={activeStrategy}
                onChange={e => handleStrategySelect(e.target.value as any)}
                className="bg-[#161B22] border border-[#30363D] text-text-secondary text-xs rounded-xl py-2.5 pl-3 pr-10 focus:outline-none focus:border-brand-teal transition-all appearance-none cursor-pointer flex items-center"
              >
                <option value="comprehensive">综合</option>
                {strategies.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-3 pointer-events-none text-text-muted" size={14} />
            </div>

            <button className="bg-brand-teal hover:bg-brand-teal-dark text-black px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all">
              <Sparkles size={14} /> 选股
            </button>

            <div className="flex items-center gap-2 ml-auto pr-2">
              <div className="w-2 h-2 rounded-full bg-brand-teal animate-pulse" />
              <span className="text-[11px] font-black text-brand-teal tracking-widest uppercase">智能排序已就绪</span>
            </div>
          </div>
        </div>

        {/* Table Section */}
        <div className="p-0 flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse table-fixed">
              <thead>
                <tr className="border-b border-[#30363D]">
                  <th className="py-5 text-[11px] font-black text-[#8B949E] uppercase tracking-widest pl-6 w-[10%]">代码</th>
                  <th className="py-5 text-[11px] font-black text-[#8B949E] uppercase tracking-widest w-[14%]">名称</th>
                  <th className="py-5 text-[11px] font-black text-[#8B949E] uppercase tracking-widest w-[14%]">行业</th>
                  <th className="py-5 text-right text-[11px] font-black text-[#8B949E] uppercase tracking-widest w-[10%]">价格</th>
                  <th className="py-5 text-right text-[11px] font-black text-[#8B949E] uppercase tracking-widest w-[12%]">涨跌幅</th>
                  <th className="py-5 text-right text-[11px] font-black text-[#8B949E] uppercase tracking-widest px-8 w-[12%]">量化因子</th>
                  <th className="py-5 text-center text-[11px] font-black text-[#8B949E] uppercase tracking-widest w-[13%]">综合评分</th>
                  <th className="py-5 text-right text-[11px] font-black text-[#8B949E] uppercase tracking-widest pr-6 w-[15%]">操作</th>
                </tr>
              </thead>
            </table>
          </div>
          <div className="max-h-[520px] overflow-y-auto overflow-x-auto custom-scrollbar pr-1">
            <table className="w-full text-left border-collapse table-fixed">
              <tbody>
                {isTabLoading ? (
                  Array.from({ length: 10 }).map((_, i) => (
                    <tr key={`skeleton-${i}`} className="border-b border-[#30363D]/30 animate-pulse">
                      <td className="py-4 pl-6 w-[10%]"><div className="h-3 w-16 bg-[#161B22] rounded" /></td>
                      <td className="py-4 w-[14%]"><div className="h-3 w-20 bg-[#161B22] rounded" /></td>
                      <td className="py-4 w-[14%]"><div className="h-3 w-14 bg-[#161B22] rounded" /></td>
                      <td className="py-4 text-right w-[10%]"><div className="h-3 w-12 bg-[#161B22] rounded inline-block" /></td>
                      <td className="py-4 text-right w-[12%]"><div className="h-3 w-14 bg-[#161B22] rounded inline-block" /></td>
                      <td className="py-4 text-right px-8 w-[12%]"><div className="h-3 w-10 bg-[#161B22] rounded inline-block" /></td>
                      <td className="py-4 text-center w-[13%]"><div className="h-5 w-16 bg-[#161B22] rounded-full inline-block" /></td>
                      <td className="py-4 text-right pr-6 w-[15%]"><div className="h-6 w-20 bg-[#161B22] rounded-lg inline-block" /></td>
                    </tr>
                  ))
                ) : (
                  filteredStocks.map((stock, idx) => {
                    const isUp = stock.changePercent >= 0;
                    
                    return (
                      <motion.tr
                        key={stock.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: Math.min(idx * 0.03, 0.4) }}
                        className="border-b border-[#30363D]/30 hover:bg-[#161B22] transition-all cursor-pointer group"
                      >
                        <td className="py-5 font-mono text-xs text-[#8B949E] font-medium pl-6 w-[10%] truncate">
                          {stock.code}
                        </td>
                        
                        <td className="py-5 text-xs font-bold text-[#E6EDF3] w-[14%] truncate">
                          {stock.name}
                        </td>
                        
                        <td className="py-5 text-xs text-[#8B949E] w-[14%] truncate">
                          {stock.sector}
                        </td>
                        
                        <td className="py-5 text-right font-mono text-xs font-bold text-[#E6EDF3] w-[10%]">
                          ¥{stock.price.toFixed(2)}
                        </td>
                        
                        <td className="py-5 text-right font-mono text-xs font-black w-[12%]">
                          <span className={`${isUp ? 'text-brand-teal' : 'text-rose-400'}`}>
                            {isUp ? '+' : ''}{stock.changePercent.toFixed(2)}%
                          </span>
                        </td>

                        <td className="py-5 text-right font-mono text-xs text-[#8B949E] px-8 w-[12%]">
                          {stock.pe.toFixed(1)}
                        </td>
                        
                        <td className="py-5 text-center w-[13%]">
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg font-black text-[11px]">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                            {stock.score}
                          </div>
                        </td>

                        <td className="py-5 text-right pr-6 w-[15%]">
                          <div className="flex items-center gap-2 justify-end">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDiagnosedStocks(prev => [...prev, stock.id]);
                                setDiagnoseModalStock(stock);
                              }}
                              className="bg-[#161B22] border border-[#30363D] hover:bg-brand-teal hover:text-black hover:border-transparent text-[#E6EDF3] px-3 py-1.5 rounded-lg text-[9px] font-black transition-all"
                            >
                              分析
                            </button>
                            
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleWatchlist(stock.id);
                              }}
                              className={`p-1.5 rounded-lg transition-colors ${watchlistIds.includes(stock.id) ? 'text-amber-400' : 'text-[#8B949E] hover:text-amber-400'}`}
                            >
                              <Star size={14} fill={watchlistIds.includes(stock.id) ? "currentColor" : "none"} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!isTabLoading && filteredStocks.length === 0 && (
            <div className="text-center py-12 text-xs text-[#8B949E]">
              未找到匹配筛选条件的股票，请尝试调整策略或搜索词。
            </div>
          )}
        </div>
      </div>
      {/* Elegant Technical Diagnostic Modal Drawer */}
      <AnimatePresence>
        {diagnoseModalStock && technicalAnalysis && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="surface-card max-w-[520px] w-full max-h-[90vh] overflow-hidden rounded-3xl border border-border-card/60 shadow-2xl relative flex flex-col"
            >
              {/* Sticky Modal Header */}
              <div className="p-6 pb-4 border-b border-border-card/20 flex justify-between items-start sticky top-0 bg-[#0E1524] z-20">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-brand-teal/15 text-brand-teal border border-brand-teal/20 tracking-widest uppercase font-mono">
                      QUANTUM QUANTATIVE REPORT
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-emerald-500/10 text-[#10b981] border border-emerald-500/20 tracking-wider">
                      AI 智能深度诊断
                    </span>
                  </div>
                  <h3 className="text-xl font-black font-display text-text-primary tracking-tight">
                    {diagnoseModalStock.name}{' '}
                    <span className="text-sm font-mono text-text-muted font-bold">
                      ({diagnoseModalStock.code})
                    </span>
                  </h3>
                </div>
                
                <button
                  onClick={() => setDiagnoseModalStock(null)}
                  className="p-1.5 rounded-xl border border-border-card/40 bg-border-card/25 text-text-muted hover:text-text-primary hover:bg-border-card/50 transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal Body Scroll */}
              <div className="p-6 space-y-6 flex-1 overflow-y-auto scrollbar-hide">
                
                {/* Score Summary Banner */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-border-card/15 p-4 rounded-2xl border border-border-card/25 items-center">
                  <div className="text-center sm:border-r border-border-card/25 space-y-1">
                    <span className="text-[9px] text-text-muted uppercase font-bold block">多因子评级</span>
                    <span className="text-xl font-black font-mono text-brand-teal">
                      {diagnoseModalStock.score >= 90 ? 'AAA 强买' : diagnoseModalStock.score >= 70 ? 'AA 推荐' : diagnoseModalStock.score >= 50 ? 'A 观望' : 'B 减筹'}
                    </span>
                  </div>
                  
                  <div className="text-center sm:border-r border-border-card/25 space-y-1">
                    <span className="text-[9px] text-text-muted uppercase font-bold block">技术平均分</span>
                    <div className="inline-flex items-center gap-1 justify-center">
                      <span className="text-2xl font-black font-mono text-text-primary">
                        {technicalAnalysis.average}
                      </span>
                      <span className="text-[10px] text-text-muted font-bold">/100</span>
                    </div>
                  </div>

                  <div className="text-center sm:border-r border-border-card/25 space-y-1">
                    <span className="text-[9px] text-text-muted uppercase font-bold block">当前报价</span>
                    <div>
                      <span className="text-lg font-black font-mono text-text-primary block">
                        ¥{diagnoseModalStock.price.toFixed(2)}
                      </span>
                      <span className={`inline-flex items-center font-mono text-[10px] font-bold ${diagnoseModalStock.changePercent >= 0 ? 'text-stock-rise' : 'text-stock-fall'}`}>
                        {diagnoseModalStock.changePercent >= 0 ? '+' : ''}{diagnoseModalStock.changePercent.toFixed(2)}%
                      </span>
                    </div>
                  </div>

                  <div className="text-center space-y-1 sm:pl-2">
                    <span className="text-[9px] text-text-muted uppercase font-bold block">操作信号</span>
                    <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border font-black text-[10px] ${diagnoseModalStock.score >= 80 ? 'bg-brand-teal/20 border-brand-teal/30 text-brand-teal' : 'bg-amber-500/10 border-amber-500/20 text-[#fbbf24]'}`}>
                      {diagnoseModalStock.score >= 80 ? (
                        <>
                          <Target size={11} strokeWidth={3} />
                          <span>回调买入</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={11} strokeWidth={3} />
                          <span>等待回调</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* 7-Dimensional Technical Ratings */}
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-text-primary tracking-wider uppercase flex items-center gap-2 border-b border-border-card/10 pb-2">
                    <TrendingUp size={14} className="text-brand-teal" />
                    7 维度技术因子评测
                  </h4>
                  
                  <div className="space-y-4">
                    {technicalAnalysis.items.map(item => {
                      let colorClass = 'bg-yellow-500';
                      let icon = <AlertTriangle size={12} className="text-yellow-400" />;
                      let scoreLabel = '警告';

                      if (item.score >= 90) {
                        colorClass = 'bg-gradient-to-r from-amber-300 to-amber-500 shadow-[0_0_8px_rgba(251,191,36,0.3)]';
                        icon = <Star size={12} className="text-amber-400" />;
                        scoreLabel = '优异';
                      } else if (item.score >= 70) {
                        colorClass = 'bg-gradient-to-r from-blue-400 to-blue-600';
                        icon = <Check size={12} className="text-blue-400" />;
                        scoreLabel = '良性';
                      }

                      // Concise description (first sentence)
                      const conciseDesc = item.desc.split('，')[0] + '。';

                      return (
                        <div key={item.id} className="space-y-1.5 group">
                          <div className="flex justify-between items-center">
                            <div className="flex items-center gap-1.5">
                              {icon}
                              <span className="font-bold text-text-primary text-[11px]">{item.name}</span>
                            </div>
                            <span className="font-mono text-[11px] font-black text-text-primary">{item.score}% <span className="opacity-40 font-sans ml-0.5 font-bold">({scoreLabel})</span></span>
                          </div>
                          
                          <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${item.score}%` }}
                              transition={{ duration: 0.5, delay: 0.1 }}
                              className={`h-full rounded-full ${colorClass}`}
                            />
                          </div>
                          
                          <p className="text-[10px] text-text-muted leading-relaxed opacity-80 group-hover:opacity-100 transition-opacity">
                            {conciseDesc}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Key Price Levels & Stop Loss */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl border border-white/[0.05] bg-white/[0.02] space-y-3">
                    <h4 className="text-[10px] font-black text-text-primary tracking-widest uppercase flex items-center gap-1.5 opacity-60">
                      <TrendingUp size={12} className="text-emerald-400" /> 支撑价位
                    </h4>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-text-muted">支撑1 (5日线)</span>
                        <span className="font-mono font-black text-emerald-400">¥{(diagnoseModalStock.price * 0.98).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-text-muted">支撑2 (20日线)</span>
                        <span className="font-mono font-black text-emerald-500">¥{(diagnoseModalStock.price * 0.95).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="p-4 rounded-2xl border border-white/[0.05] bg-white/[0.02] space-y-3">
                    <h4 className="text-[10px] font-black text-text-primary tracking-widest uppercase flex items-center gap-1.5 opacity-60">
                      <TrendingDown size={12} className="text-rose-400" /> 压力与止损
                    </h4>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-text-muted">压力1 (前高)</span>
                        <span className="font-mono font-black text-rose-500">¥{(diagnoseModalStock.price * 1.05).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-text-muted">止损建议</span>
                        <span className="font-mono font-black text-orange-500">¥{(diagnoseModalStock.price * 0.92).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Structured Comprehensive Advice */}
                <div className="space-y-3">
                  <h4 className="text-[11px] font-black text-brand-teal tracking-widest uppercase flex items-center gap-2">
                    <Cpu size={14} /> 综合多维研判 (Strategy Insights)
                  </h4>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Core Logic */}
                    <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/10 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-400">
                        <Check size={12} strokeWidth={3} />
                        <span className="text-[10px] font-black uppercase tracking-wider">核心逻辑</span>
                      </div>
                      <p className="text-[10px] text-text-secondary leading-relaxed font-medium">
                        {diagnoseModalStock.score >= 80 ? '行业龙头地位稳固，主力资金持续净流入，量价结构健康。' : '当前处于震荡筑底阶段，估值优势明显，等待成交量放大确认。'}
                      </p>
                    </div>

                    {/* Risks */}
                    <div className="p-3.5 rounded-xl bg-rose-500/5 border border-rose-500/10 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-rose-400">
                        <AlertTriangle size={12} strokeWidth={3} />
                        <span className="text-[10px] font-black uppercase tracking-wider">风险关注</span>
                      </div>
                      <ul className="text-[10px] text-text-secondary space-y-1 font-medium list-disc list-inside">
                        <li>短期KDJ指标高位钝化</li>
                        <li>警惕大盘波动带来的系统性回调</li>
                      </ul>
                    </div>

                    {/* Tactics */}
                    <div className="p-3.5 rounded-xl bg-blue-500/5 border border-blue-500/10 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-blue-400">
                        <Target size={12} strokeWidth={3} />
                        <span className="text-[10px] font-black uppercase tracking-wider">操作建议</span>
                      </div>
                      <p className="text-[10px] text-text-secondary leading-relaxed font-medium">
                        分批建仓策略。可在 ¥{(diagnoseModalStock.price * 0.98).toFixed(2)} 附近分批介入，首仓 20%。
                      </p>
                    </div>

                    {/* Target */}
                    <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/10 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-amber-400">
                        <Rocket size={12} strokeWidth={3} />
                        <span className="text-[10px] font-black uppercase tracking-wider">目标与止损</span>
                      </div>
                      <div className="space-y-1 text-[10px] text-text-secondary font-medium">
                        <div className="flex justify-between"><span>第一目标价:</span> <span className="text-amber-400 font-mono">¥{(diagnoseModalStock.price * 1.15).toFixed(2)} (+15%)</span></div>
                        <div className="flex justify-between"><span>硬止损位:</span> <span className="text-rose-400 font-mono">¥{(diagnoseModalStock.price * 0.92).toFixed(2)}</span></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Risk warning */}
                <div className="p-4 rounded-2xl border border-border-card/25 bg-border-card/10 space-y-2">
                  <h4 className="text-xs font-black text-text-primary tracking-wider uppercase flex items-center gap-1.5 text-text-muted">
                    <AlertTriangle size={14} className="text-[#f59e0b]" />
                    风险提示
                  </h4>
                  <p className="text-[11px] text-[#8b949e] leading-relaxed">
                    【量化自律警告】本深度研判诊断报告由智能量化模型系统根据历史数据测算所得，不构成买卖操作邀约。股票市场瞬息万变，需时刻警惕市场系统性风险以及突发行业利空消息对情绪面造成的反噬冲击。炒股有风险，入市需极度谨慎。
                  </p>
                </div>

              </div>

              {/* Modal Footer */}
              <div className="p-6 border-t border-border-card/20 bg-[#0A0F1B] flex gap-4">
                <button
                  onClick={() => {
                    if (diagnoseModalStock) {
                      onToggleWatchlist(diagnoseModalStock.id);
                    }
                  }}
                  className={`flex-1 py-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 ${
                    diagnoseModalStock && watchlistIds.includes(diagnoseModalStock.id)
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-white/5 text-text-primary border border-white/10 hover:bg-white/10'
                  }`}
                >
                  {diagnoseModalStock && watchlistIds.includes(diagnoseModalStock.id) ? (
                    <>
                      <Star size={14} fill="currentColor" />
                      <span>已加入自选</span>
                    </>
                  ) : (
                    <>
                      <Plus size={14} strokeWidth={3} />
                      <span>加入自选</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => setDiagnoseModalStock(null)}
                  className="flex-1 py-3 bg-brand-teal text-black text-xs font-black rounded-xl hover:bg-brand-teal/90 transition-all shadow-lg active:scale-95"
                >
                  关闭报告
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
