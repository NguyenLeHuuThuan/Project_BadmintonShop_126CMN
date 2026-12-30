@echo off
cd /d "%~dp0"
title Cai dat nhanh AI RAG - Shop Cau Long

REM === TEN MODEL TU TRAIN TREN OLLAMA REGISTRY ===
set CUSTOM_MODEL_REMOTE=trantai25092005/tro-ly-it

echo ==================================================
echo   CAI DAT MOI TRUONG CHATBOT HYBRID AI RAG
echo ==================================================

where python >nul 2>&1
if errorlevel 1 (
    echo [LOI] May chua cai Python hoac chua them vao PATH. Tai tai: https://www.python.org/downloads/
    pause
    exit /b 1
)

where ollama >nul 2>&1
if errorlevel 1 (
    echo [LOI] May chua cai Ollama. Tai tai: https://ollama.com/download
    pause
    exit /b 1
)

echo.
echo [1/4] Khoi tao moi truong ao Python (.venv)...
if not exist ".venv" python -m venv .venv
if errorlevel 1 (
    echo [LOI] Khong tao duoc moi truong ao .venv.
    pause
    exit /b 1
)

".venv\Scripts\python.exe" -m pip install --upgrade pip >nul
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo [LOI] Cai dat thu vien tu requirements.txt that bai. Kiem tra mang hoac phien ban Python.
    pause
    exit /b 1
)

echo.
echo [2/4] Tao file cau hinh .env...
if not exist ".env" (
    copy .env.example .env >nul
    echo Da tao .env tu .env.example.
) else (
    echo File .env da ton tai, giu nguyen cau hinh cu.
)

echo.
echo [3/4] Tai model nhung vector bat buoc (bge-m3)...
ollama pull bge-m3
if errorlevel 1 (
    echo [LOI] Khong tai duoc bge-m3. Hay dam bao ung dung Ollama dang chay nen roi thu lai.
    pause
    exit /b 1
)

echo.
echo [4/4] Chon model LLM cuc bo (Local):
echo   [1] Tai va dung model tu train 'tro-ly-it' (Khuyen dung)
echo   [2] Bo qua, dung model du phong Fallback 'qwen2.5:3b'
echo.
choice /c 12 /n /m "Nhap lua chon cua ban (1 hoac 2): "
if errorlevel 2 goto USE_FALLBACK
if errorlevel 1 goto USE_CUSTOM

:USE_CUSTOM
echo.
echo Dang tai model tu train (%CUSTOM_MODEL_REMOTE%)...
ollama pull %CUSTOM_MODEL_REMOTE%
if errorlevel 1 (
    echo [CANH BAO] Khong tai duoc model tu train. Tu dong chuyen sang tai model Fallback...
    goto USE_FALLBACK
)
REM Tao bi danh 'tro-ly-it' de khop 100% voi LOCAL_LLM_MODEL trong .env
ollama cp %CUSTOM_MODEL_REMOTE% tro-ly-it
if errorlevel 1 (
    echo [CANH BAO] Khong tao duoc bi danh 'tro-ly-it'. Tu dong chuyen sang tai model Fallback...
    goto USE_FALLBACK
)
echo [XONG] Da cai dat thanh cong model tu train 'tro-ly-it'!
goto DONE

:USE_FALLBACK
echo.
echo Dang tai model du phong (qwen2.5:3b)...
ollama pull qwen2.5:3b
if errorlevel 1 (
    echo [LOI] Khong tai duoc qwen2.5:3b. Kiem tra ket noi mang hoac trang thai Ollama.
    pause
    exit /b 1
)
echo [XONG] He thong se tu dong chay qua LOCAL_FALLBACK_MODEL (qwen2.5:3b).

:DONE
echo.
echo ==================================================
echo   HOAN TAT!
echo   - (Tuy chon) Mo file .env dien CLOUD_API_KEY de bat nhanh Cloud.
echo   - Nhan dup 'start_ai.bat' de khoi chay API tai cong 8001.
echo ==================================================
pause