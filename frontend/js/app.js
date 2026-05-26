/**
 * Skynet Main Application
 * Orchestrates UI, particles, and WebSocket communication
 */

class SkynetApp {
    constructor() {
        // Initialize components
        this.particleSystem = null;
        this.wsClient = null;
        this.isListening = false;
        this.mediaRecorder = null;
        this.audioChunks = [];

        // Standard model definitions
        this.OLLAMA_MODELS = [
            { value: 'qwen2.5:3b', label: 'Qwen 2.5 3B (Recomendado - Rápido)' },
            { value: 'llama3.2', label: 'Llama 3.2 3B' },
            { value: 'llama3:8b', label: 'Llama 3 8B' },
            { value: 'phi3', label: 'Phi-3 3.8B' },
            { value: 'custom', label: '✍️ Outro Modelo (Personalizado...)' }
        ];

        this.GEMINI_MODELS = [
            { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recomendado - Grátis)' },
            { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Avançado - Pago)' },
            { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
            { value: 'custom', label: '✍️ Outro Modelo (Personalizado...)' }
        ];

        // Audio device settings
        this.selectedInputDevice = null;
        this.selectedOutputDevice = null;

        // Transparency mode
        this.isTransparentMode = false;
        this.transparentBtn = document.getElementById('transparent-btn');

        // DOM elements
        this.messagesContainer = document.getElementById('messages');
        this.textInput = document.getElementById('text-input');
        this.sendBtn = document.getElementById('send-btn');
        this.micBtn = document.getElementById('mic-btn');
        this.statusIndicator = document.getElementById('status-indicator');
        this.statusText = document.getElementById('status-text');
        this.settingsBtn = document.getElementById('settings-btn');
        this.settingsModal = document.getElementById('settings-modal');
        this.inputDeviceSelect = document.getElementById('input-device');
        this.outputDeviceSelect = document.getElementById('output-device');
        this.desktopIndicator = document.getElementById('desktop-indicator');

        // AI Settings DOM Elements
        this.aiProviderSelect = document.getElementById('ai-provider');
        this.geminiKeyGroup = document.getElementById('gemini-key-group');
        this.geminiApiKeyInput = document.getElementById('gemini-api-key');
        this.togglePasswordBtn = document.getElementById('toggle-password');
        this.aiModelGroup = document.getElementById('ai-model-group');
        this.aiModelSelect = document.getElementById('ai-model-select');
        this.aiModelCustomInput = document.getElementById('ai-model-custom');
        this.modelLabel = document.getElementById('model-label');
        this.advSettingsToggle = document.getElementById('adv-settings-toggle');
        this.advSettingsIcon = document.getElementById('adv-settings-icon');
        this.advSettingsContent = document.getElementById('adv-settings-content');
        this.ollamaHostInput = document.getElementById('ollama-host');
        
        // Settings cache
        this.aiSettings = {
            ai_provider: 'ollama',
            api_key: '',
            ollama_model: 'qwen2.5:3b',
            gemini_model: 'gemini-2.5-flash',
            ollama_host: 'http://localhost:11434'
        };

        // Initialize
        this.init();
    }

    get isDesktopApp() {
        return typeof window.pywebview !== 'undefined';
    }

    async init() {
        if (this.isDesktopApp) {
            this.desktopIndicator.textContent = '🖥️ Desktop Mode';
        }

        // Initialize particle system
        const container = document.getElementById('canvas-container');
        this.particleSystem = new ParticleSystem(container);

        // Initialize WebSocket
        this.wsClient = new SkynetClient();
        this.setupWebSocketHandlers();
        this.wsClient.connect();

        // Setup UI handlers
        this.setupUIHandlers();

        // Load audio devices
        await this.loadAudioDevices();

        // Load saved audio preferences
        this.loadAudioPreferences();

        // Load saved AI preferences
        await this.loadAISettings();

        // Load transparency preference
        this.loadTransparencyPreference();

        // Show welcome message
        this.addMessage('Olá! Sou o Skynet, seu assistente pessoal. Como posso ajudar?', 'assistant');
    }

    async loadAudioDevices() {
        try {
            let inputDevices = [];
            let outputDevices = [];

            // Try to get devices from PyWebView API first
            if (this.isDesktopApp && window.pywebview.api) {
                try {
                    const devices = await window.pywebview.api.get_audio_devices();
                    inputDevices = devices.input || [];
                    outputDevices = devices.output || [];
                } catch (e) {
                    console.log('PyWebView API not available, using browser API');
                }
            }

            // Fallback to browser API (only if NOT in desktop mode and list is empty)
            if (!this.isDesktopApp && (inputDevices.length === 0 || outputDevices.length === 0)) {
                // Request permission first
                try {
                    await navigator.mediaDevices.getUserMedia({ audio: true });
                } catch (e) {
                    console.log('Microphone permission denied');
                }

                const devices = await navigator.mediaDevices.enumerateDevices();

                if (inputDevices.length === 0) {
                    inputDevices = devices
                        .filter(d => d.kind === 'audioinput')
                        .map(d => ({ id: d.deviceId, name: d.label || `Microfone ${d.deviceId.slice(0, 8)}` }));
                }

                if (outputDevices.length === 0) {
                    outputDevices = devices
                        .filter(d => d.kind === 'audiooutput')
                        .map(d => ({ id: d.deviceId, name: d.label || `Alto-falante ${d.deviceId.slice(0, 8)}` }));
                }
            }

            // Populate dropdowns
            this.populateDeviceSelect(this.inputDeviceSelect, inputDevices, 'Selecione o microfone');
            this.populateDeviceSelect(this.outputDeviceSelect, outputDevices, 'Selecione o alto-falante');

        } catch (error) {
            console.error('Error loading audio devices:', error);
        }
    }

    populateDeviceSelect(select, devices, placeholder) {
        select.innerHTML = '';

        const defaultOption = document.createElement('option');
        defaultOption.value = '';
        defaultOption.textContent = placeholder;
        select.appendChild(defaultOption);

        devices.forEach(device => {
            const option = document.createElement('option');
            option.value = device.id;
            option.textContent = device.name;
            select.appendChild(option);
        });
    }

    loadAudioPreferences() {
        // First try to load from backend (JSON file)
        if (this.isDesktopApp && window.pywebview && window.pywebview.api) {
            try {
                window.pywebview.api.get_audio_settings().then(settings => {
                    if (settings) {
                        // Apply settings from backend
                        if (settings.input) {
                            this.inputDeviceSelect.value = settings.input;
                            this.selectedInputDevice = settings.input;
                        }
                        if (settings.output) {
                            this.outputDeviceSelect.value = settings.output;
                            this.selectedOutputDevice = settings.output;
                        }
                        console.log('Audio settings loaded from backend:', settings);
                    }
                }).catch(e => {
                    console.log('Could not load audio settings from backend:', e);
                    this.loadAudioPreferencesFromLocalStorage();
                });
            } catch (e) {
                console.log('Backend not available, using localStorage:', e);
                this.loadAudioPreferencesFromLocalStorage();
            }
        } else {
            this.loadAudioPreferencesFromLocalStorage();
        }
    }

    loadAudioPreferencesFromLocalStorage() {
        const savedInput = localStorage.getItem('skynet_input_device');
        const savedOutput = localStorage.getItem('skynet_output_device');

        if (savedInput) {
            this.inputDeviceSelect.value = savedInput;
            this.selectedInputDevice = savedInput;
        }

        if (savedOutput) {
            this.outputDeviceSelect.value = savedOutput;
            this.selectedOutputDevice = savedOutput;
        }
    }

    saveAudioPreferences() {
        const inputDevice = this.inputDeviceSelect.value;
        const outputDevice = this.outputDeviceSelect.value;

        // Always save to localStorage as backup
        localStorage.setItem('skynet_input_device', inputDevice || '');
        localStorage.setItem('skynet_output_device', outputDevice || '');
        this.selectedInputDevice = inputDevice;
        this.selectedOutputDevice = outputDevice;

        // Save to backend JSON file
        if (this.isDesktopApp && window.pywebview && window.pywebview.api) {
            try {
                // Save device selection
                window.pywebview.api.set_audio_devices(inputDevice || '', outputDevice || '');

                // Save audio settings (volume, muted, etc) to JSON file
                window.pywebview.api.save_audio_settings(100, false);

                console.log('Audio preferences saved to backend JSON file');
            } catch (e) {
                console.error('Error saving audio preferences to backend:', e);
            }
        }
    }

    async loadAISettings() {
        try {
            let settings = null;
            
            // 1. Tentar ler do PyWebView API se estiver no desktop
            if (this.isDesktopApp && window.pywebview && window.pywebview.api) {
                try {
                    settings = await window.pywebview.api.get_ai_settings();
                } catch (e) {
                    console.log('PyWebView AI settings API not available, trying fetch');
                }
            }
            
            // 2. Fallback: Ler do FastAPI via requisição HTTP
            if (!settings) {
                const response = await fetch('/api/settings');
                if (response.ok) {
                    settings = await response.json();
                }
            }
            
            if (settings) {
                this.aiSettings = settings;
                
                // Preencher campos
                this.aiProviderSelect.value = settings.ai_provider || 'ollama';
                this.geminiApiKeyInput.value = settings.api_key || '';
                this.ollamaHostInput.value = settings.ollama_host || 'http://localhost:11434';
                
                // Atualizar visibilidade dos campos (isso preenche o select de modelos)
                this.updateAIFieldsVisibility();
                
                console.log('Configurações de IA carregadas:', settings);
            }
        } catch (error) {
            console.error('Erro ao carregar configurações de IA:', error);
        }
    }

    updateAIFieldsVisibility() {
        const provider = this.aiProviderSelect.value;
        const select = this.aiModelSelect;
        select.innerHTML = '';
        
        const models = (provider === 'ollama') ? this.OLLAMA_MODELS : this.GEMINI_MODELS;
        
        models.forEach(model => {
            const opt = document.createElement('option');
            opt.value = model.value;
            opt.textContent = model.label;
            select.appendChild(opt);
        });
        
        if (provider === 'ollama') {
            // Esconder chave do Gemini
            this.geminiKeyGroup.style.display = 'none';
            // Atualizar label do modelo
            this.modelLabel.textContent = '🏷️ Modelo do Ollama (Local)';
            // Mostrar configurações avançadas do host do Ollama
            this.advSettingsToggle.style.display = 'flex';
            
            const currentModel = this.aiSettings.ollama_model || 'qwen2.5:3b';
            const hasModel = models.some(m => m.value === currentModel);
            if (hasModel) {
                select.value = currentModel;
                this.aiModelCustomInput.style.display = 'none';
            } else {
                select.value = 'custom';
                this.aiModelCustomInput.value = currentModel;
                this.aiModelCustomInput.style.display = 'block';
            }
        } else {
            // Mostrar chave do Gemini
            this.geminiKeyGroup.style.display = 'block';
            // Atualizar label do modelo
            this.modelLabel.textContent = '🏷️ Modelo do Gemini';
            // Ocultar host do Ollama
            this.advSettingsToggle.style.display = 'none';
            this.advSettingsContent.classList.remove('active');
            this.advSettingsIcon.textContent = '▶';
            
            const currentModel = this.aiSettings.gemini_model || 'gemini-2.5-flash';
            const hasModel = models.some(m => m.value === currentModel);
            if (hasModel) {
                select.value = currentModel;
                this.aiModelCustomInput.style.display = 'none';
            } else {
                select.value = 'custom';
                this.aiModelCustomInput.value = currentModel;
                this.aiModelCustomInput.style.display = 'block';
            }
        }
    }

    async saveAISettings() {
        const provider = this.aiProviderSelect.value;
        const selectValue = this.aiModelSelect.value;
        const customValue = this.aiModelCustomInput.value.trim();
        const finalModel = (selectValue === 'custom') ? customValue : selectValue;
        
        // Atualizar cache local
        this.aiSettings.ai_provider = provider;
        this.aiSettings.api_key = this.geminiApiKeyInput.value.trim();
        this.aiSettings.ollama_host = this.ollamaHostInput.value.trim() || 'http://localhost:11434';
        
        if (provider === 'ollama') {
            if (finalModel) this.aiSettings.ollama_model = finalModel;
        } else {
            if (finalModel) this.aiSettings.gemini_model = finalModel;
        }
        
        try {
            let success = false;
            
            // 1. Tentar salvar via PyWebView se estiver no Desktop
            if (this.isDesktopApp && window.pywebview && window.pywebview.api) {
                try {
                    const res = await window.pywebview.api.save_ai_settings(this.aiSettings);
                    success = res && res.success;
                } catch (e) {
                    console.log('PyWebView save AI API failed, trying HTTP POST');
                }
            }
            
            // 2. Se não estiver no desktop ou falhar, enviar via FastAPI
            if (!success) {
                const response = await fetch('/api/settings', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(this.aiSettings)
                });
                if (response.ok) {
                    const data = await response.json();
                    success = data && data.success;
                }
            }
            
            if (success) {
                console.log('Configurações de IA salvas com sucesso!');
            } else {
                console.error('Falha ao salvar configurações de IA.');
            }
        } catch (error) {
            console.error('Erro ao salvar configurações de IA:', error);
        }
    }

