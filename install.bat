@echo off
echo ============================================
echo    SKYNET - Personal AI Assistant Setup
echo ============================================
echo.

REM Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Please install Python 3.10+
    pause
    exit /b 1
)

echo [1/5] Checking virtual environment...
if exist venv\ (
    echo [INFO] Virtual environment already exists. Skipping creation.
) else (
    echo [INFO] Creating new virtual environment...
    python -m venv venv
    if errorlevel 1 (
        echo [ERROR] Failed to create virtual environment
        pause
        exit /b 1
    )
)

echo [2/5] Activating virtual environment...
call venv\Scripts\activate.bat

echo [3/5] Upgrading pip...
python -m pip install --upgrade pip

echo [4/5] Installing dependencies...
pip install -r requirements.txt

echo [5/5] Installing audio dependencies...
pip install pyaudio
if errorlevel 1 (
    echo [AVISO] Falha ao instalar PyAudio diretamente. Tentando alternativa pipwin...
    pip install pipwin
    pipwin install pyaudio
)

echo [INFO] Configurando variáveis de ambiente (.env)...
if not exist .env (
    copy .env.example .env
    echo [INFO] Arquivo .env criado a partir de .env.example com sucesso!
) else (
    echo [INFO] Arquivo .env já existe. Mantendo configurações existentes.
)

echo.
echo ============================================
echo    Instalação Concluída!
echo ============================================
echo.
echo Próximos passos:
echo 1. Se for usar IA local, instale o Ollama de: https://ollama.com/download
echo 2. Puxe o modelo desejado (ex: ollama pull qwen2.5:3b)
echo 3. Execute o start.bat para rodar o SkyNet!
echo.
echo Nota: O SkyNet agora pode rodar totalmente local (Ollama) ou com API (Gemini)!
echo.
pause
