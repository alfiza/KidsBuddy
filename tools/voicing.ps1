# For each file: low hum (voicing, < 300 Hz) and high hiss (friction, > 3 kHz), relative to total level.
#   v, z  -> high hum AND clear hiss      f, s -> low hum, clear hiss      vowel / m -> hum, little hiss
param([string[]]$files)
$ff = (node -e "console.log(require('ffmpeg-static'))").Trim()
function Level($f, $filter) {
  $af = if ($filter) { "$filter,volumedetect" } else { "volumedetect" }
  $line = (& $ff -hide_banner -i $f -af $af -f null - 2>&1 | Select-String 'mean_volume').Line
  [double]($line -replace '.*mean_volume: ([-\d.]+).*', '$1')
}
foreach ($f in $files) {
  $all = Level $f ""
  $low = Level $f "lowpass=f=300,lowpass=f=300"
  $high = Level $f "highpass=f=3000,highpass=f=3000"
  "{0}: hum {1:N1} dB, hiss {2:N1} dB" -f (Split-Path $f -Leaf), ($low - $all), ($high - $all)
}
