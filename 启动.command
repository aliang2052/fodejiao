#!/bin/bash
# 双击运行：在本目录起一个静态服务器并打开浏览器
cd "$(dirname "$0")"
PORT=8800
echo "启动本地服务器 http://localhost:$PORT/index.html"
( sleep 1; open "http://localhost:$PORT/index.html" ) &
python3 -m http.server $PORT
