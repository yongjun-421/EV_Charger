# Render the north-pointing map marker at Android/iOS asset densities.
Add-Type -AssemblyName System.Drawing
$assetRoot = Join-Path (Split-Path $PSScriptRoot -Parent) 'assets'
foreach ($density in 1, 2, 3) {
    $size = 48 * $density
    $bitmap = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.Clear([System.Drawing.Color]::Transparent)
    $graphics.ScaleTransform($density, $density)
    $shadow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(45, 0, 0, 0))
    $blue = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(37, 99, 235))
    $edge = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(225, 230, 238), 1)
    $graphics.FillEllipse($shadow, 3, 4, 42, 42)
    $graphics.FillEllipse([System.Drawing.Brushes]::White, 3, 2, 42, 42)
    $graphics.DrawEllipse($edge, 3, 2, 42, 42)
    $points = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new(24, 7),
        [System.Drawing.PointF]::new(37, 36),
        [System.Drawing.PointF]::new(24, 29),
        [System.Drawing.PointF]::new(11, 36)
    )
    $graphics.FillPolygon($blue, $points)
    $suffix = if ($density -eq 1) { '' } else { "@${density}x" }
    $bitmap.Save((Join-Path $assetRoot "navigation-arrow$suffix.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose(); $bitmap.Dispose(); $shadow.Dispose(); $blue.Dispose(); $edge.Dispose()
}
