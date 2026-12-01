$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Panel-Placement.ps1')

function Rect([int]$Left, [int]$Top, [int]$Right, [int]$Bottom) {
    [pscustomobject]@{ Left = $Left; Top = $Top; Right = $Right; Bottom = $Bottom }
}

function Assert-Position($Position, [int]$X, [int]$Y) {
    if ($Position.X -ne $X -or $Position.Y -ne $Y) {
        throw "Expected ($X, $Y). Received ($($Position.X), $($Position.Y))."
    }
}

$target = Rect 100 50 1100 850
$panel = Rect 430 570 870 700
$anchor = Get-ProgressDockAnchor $target $panel 1
Assert-Position (Get-ProgressDockPosition $target $panel $anchor 1) 430 570

# Follow moves and resizes while using the same bottom gap.
$target = Rect -200 150 1000 1020
Assert-Position (Get-ProgressDockPosition $target $panel $anchor 1) 230 740
$tallPanel = Rect 430 490 870 700
Assert-Position (Get-ProgressDockPosition $target $tallPanel $anchor 1) 230 660

# Preserve monitor-relative placement when pixel density changes.
Assert-Position (Get-ProgressDockPosition $target $panel $anchor 1.5) 255 665

# Keep the panel inside the target when the original position no longer fits.
$narrowTarget = Rect -500 30 -200 290
Assert-Position (Get-ProgressDockPosition $narrowTarget $panel $anchor 1) -500 30

Initialize-ProgressWindowApi
Write-Output 'Panel placement checks passed.'
