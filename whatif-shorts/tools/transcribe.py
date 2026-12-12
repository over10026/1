# Transcribe every mp4 in a folder: python3 tools/transcribe.py <video_dir> <out_dir>  (faster-whisper small.en)
import sys,glob,os,subprocess,numpy as np
from faster_whisper import WhisperModel
m=WhisperModel("small.en",device="cpu",compute_type="int8")
out=sys.argv[2]; os.makedirs(out,exist_ok=True)
for f in sorted(glob.glob(sys.argv[1]+"/*.mp4")):
    id=os.path.basename(f)[:-4]
    if os.path.exists(f"{out}/{id}.txt"): continue
    a=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar","16000","-f","s16le","-"],capture_output=True).stdout,np.int16).astype(np.float32)/32768
    segs,_=m.transcribe(a,beam_size=1,vad_filter=False)
    with open(f"{out}/{id}.txt","w") as o:
        for s in segs: o.write(f"[{s.start:5.1f}] {s.text.strip()}\n")
    print("done",id,flush=True)
