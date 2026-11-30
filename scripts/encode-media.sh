#!/usr/bin/env bash
# Encodes the original portfolio videos (video/) into web versions (public/media/).
# Originals are never modified. Re-run safely: existing outputs are skipped.
set -u
cd "$(dirname "$0")/.."
SRC=video; OUT=public/media; mkdir -p "$OUT"
FF="ffmpeg -hide_banner -loglevel error -y"

# id | source file | preview start (s)
JOBS=(
  "reel|Blishot.MOV|12"
  "glow|Lambre- glow.MOV|3"
  "protect|Lambre- protect.MOV|8"
  "balance|Lambre- balance.MOV|10"
  "bathroom|Mon coeur- bathroom.MOV|4"
  "garden|Mon coeur-garden 2.MOV|0"
  "ugc|Ugc.MOV|0"
  "home|מחלבות ז׳אן - אמא ובן .MOV|1"
  "farm|מחלבות ז׳אן -משק.MOV|4"
)

for job in "${JOBS[@]}"; do
  IFS='|' read -r id file ss <<<"$job"
  in="$SRC/$file"
  # "home" has ~32s of black (18.88s-50.67s) in the source: cut it out.
  if [ "$id" = home ] && [ ! -f "$OUT/.home-cut.mov" ]; then
    $FF -i "$in" -filter_complex "[0:v]trim=0:18.85,setpts=PTS-STARTPTS[v0];[0:a]atrim=0:18.85,asetpts=PTS-STARTPTS[a0];[0:v]trim=start=50.7,setpts=PTS-STARTPTS[v1];[0:a]atrim=start=50.7,asetpts=PTS-STARTPTS[a1];[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -c:v libx264 -crf 14 -preset fast -c:a aac -b:a 192k "$OUT/.home-cut.mov"
  fi
  [ "$id" = home ] && in="$OUT/.home-cut.mov"
  echo "[$id] full"
  [ -f "$OUT/$id.mp4" ]  || $FF -i "$in" -vf "scale=1080:-2:flags=lanczos,fps=30" -c:v libx264 -profile:v high -preset medium -crf 23 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$OUT/$id.mp4"
  [ -f "$OUT/$id.webm" ] || $FF -i "$in" -vf "scale=1080:-2:flags=lanczos,fps=30" -c:v libvpx-vp9 -crf 36 -b:v 0 -deadline good -cpu-used 4 -row-mt 1 -pix_fmt yuv420p -c:a libopus -b:a 112k "$OUT/$id.webm"
  echo "[$id] preview + poster"
  [ -f "$OUT/$id-pre.mp4" ]  || $FF -ss "$ss" -t 6 -i "$in" -an -vf "scale=480:-2:flags=lanczos,fps=30" -c:v libx264 -profile:v high -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart "$OUT/$id-pre.mp4"
  [ -f "$OUT/$id-pre.webm" ] || $FF -ss "$ss" -t 6 -i "$in" -an -vf "scale=480:-2:flags=lanczos,fps=30" -c:v libvpx-vp9 -crf 38 -b:v 0 -deadline good -cpu-used 2 -row-mt 1 -pix_fmt yuv420p "$OUT/$id-pre.webm"
  pss=$(awk "BEGIN{print $ss+0.4}")
  [ -f "$OUT/$id.jpg" ]  || $FF -ss "$pss" -i "$in" -frames:v 1 -vf "scale=720:-2:flags=lanczos" -q:v 3 "$OUT/$id.jpg"
  [ -f "$OUT/$id.webp" ] || $FF -ss "$pss" -i "$in" -frames:v 1 -vf "scale=720:-2:flags=lanczos" -c:v libwebp -quality 78 "$OUT/$id.webp"
done

# Hero: the showreel, silent loop, 720p, light enough to start fast.
echo "[hero]"
[ -f "$OUT/hero.mp4" ]  || $FF -i "$SRC/Blishot.MOV" -an -vf "scale=720:-2:flags=lanczos,fps=30" -c:v libx264 -profile:v high -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart "$OUT/hero.mp4"
[ -f "$OUT/hero.webm" ] || $FF -i "$SRC/Blishot.MOV" -an -vf "scale=720:-2:flags=lanczos,fps=30" -c:v libvpx-vp9 -crf 38 -b:v 0 -deadline good -cpu-used 2 -row-mt 1 -pix_fmt yuv420p "$OUT/hero.webm"
[ -f "$OUT/hero.jpg" ]  || $FF -ss 0.3 -i "$SRC/Blishot.MOV" -frames:v 1 -vf "scale=720:-2:flags=lanczos" -q:v 3 "$OUT/hero.jpg"
[ -f "$OUT/hero.webp" ] || $FF -ss 0.3 -i "$SRC/Blishot.MOV" -frames:v 1 -vf "scale=720:-2:flags=lanczos" -c:v libwebp -quality 75 "$OUT/hero.webp"

# Scrub clip for "From prompt to frame": dense keyframes so seeking is smooth.
echo "[scrub]"
[ -f "$OUT/bathroom-scrub.mp4" ] || $FF -i "$SRC/Mon coeur- bathroom.MOV" -an -vf "scale=720:-2:flags=lanczos,fps=25" -c:v libx264 -profile:v high -preset slow -crf 24 -g 4 -keyint_min 4 -bf 0 -sc_threshold 0 -pix_fmt yuv420p -movflags +faststart "$OUT/bathroom-scrub.mp4"
[ -f "$OUT/bathroom-0.jpg" ] || $FF -ss 0.2 -i "$SRC/Mon coeur- bathroom.MOV" -frames:v 1 -vf "scale=720:-2:flags=lanczos" -q:v 3 "$OUT/bathroom-0.jpg"

rm -f "$OUT/.home-cut.mov"
echo DONE
ls -la "$OUT"
