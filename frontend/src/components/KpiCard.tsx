/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { MarketIndex } from '../types';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { motion } from 'motion/react';

interface KpiCardProps {
  index: MarketIndex;
  onClick?: () => void;
  isSelected?: boolean;
}

export const KpiCard: React.FC<KpiCardProps> = ({ index, onClick, isSelected }) => {
  const isUp = index.change >= 0;
  
  // Calculate SVG sparkline path
  const minVal = Math.min(...index.sparkline);
  const maxVal = Math.max(...index.sparkline);
  const range = maxVal - minVal || 1;
  
  const width = 120;
  const height = 40;
  const points = index.sparkline.map((val, i) => {
    const x = (i / (index.sparkline.length - 1)) * width;
    // invert y so higher value is at the top of SVG
    const y = height - ((val - minVal) / range) * (height - 8) - 4;
    return `${x},${y}`;
  }).join(' ');

  return (
    <motion.div
      id={`kpi-card-${index.id}`}
      whileHover={{ y: -3, scale: 1.01 }}
      onClick={onClick}
      className={`surface-card p-4 rounded-2xl cursor-pointer transition-all duration-300 relative overflow-hidden ${
        isSelected ? 'ring-2 ring-brand-teal bg-card-hover glow-teal-sm' : 'hover:border-brand-teal/40'
      }`}
    >
      {/* Decortative big background icon */}
      <div className="absolute right-2 bottom-0 text-text-primary/2 pointer-events-none">
        {isUp ? (
          <TrendingUp size={84} strokeWidth={1} />
        ) : (
          <TrendingDown size={84} strokeWidth={1} />
        )}
      </div>

      <div className="flex justify-between items-start mb-2">
        <div>
          <span className="text-[11px] font-semibold text-text-secondary tracking-[0.08em] uppercase block">
            {index.name}
          </span>
          <span className="text-xs font-mono text-text-muted">{index.code}</span>
        </div>
        
        {/* Sparkline trend */}
        <div className="h-10 w-[120px] relative z-10">
          <svg className="w-full h-full overflow-visible">
            <polyline
              fill="none"
              stroke={isUp ? '#E24B4A' : '#3FB950'}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
            />
            {/* Soft gradient fill under sparkline */}
            <path
              d={`M0,${height} L${points} L${width},${height} Z`}
              fill={isUp ? 'rgba(226,75,74,0.06)' : 'rgba(63,185,80,0.06)'}
            />
          </svg>
        </div>
      </div>

      <div className="flex items-baseline justify-between mt-3 relative z-10">
        <span className="text-2xl font-bold font-mono text-text-primary tracking-tight">
          {index.value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
        
        <div className={`flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
          isUp ? 'bg-stock-rise/10 text-stock-rise' : 'bg-stock-fall/10 text-stock-fall'
        }`}>
          <span>{isUp ? '↗' : '↘'}</span>
          <span>{isUp ? '+' : ''}{index.changePercent.toFixed(2)}%</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-border-card/40 text-[10px] text-text-secondary font-mono">
        <div>
          <span className="text-text-muted">最高: </span>
          <span className={isUp ? 'text-stock-rise' : 'text-text-secondary'}>{index.high.toFixed(1)}</span>
        </div>
        <div className="text-right">
          <span className="text-text-muted">成交: </span>
          <span>{index.volume}</span>
        </div>
      </div>
    </motion.div>
  );
};
