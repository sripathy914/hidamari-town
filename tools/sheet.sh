#!/bin/bash
# contact sheet: tools/sheet.sh out.jpg cols width img1 img2 ...
out=$1; cols=$2; w=$3; shift 3; n=$#; rows=$(( (n + cols - 1) / cols )); in=""; f=""; i=0
for p in "$@"; do in="$in -i $p"; f="$f[$i:v]scale=$w:-1,pad=$((w+6)):ih+6:3:3:white[v$i];"; i=$((i+1)); done
l=""; for ((k=0;k<n;k++)); do l="$l[v$k]"; done
lay=""; h=$(( w * 9 / 16 + 6 )); for ((k=0;k<n;k++)); do lay="$lay$( [ $k -gt 0 ] && echo '|' )$(( (k % cols) * (w + 6) ))_$(( (k / cols) * h ))"; done
if [ $n -eq 1 ]; then ffmpeg -y -loglevel error $in -vf scale=$w:-1 -q:v 3 $out; else ffmpeg -y -loglevel error $in -filter_complex "$f${l}xstack=inputs=$n:layout=$lay:fill=white" -q:v 3 $out; fi
