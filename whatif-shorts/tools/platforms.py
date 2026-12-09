#!/usr/bin/env python3
"""Write cross-post texts from an episode's caption.txt (the TikTok caption, the single source):
  youtube.txt  title (the question) + description, for YouTube Shorts
  reels.txt    caption for Instagram Reels with "Share to Facebook" on
Usage: python3 tools/platforms.py episodes/<ep> [...] [--kit kit.md]   (--kit also writes one combined posting sheet)"""
import re, sys
from pathlib import Path

TAGS = {'#stemtok': '#STEM', '#learnontiktok': None}   # TikTok-only tags: swap or drop
LIMITS = {'youtube title': 100, 'youtube description': 5000, 'reels caption': 2200}

def retag(line):
    out = []
    for t in line.split():
        t = TAGS.get(t.lower(), t)
        if t and t not in out: out.append(t)
    return ' '.join(out)

def build(ep):
    paras = [p.strip() for p in (ep / 'caption.txt').read_text().strip().split('\n\n')]
    tags = retag(paras[-1]) if paras[-1].startswith('#') else ''
    body = paras[:-1] if tags else paras
    m = re.match(r'(.+?\?\s*\S*?)\s+(.*)', body[0], re.S)   # the question (+ its emoji), then the hook
    title, hook = (m.group(1), m.group(2)) if m else (body[0], '')
    desc = '\n\n'.join(p for p in [hook, *body[1:], tags] if p)
    reels = '\n\n'.join(p for p in [*body, tags] if p)
    for name, text in (('youtube title', title), ('youtube description', desc), ('reels caption', reels)):
        if len(text) > LIMITS[name]: print(f'WARN {ep.name}: {name} is {len(text)} chars (max {LIMITS[name]})')
    (ep / 'youtube.txt').write_text(f'TITLE\n{title}\n\nDESCRIPTION\n{desc}\n')
    (ep / 'reels.txt').write_text(reels + '\n')
    return title, desc, reels

args = sys.argv[1:]
kit = args.pop(args.index('--kit') + 1) if '--kit' in args else None
if kit: args.remove('--kit')
sheet = ['# Posting kit', 'Upload `whatif-shorts/out/<episode>.mp4` (the clean master) to TikTok, YouTube Shorts and Instagram Reels (Share to Facebook on), same day.']
for a in args:
    ep = Path(a.rstrip('/')); title, desc, reels = build(ep)
    print(f'{ep.name:20} {len(title):3}/{len(desc):4}/{len(reels):4} chars  {title}')
    sheet += [f'\n## {title}', f'File: `out/{ep.name}.mp4`', '\n**YouTube title**', f'```\n{title}\n```',
              '**YouTube description**', f'```\n{desc}\n```', '**Instagram / Facebook caption**', f'```\n{reels}\n```',
              '**TikTok caption**', f'```\n{(ep / "caption.txt").read_text().strip()}\n```']
if kit: Path(kit).write_text('\n'.join(sheet) + '\n')
