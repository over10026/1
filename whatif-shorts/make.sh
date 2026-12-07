#!/usr/bin/env bash
# Build an episode end to end -> out/<episode>.mp4
#   ./make.sh episodes/amazon-no-rain                          # free stand-in voice (Kokoro; first run downloads ~120 MB)
#   ./make.sh episodes/amazon-no-rain voice.mp3                # your ElevenLabs voiceover
#   ./make.sh episodes/amazon-no-rain voice.mp3 words.json     # + ElevenLabs transcript word list for exact caption timing
#   ./make.sh episodes/amazon-no-rain --keep                   # reuse the existing voiceover/timings (after editing visuals)
set -euo pipefail
cd "$(dirname "$0")"
EP=${1:?usage: ./make.sh <episode-dir> [voice.mp3 [words.json] | --keep]}
AUDIO=${2:-}; WORDS=${3:-}
REL=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
if [ "$AUDIO" = "--keep" ]; then
  :
elif [ -z "$AUDIO" ]; then
  mkdir -p models
  [ -f models/kokoro-v1.0.int8.onnx ] || curl -L -o models/kokoro-v1.0.int8.onnx "$REL/kokoro-v1.0.int8.onnx"
  [ -f models/voices-v1.0.bin ] || curl -L -o models/voices-v1.0.bin "$REL/voices-v1.0.bin"
  python3 tools/voice.py scratch "$EP"
else
  python3 tools/voice.py align "$EP" "$AUDIO" ${WORDS:+--words "$WORDS"}
fi
node tools/render.mjs "$EP"
python3 tools/mix.py "$EP"
