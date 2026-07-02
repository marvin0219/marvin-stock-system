#!/usr/bin/env python3.13
"""
MARVIN 智能看盘系统 - 后端API服务
数据来源：AkShare 免费数据源（盘中实时 + 每日收盘后归档）

启动：python3 server.py
访问：http://localhost:8000/api/health
"""

import http.server
import json
import re
import urllib.parse
import os
import sys
from datetime import datetime

# ── 路径配置 ──
PROJECT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PROJECT_DIR)

PORT = int(os.environ.get("PORT", 8000))

# ── 导入数据服务 ──
_USE_MOCK = os.environ.get("MOCK", "0") == "1"

try:
    import dataservice as ds
    print("[Server] 数据服务已加载 (dataservice.py)")
except ImportError as e:
    print(f"[Server] 数据服务加载失败: {e}, 使用 Mock 模式")
    _USE_MOCK = True


# ─────────────────────────────────────────────────────────
# Mock 数据（仅在 AkShare 不可用时使用）
# ─────────────────────────────────────────────────────────

MOCK_INDICES = [
    {"id": "sh", "name": "上证指数", "code": "000001.SH", "value": 3245.85, "change": 18.52, "changePercent": 0.57, "high": 3256.12, "low": 3221.40, "volume": "3428.5亿", "sparkline": [3221, 3230, 3225, 3238, 3242, 3249, 3240, 3245, 3248, 3245.85]},
    {"id": "sz", "name": "深证成指", "code": "399001.SZ", "value": 10452.32, "change": 82.50, "changePercent": 0.80, "high": 10490.15, "low": 10325.40, "volume": "4250.2亿", "sparkline": [10325, 10360, 10340, 10390, 10420, 10410, 10450, 10430, 10460, 10452.32]},
    {"id": "cyb", "name": "创业板指", "code": "399006.SZ", "value": 2110.45, "change": 25.32, "changePercent": 1.21, "high": 2125.60, "low": 2080.12, "volume": "1980.1亿", "sparkline": [2080, 2095, 2088, 2102, 2115, 2100, 2120, 2112, 2118, 2110.45]},
    {"id": "kc50", "name": "科创50", "code": "000688.SH", "value": 948.12, "change": 14.28, "changePercent": 1.53, "high": 955.40, "low": 931.25, "volume": "562.4亿", "sparkline": [931, 936, 934, 942, 945, 938, 951, 946, 950, 948.12]},
]

MOCK_SECTORS = [
    {"id": "sec_1", "name": "半导体芯片", "changePercent": 2.85, "leadStock": "中芯国际", "leadStockChange": 4.12, "capitalInflow": "24.8亿"},
    {"id": "sec_2", "name": "人工智能AI", "changePercent": 2.41, "leadStock": "科大讯飞", "leadStockChange": 5.62, "capitalInflow": "18.2亿"},
    {"id": "sec_3", "name": "新能源汽车", "changePercent": 1.15, "leadStock": "宁德时代", "leadStockChange": 1.85, "capitalInflow": "12.5亿"},
    {"id": "sec_4", "name": "白酒消费", "changePercent": -0.42, "leadStock": "贵州茅台", "leadStockChange": -0.31, "capitalInflow": "-3.1亿"},
    {"id": "sec_5", "name": "生物医药", "changePercent": 0.95, "leadStock": "迈瑞医疗", "leadStockChange": 2.15, "capitalInflow": "6.8亿"},
    {"id": "sec_6", "name": "中信证券/券商", "changePercent": 1.78, "leadStock": "东方财富", "leadStockChange": 3.24, "capitalInflow": "15.4亿"},
    {"id": "sec_7", "name": "煤炭电力", "changePercent": -0.85, "leadStock": "长江电力", "leadStockChange": -0.52, "capitalInflow": "-4.6亿"},
    {"id": "sec_8", "name": "军工装备", "changePercent": 1.22, "leadStock": "中航光电", "leadStockChange": 2.45, "capitalInflow": "5.2亿"},
]