    setupWebSocketHandlers() {
        this.wsClient.onConnect = () => {
            this.updateStatus('Online', 'idle');
            console.log('Connected to Skynet backend');
        };

        this.wsClient.onDisconnect = () => {
            this.updateStatus('Desconectado', 'idle');
        };

        this.wsClient.onStateChange = (state, data) => {
            this.handleStateChange(state, data);
        };

        this.wsClient.onMessage = (content, role) => {
            this.addMessage(content, role);
        };

        this.wsClient.onError = (error) => {
            console.error('WebSocket error:', error);
            this.addMessage('Erro de conexão com o servidor.', 'error');
        };
    }

    setupUIHandlers() {
        // Send button
        this.sendBtn.addEventListener('click', () => {
            this.sendMessage();
        });

        // Enter key
        this.textInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendMessage();
            }
        });

        // Microphone button
        this.micBtn.addEventListener('click', () => {
            this.toggleListening();
        });

        // Settings button
        this.settingsBtn.addEventListener('click', () => {
            this.openSettings();
        });

        // Transparent mode button
        this.transparentBtn.addEventListener('click', () => {
            this.toggleTransparentMode();
        });

        // Modal Tabs Control
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.target;
                
                // Desativar todos os botões de tab e seus conteúdos
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                
                // Ativar o clicado
                btn.classList.add('active');
                document.getElementById(target).classList.add('active');
            });
        });

        // AI Provider selection change
        this.aiProviderSelect.addEventListener('change', () => {
            this.updateAIFieldsVisibility();
        });

        // AI Model selection change
        this.aiModelSelect.addEventListener('change', () => {
            if (this.aiModelSelect.value === 'custom') {
                this.aiModelCustomInput.style.display = 'block';
                this.aiModelCustomInput.value = '';
                this.aiModelCustomInput.focus();
            } else {
                this.aiModelCustomInput.style.display = 'none';
            }
        });

        // Password visibility toggle
        this.togglePasswordBtn.addEventListener('click', () => {
            const isPassword = this.geminiApiKeyInput.type === 'password';
            this.geminiApiKeyInput.type = isPassword ? 'text' : 'password';
            this.togglePasswordBtn.textContent = isPassword ? '🔒' : '👁️';
        });

        // Advanced Ollama Settings toggle
        this.advSettingsToggle.addEventListener('click', () => {
            const isVisible = this.advSettingsContent.classList.toggle('active');
            this.advSettingsIcon.textContent = isVisible ? '▼' : '▶';
        });

        // Modal handlers
        document.getElementById('modal-cancel').addEventListener('click', () => {
            this.closeSettings();
        });

        document.getElementById('modal-save').addEventListener('click', async () => {
            this.saveAudioPreferences();
            await this.saveAISettings();
            this.closeSettings();
            // A própria IA no backend avisa via WebSocket quando muda de provedor, mas damos feedback visual rápido
            this.addMessage('Configurações salvas e aplicadas!', 'assistant');
        });

        // Close modal on overlay click
        this.settingsModal.addEventListener('click', (e) => {
            if (e.target === this.settingsModal) {
                this.closeSettings();
            }
        });

        // Particle mode buttons
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.dataset.mode;
                this.setParticleMode(mode);

                // Update active state
                document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Ctrl+, for settings
            if (e.ctrlKey && e.key === ',') {
                e.preventDefault();
                this.openSettings();
            }
            // Ctrl+T for transparency toggle
            if (e.ctrlKey && e.key === 't') {
                e.preventDefault();
                this.toggleTransparentMode();
            }
            // Escape to close modal
            if (e.key === 'Escape' && this.settingsModal.classList.contains('active')) {
                this.closeSettings();
            }
        });
    }

    openSettings() {
        this.settingsModal.classList.add('active');
        this.loadAudioDevices(); // Refresh device list
    }

    closeSettings() {
        this.settingsModal.classList.remove('active');
    }

    sendMessage() {
        const text = this.textInput.value.trim();
        if (!text) return;

        // Add to chat
        this.addMessage(text, 'user');

        // Send to backend
        this.wsClient.sendMessage(text);

        // Clear input
        this.textInput.value = '';

        // Show thinking state
        this.particleSystem.setState('thinking');
    }

    addMessage(content, role) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;
        messageDiv.textContent = content;

        this.messagesContainer.appendChild(messageDiv);
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;

        // Trigger particle effect
        if (role === 'assistant') {
            this.particleSystem.triggerExplosion();
        }
    }

    async toggleListening() {
        if (this.isListening) {
            this.stopListening();
        } else {
            await this.startListening();
        }
    }

    async startListening() {
        try {
            // Build audio constraints
            const constraints = { audio: true };

            // Use selected input device if available
            if (this.selectedInputDevice) {
                constraints.audio = { deviceId: { exact: this.selectedInputDevice } };
            }

            // Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia(constraints);

            this.mediaRecorder = new MediaRecorder(stream);
            this.audioChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                this.audioChunks.push(event.data);
            };

            this.mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
                await this.sendAudioToBackend(audioBlob);

                // Stop all tracks
                stream.getTracks().forEach(track => track.stop());
            };

            this.mediaRecorder.start();
            this.isListening = true;
            this.micBtn.classList.add('active');
            this.updateStatus('Ouvindo...', 'listening');
            this.particleSystem.setState('listening');

            // Also notify backend
            this.wsClient.startListening();

        } catch (error) {
            console.error('Error accessing microphone:', error);
            this.addMessage('Não foi possível acessar o microfone.', 'error');
        }
    }

    stopListening() {
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }

        this.isListening = false;
        this.micBtn.classList.remove('active');
        this.updateStatus('Processando...', 'thinking');
        this.particleSystem.setState('thinking');

        // Notify backend
        this.wsClient.stopListening();
    }

    async sendAudioToBackend(audioBlob) {
        try {
            const formData = new FormData();
            formData.append('audio', audioBlob, 'recording.webm');

            const response = await fetch('/api/transcribe', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                const data = await response.json();
                if (data.text) {
                    this.addMessage(data.text, 'user');
                    this.wsClient.sendMessage(data.text);
                }
            }
        } catch (error) {
            console.error('Error sending audio:', error);
        }
    }

    handleStateChange(state, data) {
        switch (state) {
            case 'idle':
                this.updateStatus('Online', 'idle');
                this.particleSystem.setState('idle');
                this.particleSystem.setSpeaking(false);
                break;

            case 'listening':
                this.updateStatus('Ouvindo...', 'listening');
                this.particleSystem.setState('listening');

                // Handle voice activity data
                if (data) {
                    if (data.speaking !== undefined) {
                        this.particleSystem.setSpeaking(data.speaking);
                    }
                    if (data.volume !== undefined) {
                        this.particleSystem.setVolume(data.volume);
                    }
                }
                break;

            case 'thinking':
                this.updateStatus('Pensando...', 'thinking');
                this.particleSystem.setState('thinking');
                this.particleSystem.setSpeaking(false);
                break;

            case 'speaking':
                this.updateStatus('Falando...', 'speaking');
                this.particleSystem.setState('speaking');
                this.particleSystem.setSpeaking(false);
                // Update mode buttons to show current mode
                document.querySelectorAll('.mode-btn').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.mode === data.particle_mode);
                });
                break;
        }
    }

    updateStatus(text, state) {
        this.statusText.textContent = text;
        this.statusIndicator.className = `status-indicator ${state}`;
    }

    setParticleMode(mode) {
        this.particleSystem.setMode(mode);
        this.wsClient.setParticleMode(mode);
    }

    toggleTransparentMode() {
        this.isTransparentMode = !this.isTransparentMode;
        this.setTransparentMode(this.isTransparentMode);

        // Save preference
        localStorage.setItem('skynet_transparent_mode', this.isTransparentMode);

        // Notify PyWebView if available
        if (this.isDesktopApp && window.pywebview && window.pywebview.api) {
            try {
                window.pywebview.api.set_transparent_mode(this.isTransparentMode);
            } catch (e) {
                console.log('PyWebView transparency API not available');
            }
        }
    }

    setTransparentMode(enabled) {
        if (enabled) {
            document.documentElement.classList.add('transparent-mode');
            document.body.classList.add('transparent-mode');
            this.transparentBtn.classList.add('active');

            // Make particles more visible on transparent background
            if (this.particleSystem) {
                this.particleSystem.setTransparent(true);
            }
        } else {
            document.documentElement.classList.remove('transparent-mode');
            document.body.classList.remove('transparent-mode');
            this.transparentBtn.classList.remove('active');

            // Restore normal background
            if (this.particleSystem) {
                this.particleSystem.setTransparent(false);
            }
        }
    }

    loadTransparencyPreference() {
        const saved = localStorage.getItem('skynet_transparent_mode');
        if (saved === 'true') {
            this.isTransparentMode = true;
            this.setTransparentMode(true);

            // Also notify PyWebView
            if (this.isDesktopApp && window.pywebview && window.pywebview.api) {
                try {
                    window.pywebview.api.set_transparent_mode(true);
                } catch (e) {
                    console.log('PyWebView transparency API not available');
                }
            }
        }
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.skynetApp = new SkynetApp();
});

// Listen for PyWebView ready event
window.addEventListener('pywebviewready', async () => {
    console.log('PyWebView API is ready!');
    const indicator = document.getElementById('desktop-indicator');
    if (indicator) {
        indicator.textContent = '🖥️ Desktop Mode';
    }
    
    // Once PyWebView is ready, re-trigger loading from the Python API
    if (window.skynetApp) {
        await window.skynetApp.loadAudioDevices();
        window.skynetApp.loadAudioPreferences();
        await window.skynetApp.loadAISettings();
        window.skynetApp.loadTransparencyPreference();
    }
});
