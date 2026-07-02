/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { TrendingUp, TrendingDown, ShieldAlert, Cpu, Activity, Award } from 'lucide-react';

interface UnifiedAnalysisCardProps {
  temperature: number;
}

export const UnifiedAnalysisCard: React.FC<UnifiedAnalysisCardProps> = ({ temperature }) => {
  // Determine text and theme styling dynamically based on temperature
  let actionText = "正常持股 不加仓";
  let confidence = 85;
  let trendDesc = "大盘在 3200 点上方获得强支撑。技术指标显示多头排列，量能平稳放大，表明增量资金正在稳步进场。主线板块（芯片半导体、人工智能）处于探底回升走势，中期上行逻辑未变，适合分批吸筹或继续持股。";
  let positionSuggest = "重仓/持股 (6-8成)";
  let tomorrowPrediction = "看涨 (红涨)";
  let isPredictionUp = true;
  let riskWarning = "注意热点板块高位筹码松动风险";
  
  // Custom theme properties for exquisite styling
  let themeColor = "brand-teal";
  let themeGlow = "rgba(45, 212, 191, 0.15)";
  let themeBorder = "border-brand-teal/30";
  let themeText = "text-brand-teal";
  let marketStage = "多头均线排列";

  if (temperature > 70) {
    actionText = "情绪活跃 谨慎追高";
    confidence = 92;
    trendDesc = "大盘多空温度处于高温区间，买盘力量极为强劲，板块轮动显著加速，赚钱效应进入高潮期。但部分题材股短期换手率触及警戒线，追高性价比有所降低，建议持股观望或逢高分批锁定利润。";
    positionSuggest = "中高仓位 (6-8成)";
    tomorrowPrediction = "分化看涨";
    isPredictionUp = true;
    riskWarning = "严防高位题材暴跌及冲高回落";
    
    themeColor = "stock-rise";
    themeGlow = "rgba(226, 75, 74, 0.18)";
    themeBorder = "border-stock-rise/30";
    themeText = "text-stock-rise";
    marketStage = "情绪高潮博弈";
  } else if (temperature < 35) {
    actionText = "情绪低迷 筑底蓄势";
    confidence = 78;
    trendDesc = "大盘缩量整理，恐慌盘基本出清，多空温度计触及偏冷/冰点边缘。历史数据表明此区域均值回归概率极高，属于左侧建仓期。建议保持耐心，分批吸筹被错杀的绩优龙骨。";
    positionSuggest = "轻仓防御 (1-3成)";
    tomorrowPrediction = "震荡筑底";
    isPredictionUp = true;
    riskWarning = "注意业绩不及预期个股杀跌";
    
    themeColor = "blue-400";
    themeGlow = "rgba(96, 165, 250, 0.18)";
    themeBorder = "border-blue-500/30";
    themeText = "text-blue-400";
    marketStage = "极低估值左侧";
  } else if (temperature < 50) {
    actionText = "防守蓄力 控仓观望";
    confidence = 80;
    trendDesc = "大盘处于窄幅震荡整固状态，存量博弈特征明显。热点快速轮动且多为一日游行情，缺乏明确主线。操作上宜多看少动，控制好整体仓位，静待大盘选择方向。";
    positionSuggest = "中低仓位 (3-5成)";
    tomorrowPrediction = "窄幅震荡";
    isPredictionUp = false;
    riskWarning = "避免追涨非主线题材，防范诱多破位";
    
    themeColor = "amber-500";
    themeGlow = "rgba(245, 158, 11, 0.15)";
    themeBorder = "border-amber-500/30";
    themeText = "text-amber-500";
    marketStage = "存量博弈整固";
  }

  return (
    <motion.div
      id="unified-analysis-card"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={`surface-card p-6 rounded-2xl border ${themeBorder} relative overflow-hidden bg-gradient-to-br from-bg-card via-bg-card/95 to-bg-card/90 shadow-xl`}
    >
      {/* Exquisite quantitative background elements */}
      <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: "radial-gradient(#5C6573 1px, transparent 1px)", backgroundSize: "16px 16px" }} />
      
      {/* Neon corner glow matching theme state */}
      <div 
        className="absolute top-0 right-0 w-44 h-44 rounded-full blur-3xl pointer-events-none transition-all duration-500" 
        style={{ background: `radial-gradient(circle, ${themeGlow} 0%, rgba(0,0,0,0) 70%)` }}
      />
      <div 
        className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full blur-2xl pointer-events-none opacity-50" 
        style={{ background: `radial-gradient(circle, ${themeGlow} 0%, rgba(0,0,0,0) 70%)` }}
      />

      {/* Top row: Quant status panel header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 mb-5 pb-4 border-b border-border-card/40 relative z-10">
        <div className="flex items-center gap-2">
          <h3 className="text-xl sm:text-2xl font-black text-text-primary tracking-tight">
            操作建议：<span className={themeText}>{actionText}</span>
          </h3>
        </div>

        {/* Confidence Progress bar */}
        <div className="flex items-center gap-2.5 bg-black/25 px-3 py-2 rounded-xl border border-border-card/30">
          <span className="text-[10px] font-bold font-mono text-text-muted">CONFIDENCE {confidence}%</span>
          <div className="w-20 h-1.5 bg-border-card/40 rounded-full overflow-hidden shrink-0">
            <div 
              className={`h-full bg-${themeColor}`}
              style={{ width: `${confidence}%` }}
            />
          </div>
        </div>
      </div>

      {/* Trend Judgement section */}
      <div className="mb-6 relative z-10">
        <div className="bg-black/15 p-4 rounded-xl border border-border-card/40 relative overflow-hidden">
          
          <div className="flex items-start gap-3">
            <Activity size={15} className={`${themeText} shrink-0 mt-0.5`} />
            <div>
              <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block mb-1">大盘趋势深度研判</span>
              <p className="text-xs text-text-secondary leading-relaxed text-justify font-sans">
                {trendDesc}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bento Box Row: 3 Premium columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 relative z-10">
        
        {/* Bento Card 1: Position */}
        <motion.div
          whileHover={{ y: -2 }}
          className="bg-black/20 p-3.5 rounded-xl border border-border-card/30 hover:border-brand-teal/20 transition-all flex items-center gap-3"
        >
          <div className="h-8 w-8 rounded-lg bg-brand-teal/5 border border-brand-teal/10 flex items-center justify-center shrink-0">
            <Award className="h-4 w-4 text-brand-teal" />
          </div>
          <div>
            <span className="text-[9px] text-text-muted block font-mono tracking-wider">仓位建议 SUGGESTED EXPOSURE</span>
            <span className="text-xs font-bold text-text-primary font-mono block mt-0.5">
              {positionSuggest}
            </span>
          </div>
        </motion.div>

        {/* Bento Card 2: Tomorrow Outlook */}
        <motion.div
          whileHover={{ y: -2 }}
          className={`bg-black/20 p-3.5 rounded-xl border border-border-card/30 hover:${isPredictionUp ? 'border-stock-rise/20' : 'border-stock-fall/20'} transition-all flex items-center gap-3`}
        >
          <div className={`h-8 w-8 rounded-lg ${isPredictionUp ? 'bg-stock-rise/5 border-stock-rise/10 text-stock-rise' : 'bg-stock-fall/5 border-stock-fall/10 text-stock-fall'} border flex items-center justify-center shrink-0`}>
            {isPredictionUp ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
          </div>
          <div>
            <span className="text-[9px] text-text-muted block font-mono tracking-wider">明日预测 TOMORROW PREDICTION</span>
            <span className={`text-xs font-bold font-mono block mt-0.5 ${isPredictionUp ? 'text-stock-rise' : 'text-stock-fall'}`}>
              {tomorrowPrediction}
            </span>
          </div>
        </motion.div>

        {/* Bento Card 3: Risk Alert */}
        <motion.div
          whileHover={{ y: -2 }}
          className="bg-black/20 p-3.5 rounded-xl border border-border-card/30 hover:border-amber-500/20 transition-all flex items-center gap-3"
        >
          <div className="h-8 w-8 rounded-lg bg-amber-500/5 border border-amber-500/10 flex items-center justify-center shrink-0">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[9px] text-text-muted block font-mono tracking-wider">风险提示 RISK ATTENTION</span>
            <span className="text-xs font-bold text-amber-500 block truncate mt-0.5" title={riskWarning}>
              {riskWarning}
            </span>
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
};
