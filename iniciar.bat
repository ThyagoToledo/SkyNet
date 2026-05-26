@echo off
chcp 65001 >nul
title SKYNET - Iniciar Assistente Pessoal IA

echo.
echo ============================================
echo      SKYNET - Personal AI Assistant
echo ============================================
echo.

cd /d "%~dp0"

REM 1. Verificar e ativar o Ambiente Virtual
if exist "venv\Scripts\activate.bat" (
    call venv\Scripts\activate.bat
    goto :venv_active
)
if exist ".venv\Scripts\activate.bat" (
    call .venv\Scripts\activate.bat
    goto :venv_active
)

echo.
echo ================================================================
echo [AVISO] Ambiente virtual (.venv/venv) não encontrado!
echo ================================================================
echo.
set /p install_choice="Gostaria de criar o ambiente virtual e instalar as dependências agora? [S/N]: "

if /i "%install_choice%"=="S" (
    echo.
    echo [Skynet] Iniciando install.bat...
    echo.
    call install.bat
    
    if exist "venv\Scripts\activate.bat" (
        call venv\Scripts\activate.bat
        goto :venv_active
    )
    if exist ".venv\Scripts\activate.bat" (
        call .venv\Scripts\activate.bat
        goto :venv_active
    )
    
    echo.
    echo [ERRO] Falha ao ativar o ambiente virtual após a instalação.
    pause
    exit /b 1
)

echo.
echo [ERRO] Ambiente virtual não encontrado!
echo Execute o install.bat primeiro.
pause
exit /b 1

:venv_active
echo [Skynet] Ambiente virtual ativado com sucesso!

REM 2. Criar pasta data se não existir
if not exist "data" mkdir data

REM 3. Verificar configuração de hardware
if exist "data\hardware_config.json" (
    echo [Skynet] Configuração de hardware encontrada.
    goto :start_app
)

:select_hardware
echo.
echo ================================================================
echo                 SELEÇÃO DE HARDWARE PARA IA
echo ================================================================
echo.
echo   [1] CPU - Funciona em qualquer PC (mais lento)
echo.
echo   [2] GPU NVIDIA - Para placas GeForce/RTX (CUDA)
echo.
echo   [3] GPU AMD - Para placas Radeon/RX (DirectML)
echo       Ex: RX 6650 XT, RX 7900, etc.
echo.
echo ================================================================
echo.

set /p hardware_choice="Escolha [1/2/3]: "

if "%hardware_choice%"=="1" (
    echo.
    echo [Skynet] Configurando para CPU...
    call :setup_cpu
    goto :start_app
)

if "%hardware_choice%"=="2" (
    echo.
    echo [Skynet] Configurando para NVIDIA GPU...
    call :setup_nvidia
    goto :start_app
)

if "%hardware_choice%"=="3" (
    echo.
    echo [Skynet] Configurando para AMD GPU...
    call :setup_amd
    goto :start_app
)

echo [ERRO] Opção inválida. Escolha 1, 2 ou 3.
goto :select_hardware

:setup_cpu
echo [Setup] Instalando dependências para CPU...
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu -q 2>nul
echo {"hardware": "cpu"} > data\hardware_config.json
echo [Setup] CPU configurada!
goto :eof

:setup_nvidia
echo [Setup] Verificando NVIDIA GPU...
nvidia-smi >nul 2>&1
if errorlevel 1 (
    echo [AVISO] nvidia-smi não encontrado.
    echo [AVISO] Certifique-se de que os drivers NVIDIA estão instalados.
)
echo [Setup] Instalando PyTorch com CUDA...
echo [Setup] Isso pode demorar alguns minutos...
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu121 -q 2>nul
echo {"hardware": "nvidia"} > data\hardware_config.json
echo [Setup] NVIDIA CUDA configurado!
goto :eof

:setup_amd
echo [Setup] Configurando AMD GPU com DirectML...
echo [Setup] Instalando dependências para AMD...
echo [Setup] Isso pode demorar alguns minutos...
pip install torch-directml -q 2>nul
pip install onnxruntime-directml -q 2>nul
pip install optimum[onnxruntime] -q 2>nul
echo {"hardware": "amd"} > data\hardware_config.json
echo [Setup] AMD DirectML configurado!
goto :eof

:start_app
echo.
echo [Skynet] Iniciando a interface gráfica...
echo [Skynet] Carregando o Three.js e o sistema de IA...
echo.

REM Limpar logs antigos para evitar acúmulo
if exist "data\skynet.log" del "data\skynet.log"

REM Configurar variáveis de ambiente para o PyWebView
set PYWEBVIEW_GUI=edgechromium
set PYTHONIOENCODING=utf-8
set PYWEBVIEW_NO_UIA=1

REM Executar o aplicativo de forma assíncrona/direta
python desktop_app.py

if errorlevel 1 (
    echo.
    echo [ERRO] Falha ao iniciar a aplicação.
    echo Verifique o arquivo data\skynet.log para mais detalhes.
    echo.
    pause
)
