#!/usr/bin/env bash
# Assemble Decision Debt demo video: 8 frames + 8 narration clips.
# Durations = measured TTS audio (ffprobe) + 0.6s tail per scene.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p segments

# audio durations (ffprobe) + 0.6s tail per scene
declare -A DUR=( [1]=13.64 [2]=30.96 [3]=47.48 [4]=13.36 [5]=18.96 [6]=38.72 [7]=11.96 [8]=18.88 )

for i in 1 2 3 4 5 6 7 8; do
  d=${DUR[$i]}
  ffmpeg -y -v error -framerate 30 -loop 1 -t "$d" -i "frames/scene${i}.png" -i "audio/scene${i}.mp3" \
    -filter_complex "[0:v]scale=2560:1440,zoompan=z='min(zoom+0.0004,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1280x720:fps=30,format=yuv420p[v];[1:a]apad[a]" \
    -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 128k -t "$d" \
    "segments/seg${i}.mp4"
  echo "seg${i} done ($d s)"
done

: > segments/list.txt
for i in 1 2 3 4 5 6 7 8; do echo "file 'seg${i}.mp4'" >> segments/list.txt; done

ffmpeg -y -v error -f concat -safe 0 -i segments/list.txt -c copy decision-debt-demo.mp4
echo "=== FINAL ==="
ffprobe -v quiet -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate,sample_rate -of default=noprint_wrappers=1 decision-debt-demo.mp4
ls -la decision-debt-demo.mp4