MOCK_STOCKS = [
    {"id": "601138", "name": "工业富联", "code": "601138.SH", "price": 24.35, "change": 1.15, "changePercent": 4.96, "volume": 45800000, "turnover": "11.1亿", "pe": 15.2, "pb": 2.9, "dividendYield": 3.12, "marketCap": "4836亿", "sector": "人工智能AI", "sparkline": [23.1, 23.4, 23.2, 23.7, 24.0, 23.8, 24.2, 23.9, 24.1, 24.35], "score": 96},
    {"id": "600519", "name": "贵州茅台", "code": "600519.SH", "price": 1545.00, "change": 12.50, "changePercent": 0.81, "volume": 1820000, "turnover": "28.1亿", "pe": 25.4, "pb": 6.8, "dividendYield": 2.85, "marketCap": "1.94万亿", "sector": "白酒消费", "sparkline": [1532, 1538, 1540, 1537, 1542, 1539, 1545, 1542, 1548, 1545.00], "score": 94},
    {"id": "300750", "name": "宁德时代", "code": "300750.SZ", "price": 185.50, "change": 3.38, "changePercent": 1.85, "volume": 12450000, "turnover": "23.1亿", "pe": 16.8, "pb": 4.2, "dividendYield": 1.95, "marketCap": "8150亿", "sector": "新能源汽车", "sparkline": [181.2, 182.5, 181.9, 183.0, 184.2, 183.5, 184.8, 183.9, 185.0, 185.50], "score": 88},
    {"id": "002475", "name": "立讯精密", "code": "002475.SZ", "price": 32.15, "change": 1.12, "changePercent": 3.61, "volume": 32100000, "turnover": "10.3亿", "pe": 19.5, "pb": 3.8, "dividendYield": 0.85, "marketCap": "2280亿", "sector": "半导体芯片", "sparkline": [30.5, 30.9, 31.2, 30.8, 31.5, 31.1, 31.8, 31.4, 32.0, 32.15], "score": 85},
    {"id": "002594", "name": "比亚迪", "code": "002594.SZ", "price": 248.12, "change": 5.82, "changePercent": 2.40, "volume": 8120000, "turnover": "20.1亿", "pe": 18.2, "pb": 4.8, "dividendYield": 1.25, "marketCap": "7220亿", "sector": "新能源汽车", "sparkline": [241.5, 243.0, 242.1, 244.5, 246.0, 245.2, 247.1, 245.9, 247.8, 248.12], "score": 82},
    {"id": "688981", "name": "中芯国际", "code": "688981.SH", "price": 52.80, "change": 2.09, "changePercent": 4.12, "volume": 24500000, "turnover": "12.9亿", "pe": 45.1, "pb": 3.1, "dividendYield": 0.50, "marketCap": "4185亿", "sector": "半导体芯片", "sparkline": [50.5, 51.2, 50.8, 51.6, 52.1, 51.5, 52.5, 52.0, 52.6, 52.80], "score": 75},
    {"id": "002230", "name": "科大讯飞", "code": "002230.SZ", "price": 45.12, "change": 2.40, "changePercent": 5.62, "volume": 18500000, "turnover": "8.3亿", "pe": 95.4, "pb": 4.5, "dividendYield": 0.22, "marketCap": "1043亿", "sector": "人工智能AI", "sparkline": [42.5, 43.1, 42.8, 43.6, 44.2, 43.5, 44.8, 44.1, 44.9, 45.12], "score": 73},
    {"id": "002415", "name": "海康威视", "code": "002415.SZ", "price": 34.20, "change": 0.45, "changePercent": 1.33, "volume": 15400000, "turnover": "5.2亿", "pe": 18.5, "pb": 3.2, "dividendYield": 2.15, "marketCap": "3200亿", "sector": "人工智能AI", "sparkline": [33.5, 33.8, 33.6, 34.0, 34.2, 33.9, 34.3, 34.1, 34.2, 34.20], "score": 71},
    {"id": "603259", "name": "药明康德", "code": "603259.SH", "price": 55.42, "change": -1.25, "changePercent": -2.21, "volume": 12400000, "turnover": "6.8亿", "pe": 14.2, "pb": 2.5, "dividendYield": 1.85, "marketCap": "1640亿", "sector": "生物医药", "sparkline": [56.5, 56.1, 56.4, 55.8, 56.0, 55.5, 55.9, 55.3, 55.6, 55.42], "score": 70},
    {"id": "600036", "name": "招商银行", "code": "600036.SH", "price": 32.15, "change": 0.15, "changePercent": 0.47, "volume": 22400000, "turnover": "7.2亿", "pe": 5.8, "pb": 0.78, "dividendYield": 6.10, "marketCap": "8105亿", "sector": "白酒消费", "sparkline": [31.9, 32.0, 31.8, 32.1, 32.2, 32.0, 32.3, 32.1, 32.2, 32.15], "score": 66},
]

