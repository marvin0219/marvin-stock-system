/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { NewsItem, MarketLimits } from '../types';
import { Newspaper, Radio, AlertTriangle, ArrowUpRight, Flame, ShieldAlert, Zap, Landmark, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Info, Plus, LineChart, CheckCircle2, MoreHorizontal, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence, useSpring, useTransform } from 'motion/react';

// Counter component for scrolling numbers
const ScrollingNumber: React.FC<{ value: string; className?: string }> = ({ value, className }) => {
  // Extract number and unit from strings like "+24.8亿" or "3200点"
  const match = value.match(/([+-]?\d+\.?\d*)(.*)/);
  const targetValue = match ? parseFloat(match[1]) : 0;
  const unit = match ? match[2] : '';

  const spring = useSpring(0, { stiffness: 40, damping: 20 });
  const displayValue = useTransform(spring, (latest) => {
    const formatted = latest.toFixed(1);
    return `${formatted.startsWith('-') || formatted.startsWith('+') ? formatted : (targetValue >= 0 ? '+' + formatted : formatted)}${unit}`;
  });

  useEffect(() => {
    spring.set(targetValue);
  }, [targetValue, spring]);

  return <motion.span className={className}>{displayValue}</motion.span>;
};

interface MarketMonitorProps {
  news: NewsItem[];
  limits: MarketLimits;
  onNavigate?: (tabId: any) => void;
  onSelectStock?: (stockId: string) => void;
}

interface MarketReminder {
  id: string;
  type: 'positive' | 'negative';
  category: 'sector' | 'stock' | 'market';
  title: string;
  data: string;
  conclusion: string;
  targetTab: string;
  stockId?: string;
}

const REMINDERS: MarketReminder[] = [
  { id: 'rem_1', type: 'positive', category: 'sector', title: '半导体板块', data: '主力净流入+24.8亿', conclusion: '延续强势', targetTab: 'screener' },
  { id: 'rem_2', type: 'negative', category: 'sector', title: '煤炭电力板块', data: '主力净流出-4.6亿', conclusion: '谨慎观望', targetTab: 'screener' },
  { id: 'rem_3', type: 'positive', category: 'stock', title: '宁德时代', data: '获北向资金净买入+2.1亿', conclusion: '机构增仓', targetTab: 'diagnostics', stockId: '300750' },
  { id: 'rem_4', type: 'positive', category: 'market', title: '上证指数', data: '收复3200点关键位', conclusion: '情绪转暖', targetTab: 'overview' },
  { id: 'rem_5', type: 'negative', category: 'stock', title: '贵州茅台', data: '大单卖出突破日内均价', conclusion: '抛压释放', targetTab: 'diagnostics', stockId: '600519' },
];

interface MonitorSignal {
  id: string;
  time: string;
  stockName: string;
  stockCode: string;
  message: string;
  type: 'rise' | 'fall' | 'warning';
}

const INITIAL_SIGNALS: MonitorSignal[] = [
  { id: 'sig_1', time: '11:29:45', stockName: '宁德时代', stockCode: '300750.SZ', message: '触及日内阻力位 R1 (¥185.50)，换手率 2.45%', type: 'rise' },
  { id: 'sig_2', time: '11:28:10', stockName: '贵州茅台', stockCode: '600519.SH', message: '午盘主力资金持续流入，净买入额超 3.1 亿', type: 'rise' },
  { id: 'sig_3', time: '11:25:32', stockName: '长江电力', stockCode: '600900.SH', message: '触及布林线中轨，出现主力护盘放量买入信号', type: 'warning' },
  { id: 'sig_4', time: '11:21:05', stockName: '中芯国际', stockCode: '688981.SH', message: '成交量能突破15分钟布林带上轨，动量因子爆棚', type: 'rise' },
  { id: 'sig_5', time: '11:15:44', stockName: '科大讯飞', stockCode: '002230.SZ', message: '大单买入突破45.00阻力带，封单量3200手', type: 'rise' }
];

