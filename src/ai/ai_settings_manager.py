"""
SkyNet AI Settings Manager
Manages loading, saving, and validation of AI provider settings
"""

import os
import json
import logging
from pathlib import Path
from typing import Dict, Any

logger = logging.getLogger('SkyNet.AISettings')

class AISettingsManager:
    """Manages AI provider configuration persistency in data/ai_settings.json"""
    
    # Path to configurations inside workspace data/ directory
    CONFIG_DIR = Path(__file__).parent.parent.parent / "data"
    CONFIG_FILE = CONFIG_DIR / "ai_settings.json"
    
    DEFAULT_SETTINGS = {
        "ai_provider": "ollama",           # ollama, gemini_free, gemini_paid
        "api_key": "",                     # Gemini API Key
        "ollama_model": "qwen2.5:3b",      # Default lightweight local model
        "gemini_model": "gemini-2.5-flash",# Default Gemini free tier model
        "ollama_host": "http://localhost:11434"
    }
    
    @classmethod
    def load_settings(cls) -> Dict[str, Any]:
        """Loads and returns current AI settings. If file doesn't exist, returns defaults."""
        try:
            cls.CONFIG_DIR.mkdir(parents=True, exist_ok=True)
            
            # Check environment variables as first-run fallbacks
            env_api_key = os.getenv("GEMINI_API_KEY", "")
            if env_api_key == "your_gemini_api_key_here":
                env_api_key = ""
                
            env_ollama_model = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")
            env_ollama_host = os.getenv("OLLAMA_HOST", "http://localhost:11434")
            
            defaults = cls.DEFAULT_SETTINGS.copy()
            if env_api_key:
                defaults["api_key"] = env_api_key
                defaults["ai_provider"] = "gemini_free"
            defaults["ollama_model"] = env_ollama_model
            defaults["ollama_host"] = env_ollama_host
            
            if cls.CONFIG_FILE.exists():
                with open(cls.CONFIG_FILE, 'r', encoding='utf-8') as f:
                    settings = json.load(f)
                    
                    # Merge with default settings to ensure new keys exist
                    merged = defaults.copy()
                    merged.update(settings)
                    
                    # Make sure we don't return plain template value for api_key
                    if merged.get("api_key") == "your_gemini_api_key_here":
                        merged["api_key"] = ""
                        
                    return merged
            else:
                # Save default settings on first load
                cls.save_settings(defaults)
                return defaults
                
        except Exception as e:
            logger.error(f"Error loading AI settings: {e}")
            return cls.DEFAULT_SETTINGS.copy()
            
    @classmethod
    def save_settings(cls, settings: Dict[str, Any]) -> bool:
        """Saves settings to configuration JSON file"""
        try:
            cls.CONFIG_DIR.mkdir(parents=True, exist_ok=True)
            
            # Load existing settings to merge them
            current = cls.load_settings() if cls.CONFIG_FILE.exists() else cls.DEFAULT_SETTINGS.copy()
            
            # Update values
            current.update(settings)
            
            # Write to file
            with open(cls.CONFIG_FILE, 'w', encoding='utf-8') as f:
                json.dump(current, f, indent=4, ensure_ascii=False)
                
            logger.info(f"AI settings saved successfully to {cls.CONFIG_FILE}")
            
            # Also apply key to current environment for other components if needed
            if current.get("api_key"):
                os.environ["GEMINI_API_KEY"] = current["api_key"]
            if current.get("ollama_host"):
                os.environ["OLLAMA_HOST"] = current["ollama_host"]
            if current.get("ollama_model"):
                os.environ["OLLAMA_MODEL"] = current["ollama_model"]
                
            return True
        except Exception as e:
            logger.error(f"Error saving AI settings: {e}")
            return False
