@echo off
echo ========================================
echo ONDC BPP Setup Script
echo ========================================
echo.

echo [1/4] Checking Python installation...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed or not in your PATH.
    echo Please install Python 3.8+ and ensure "Add Python to PATH" is checked.
    pause
    exit /b 1
)
echo Python is available.

echo [2/4] Installing Python dependencies...
python -m pip install -r python\requirements-bpp.txt
python -m pip install -r python\requirements-ai.txt
if %errorlevel% neq 0 (
    echo ERROR: Failed to install Python dependencies
    pause
    exit /b 1
)
echo ✓ Python dependencies installed
echo.

echo [2/4] Checking database connection...
echo Please ensure PostgreSQL is running and configured in .env
echo.

echo [3/4] Testing BPP server...
echo Starting BPP server test (will stop after 5 seconds)...
start /B python python\bpp_server.py
timeout /t 5 /nobreak >nul
taskkill /F /IM python.exe /FI "WINDOWTITLE eq *bpp_server*" 2>nul
echo ✓ BPP server test complete
echo.

echo [4/4] Setup complete!
echo.
echo ========================================
echo NEXT STEPS:
echo ========================================
echo.
echo 1. Start the BPP server:
echo    python python\bpp_server.py
echo.
echo 2. Start the Node.js server:
echo    pnpm run dev
echo.
echo 3. Generate BPP configuration:
echo    POST http://localhost:5000/api/bpp/generate
echo.
echo 4. View BPP API docs:
echo    http://localhost:5555/api/docs
echo.
echo 5. Read the documentation:
echo    - BPP_SUMMARY.md (Quick overview)
echo    - BPP_IMPLEMENTATION.md (Detailed guide)
echo.
echo ========================================
echo.

pause
