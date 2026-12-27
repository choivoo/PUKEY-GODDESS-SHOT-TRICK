#!/usr/bin/env bash
# Full build. Needs Input_Photos/, Analysis/norm, Masks/*.mkv, Tracking/*.json (see README).
set -e; cd "$(dirname "$0")"; PY=${PY:-python3}; J=${JOBS:-4}
$PY Analysis/analyze.py
$PY render.py all --jobs $J
$PY render.py --vertical shot 03_lumos 06b_expelliarmus 07_patronum 10_protego 12_avada 16_firestorm 22_end --jobs $J
$PY edit.py audio main trailer shorts spells
$PY render.py --alpha shot 06b_expelliarmus 07_patronum 10_protego 12_avada 16_firestorm 17_elements 19_duel 21_arrival --jobs $J
$PY edit.py alpha
$PY poster.py
$PY verify.py Final/*.mp4
