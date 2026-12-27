param([string]$Root = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = Join-Path $Root 'static/gallery'
$target = Join-Path $Root 'static/previews'
New-Item -ItemType Directory -Force -Path $target | Out-Null
$sizes = @{}
foreach ($file in Get-ChildItem -LiteralPath $source -File) {
  if ($file.Extension -notin '.jpg','.jpeg','.png','.gif') { continue }
  $image = [Drawing.Image]::FromFile($file.FullName)
  try {
    $ratio = $image.Width / $image.Height
    $sizes[$file.Name] = if ($ratio -ge 1.4) {'wide'} elseif ($ratio -le (1/1.4)) {'tall'} else {'square'}
    $out = Join-Path $target ($file.BaseName + '.jpg')
    if ((Test-Path -LiteralPath $out) -and (Get-Item -LiteralPath $out).LastWriteTimeUtc -ge $file.LastWriteTimeUtc) { continue }
    $scale = [Math]::Min(1.0, 960.0 / [Math]::Max($image.Width,$image.Height))
    $bmp = [Drawing.Bitmap]::new([Math]::Max(1,[int]($image.Width*$scale)),[Math]::Max(1,[int]($image.Height*$scale)))
    $g = [Drawing.Graphics]::FromImage($bmp)
    try {
      $g.InterpolationMode = 'HighQualityBicubic'
      $g.DrawImage($image,0,0,$bmp.Width,$bmp.Height)
      $bmp.Save($out,[Drawing.Imaging.ImageFormat]::Jpeg)
    } finally { $g.Dispose(); $bmp.Dispose() }
  } finally { $image.Dispose() }
}
[Console]::OutputEncoding = [Text.Encoding]::UTF8
ConvertTo-Json -InputObject $sizes -Compress
