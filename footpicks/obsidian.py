"""Obsidian vault notes. Auto-generated content sits between markers and is rewritten each run;
anything you write outside the markers is kept. Match logs are append-only (deduped by fixture id)."""
from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path

START, END = "<!-- footpicks:auto:start -->", "<!-- footpicks:auto:end -->"
LOG_START, LOG_END = "<!-- footpicks:log:start -->", "<!-- footpicks:log:end -->"
FOLDERS = ("Teams", "Players", "Referees", "Matches", "Picks")


def safe(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|#^\[\]]', "", name).strip() or "Unknown"


def link(name: str) -> str:
    return f"[[{safe(name)}]]"


class Vault:
    def __init__(self, root: str | Path):
        self.root = Path(root).expanduser()
        if not self.root.exists():
            raise FileNotFoundError(f"Obsidian vault folder not found: {self.root}")
        for f in FOLDERS:
            (self.root / f).mkdir(exist_ok=True)

    def path(self, folder: str, name: str) -> Path:
        return self.root / folder / f"{safe(name)}.md"

    def read(self, folder: str, name: str) -> str | None:
        p = self.path(folder, name)
        return p.read_text(encoding="utf-8") if p.exists() else None

    def manual_part(self, folder: str, name: str) -> str:
        """Text the user wrote (everything outside the auto block and log block)."""
        txt = self.read(folder, name) or ""
        txt = re.sub(re.escape(START) + ".*?" + re.escape(END), "", txt, flags=re.S)
        txt = re.sub(re.escape(LOG_START) + ".*?" + re.escape(LOG_END), "", txt, flags=re.S)
        txt = re.sub(r"^# .*\n", "", txt).strip()
        return txt

    def log_lines(self, folder: str, name: str) -> list[str]:
        m = re.search(re.escape(LOG_START) + r"\n?(.*?)" + re.escape(LOG_END), self.read(folder, name) or "", re.S)
        return [l for l in m.group(1).splitlines() if l.strip()] if m else []

    def write(self, folder: str, name: str, auto: str, title: str | None = None, log: list[str] | None = None):
        p = self.path(folder, name)
        block = f"{START}\n{auto.strip()}\n_Auto-updated {datetime.now():%Y-%m-%d %H:%M}_\n{END}"
        old = p.read_text(encoding="utf-8") if p.exists() else None
        if old and START in old:
            new = re.sub(re.escape(START) + ".*?" + re.escape(END), lambda _: block, old, flags=re.S)
        elif old:
            new = old.rstrip() + "\n\n" + block + "\n"
        else:
            new = f"# {title or name}\n\n{block}\n\n## My notes\n\n"
        if log is not None:
            lb = f"{LOG_START}\n" + "\n".join(log) + f"\n{LOG_END}"
            if LOG_START in new:
                new = re.sub(re.escape(LOG_START) + ".*?" + re.escape(LOG_END), lambda _: lb, new, flags=re.S)
            else:
                new = new.rstrip() + "\n\n## Match log\n" + lb + "\n"
        p.write_text(new, encoding="utf-8")
        return p

    def append_log(self, folder: str, name: str, key: str, line: str, title: str | None = None):
        """Append a match-log line once (key = fixture id marker)."""
        lines = self.log_lines(folder, name)
        tag = f"<!--{key}-->"
        lines = [l for l in lines if tag not in l] + [f"{line} {tag}"]
        p = self.path(folder, name)
        if not p.exists():
            p.write_text(f"# {title or name}\n\n## My notes\n\n", encoding="utf-8")
        txt = p.read_text(encoding="utf-8")
        lb = f"{LOG_START}\n" + "\n".join(lines) + f"\n{LOG_END}"
        if LOG_START in txt:
            txt = re.sub(re.escape(LOG_START) + ".*?" + re.escape(LOG_END), lambda _: lb, txt, flags=re.S)
        else:
            txt = txt.rstrip() + "\n\n## Match log\n" + lb + "\n"
        p.write_text(txt, encoding="utf-8")


def match_note_name(date: str, home: str, away: str) -> str:
    return f"{date} {safe(home)} v {safe(away)}"