export const MarketMonitor: React.FC<MarketMonitorProps> = ({ news, limits, onNavigate, onSelectStock }) => {
  const [signals, setSignals] = useState<MonitorSignal[]>(INITIAL_SIGNALS);
  const [selectedChannel, setSelectedChannel] = useState<string>('全部');
  const [selectedNewsSentiment, setSelectedNewsSentiment] = useState<string>('all');
  const [unreadNewsIds, setUnreadNewsIds] = useState<Set<string>>(new Set(news.slice(0, 3).map(n => n.id)));
  const [visibleNewsCount, setVisibleNewsCount] = useState(8);
  
  const channels = ['全部', '金叉突破', '主力护盘', '放量突破'];

  // Filter signals based on selected channel
  const filteredSignals = useMemo(() => {
    if (selectedChannel === '全部') return signals;
    return signals.filter(sig => {
      if (selectedChannel === '金叉突破') return sig.type === 'rise';
      if (selectedChannel === '主力护盘') return sig.type === 'warning';
      if (selectedChannel === '放量突破') return sig.message.includes('突破');
      return true;
    });
  }, [signals, selectedChannel]);

  // Reminder Carousel State
  const [currentReminderIdx, setCurrentReminderIdx] = useState(0);
  const [isHoveringReminder, setIsHoveringReminder] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const nextReminder = () => {
    setCurrentReminderIdx((prev) => (prev + 1) % REMINDERS.length);
  };

  const prevReminder = () => {
    setCurrentReminderIdx((prev) => (prev - 1 + REMINDERS.length) % REMINDERS.length);
  };

  useEffect(() => {
    if (!isHoveringReminder) {
      timerRef.current = setInterval(nextReminder, 5000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isHoveringReminder]);

  const handleReminderClick = (reminder: MarketReminder) => {
    if (reminder.targetTab === 'diagnostics' && reminder.stockId && onSelectStock) {
      onSelectStock(reminder.stockId);
    }
    if (onNavigate) {
      onNavigate(reminder.targetTab);
    }
  };

  const handleMarkAllRead = () => {
    setUnreadNewsIds(new Set());
  };

  const handleNewsClick = (id: string) => {
    const newUnread = new Set(unreadNewsIds);
    newUnread.delete(id);
    setUnreadNewsIds(newUnread);
  };

  // Signal Statistics
  const signalStats = useMemo(() => {
    const rise = signals.filter(s => s.type === 'rise').length;
    const warning = signals.filter(s => s.type === 'warning').length;
    const total = signals.length;
    return { rise, warning, total };
  }, [signals]);

  // Periodically insert random trade alerts to simulate live A-share monitoring
  useEffect(() => {
    const alertMessages = [
      { name: '比亚迪', code: '002594.SZ', msg: '分时MACD黄金交叉，量能放大3倍', type: 'rise' as const },
      { name: '工业富联', code: '601138.SH', msg: '突破昨日高位，创近3个月收盘新高', type: 'rise' as const },
      { name: '东方财富', code: '300059.SZ', msg: '券商板块异动拉升，东方财富放量突破15.40', type: 'rise' as const },
      { name: '招商银行', code: '600036.SH', msg: '盘整平台下沿获得强支撑，防御买盘进驻', type: 'warning' as const },
      { name: '贵州茅台', code: '600519.SH', msg: '跌破1545支撑防守位，警惕白酒消费回踩情绪', type: 'fall' as const }
    ];

    const interval = setInterval(() => {
      const randomAlert = alertMessages[Math.floor(Math.random() * alertMessages.length)];
      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
      
      const newSignal: MonitorSignal = {
        id: `sig_${Date.now()}`,
        time: timeStr,
        stockName: randomAlert.name,
        stockCode: randomAlert.code,
        message: randomAlert.msg,
        type: randomAlert.type
      };

      setSignals(prev => [newSignal, ...prev.slice(0, 7)]);
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  const filteredNews = news.filter(item => {
    if (selectedNewsSentiment === 'all') return true;
    return item.sentiment === selectedNewsSentiment;
  });

  return (
    <div className="space-y-6">
      
      {/* 1. Market Reminders Top Banner (Redesigned with A+B style) */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative group"
        onMouseEnter={() => setIsHoveringReminder(true)}
        onMouseLeave={() => setIsHoveringReminder(false)}
      >
        {/* Animated Border Flow (Optional Style B) */}
        <div className="absolute -inset-[1px] bg-gradient-to-r from-brand-teal/40 via-brand-teal to-brand-teal/40 rounded-2xl opacity-30 group-hover:opacity-100 transition-opacity blur-[1px] animate-[flowLight_4s_linear_infinite]" 
             style={{ backgroundSize: '200% 100%' }} />
        
        <div className="surface-card p-5 rounded-2xl border border-white/5 relative overflow-hidden backdrop-blur-xl bg-bg-page/40 shadow-2xl">
          {/* Subtle frosted glass glow */}
          <div className="absolute top-0 right-0 w-64 h-full bg-gradient-to-l from-brand-teal/10 to-transparent pointer-events-none" />
          
          <div className="flex justify-between items-center mb-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="bg-brand-teal/20 p-2 rounded-xl border border-brand-teal/20">
                <ShieldAlert size={18} className="text-brand-teal animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-black font-display text-text-primary uppercase tracking-[0.2em]">重要提醒 · 实时风控中心</h3>
                <p className="text-[10px] text-text-muted/80">A股核心异动与主力资金流向实时播报</p>
              </div>
              <motion.span 
                animate={{ opacity: [1, 0.5, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="ml-2 px-2 py-0.5 bg-rose-500 text-bg-page text-[9px] font-black rounded uppercase"
              >
                高优先级
              </motion.span>
            </div>
            
            <div className="flex items-center gap-5">
              <div className="flex gap-1.5">
                {REMINDERS.map((_, idx) => (
                  <button 
                    key={idx}
                    onClick={() => setCurrentReminderIdx(idx)}
                    className={`w-2 h-2 rounded-full transition-all duration-500 ${currentReminderIdx === idx ? 'bg-brand-teal w-6' : 'bg-white/10 hover:bg-white/20'}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 bg-white/5 p-1 rounded-full border border-white/10">
                <button 
                  onClick={prevReminder}
                  className="p-1.5 hover:bg-white/10 rounded-full transition-all active:scale-90"
                >
                  <ChevronLeft size={16} className="text-text-muted hover:text-brand-teal" />
                </button>
                <span className="text-[10px] font-mono font-black text-text-primary/80 min-w-[32px] text-center">
                  {currentReminderIdx + 1} / {REMINDERS.length}
                </span>
                <button 
                  onClick={nextReminder}
                  className="p-1.5 hover:bg-white/10 rounded-full transition-all active:scale-90"
                >
                  <ChevronRight size={16} className="text-text-muted hover:text-brand-teal" />
                </button>
              </div>
            </div>
          </div>

          <div className="relative h-20">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentReminderIdx}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
                className="absolute inset-0 flex items-center justify-between cursor-pointer group/item"
                onClick={() => handleReminderClick(REMINDERS[currentReminderIdx])}
              >
                <div className="flex items-center gap-8">
                  <div className="flex items-center gap-4">
                    {/* Glowing 3D-style Circle */}
                    <div className={`w-4 h-4 rounded-full relative ${
                      REMINDERS[currentReminderIdx].type === 'positive' 
                        ? 'bg-brand-teal shadow-[0_0_20px_rgba(77,226,214,0.8)]' 
                        : 'bg-rose-500 shadow-[0_0_20px_rgba(239,68,68,0.8)]'
                    }`}>
                      <div className="absolute inset-0 rounded-full animate-ping opacity-20 bg-inherit" />
                    </div>
                    
                    {/* Gradient Label */}
                    <div className={`px-4 py-1.5 rounded-lg text-[11px] font-black uppercase text-white shadow-lg border ${
                      REMINDERS[currentReminderIdx].type === 'positive' 
                        ? 'bg-gradient-to-r from-[#4DE2D6] to-[#3B82F6] border-[#4DE2D6]/40 shadow-brand-teal/20' 
                        : 'bg-gradient-to-r from-[#EF4444] to-[#DC2626] border-rose-500/40 shadow-rose-500/20'
                    }`}>
                      {REMINDERS[currentReminderIdx].type === 'positive' ? '【利好】' : '【利空】'}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-8">
                    <span className="text-2xl font-black font-display text-text-primary group-hover/item:text-brand-teal transition-colors tracking-tighter">
                      {REMINDERS[currentReminderIdx].title}
                    </span>
                    <div className="flex flex-col">
                      <ScrollingNumber 
                        value={REMINDERS[currentReminderIdx].data} 
                        className={`text-3xl font-mono font-black tracking-tighter ${REMINDERS[currentReminderIdx].type === 'positive' ? 'text-brand-teal' : 'text-rose-500'}`}
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-black text-text-muted bg-white/5 px-3 py-1 rounded-xl border border-white/10 uppercase tracking-widest">
                        {REMINDERS[currentReminderIdx].conclusion}
                      </span>
                    </div>
                  </div>
                </div>

                <div className={`flex items-center gap-4 group-hover/item:translate-x-3 transition-transform ${REMINDERS[currentReminderIdx].type === 'positive' ? 'text-brand-teal' : 'text-rose-500'}`}>
                  <motion.div
                    animate={{ y: REMINDERS[currentReminderIdx].type === 'positive' ? [0, -4, 0] : [0, 4, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                  >
                    {REMINDERS[currentReminderIdx].type === 'positive' ? <TrendingUp size={32} /> : <TrendingDown size={32} />}
                  </motion.div>
                  <div className="p-3 bg-white/5 rounded-2xl border border-white/5 opacity-0 group-hover/item:opacity-100 transition-opacity">
                    <ArrowUpRight size={20} className="text-brand-teal" />
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      
      {/* Real-time stock alerts feed */}
      <div className="surface-card p-5 rounded-2xl lg:col-span-2 flex flex-col justify-between space-y-4">
        <div>
          <div className="flex justify-between items-center mb-1">
            <h3 className="text-sm font-black font-display text-text-primary uppercase tracking-[0.1em] flex items-center gap-2">
              <Radio size={18} className="text-brand-teal animate-pulse" />
              A股异动雷达
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-text-muted font-bold">实时监控</span>
              <div className="flex items-center gap-1.5 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-[9px] text-emerald-400 font-mono font-black">LIVE</span>
              </div>
            </div>
          </div>
          <p className="text-[10px] text-text-muted mb-4">秒级捕获大单封锁、突破阻力、支撑漏底等操盘动作</p>
          
          {/* Channel Tabs */}
          <div className="flex gap-1.5 mb-4 overflow-x-auto pb-1 no-scrollbar">
            {channels.map(channel => (
              <button
                key={channel}
                onClick={() => setSelectedChannel(channel)}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-black transition-all border ${
                  selectedChannel === channel 
                    ? 'bg-brand-teal/15 border-brand-teal/40 text-brand-teal shadow-[0_0_10px_rgba(77,226,214,0.1)]' 
                    : 'bg-white/5 border-white/5 text-text-muted hover:border-white/20'
                }`}
              >
                {channel}
              </button>
            ))}
          </div>

          {/* Summary Stats Summary Bar */}
          <div className="flex items-center gap-3 p-3 bg-brand-teal/[0.03] rounded-xl border border-brand-teal/10 mb-4 text-[10px] font-bold text-text-secondary overflow-hidden">
            <span className="text-text-muted uppercase shrink-0">今日统计:</span>
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1 whitespace-nowrap">
                <span className="text-brand-teal">金叉突破</span>
                <span className="text-text-primary font-mono">{signalStats.rise}只</span>
              </div>
              <span className="text-white/10 shrink-0">|</span>
              <div className="flex items-center gap-1 whitespace-nowrap">
                <span className="text-amber-400">主力护盘</span>
                <span className="text-text-primary font-mono">{signalStats.warning}只</span>
              </div>
              <span className="text-white/10 shrink-0">|</span>
              <div className="flex items-center gap-1 whitespace-nowrap">
                <span className="text-text-muted">监控总数</span>
                <span className="text-text-primary font-mono">{signalStats.total}条</span>
              </div>
            </div>
          </div>
        </div>

        {/* Signals feed container */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 h-[420px] custom-scrollbar">
          <AnimatePresence mode="popLayout" initial={false}>
            {filteredSignals.map((sig) => {
              let tagColor = 'border-brand-teal/20 text-brand-teal bg-brand-teal/5';
              let badgeText = '金叉突破';
              
              if (sig.type === 'warning') {
                tagColor = 'border-amber-400/20 text-amber-400 bg-amber-400/5';
                badgeText = '主力护盘';
              } else if (sig.type === 'fall') {
                tagColor = 'border-rose-500/20 text-rose-500 bg-rose-500/5';
                badgeText = '抛压支撑';
              }

              return (
                <motion.div
                  key={sig.id}
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white/5 border border-white/5 rounded-2xl p-4 space-y-2 group relative"
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-black text-text-muted/60 bg-white/5 px-1.5 py-0.5 rounded">
                        {sig.time}
                      </span>
                      <span className="text-sm font-black text-text-primary">{sig.stockName}</span>
                      <span className="text-[10px] font-mono text-text-muted/80">{sig.stockCode}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-md border ${tagColor}`}>
                        {badgeText}
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-between items-end gap-4">
                    <p className="text-xs text-text-secondary leading-relaxed font-bold flex-1">{sig.message}</p>
                    <div className="flex gap-2 shrink-0">
                      <button 
                        onClick={() => onSelectStock?.(sig.stockCode.split('.')[0])}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-teal/10 hover:bg-brand-teal/20 text-brand-teal rounded-lg border border-brand-teal/20 transition-all active:scale-95 text-[10px] font-black"
                      >
                        <LineChart size={12} />
                        详情
                      </button>
                      <button className="p-1.5 bg-white/5 hover:bg-white/10 text-text-muted hover:text-text-primary rounded-lg border border-white/5 transition-all active:scale-95">
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {filteredSignals.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 bg-white/[0.02] rounded-2xl border border-white/5 border-dashed">
              <Info size={32} className="text-text-muted mb-3 opacity-20" />
              <p className="text-xs text-text-muted font-bold">该频道下暂无实时异动</p>
            </div>
          )}
        </div>

        <div className="bg-brand-teal/5 p-4 rounded-2xl flex items-center gap-3 text-[10px] text-text-muted border border-brand-teal/10">
          <Zap size={16} className="text-brand-teal shrink-0" />
          <span className="font-bold">支持自定义添加警戒条件，达到点位后即刻在状态栏弹出警告。</span>
        </div>
      </div>

      {/* Breaking News Feed */}
      <div className="surface-card p-5 rounded-2xl lg:col-span-3 flex flex-col justify-between space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-4">
            <div>
              <h3 className="text-sm font-black font-display text-text-primary uppercase tracking-[0.1em] flex items-center gap-2">
                <Newspaper size={18} className="text-brand-teal" />
                机构电讯速递 (财联社/证券时报)
              </h3>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-[10px] text-text-muted">权威新闻实时抓取</span>
                {unreadNewsIds.size > 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-brand-teal rounded-full animate-pulse" />
                    <span className="text-[10px] text-brand-teal font-black">{unreadNewsIds.size}条未读</span>
                  </div>
                )}
              </div>
            </div>
            {unreadNewsIds.size > 0 && (
              <button 
                onClick={handleMarkAllRead}
                className="text-[10px] font-black text-text-muted hover:text-brand-teal flex items-center gap-1 bg-white/5 px-2.5 py-1 rounded-lg border border-white/5 transition-all"
              >
                <CheckCircle2 size={12} /> 一键已读
              </button>
            )}
          </div>
          
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 relative">
            {['all', 'positive', 'negative'].map((tab) => (
              <button
                key={tab}
                onClick={() => setSelectedNewsSentiment(tab)}
                className={`relative z-10 px-4 py-1.5 text-[10px] font-black rounded-lg transition-all ${
                  selectedNewsSentiment === tab ? 'text-bg-page' : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {tab === 'all' ? '全部' : tab === 'positive' ? '利好' : '利空'}
                {selectedNewsSentiment === tab && (
                  <motion.div 
                    layoutId="news-tab-bg"
                    className={`absolute inset-0 rounded-lg -z-10 ${
                      tab === 'all' ? 'bg-brand-teal' : tab === 'positive' ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* News list */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 h-[420px] custom-scrollbar">
          {filteredNews.slice(0, visibleNewsCount).map((item, idx) => {
            const isPositive = item.sentiment === 'positive';
            const isNegative = item.sentiment === 'negative';
            const isUnread = unreadNewsIds.has(item.id);
            
            let sentimentBadge = '中性';
            let sentimentColor = 'bg-text-muted/10 text-text-muted border-text-muted/20';
            if (isPositive) {
              sentimentBadge = '利好';
              sentimentColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
            } else if (isNegative) {
              sentimentBadge = '利空';
              sentimentColor = 'bg-rose-500/10 text-rose-400 border-rose-500/20';
            }

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                className={`group p-4 rounded-2xl border transition-all flex gap-4 ${
                  isUnread ? 'bg-brand-teal/[0.03] border-brand-teal/20' : 'bg-white/[0.01] border-white/5'
                }`}
              >
                <div className="flex flex-col items-center justify-center shrink-0 w-14 text-center border-r border-white/5 pr-4">
                  {isUnread && <div className="w-2 h-2 bg-brand-teal rounded-full mb-1.5 shadow-[0_0_8px_rgba(77,226,214,0.6)]" />}
                  <span className="text-xs font-mono font-black text-text-primary">{item.time}</span>
                  <span className="text-[9px] text-text-muted font-bold block mt-1 uppercase opacity-60">{item.source}</span>
                </div>

                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg border ${sentimentColor}`}>
                      {sentimentBadge}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border border-white/10 text-text-muted`}>
                      {item.impact === 'high' ? '核心影响' : item.impact === 'medium' ? '中度影响' : '轻微影响'}
                    </span>
                    
                    {/* Mock Tags */}
                    <div className="flex gap-1.5">
                      {['#半导体', '#宁德时代'].map(tag => (
                        <span key={tag} className="text-[10px] font-black text-brand-teal/80 hover:text-brand-teal transition-colors">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  <h4 className={`text-sm font-black leading-relaxed transition-colors ${isUnread ? 'text-text-primary' : 'text-text-primary/60 group-hover:text-text-primary'}`}>
                    {item.title}
                  </h4>
                  
                  <div className="flex justify-between items-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-text-muted font-bold">查看详情</span>
                      <ArrowUpRight size={14} className="text-brand-teal" />
                    </div>
                    <button className="p-1.5 hover:bg-white/5 rounded-lg transition-all">
                      <MoreHorizontal size={14} className="text-text-muted" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}

          {filteredNews.length > visibleNewsCount && (
            <button 
              onClick={() => setVisibleNewsCount(prev => prev + 5)}
              className="w-full py-4 text-[11px] font-black text-text-muted hover:text-brand-teal transition-all flex items-center justify-center gap-2 bg-white/5 rounded-2xl border border-white/5 hover:border-brand-teal/20 group"
            >
              加载更多新闻 <ChevronDown size={14} className="group-hover:translate-y-0.5 transition-transform" />
            </button>
          )}

          {filteredNews.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 bg-white/5 rounded-2xl border border-white/5 border-dashed">
              <Info size={32} className="text-text-muted mb-3 opacity-20" />
              <p className="text-xs text-text-muted font-bold">未搜寻到匹配该情绪等级的新闻速递</p>
            </div>
          )}
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center gap-4 text-[10px] text-text-muted">
          <Landmark size={20} className="text-brand-teal shrink-0 opacity-80" />
          <span className="font-bold leading-relaxed">每日大盘资讯数据在收盘后持续更新，便于多维量化复盘和自选股对齐。</span>
        </div>
      </div>
    </div>
  </div>
  );
};
