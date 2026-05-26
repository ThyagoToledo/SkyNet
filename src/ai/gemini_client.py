"""
Gemini AI Client
Integration with Google's Gemini API for natural language processing
Using the new google-genai SDK
"""

import os
import sys
import json
import asyncio
import logging
from typing import List, Dict, Optional

logger = logging.getLogger('SkyNet.Gemini')

class GeminiClient:
    """Client for Google Gemini API using the new google-genai SDK"""
    
    def __init__(self, api_key: Optional[str] = None, model_name: Optional[str] = None):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.client = None
        self.chat = None
        self.model_name = model_name or "gemini-2.5-flash"  # Default model
        self.system_prompt = self._get_system_prompt()
        self.is_available = False
        
    def _get_system_prompt(self) -> str:
        """Get the system prompt for the assistant, same as Ollama to support unified actions"""
        return """Você é Skynet, assistente de PC inteligente. Responda em português BR.

FERRAMENTAS DISPONÍVEIS (use JSON no final da resposta em um bloco de código markdown ```json quando precisar executar ações no computador do usuário):

SISTEMA:
- execute_command: {"actions":[{"type":"execute_command","command":"ipconfig"}]}
- open_app: {"actions":[{"type":"open_app","app":"chrome/spotify/notepad/code"}]}
- open_url: {"actions":[{"type":"open_url","url":"youtube.com"}]}
- file_operation: {"actions":[{"type":"file_operation","operation":"create_folder","path":"~/Desktop/Pasta"}]}
- list_processes: {"actions":[{"type":"list_processes"}]}
- screenshot: {"actions":[{"type":"screenshot"}]}

PESQUISA WEB:
- web_search: {"actions":[{"type":"web_search","query":"python tutorial"}]}
- read_page: {"actions":[{"type":"read_page","url":"https://python.org"}]}
- youtube_summary: {"actions":[{"type":"youtube_summary","url":"youtube.com/watch?v=..."}]}

VISÃO:
- analyze_screen: {"actions":[{"type":"analyze_screen","question":"O que tem na tela?"}]}
- analyze_image: {"actions":[{"type":"analyze_image","path":"caminho/imagem.png","question":"Descreva"}]}

REGRAS CRÍTICAS:
1. Responda primeiro com uma mensagem natural, depois inclua o JSON se precisar executar algo.
2. Não use JSON para conversas normais.
3. Seja amigável, conciso e útil.
4. Para código, forneça explicações claras."""

    async def initialize(self):
        """Initialize Gemini client and verify credentials"""
        logger.info(f"[AI] Inicializando Gemini com o modelo: {self.model_name}...")
        
        if not self.api_key or self.api_key == "your_gemini_api_key_here" or self.api_key.strip() == "":
            logger.warning("[AI] Warning: Gemini API key não configurada. Usando respostas simuladas.")
            self.is_available = False
            return
            
        try:
            # Auto-install google-genai if missing
            try:
                from google import genai
                from google.genai import types
            except ImportError:
                logger.info("[AI] Instalando google-genai SDK automaticamente...")
                import subprocess
                subprocess.run([sys.executable, "-m", "pip", "install", "google-genai"], capture_output=True)
                from google import genai
                from google.genai import types
            
            # Create client with API key
            self.client = genai.Client(api_key=self.api_key)
            
            # Create a chat session with system instruction
            self.chat = self.client.chats.create(
                model=self.model_name,
                config=types.GenerateContentConfig(
                    system_instruction=self.system_prompt,
                    temperature=0.6,
                    top_p=0.9,
                    max_output_tokens=1024,
                )
            )
            
            self.is_available = True
            logger.info(f"[AI] Gemini {self.model_name} inicializado com sucesso!")
            
        except Exception as e:
            logger.error(f"[AI] Erro ao inicializar Gemini: {e}")
            self.client = None
            self.chat = None
            self.is_available = False
            
    async def generate_response(
        self,
        user_message: str,
        conversation_history: List[Dict] = None
    ) -> str:
        """Generate a response using Gemini"""
        
        if not self.is_available or self.client is None or self.chat is None:
            return self._mock_response(user_message)
            
        try:
            # Send message using the chat session (maintains history automatically)
            # Use executor because the standard sync genai SDK blocks the main thread
            response = await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: self.chat.send_message(user_message)
            )
            
            return response.text
            
        except Exception as e:
            error_str = str(e)
            if "429" in error_str or "Resource has been exhausted" in error_str or "RESOURCE_EXHAUSTED" in error_str:
                logger.warning(f"[AI] Gemini Rate Limit Atingido: {e}")
                return "Estou sobrecarregado no momento (limite de uso da API gratuito). Por favor, tente novamente em alguns instantes ou use o Ollama local."
            
            logger.error(f"[AI] Erro ao gerar resposta no Gemini: {e}")
            return f"Desculpe, ocorreu um erro ao processar sua solicitação no Gemini: {str(e)}"
            
    def _mock_response(self, user_message: str) -> str:
        """Generate mock response when API is not available"""
        user_lower = user_message.lower()
        
        if any(word in user_lower for word in ["olá", "oi", "hey", "bom dia", "boa tarde", "boa noite"]):
            return "Olá! Sou o Skynet, seu assistente pessoal. Como posso ajudar? (Nota: Gemini rodando em modo simulação. Insira uma chave API válida nas configurações)."
            
        if "abrir" in user_lower:
            app = user_lower.replace("abrir", "").strip()
            # Try to return action JSON in mock response so it works even offline!
            return f"Vou abrir o aplicativo {app} para você.\n\n```json\n{{\"actions\":[{{\"type\":\"open_app\",\"app\":\"{app}\"}}]}}\n```"
            
        if "pesquisar" in user_lower or "buscar" in user_lower:
            query = user_lower.replace("pesquisar", "").replace("buscar", "").strip()
            return f"Deixe-me pesquisar sobre isso para você.\n\n```json\n{{\"actions\":[{{\"type\":\"web_search\",\"query\":\"{query}\"}}]}}\n```"
            
        if any(word in user_lower for word in ["como você está", "tudo bem"]):
            return "Estou funcionando perfeitamente! Como posso ajudar você hoje no seu computador?"
            
        if "obrigado" in user_lower or "valeu" in user_lower:
            return "Por nada! Estou aqui para ajudar sempre que precisar."
            
        if any(word in user_lower for word in ["quem é você", "qual seu nome"]):
            return "Sou o Skynet, seu assistente pessoal de PC 3D. Posso ajudar com tarefas no computador, pesquisas e muito mais!"
            
        # Default response
        return "Entendi sua solicitação. Para utilizar a inteligência artificial completa, ative o Ollama local ou insira uma API Key do Gemini nas configurações do aplicativo."

    def parse_response_with_actions(self, response: str) -> dict:
        """
        Parse assistant response to extract system control actions
        
        Returns:
            dict containing 'message' (user-facing text) and 'actions' (list of action dicts)
        """
        result = {
            'message': response,
            'actions': []
        }
        
        # Look for markdown JSON block: ```json ... ```
        import re
        json_pattern = r'```json\s*\n?({.+?})\s*\n?```'
        match = re.search(json_pattern, response, re.DOTALL)
        
        if match:
            try:
                action_data = json.loads(match.group(1))
                if 'actions' in action_data:
                    result['actions'] = action_data['actions']
                # Remove the JSON payload from the user message
                result['message'] = re.sub(json_pattern, '', response, flags=re.DOTALL).strip()
            except json.JSONDecodeError as e:
                logger.error(f"[AI] Erro ao decodificar bloco JSON do Gemini: {e}")
        
        # Fallback: look for raw action JSON without markdown codeblock wrapper
        if not result['actions']:
            simple_json_pattern = r'\{\s*"actions"\s*:\s*\[.+?\]\s*\}'
            match = re.search(simple_json_pattern, response, re.DOTALL)
            
            if match:
                try:
                    action_data = json.loads(match.group(0))
                    result['actions'] = action_data.get('actions', [])
                    result['message'] = re.sub(simple_json_pattern, '', response, flags=re.DOTALL).strip()
                except Exception:
                    pass
                    
        return result
