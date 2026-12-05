"""Runtime configuration. Everything comes from environment variables (or the gitignored .env file)."""
from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Tuple

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "graph_engine" / "files"))  # graph_engine.py lives here


def _load_dotenv(path: Path) -> None:
    """Minimal .env reader (KEY=VALUE lines). Real environment variables win. .env is gitignored."""
    if not path.is_file():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            v = v.strip().strip('"').strip("'")
            if v:
                os.environ.setdefault(k.strip(), v)


_load_dotenv(ROOT / ".env")


def _csv(name: str, default: str) -> Tuple[str, ...]:
    return tuple(x.strip() for x in os.getenv(name, default).split(",") if x.strip())


def _flag(name: str, default: bool) -> bool:
    return os.getenv(name, "1" if default else "0").strip().lower() in ("1", "true", "yes", "on")


@dataclass(frozen=True)
class Settings:
    graph_json: Path = field(default_factory=lambda: Path(os.getenv("GRAPH_JSON", ROOT / "graph" / "graph.json")))
    personas_json: Path = field(default_factory=lambda: ROOT / "personas" / "personas.json")
    db_path: str = field(default_factory=lambda: os.getenv("CTD_DB", "/tmp/ctd.sqlite3" if os.getenv("VERCEL") else str(ROOT / "backend" / "ctd.sqlite3")))
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "") or os.getenv("GOOGLE_API_KEY", ""))
    # Extra keys tried in order when the primary is rate-limited or rejected (comma-separated).
    gemini_backup_keys: Tuple[str, ...] = field(default_factory=lambda: _csv("GEMINI_API_KEY_BACKUP", ""))
    # Tiers are configuration. Defaults are Flash-class models that work on the free tier.
    fast_model: str = field(default_factory=lambda: os.getenv("GEMINI_FAST_MODEL", "gemini-2.5-flash"))
    strong_model: str = field(default_factory=lambda: os.getenv("GEMINI_STRONG_MODEL", "gemini-3.5-flash"))
    # Tried in order when the tier model is overloaded (503), rate-limited (429) or unavailable (404).
    fallback_models: Tuple[str, ...] = field(default_factory=lambda: _csv(
        "GEMINI_FALLBACK_MODELS", "gemini-flash-latest,gemini-2.5-flash,gemini-2.5-flash-lite"))
    gemini_timeout: float = field(default_factory=lambda: float(os.getenv("GEMINI_TIMEOUT", "90")))
    # "auto": Gemini when a key is set, otherwise the offline generator. Force with "fake" or "gemini".
    llm_provider: str = field(default_factory=lambda: os.getenv("LLM_PROVIDER", "auto").lower())
    # Pre-generate the learner's next lesson in the background so it opens instantly.
    prefetch: bool = field(default_factory=lambda: _flag("CTD_PREFETCH", True))
    max_diagnostic: int = field(default_factory=lambda: int(os.getenv("CTD_MAX_DIAGNOSTIC", "5")))
    cors_origins: Tuple[str, ...] = field(default_factory=lambda: _csv(
        "CTD_CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"))

    @property
    def use_gemini(self) -> bool:
        if self.llm_provider == "fake":
            return False
        if self.llm_provider == "gemini":
            return True
        return bool(self.gemini_api_key)
