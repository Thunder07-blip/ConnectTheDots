"""Per-request pipeline trace. Every orchestrator response carries the ordered list of steps that ran
(deterministic tools, LLM jobs, validators, cache hits) so the UI can show exactly what happened."""
from __future__ import annotations

import contextvars
import time
from contextlib import contextmanager
from typing import Any, Dict, Iterator, List, Optional

_trace: contextvars.ContextVar[Optional[List[Dict[str, Any]]]] = contextvars.ContextVar("ctd_trace", default=None)
_current: contextvars.ContextVar[Optional[Dict[str, Any]]] = contextvars.ContextVar("ctd_step", default=None)


def begin() -> List[Dict[str, Any]]:
    steps: List[Dict[str, Any]] = []
    _trace.set(steps)
    return steps


def begin_if_idle():
    """Start a trace unless one is already running (nested pipeline calls share the outer trace)."""
    if _trace.get() is not None:
        return None
    return _trace.set([])


def end(token) -> None:
    if token is not None:
        _trace.reset(token)


def steps() -> List[Dict[str, Any]]:
    return list(_trace.get() or [])


def add(kind: str, name: str, **info: Any) -> Dict[str, Any]:
    entry = {"kind": kind, "name": name, "ms": 0, "ok": True, **info}
    t = _trace.get()
    if t is not None:
        t.append(entry)
    return entry


@contextmanager
def step(kind: str, name: str, **info: Any) -> Iterator[Dict[str, Any]]:
    """kind: graph | tool | llm | validate | cache | store | retrieve."""
    entry = add(kind, name, **info)
    token = _current.set(entry)
    t0 = time.perf_counter()
    try:
        yield entry
    except Exception as exc:
        entry["ok"] = False
        entry["error"] = str(exc)[:200]
        raise
    finally:
        entry["ms"] = round((time.perf_counter() - t0) * 1000)
        _current.reset(token)


def annotate(**info: Any) -> None:
    """Attach details (model used, attempts, ...) to the innermost running step."""
    cur = _current.get()
    if cur is not None:
        cur.update(info)
