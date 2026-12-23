Add-Type -AssemblyName System.Drawing
$iconDir = Join-Path $PSScriptRoot '..\src-tauri\icons'
New-Item -ItemType Directory -Force -Path $iconDir | Out-Null
$bitmap = New-Object System.Drawing.Bitmap(256,256)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::FromArgb(255,24,28,22))
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(184,237,132),16)
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$graphics.DrawEllipse($pen,55,68,146,146)
$graphics.DrawLine($pen,128,38,128,65)
$graphics.DrawLine($pen,105,35,151,35)
$graphics.DrawLine($pen,128,108,128,143)
$graphics.DrawLine($pen,128,143,157,157)
$bitmap.Save((Join-Path $iconDir 'icon.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$pngBytes = [System.IO.File]::ReadAllBytes((Join-Path $iconDir 'icon.png'))
$stream = [System.IO.File]::Create((Join-Path $iconDir 'icon.ico'))
$writer = New-Object System.IO.BinaryWriter($stream)
$writer.Write([UInt16]0); $writer.Write([UInt16]1); $writer.Write([UInt16]1)
$writer.Write([byte]0); $writer.Write([byte]0); $writer.Write([byte]0); $writer.Write([byte]0)
$writer.Write([UInt16]1); $writer.Write([UInt16]32); $writer.Write([UInt32]$pngBytes.Length); $writer.Write([UInt32]22)
$writer.Write($pngBytes)
$writer.Dispose(); $graphics.Dispose(); $pen.Dispose(); $bitmap.Dispose()
