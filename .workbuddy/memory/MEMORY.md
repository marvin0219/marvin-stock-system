# MARVIN 智能看盘系统 — 项目记忆

## 技术栈
- 前端: React 19 + Vite 6 + TypeScript + Tailwind CSS + motion/react + recharts
- 后端: Python 3.13 (venv: ~/.workbuddy/binaries/python/envs/default) HTTP server
- 数据: AkShare (Sina API → 本地 CSV 快照)

## 数据架构
- 每日 11:30 / 15:00 运行 `collect_snapshot.py` 采集快照
- 后端从 `store/snapshots/` 读取本地 CSV（毫秒级）
- 新闻实时刷新（15分钟缓存）
- 只保留主板 (60xxxx/00xxxx)，排除 创业板/科创板/北证/ST

## 关键文件
- `collect_snapshot.py` - 数据快照采集（指数+个股+板块+行业映射）
- `backend/dataservice.py` - 数据服务层
- `backend/server.py` - API 服务 (port 8000)
- `frontend/src/App.tsx` - 主应用
- `frontend/src/components/StockSelector.tsx` - 选股中心
- `start.sh` - 一键启动

## 颜色规则（A股）
- 涨=红(rose-500), 跌=绿(emerald-500)
- 主题色: #4DE2D6 (teal), 暗色背景 #0B0F19
