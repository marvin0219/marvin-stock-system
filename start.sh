#!/bin/bash
# MARVIN 智能看盘系统 - 启动脚本
# 用法: bash start.sh

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
PYTHON=/Users/origimed/.workbuddy/binaries/python/envs/default/bin/python3

echo "╔══════════════════════════════════════════╗"
echo "║   MARVIN 智能看盘系统                    ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# 1. 启动后端
echo "[1/2] 启动后端 API 服务..."
cd "$BACKEND_DIR"
$PYTHON server.py &
BACKEND_PID=$!
sleep 1

# 检查后端是否启动成功
if kill -0 $BACKEND_PID 2>/dev/null; then
    echo "  后端已启动: http://localhost:8000 (PID: $BACKEND_PID)"
else
    echo "  ❌ 后端启动失败！请检查 $PYTHON server.py"
    exit 1
fi

# 2. 启动前端
echo "[2/2] 启动前端..."
cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!
sleep 2

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║  服务已启动                              ║"
echo "║  前端: http://localhost:5173              ║"
echo "║  后端: http://localhost:8000              ║"
echo "║  健康检查: http://localhost:8000/api/health ║"
echo "╚══════════════════════════════════════════╝"
echo ""
echo "按 Ctrl+C 停止所有服务"

# 等待任一进程退出
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo ''; echo '服务已停止'" INT TERM
wait
