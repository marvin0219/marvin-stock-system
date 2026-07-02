/**
 * API服务层 — 封装所有后端接口调用
 *
 * 开发模式：后端运行在 http://localhost:8000
 * 生产模式：Nginx 反向代理 /api/ → 后端
 */

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

// ── 类型定义（与后端数据格式一致） ──

export interface MarketIndex {
  id: string;
  name: string;
  code: string;
  value: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  volume: string;
  sparkline: number[];
}

export interface StockTicker {
  id: string;
  name: string;
  code: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  turnover: string;
  pe: number;
  pb: number;
  dividendYield: number;
  marketCap: string;
  sector: string;
  sparkline: number[];
  factors: {
    value: number;
    growth: number;
    quality: number;
    momentum: number;
    sentiment: number;
  };
  score: number;
}

export interface SectorItem {
  id: string;
  name: string;
  changePercent: number;
  leadStock: string;
  leadStockChange: number;
  capitalInflow: string;
}

export interface NewsItem {
  id: string;
  title: string;
  time: string;
  source: string;
  sentiment: "positive" | "negative" | "neutral";
  impact: "high" | "medium" | "low";
}

export interface MarketLimits {
  upLimit: number;
  downLimit: number;
  riseCount: number;
  fallCount: number;
  neutralCount: number;
}

export interface PortfolioStock extends StockTicker {
  costPrice: number;
  amount: number;
  targetPrice: number;
  stopLossPrice: number;
  positionStatus: "holding" | "profit" | "loss";
  addedDate: string;
  source: "multi-factor" | "trend" | "volume" | "ai" | "manual";
  modelScore: number;
}

export interface PortfolioSummary {
  totalAsset: number;
  todayProfit: number;
  todayProfitRate: number;
  totalProfitRate: number;
  stockCount: number;
  holdingCount: number;
  alertCount: number;
}

export interface ModelStats {
  totalPicks: number;
  winRate: number;
  avgProfit: number;
  maxProfit: number;
  maxLoss: number;
  monthlyTrend: { date: string; profit: number }[];
}

export interface ClosedPosition {
  id: string;
  name: string;
  code: string;
  source: string;
  buyDate: string;
  buyPrice: number;
  sellDate: string;
  sellPrice: number;
  amount: number;
  profitRate: number;
  profitAmount: number;
  reason: "profit" | "loss" | "manual";
}

export interface TimelineEvent {
  id: string;
  date: string;
  type: "manual" | "ai" | "buy" | "add" | "sell" | "alert";
  title: string;
  content: string;
}

export interface StockReview {
  stockId: string;
  buyLogic: string;
  currentJudgment: string;
  nextWeekFocus: string;
  riskTips: string;
  lastReviewDate: string;
  timeline: TimelineEvent[];
}

export interface StockAnalysis {
  stockId: string;
  stockName: string;
  stockCode: string;
  currentPrice: number;
  supportResistance: {
    r2: number;
    r1: number;
    s1: number;
    s2: number;
  };
  technical: Record<string, { score: number; status: string; description: string }>;
  factors: StockTicker["factors"];
  overallScore: number;
  recommendation: string;
  confidenceRate: number;
}

// ── 通用请求函数 ──

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    throw new Error(`API错误: ${res.status} ${res.statusText}`);
  }
  const json = await res.json();
  return json.data as T;
}

async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`API错误: ${res.status} ${res.statusText}`);
  }
  const json = await res.json();
  return json.data as T;
}

// ── 市场行情 ──

export function getMarketIndices(): Promise<MarketIndex[]> {
  return apiGet<MarketIndex[]>("/api/market/indices");
}

export function getMarketLimits(): Promise<MarketLimits> {
  return apiGet<MarketLimits>("/api/market/limits");
}

export function getSectors(): Promise<SectorItem[]> {
  return apiGet<SectorItem[]>("/api/market/sectors");
}

export function getNews(sentiment?: string, limit = 20): Promise<NewsItem[]> {
  const params = new URLSearchParams();
  if (sentiment) params.set("sentiment", sentiment);
  params.set("limit", String(limit));
  return apiGet<NewsItem[]>(`/api/market/news?${params}`);
}

// ── 个股分析 ──

export function getStocks(sector?: string, sortBy = "score", limit = 50): Promise<StockTicker[]> {
  const params = new URLSearchParams({ sort_by: sortBy, limit: String(limit) });
  if (sector) params.set("sector", sector);
  return apiGet<StockTicker[]>(`/api/stocks?${params}`);
}

export function getStock(stockId: string): Promise<StockTicker> {
  return apiGet<StockTicker>(`/api/stocks/${stockId}`);
}

export function getStockAnalysis(stockId: string): Promise<StockAnalysis> {
  return apiGet<StockAnalysis>(`/api/stocks/${stockId}/analysis`);
}

export function searchStocks(keyword: string): Promise<StockTicker[]> {
  return apiGet<StockTicker[]>(`/api/stocks/search/${encodeURIComponent(keyword)}`);
}

// ── 持仓管理 ──

export function getPortfolioStocks(source?: string, status?: string): Promise<PortfolioStock[]> {
  const params = new URLSearchParams();
  if (source) params.set("source", source);
  if (status) params.set("status", status);
  return apiGet<PortfolioStock[]>(`/api/portfolio/stocks?${params}`);
}

export function getPortfolioSummary(): Promise<PortfolioSummary> {
  return apiGet<PortfolioSummary>("/api/portfolio/summary");
}

export function getWatchlist(): Promise<WatchlistItem[]> {
  return apiGet<WatchlistItem[]>("/api/portfolio/watchlist");
}

export function getModelStats(): Promise<ModelStats> {
  return apiGet<ModelStats>("/api/portfolio/model-stats");
}

export function getHistory(source?: string, reason?: string): Promise<ClosedPosition[]> {
  const params = new URLSearchParams();
  if (source) params.set("source", source);
  if (reason) params.set("reason", reason);
  return apiGet<ClosedPosition[]>(`/api/portfolio/history?${params}`);
}

export function getStockReview(stockId: string): Promise<StockReview> {
  return apiGet<StockReview>(`/api/portfolio/review/${stockId}`);
}

export function saveStockReview(stockId: string, review: Partial<StockReview>): Promise<unknown> {
  return apiPost(`/api/portfolio/review/${stockId}`, review);
}

export function triggerAIReview(stockId: string): Promise<StockReview> {
  return apiPost<StockReview>(`/api/portfolio/ai-review/${stockId}`);
}

export interface WatchlistItem {
  id: string;
  stockId: string;
  stockName: string;
  stockCode: string;
  addedPrice: number;
  currentPrice: number;
}
