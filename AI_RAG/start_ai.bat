@echo off
cd /d "%~dp0"
title AI RAG Server - Port 8001

echo Dang khoi dong AI RAG Server tai http://localhost:8001 ...
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -m uvicorn api_server:app --reload --port 8001
) else (
    python -m uvicorn api_server:app --reload --port 8001
)

pause