MOCK_NEWS = [
    {"id": "n1", "title": "【利好】六部门联合发文，出台人工智能高水平应用支持政策", "time": "11:20", "source": "财联社", "sentiment": "positive", "impact": "high"},
    {"id": "n2", "title": "商务部：上周全国食用农产品市场价格环比下降0.5%", "time": "11:05", "source": "新华社", "sentiment": "neutral", "impact": "low"},
    {"id": "n3", "title": "多家新能源车企发布6月交付数据：比亚迪再创历史新高", "time": "10:45", "source": "证券时报", "sentiment": "positive", "impact": "medium"},
    {"id": "n4", "title": "【预警】某大宗商品供应链企业暴雷，部分银行信托敞口受波及", "time": "10:15", "source": "第一财经", "sentiment": "negative", "impact": "high"},
    {"id": "n5", "title": "半导体晶圆代工巨头宣布三季度订单全满", "time": "09:42", "source": "财联社", "sentiment": "positive", "impact": "high"},
    {"id": "n6", "title": "主力资金早盘净流入半导体、计算机和通信板块", "time": "09:35", "source": "同花顺", "sentiment": "neutral", "impact": "medium"},
]


# ─────────────────────────────────────────────────────────
# 路由处理器
# ─────────────────────────────────────────────────────────

