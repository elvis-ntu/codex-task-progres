function Get-ProgressDockPosition($Target, $Panel, $Anchor, [double]$Scale) {
    $width = $Panel.Right - $Panel.Left
    $height = $Panel.Bottom - $Panel.Top
    [double]$left = ($Target.Left + $Target.Right - $width) / 2 + $Anchor.OffsetX * $Scale
    [double]$top = $Target.Bottom - $height - $Anchor.BottomGap * $Scale
    [pscustomobject]@{
        X = [int][Math]::Max([double]$Target.Left, [Math]::Min($left, [double]$Target.Right - $width))
        Y = [int][Math]::Max([double]$Target.Top, [Math]::Min($top, [double]$Target.Bottom - $height))
    }
}

function Get-ProgressDockAnchor($Target, $Panel, [double]$Scale) {
    [pscustomobject]@{
        OffsetX = ($Panel.Left + $Panel.Right - $Target.Left - $Target.Right) / (2 * $Scale)
        BottomGap = [Math]::Max(0, ($Target.Bottom - $Panel.Bottom) / $Scale)
    }
}

function Initialize-ProgressWindowApi {
    if ('TaskProgress.WindowApi' -as [type]) { return }
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

namespace TaskProgress {
    public static class WindowApi {
        [StructLayout(LayoutKind.Sequential)]
        public struct Rect { public int Left, Top, Right, Bottom; }

        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr window);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr window);
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
        [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr window, out Rect rect);
        [DllImport("user32.dll")] private static extern bool SetWindowPos(
            IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
        [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr window, int command);

        public static uint ProcessId(IntPtr window) {
            uint pid;
            GetWindowThreadProcessId(window, out pid);
            return pid;
        }

        public static Rect? Bounds(IntPtr window) {
            Rect rect;
            return GetWindowRect(window, out rect) ? (Rect?)rect : null;
        }

        public static void MovePanel(IntPtr panel, int x, int y) {
            const uint noSize = 0x0001, noZOrder = 0x0004, noActivate = 0x0010;
            SetWindowPos(panel, IntPtr.Zero, x, y, 0, 0, noSize | noZOrder | noActivate);
        }

        public static void ShowPanel(IntPtr panel, bool show) {
            const int hide = 0, showWithoutActivation = 4;
            ShowWindow(panel, show ? showWithoutActivation : hide);
        }
    }
}
'@
}
