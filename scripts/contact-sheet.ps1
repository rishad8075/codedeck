param(
  [string]$Dir = "public/img/products",
  [string]$Out = "$env:TEMP\rifayi-sheet.png",
  [int]$Cols = 8,
  [int]$Tw = 200,
  [int]$Th = 250
)
Add-Type -AssemblyName System.Drawing
$files = Get-ChildItem -Path $Dir -Filter *.jpg | Sort-Object Name
$labelH = 22
$rows = [math]::Ceiling($files.Count / $Cols)
$bmp = New-Object System.Drawing.Bitmap ($Cols * $Tw), ($rows * ($Th + $labelH))
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::FromArgb(20, 20, 20))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$font = New-Object System.Drawing.Font("Consolas", 9, [System.Drawing.FontStyle]::Bold)
$brush = [System.Drawing.Brushes]::White
for ($i = 0; $i -lt $files.Count; $i++) {
  $col = $i % $Cols
  $row = [math]::Floor($i / $Cols)
  $x = $col * $Tw
  $y = $row * ($Th + $labelH)
  try {
    $img = [System.Drawing.Image]::FromFile($files[$i].FullName)
    $srcRatio = $img.Width / $img.Height
    $dstRatio = $Tw / $Th
    if ($srcRatio -gt $dstRatio) {
      $srcH = $img.Height
      $srcW = [int]($img.Height * $dstRatio)
      $srcX = [int](($img.Width - $srcW) / 2)
      $srcY = 0
    } else {
      $srcW = $img.Width
      $srcH = [int]($img.Width / $dstRatio)
      $srcX = 0
      $srcY = [int](($img.Height - $srcH) / 2)
    }
    $dst = New-Object System.Drawing.Rectangle $x, $y, $Tw, $Th
    $src = New-Object System.Drawing.Rectangle $srcX, $srcY, $srcW, $srcH
    $g.DrawImage($img, $dst, $src, [System.Drawing.GraphicsUnit]::Pixel)
    $img.Dispose()
  } catch {}
  $short = $files[$i].BaseName.Substring(0, [Math]::Min(13, $files[$i].BaseName.Length))
  $g.DrawString("$i $short", $font, $brush, [single]($x + 3), [single]($y + $Th + 3))
}
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "Saved $Out ($($files.Count) images)"
