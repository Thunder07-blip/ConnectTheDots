"""SQLite persistence (swap for PostgreSQL later; the interface is tiny). Learner state uses
LearnerState.to_dict()/from_dict() as its serialisation format."""
from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


class Store:
    def __init__(self, path: str = ":memory:"):
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.RLock()
        if path != ":memory:":
            self.db.execute("PRAGMA journal_mode=WAL")
            self.db.execute("PRAGMA synchronous=NORMAL")
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS learners(id TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS lessons(key TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS evidence(id INTEGER PRIMARY KEY AUTOINCREMENT, learner_id TEXT,
                concept_id TEXT, kind TEXT, data TEXT, at TEXT);
            CREATE INDEX IF NOT EXISTS evidence_learner ON evidence(learner_id);
        """)

    def _get(self, sql: str, args=()):
        with self.lock:
            row = self.db.execute(sql, args).fetchone()
        return json.loads(row[0]) if row else None

    def _put(self, sql: str, args) -> None:
        with self.lock:
            self.db.execute(sql, args)
            self.db.commit()

    # learner session: {state, goal, persona, depth, completed[], pending_questions{}}
    def load_learner(self, lid: str) -> Optional[Dict[str, Any]]:
        return self._get("SELECT data FROM learners WHERE id=?", (lid,))

    def save_learner(self, lid: str, data: Dict[str, Any]) -> None:
        self._put("INSERT INTO learners(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
                  (lid, json.dumps(data)))

    def delete_learner(self, lid: str) -> None:
        with self.lock:
            self.db.execute("DELETE FROM learners WHERE id=?", (lid,))
            self.db.execute("DELETE FROM evidence WHERE learner_id=?", (lid,))
            self.db.commit()

    def get_lesson(self, key: str) -> Optional[Dict[str, Any]]:
        return self._get("SELECT data FROM lessons WHERE key=?", (key,))

    def put_lesson(self, key: str, lesson: Dict[str, Any]) -> None:
        self._put("INSERT OR REPLACE INTO lessons(key,data) VALUES(?,?)", (key, json.dumps(lesson)))

    def add_evidence(self, lid: str, cid: str, kind: str, data: Dict[str, Any]) -> None:
        self._put("INSERT INTO evidence(learner_id,concept_id,kind,data,at) VALUES(?,?,?,?,?)",
                  (lid, cid, kind, json.dumps(data), datetime.now(timezone.utc).isoformat()))

    def evidence(self, lid: str) -> List[Dict[str, Any]]:
        with self.lock:
            rows = self.db.execute("SELECT concept_id,kind,data,at FROM evidence WHERE learner_id=? ORDER BY id",
                                   (lid,)).fetchall()
        return [{"concept_id": r[0], "kind": r[1], "data": json.loads(r[2]), "at": r[3]} for r in rows]


class PgStore(Store):
    """PostgreSQL store (Neon on Vercel) with the same interface, so learners survive across serverless
    instances. Selected automatically when DATABASE_URL is set. Reconnects once if a pooled connection dropped."""

    def __init__(self, url: str):
        import psycopg  # imported lazily: only needed when DATABASE_URL is set
        self._psycopg, self.url, self.lock = psycopg, url, threading.RLock()
        self._conn = None
        self._exec("""
            CREATE TABLE IF NOT EXISTS learners(id TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS lessons(key TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS evidence(id BIGSERIAL PRIMARY KEY, learner_id TEXT,
                concept_id TEXT, kind TEXT, data TEXT, at TEXT);
            CREATE INDEX IF NOT EXISTS evidence_learner ON evidence(learner_id);
        """)

    def _connection(self):
        if self._conn is None or self._conn.closed:
            self._conn = self._psycopg.connect(self.url, autocommit=True, connect_timeout=10, prepare_threshold=None)
        return self._conn

    def _exec(self, sql: str, args=(), fetch: str = ""):
        sql = sql.replace("?", "%s")
        with self.lock:
            for attempt in (0, 1):
                try:
                    cur = self._connection().execute(sql, args or None)
                    return cur.fetchone() if fetch == "one" else cur.fetchall() if fetch == "all" else None
                except self._psycopg.OperationalError:
                    self._conn = None
                    if attempt:
                        raise

    def _get(self, sql: str, args=()):
        row = self._exec(sql, args, "one")
        return json.loads(row[0]) if row else None

    def _put(self, sql: str, args) -> None:
        self._exec(sql, args)

    def delete_learner(self, lid: str) -> None:
        self._exec("DELETE FROM learners WHERE id=?", (lid,))
        self._exec("DELETE FROM evidence WHERE learner_id=?", (lid,))

    def put_lesson(self, key: str, lesson: Dict[str, Any]) -> None:
        self._exec("INSERT INTO lessons(key,data) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data",
                   (key, json.dumps(lesson)))

    def evidence(self, lid: str) -> List[Dict[str, Any]]:
        rows = self._exec("SELECT concept_id,kind,data,at FROM evidence WHERE learner_id=? ORDER BY id", (lid,), "all")
        return [{"concept_id": r[0], "kind": r[1], "data": json.loads(r[2]), "at": r[3]} for r in rows]


def make_store(db_path: str, database_url: str = "") -> Store:
    return PgStore(database_url) if database_url else Store(db_path)
