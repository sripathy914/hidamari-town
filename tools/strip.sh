#!/bin/bash
# strip.sh out.jpg img... : keep the top part of each film strip and stack them
out=$1; shift; n=$#; a=(); f=""; i=0
for x in "$@"; do a+=(-i "$x"); f+="[$i:v]crop=iw:iw/4:0:0,scale=1500:-1[v$i];"; i=$((i+1)); done
for ((k=0;k<n;k++)); do f+="[v$k]"; done
ffmpeg -y -loglevel error "${a[@]}" -filter_complex "${f}vstack=inputs=$n" -q:v 3 "$out"
