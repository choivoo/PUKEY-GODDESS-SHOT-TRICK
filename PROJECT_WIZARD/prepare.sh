#!/usr/bin/env bash
# Input_Photos/*.mp4 -> 30fps working copies + audio. Originals are only read.
set -e; cd "$(dirname "$0")"; mkdir -p Analysis/norm Audio/src; i=1
for f in a571369a 3c2855f9 2915ccbd bf07efed 53a88d0b b956b764 10dd4430 87d50de2 67222dd5 8a45d117; do
  id=$(printf P%02d $i); src=$(ls Input_Photos/$f*.mp4)
  ffmpeg -v error -y -i "$src" -an -vf fps=30 -c:v libx264 -preset ultrafast -crf 14 Analysis/norm/$id.mp4
  ffmpeg -v error -y -i "$src" -vn -ar 48000 -ac 1 Audio/src/$id.wav; i=$((i+1))
done
