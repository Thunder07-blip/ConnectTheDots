"""Runtime configuration. Everything comes from environment variables; nothing is hard-coded."""
from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "graph_engine" / "files"))  # graph_engine.py lives here


@dataclass(frozen=True)
class Settings:
    graph_json: Path = field(default_factory=lambda: Path(os.getenv("GRAPH_JSON", ROOT / "graph" / "graph.json")))
    personas_json: Path = field(default_factory=lambda: ROOT / "personas" / "personas.json")
    db_path: str = field(default_factory=lambda: os.getenv("CTD_DB", str(ROOT / "backend" / "ctd.sqlite3")))
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    fast_model: str = field(default_factory=lambda: os.getenv("GEMINI_FAST_MODEL", "gemini-2.5-flash"))
    strong_model: str = field(default_factory=lambda: os.getenv("GEMINI_STRONG_MODEL", "gemini-2.5-pro"))
    # "auto": Gemini when a key is set, otherwise the offline fake. Force with "fake" or "gemini".
    llm_provider: str = field(default_factory=lambda: os.getenv("LLM_PROVIDER", "auto").lower())

    @property
    def use_gemini(self) -> bool:
        if self.llm_provider == "fake":
            return False
        if self.llm_provider == "gemini":
            return True
        return bool(self.gemini_api_key)
