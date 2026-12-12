# Profile stats for TikTok handles: python3 tools/tiktok_profile.py handle1 handle2 ...
import re,json,sys,subprocess,datetime
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
for h in sys.argv[1:]:
    html=subprocess.run(["curl","-s","-m","25","-A",UA,f"https://www.tiktok.com/@{h}"],capture_output=True,text=True,errors='ignore').stdout
    m=re.search(r'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>',html,re.S)
    try:
        u=json.loads(m.group(1))['__DEFAULT_SCOPE__']['webapp.user-detail']['userInfo']
        s=u['stats']; us=u['user']; ct=datetime.datetime.fromtimestamp(us.get('createTime',0),datetime.UTC).date()
        print(f"{h:24} fol {s['followerCount']:>10} likes {s['heartCount']:>11} vids {s['videoCount']:>5} created {ct} | {us.get('nickname')} | {us.get('signature','').replace(chr(10),' ')[:80]}",flush=True)
    except Exception as e: print(f"{h:24} -- not found ({type(e).__name__})",flush=True)
