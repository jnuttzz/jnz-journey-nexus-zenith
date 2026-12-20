param(
  [Parameter(Mandatory=$true)][string]$SourceImage,
  [Parameter(Mandatory=$true)][string[]]$CardIds,
  [int]$Cols = 3,
  [int]$Rows = 3,
  [int]$Pad = 6,
  [string]$OutDir = "d:\For My Game\Project Greedbound\public\assets\cards"
)

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}

$src = [System.Drawing.Bitmap]::FromFile($SourceImage)
$cellW = [int][math]::Floor($src.Width / $Cols)
$cellH = [int][math]::Floor($src.Height / $Rows)

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]92)

$idx = 0
for ($r = 0; $r -lt $Rows; $r++) {
  for ($c = 0; $c -lt $Cols; $c++) {
    if ($idx -ge $CardIds.Length) { break }
    $id = $CardIds[$idx]
    $idx++
    if ([string]::IsNullOrWhiteSpace($id) -or $id -eq "_") { continue }

    $x = ($c * $cellW) + $Pad
    $y = ($r * $cellH) + $Pad
    $w = $cellW - ($Pad * 2)
    $h = $cellH - ($Pad * 2)

    $dest = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($dest)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $w, $h)), (New-Object System.Drawing.Rectangle($x, $y, $w, $h)), [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()

    $outPath = Join-Path $OutDir "$id.jpg"
    $dest.Save($outPath, $jpegCodec, $encParams)
    $dest.Dispose()
    Write-Output "Saved $outPath ($w x $h)"
  }
}

$src.Dispose()