def json_response(handler, data, status=200):
    body = json.dumps(data, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type")
    handler.end_headers()
    handler.wfile.write(body)


def parse_query(path):
    parsed = urllib.parse.urlparse(path)
    params = urllib.parse.parse_qs(parsed.query)
    return {k: v[0] if len(v) == 1 else v for k, v in params.items()}, parsed.path


def read_body(handler):
    length = int(handler.headers.get("Content-Length", 0))
    if length > 0:
        body = handler.rfile.read(length)
        try:
            return json.loads(body)
        except Exception:
            return {}
    return {}


# ── 路由表 ──

ROUTES = {}

def route(pattern, methods=None):
    if methods is None:
        methods = ["GET"]
    def decorator(func):
        ROUTES[(pattern, tuple(methods))] = func
        return func
    return decorator


@route(r"^/api/health$")
def health(handler, match, params, body):
    data_source = "akshare" if not _USE_MOCK else "mock"
    return json_response(handler, {"data": {
        "status": "ok",
        "dataSource": data_source,
        "timestamp": datetime.now().isoformat(),
    }})


# ═══════════════════════════════════════
# 市场行情 API
# ═══════════════════════════════════════

@route(r"^/api/market/indices$")
def market_indices(handler, match, params, body):
    if _USE_MOCK:
        return json_response(handler, {"data": MOCK_INDICES})
    data = ds.get_indices()
    return json_response(handler, {"data": data})


@route(r"^/api/market/limits$")
def market_limits(handler, match, params, body):
    if _USE_MOCK:
        return json_response(handler, {"data": {"upLimit": 58, "downLimit": 8, "riseCount": 3120, "fallCount": 1540, "neutralCount": 420}})
    data = ds.get_limits()
    return json_response(handler, {"data": data})


@route(r"^/api/market/sectors$")
def market_sectors(handler, match, params, body):
    if _USE_MOCK:
        return json_response(handler, {"data": MOCK_SECTORS})
    data = ds.get_sectors()
    return json_response(handler, {"data": data})


@route(r"^/api/market/news$")
def market_news(handler, match, params, body):
    if _USE_MOCK:
        news = list(MOCK_NEWS)
        sentiment = params.get("sentiment")
        if sentiment:
            news = [n for n in news if n["sentiment"] == sentiment]
        limit = int(params.get("limit", 20))
        return json_response(handler, {"data": news[:limit]})
    sentiment = params.get("sentiment")
    limit = int(params.get("limit", 20))
    news = ds.get_news(limit=limit)
    if sentiment:
        news = [n for n in news if n["sentiment"] == sentiment]
    return json_response(handler, {"data": news})


# ═══════════════════════════════════════
# 个股 API
# ═══════════════════════════════════════

@route(r"^/api/stocks$")
def list_stocks(handler, match, params, body):
    if _USE_MOCK:
        stocks = list(MOCK_STOCKS)
        sort_by = params.get("sort_by", "score")
        limit = int(params.get("limit", 50))
        if sort_by == "score":
            stocks.sort(key=lambda s: s["score"], reverse=True)
        elif sort_by == "changePercent":
            stocks.sort(key=lambda s: s["changePercent"], reverse=True)
        return json_response(handler, {"data": stocks[:limit], "total": len(stocks)})

    stocks = ds.get_spot_data()
    sort_by = params.get("sort_by", "changePercent")
    limit = int(params.get("limit", 50))

    if sort_by == "changePercent":
        stocks = sorted(stocks, key=lambda s: s["changePercent"], reverse=True)
    elif sort_by == "volume":
        stocks = sorted(stocks, key=lambda s: s.get("volume", 0), reverse=True)
    elif sort_by == "score":
        stocks = sorted(stocks, key=lambda s: s.get("score", 0), reverse=True)

    return json_response(handler, {"data": stocks[:limit], "total": len(stocks)})


@route(r"^/api/stocks/search/(.+)$")
def search_stocks(handler, match, params, body):
    keyword = urllib.parse.unquote(match.group(1))
    if _USE_MOCK:
        results = [s for s in MOCK_STOCKS if keyword.lower() in s["id"].lower() or keyword in s["name"]]
        return json_response(handler, {"data": results, "total": len(results)})

    spot = ds.get_spot_data()
    results = [s for s in spot
               if keyword.lower() in s["id"].lower()
               or keyword.lower() in s["name"].lower()
               or keyword.lower() in s["code"].lower()]
    return json_response(handler, {"data": results[:20], "total": len(results)})


@route(r"^/api/stocks/(\w+)/analysis$")
def stock_analysis(handler, match, params, body):
    stock_id = match.group(1)
    if _USE_MOCK:
        stock = next((s for s in MOCK_STOCKS if s["id"] == stock_id), None)
        if not stock:
            return json_response(handler, {"error": "not found"}, 404)
        price = stock["price"]
        return json_response(handler, {"data": {
            "stockId": stock["id"], "stockName": stock["name"], "stockCode": stock["code"],
            "currentPrice": price,
            "supportResistance": {"r2": round(price*1.07,2), "r1": round(price*1.03,2), "s1": round(price*0.97,2), "s2": round(price*0.93,2)},
            "technical": {"ma":{"score":90,"status":"优秀","description":"多头排列"}, "macd":{"score":95,"status":"优秀","description":"金叉"}, "rsi":{"score":88,"status":"良好","description":"强势"}, "kdj":{"score":65,"status":"一般","description":"关注J值"}, "boll":{"score":100,"status":"优秀","description":"上轨运行"}, "volume":{"score":92,"status":"优秀","description":"量价配合"}, "kline":{"score":100,"status":"优秀","description":"连续阳线"}},
            "factors": stock.get("factors", {}), "overallScore": stock.get("score", 0),
            "recommendation": "持有观望",
            "confidenceRate": 68,
        }})

    analysis = ds.get_stock_analysis(stock_id)
    if not analysis:
        return json_response(handler, {"error": "not found"}, 404)
    return json_response(handler, {"data": analysis})


@route(r"^/api/stocks/(\w+)$")
def get_stock(handler, match, params, body):
    stock_id = match.group(1)
    if _USE_MOCK:
        stock = next((s for s in MOCK_STOCKS if s["id"] == stock_id), None)
        if not stock:
            return json_response(handler, {"error": "not found"}, 404)
        return json_response(handler, {"data": stock})

    spot = ds.get_spot_data()
    stock = next((s for s in spot if s["id"] == stock_id), None)
    if not stock:
        return json_response(handler, {"error": "not found"}, 404)
    return json_response(handler, {"data": stock})


# ═══════════════════════════════════════
# 持仓管理 API
# ═══════════════════════════════════════

@route(r"^/api/portfolio/stocks$")
def portfolio_stocks(handler, match, params, body):
    portfolio = ds.load_portfolio()
    if not portfolio and not _USE_MOCK:
        return json_response(handler, {"data": [], "total": 0})

    # 合并真实行情
    spot = {s["id"]: s for s in (ds.get_spot_data() if not _USE_MOCK else [])}
    stocks = list(portfolio) if portfolio else []
    if not stocks and _USE_MOCK:
        stocks = [
            {"id": "300750", "name": "宁德时代", "code": "300750.SZ", "price": 185.50, "change": 3.38, "changePercent": 1.85, "pe": 16.8, "marketCap": "8150亿", "sector": "新能源汽车", "score": 88, "costPrice": 170, "amount": 500, "source": "手动"},
        ]

    # 用实时行情更新价格
    for s in stocks:
        sid = s["id"]
        if sid in spot:
            real = spot[sid]
            s["price"] = real.get("price", s.get("price", 0))
            s["change"] = real.get("change", 0)
            s["changePercent"] = real.get("changePercent", 0)
            s["pe"] = real.get("pe", 0)
            s["marketCap"] = real.get("marketCap", "")

    source = params.get("source")
    if source:
        stocks = [s for s in stocks if s.get("source") == source]
    return json_response(handler, {"data": stocks, "total": len(stocks)})


@route(r"^/api/portfolio/summary$")
def portfolio_summary(handler, match, params, body):
    portfolio = ds.load_portfolio()
    if not portfolio and not _USE_MOCK:
        return json_response(handler, {"data": {
            "totalAsset": 0, "todayProfit": 0, "todayProfitRate": 0,
            "totalProfitRate": 0, "stockCount": 0, "holdingCount": 0, "alertCount": 0,
        }})

    stocks = portfolio if portfolio else []
    if not stocks and _USE_MOCK:
        stocks = [
            {"id": "300750", "price": 185.50, "costPrice": 170, "amount": 500},
            {"id": "600519", "price": 1545.00, "costPrice": 1580, "amount": 100},
        ]

    spot = {s["id"]: s for s in (ds.get_spot_data() if not _USE_MOCK else [])}
    total_market = 0
    total_cost = 0
    today_profit = 0

    for s in stocks:
        sid = s["id"]
        real_price = spot.get(sid, {}).get("price", s.get("price", 0)) if spot else s.get("price", 0)
        cost = s.get("costPrice", 0)
        amt = s.get("amount", 0)
        total_market += real_price * amt
        total_cost += cost * amt
        if sid in spot:
            today_profit += spot[sid].get("change", 0) * amt

    total_profit_rate = round((total_market - total_cost) / total_cost * 100, 2) if total_cost else 0
    today_profit_rate = round(today_profit / total_market * 100, 2) if total_market else 0

    return json_response(handler, {"data": {
        "totalAsset": round(total_market, 2),
        "todayProfit": round(today_profit, 2),
        "todayProfitRate": today_profit_rate,
        "totalProfitRate": total_profit_rate,
        "stockCount": len(stocks),
        "holdingCount": len(stocks),
        "alertCount": 0,
    }})


@route(r"^/api/portfolio/watchlist$")
def watchlist(handler, match, params, body):
    return json_response(handler, {"data": []})


@route(r"^/api/portfolio/model-stats$")
def model_stats(handler, match, params, body):
    return json_response(handler, {"data": {
        "totalPicks": 0, "winRate": 0, "avgProfit": 0,
        "maxProfit": 0, "maxLoss": 0, "monthlyTrend": [],
    }})


@route(r"^/api/portfolio/history$")
def history(handler, match, params, body):
    return json_response(handler, {"data": [], "total": 0})


@route(r"^/api/portfolio/review/(\w+)$")
def stock_review(handler, match, params, body):
    if not _USE_MOCK:
        reviews = ds.load_reviews()
        review = reviews.get(match.group(1), {})
        return json_response(handler, {"data": review})
    return json_response(handler, {"data": {
        "stockId": match.group(1),
        "buyLogic": "", "currentJudgment": "",
        "nextWeekFocus": "", "riskTips": "",
        "lastReviewDate": "", "timeline": [],
    }})


@route(r"^/api/portfolio/review/(\w+)$", methods=["POST"])
def save_review(handler, match, params, body):
    if not _USE_MOCK:
        ds.save_review(match.group(1), body)
    return json_response(handler, {"data": {"status": "ok", "message": f"复盘已保存: {match.group(1)}"}})


@route(r"^/api/portfolio/ai-review/(\w+)$", methods=["POST"])
def ai_review(handler, match, params, body):
    return json_response(handler, {"data": {
        "status": "ok", "message": "AI复盘完成",
        "data": {
            "buyLogic": "基于多因子模型选股",
            "currentJudgment": "技术面分析中",
            "nextWeekFocus": "关注量能变化",
            "riskTips": "注意大盘系统性风险",
        }
    }})


# ─────────────────────────────────────────────────────────
# HTTP 请求处理器
# ─────────────────────────────────────────────────────────

class APIHandler(http.server.BaseHTTPRequestHandler):

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")

    def do_DELETE(self):
        self._handle("DELETE")

    def _handle(self, method):
        params, clean_path = parse_query(self.path)
        body = read_body(self) if method in ("POST", "PUT") else {}

        for (pattern, methods), handler_func in ROUTES.items():
            if method not in methods:
                continue
            match = re.match(pattern, clean_path)
            if match:
                try:
                    handler_func(self, match, params, body)
                    return
                except Exception as e:
                    import traceback
                    traceback.print_exc()
                    json_response(self, {"error": str(e)}, 500)
                    return

        json_response(self, {"error": "not found", "path": clean_path}, 404)

    def log_message(self, format, *args):
        print(f"  [{datetime.now().strftime('%H:%M:%S')}] {args[0]}")


if __name__ == "__main__":
    mode = "Mock" if _USE_MOCK else "AkShare 实时数据"
    print(f"""
╔══════════════════════════════════════════╗
║   MARVIN 智能看盘系统 - 后端API         ║
║   数据源: {mode:<29} ║
║   启动于 http://localhost:{PORT}          ║
║   健康检查: /api/health                  ║
║   按 Ctrl+C 停止服务                     ║
╚══════════════════════════════════════════╝
""")
    server = http.server.HTTPServer(("0.0.0.0", PORT), APIHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n服务已停止")
        server.server_close()
