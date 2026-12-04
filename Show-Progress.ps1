[CmdletBinding()]
param(
    [string]$ThreadId,
    [switch]$Demo,
    [string]$PreviewImage
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
. (Join-Path $PSScriptRoot 'Panel-Placement.ps1')

$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Codex 進度" Width="530" SizeToContent="Height" MinWidth="440"
        WindowStyle="None" ResizeMode="NoResize" Background="#121720" Foreground="#EDF2F8"
        Topmost="True" ShowActivated="False" WindowStartupLocation="Manual"
        UseLayoutRounding="True" FontFamily="Segoe UI, Microsoft JhengHei UI">
  <Window.Resources>
    <SolidColorBrush x:Key="Muted" Color="#A6B5C9" />
    <LinearGradientBrush x:Key="Mint" StartPoint="0,0" EndPoint="1,1">
      <GradientStop Color="#8BF3C9" Offset="0"/><GradientStop Color="#37BB98" Offset="1"/>
    </LinearGradientBrush>
    <LinearGradientBrush x:Key="Blue" StartPoint="0,0" EndPoint="1,1">
      <GradientStop Color="#A3C7FF" Offset="0"/><GradientStop Color="#648DF0" Offset="1"/>
    </LinearGradientBrush>
    <Style TargetType="ProgressBar">
      <Setter Property="Background" Value="#2A3445" />
      <Setter Property="Foreground" Value="{StaticResource Mint}" />
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="ProgressBar">
            <Grid x:Name="PART_Track" ClipToBounds="True">
              <Border CornerRadius="4" Background="{TemplateBinding Background}" />
              <Border x:Name="PART_Indicator" CornerRadius="4" Background="{TemplateBinding Foreground}" HorizontalAlignment="Left" />
            </Grid>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style TargetType="Button">
      <Setter Property="Foreground" Value="#CBD6E5" />
      <Setter Property="Background" Value="#202938" />
      <Setter Property="Padding" Value="9,4" />
      <Setter Property="Margin" Value="6,0,0,0" />
      <Setter Property="BorderThickness" Value="0" />
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="Face" Background="{TemplateBinding Background}" CornerRadius="5" Padding="{TemplateBinding Padding}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center" />
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="Face" Property="Background" Value="#36465E" /></Trigger>
              <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Face" Property="Background" Value="#36465E" /></Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style TargetType="ComboBoxItem">
      <Setter Property="Foreground" Value="#EDF2F8" />
      <Setter Property="Background" Value="#202938" />
      <Setter Property="Padding" Value="9,6" />
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="ComboBoxItem">
            <Border x:Name="Option" Padding="{TemplateBinding Padding}" Background="{TemplateBinding Background}"><ContentPresenter /></Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsHighlighted" Value="True"><Setter TargetName="Option" Property="Background" Value="#36465E" /></Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style TargetType="ComboBox">
      <Setter Property="Foreground" Value="#EDF2F8" />
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="ComboBox">
            <Grid>
              <ToggleButton IsChecked="{Binding IsDropDownOpen, Mode=TwoWay, RelativeSource={RelativeSource TemplatedParent}}"
                            Focusable="False" Foreground="{TemplateBinding Foreground}">
                <ToggleButton.Template>
                  <ControlTemplate TargetType="ToggleButton">
                    <Border Background="#202938" BorderBrush="#364255" BorderThickness="1" CornerRadius="5" Padding="9,6">
                      <TextBlock Text="⌄" HorizontalAlignment="Right" />
                    </Border>
                  </ControlTemplate>
                </ToggleButton.Template>
              </ToggleButton>
              <TextBlock IsHitTestVisible="False" Margin="10,0,32,0" VerticalAlignment="Center" TextTrimming="CharacterEllipsis"
                         Text="{Binding SelectedItem.Content, RelativeSource={RelativeSource TemplatedParent}}" />
              <Popup x:Name="PART_Popup" Placement="Bottom" IsOpen="{TemplateBinding IsDropDownOpen}" AllowsTransparency="True">
                <Border Background="#202938" BorderBrush="#364255" BorderThickness="1" CornerRadius="5"
                        MinWidth="{Binding ActualWidth, RelativeSource={RelativeSource TemplatedParent}}" MaxHeight="310">
                  <ScrollViewer><ItemsPresenter /></ScrollViewer>
                </Border>
              </Popup>
            </Grid>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
  </Window.Resources>
  <Border Background="#121720" BorderBrush="#364255" BorderThickness="1" Padding="17,13,17,14">
    <StackPanel>
      <DockPanel x:Name="TitleBar" LastChildFill="False" Background="Transparent" Margin="0,0,0,12">
        <StackPanel Orientation="Horizontal" VerticalAlignment="Center">
          <Border Width="8" Height="8" CornerRadius="4" Background="#76E2BD" Margin="0,0,9,0" />
          <TextBlock x:Name="ProductTitle" FontSize="15" FontWeight="SemiBold" Text="Codex 進度" />
        </StackPanel>
        <StackPanel DockPanel.Dock="Right" Orientation="Horizontal">
          <Button x:Name="Follow" Content="跟隨視窗" ToolTip="按一下後切換到要跟隨的視窗" />
          <Button x:Name="Pin" Content="置頂" ToolTip="切換置頂" AutomationProperties.Name="切換置頂" />
          <Button x:Name="Minimize" Content="−" ToolTip="最小化" AutomationProperties.Name="最小化" />
          <Button x:Name="Close" Content="×" ToolTip="關閉" AutomationProperties.Name="關閉" />
        </StackPanel>
      </DockPanel>
      <TextBlock x:Name="PlacementHint" FontSize="11" Foreground="{StaticResource Muted}"
                 Visibility="Collapsed" Margin="0,0,0,8" />
      <ComboBox x:Name="Threads" SelectedValuePath="Tag" FontSize="12" Margin="0,0,0,12"
                AutomationProperties.Name="Codex 對話" />
      <Border Background="#1C2533" CornerRadius="9" Padding="13,10" Margin="0,0,0,5">
        <StackPanel>
          <DockPanel>
            <TextBlock x:Name="Percent" DockPanel.Dock="Right" FontFamily="Consolas" FontSize="22" Foreground="#91F1CF" />
            <TextBlock x:Name="Heading" FontSize="14" FontWeight="SemiBold" VerticalAlignment="Center" />
          </DockPanel>
          <ProgressBar x:Name="Overall" Height="7" Margin="0,6,0,0" />
          <TextBlock x:Name="Note" FontSize="11" Foreground="{StaticResource Muted}" Margin="0,7,0,0" TextWrapping="Wrap" />
        </StackPanel>
      </Border>
      <ScrollViewer x:Name="TaskScroll" VerticalScrollBarVisibility="Auto" HorizontalScrollBarVisibility="Disabled" MaxHeight="312">
        <StackPanel x:Name="Tasks" />
      </ScrollViewer>
      <Grid x:Name="Working" Margin="3,9,3,0">
        <Grid.ColumnDefinitions><ColumnDefinition /><ColumnDefinition Width="105" /><ColumnDefinition Width="78" /></Grid.ColumnDefinitions>
        <TextBlock Text="處理中" Foreground="{StaticResource Muted}" FontSize="12" />
        <Border Grid.Column="1" Height="5" CornerRadius="3" Background="#2A3445" ClipToBounds="True" VerticalAlignment="Center">
          <Grid ClipToBounds="True">
            <Border Width="35" HorizontalAlignment="Left" Background="{StaticResource Blue}" CornerRadius="3">
              <Border.RenderTransform><TranslateTransform X="18" /></Border.RenderTransform>
              <Border.Triggers>
                <EventTrigger RoutedEvent="FrameworkElement.Loaded"><BeginStoryboard><Storyboard>
                  <DoubleAnimation Storyboard.TargetProperty="RenderTransform.X" From="-35" To="105" Duration="0:0:1.8" RepeatBehavior="Forever" />
                </Storyboard></BeginStoryboard></EventTrigger>
              </Border.Triggers>
            </Border>
          </Grid>
        </Border>
        <TextBlock x:Name="Elapsed" Grid.Column="2" HorizontalAlignment="Right" FontFamily="Consolas" Foreground="{StaticResource Muted}" />
      </Grid>
    </StackPanel>
  </Border>
</Window>
'@

$window = [Windows.Markup.XamlReader]::Parse($xaml)
# Read the same installed product version as the CLI provider and Relay.
$releaseVersion = $null
try {
    $candidate = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'package.json') -Raw | ConvertFrom-Json).version
    if ($candidate -is [string] -and $candidate -cmatch '^\d{1,5}\.\d{1,5}\.\d{1,5}
foreach ($name in 'TitleBar','Threads','Follow','PlacementHint','Pin','Minimize','Close','Heading','Percent','Overall','Note','TaskScroll','Tasks','Working','Elapsed') {
    $ui[$name] = $window.FindName($name)
}
$colors = @{
    pending = $window.Resources['Muted']
    in_progress = $window.Resources['Blue']
    completed = $window.Resources['Mint']
}
$labels = @{ pending = '○'; in_progress = '◉'; completed = '✓' }
$script:views = @()
$script:threadOptions = ''
$script:displayed = $null
$script:refreshing = $false
$script:following = $null
$script:chooseUntil = $null
$script:dragging = $false
$script:panelHidden = $false
$script:windowHandle = [IntPtr]::Zero
$placementFile = Join-Path $PSScriptRoot '.panel-position.json'

function Format-Duration([int]$Seconds) {
    $hours = [Math]::Floor($Seconds / 3600)
    $minutes = [Math]::Floor(($Seconds % 3600) / 60)
    if ($hours -gt 0) { return ('{0}h {1:00}m' -f $hours, $minutes) }
    if ($minutes -gt 0) { return ('{0}m {1:00}s' -f $minutes, ($Seconds % 60)) }
    return "${Seconds}s"
}

function Set-Visible($Element, [bool]$Show) {
    if ($Show) { $Element.Visibility = 'Visible' }
    else { $Element.Visibility = 'Collapsed' }
}

function Save-Placement {
    if ($Demo -or $PreviewImage -or $script:panelHidden) { return }
    try {
        @{
            left = $window.Left
            top = $window.Top
            anchor = $script:savedAnchor
        } | ConvertTo-Json -Compress | Set-Content -LiteralPath $placementFile -Encoding UTF8
    } catch {
        Write-Warning '無法儲存進度視窗位置。'
    }
}

function Restore-Placement {
    $area = [Windows.SystemParameters]::WorkArea
    $window.Left = $area.Left + ($area.Width - $window.Width) / 2
    $window.Top = [Math]::Max($area.Top, $area.Bottom - 420)
    $script:savedAnchor = [pscustomobject]@{ OffsetX = 0; BottomGap = 168 }
    if ($Demo -or $PreviewImage -or !(Test-Path -LiteralPath $placementFile -PathType Leaf)) { return }
    try {
        $saved = Get-Content -Raw -LiteralPath $placementFile | ConvertFrom-Json
        $left = [double]$saved.left
        $top = [double]$saved.top
        if ($null -ne $saved.left -and $null -ne $saved.top -and
            $left -ge $area.Left -and ($left + $window.MinWidth) -le $area.Right -and
            $top -ge $area.Top -and $top -le ($area.Bottom - 72)) {
            $window.Left = $left
            $window.Top = $top
        }
        if ($null -ne $saved.anchor.OffsetX -and $null -ne $saved.anchor.BottomGap -and
            [Math]::Abs([double]$saved.anchor.OffsetX) -lt 10000 -and
            [double]$saved.anchor.BottomGap -ge 0 -and [double]$saved.anchor.BottomGap -lt 10000) {
            $script:savedAnchor = $saved.anchor
        }
    } catch {
        Write-Warning '無法載入進度視窗位置。'
    }
}

function Set-DockHint([string]$Text) {
    $ui.PlacementHint.Text = $Text
    Set-Visible $ui.PlacementHint ([bool]$Text)
}

function Set-PanelShown([bool]$Show) {
    if ($script:panelHidden -eq !$Show) { return }
    [TaskProgress.WindowApi]::ShowPanel($script:windowHandle, $Show)
    $script:panelHidden = !$Show
}

function Stop-Following {
    $script:following = $null
    $script:chooseUntil = $null
    $ui.Follow.Content = '跟隨視窗'
    $ui.TaskScroll.MaxHeight = 312
    $ui.Pin.IsEnabled = $true
    Set-DockHint ''
    Set-PanelShown $true
}

function Update-Placement {
    if ($script:dragging -or $script:windowHandle -eq [IntPtr]::Zero) { return }
    if (!$script:chooseUntil -and !$script:following) { return }
    $foreground = [TaskProgress.WindowApi]::GetForegroundWindow()
    $foregroundPid = [TaskProgress.WindowApi]::ProcessId($foreground)
    if ($script:chooseUntil) {
        if ([datetime]::UtcNow -gt $script:chooseUntil) {
            Stop-Following
            return
        }
        if (!$foregroundPid -or $foregroundPid -eq $PID) { return }
        $target = [TaskProgress.WindowApi]::Bounds($foreground)
        if (!$target -or ($target.Bottom - $target.Top) -lt 240) { return }
        $script:following = @{ handle = $foreground; processId = $foregroundPid }
        $script:chooseUntil = $null
        $ui.Follow.Content = '解除跟隨'
        $ui.TaskScroll.MaxHeight = 138
        $window.Topmost = $true
        $ui.Pin.Content = '置頂'
        $ui.Pin.IsEnabled = $false
        Set-DockHint ''
    }
    $handle = $script:following.handle
    $target = [TaskProgress.WindowApi]::Bounds($handle)
    if (!$target -or [TaskProgress.WindowApi]::ProcessId($handle) -ne $script:following.processId) {
        Stop-Following
        return
    }
    $show = ($foreground -eq $handle -or $foregroundPid -eq $PID) -and
        [TaskProgress.WindowApi]::IsWindowVisible($handle) -and ![TaskProgress.WindowApi]::IsIconic($handle)
    Set-PanelShown $show
    if (!$show) { return }

    $panel = [TaskProgress.WindowApi]::Bounds($script:windowHandle)
    if (!$panel) { return }
    $scale = [Math]::Max(96, [TaskProgress.WindowApi]::GetDpiForWindow($script:windowHandle)) / 96.0
    $position = Get-ProgressDockPosition $target $panel $script:savedAnchor $scale
    if ($panel.Left -ne $position.X -or $panel.Top -ne $position.Y) {
        [TaskProgress.WindowApi]::MovePanel($script:windowHandle, $position.X, $position.Y)
    }
}

function Add-Text($Grid, [int]$Column, [string]$Text, $Brush, [switch]$Numeric) {
    $block = New-Object Windows.Controls.TextBlock
    $block.Text = $Text
    $block.Foreground = $Brush
    $block.VerticalAlignment = 'Center'
    $block.FontSize = 12
    $block.TextTrimming = 'CharacterEllipsis'
    if ($Numeric) {
        $block.FontFamily = 'Consolas'
        $block.TextAlignment = 'Right'
    }
    [Windows.Controls.Grid]::SetColumn($block, $Column)
    [void]$Grid.Children.Add($block)
}

function Add-Task($Task) {
    $grid = New-Object Windows.Controls.Grid
    $grid.Height = 43
    $grid.Margin = '4,0,5,0'
    foreach ($width in '23','*','95','68','64') {
        $definition = New-Object Windows.Controls.ColumnDefinition
        $definition.Width = $width
        [void]$grid.ColumnDefinitions.Add($definition)
    }
    $brush = $colors[$Task.status]
    Add-Text $grid 0 $labels[$Task.status] $brush
    Add-Text $grid 1 $Task.title $window.Foreground
    $grid.ToolTip = $Task.title
    $bar = New-Object Windows.Controls.ProgressBar
    $bar.Height = 7
    $bar.Margin = '5,0,0,0'
    $bar.Foreground = $brush
    if ($null -eq $Task.percent) { Set-Visible $bar $false }
    else { $bar.Value = $Task.percent }
    [Windows.Controls.Grid]::SetColumn($bar, 2)
    [void]$grid.Children.Add($bar)
    $metric = if ($Task.count) { "$($Task.count.done)/$($Task.count.total)" }
              elseif ($null -ne $Task.percent) { "$($Task.percent)%" } else { '—' }
    Add-Text $grid 3 $metric $brush -Numeric
    $duration = if ($null -ne $Task.seconds) { Format-Duration $Task.seconds } else { '' }
    Add-Text $grid 4 $duration $window.Resources['Muted'] -Numeric
    [void]$ui.Tasks.Children.Add($grid)
}

function Render-Progress {
    if ($script:refreshing) { return }
    $selectedId = $ui.Threads.SelectedValue
    $view = if (!$selectedId -or $selectedId -eq 'auto') { $script:views | Select-Object -First 1 }
            else { $script:views | Where-Object id -EQ $selectedId | Select-Object -First 1 }
    $data = ConvertTo-Json -InputObject $view -Depth 7 -Compress
    if ($script:displayed -eq $data) { return }
    $script:displayed = $data

    $running = $null -ne $view -and $view.status -eq 'running'
    $count = if ($view) { $view.tasks.Count } else { 0 }
    $percent = if ($view -and !$view.hasUnknown -and $null -ne $view.percent) {
        if ($view.completed -lt $count) { [Math]::Min(99, $view.percent) }
        else { $view.percent }
    } else { $null }
    $ui.Tasks.Children.Clear()
    Set-Visible $ui.TaskScroll ($count -gt 0)
    Set-Visible $ui.Working ($running -and !$view.stale)
    Set-Visible $ui.Overall ($null -ne $percent)

    if ($count -gt 0) {
        $ui.Heading.Text = "$($view.completed) / $count 項完成"
    } elseif ($running) {
        $ui.Heading.Text = '等候任務回報'
    } elseif ($view.status -eq 'interrupted') {
        $ui.Heading.Text = '本輪已中斷'
    } elseif ($view.failed) {
        $ui.Heading.Text = '本輪失敗'
    } elseif ($view.status -eq 'ended') {
        $ui.Heading.Text = '本輪已結束'
    } else {
        $ui.Heading.Text = '等待 Codex 開始工作'
    }
    $ui.Percent.Text = if ($null -eq $percent) { '' } else { "$percent%" }
    if ($null -ne $percent) { $ui.Overall.Value = $percent }

    $notes = @()
    if ($count -eq 0 -and $running) { $notes += '已偵測到這輪工作。工作計時已開始。' }
    if ($view.hasUnknown) { $notes += '有任務的總數尚待確認' }
    if ($null -ne $view.eta -and !$view.stale) { $notes += ('預估剩餘 ' + (Format-Duration $view.eta)) }
    if ($view.stale) { $notes += '最近 30 分鐘未收到新事件' }
    if ($view.status -in 'ended','interrupted') { $notes += ('本輪用時 ' + (Format-Duration $view.elapsed)) }
    if ($view.status -eq 'interrupted') { $notes += '本輪已中斷' }
    if ($view.failed -and $count -gt 0) { $notes += '本輪失敗' }
    $ui.Note.Text = $notes -join '  ·  '
    Set-Visible $ui.Note ($notes.Count -gt 0)

    foreach ($task in $view.tasks) { Add-Task $task }
    if ($running) { $ui.Elapsed.Text = Format-Duration $view.elapsed }
}

function Set-Views([string]$Line) {
    $decoded = ConvertFrom-Json -InputObject $Line
    $script:views = @($decoded | Where-Object id)
    $choices = @([pscustomobject]@{ id = 'auto'; label = '自動追蹤最近活動的對話' })
    foreach ($view in $script:views) {
        $id = $view.id.Substring(0, [Math]::Min(8, $view.id.Length))
        $label = if ($view.project) { "$($view.project)  ·  $id" } else { $id }
        if ($view.status -eq 'running' -and !$view.stale) { $label += '  ·  處理中' }
        $choices += [pscustomobject]@{ id = $view.id; label = $label }
    }
    if ($Demo -or $ThreadId -or $PreviewImage) { $choices = @($choices | Where-Object id -NE 'auto') }
    $keys = ($choices | ForEach-Object { "$($_.id) $($_.label)" }) -join "`n"
    if ($keys -ne $script:threadOptions) {
        $script:threadOptions = $keys
        $selection = $ui.Threads.SelectedValue
        $script:refreshing = $true
        $ui.Threads.ItemsSource = @(foreach ($choice in $choices) {
            $item = New-Object Windows.Controls.ComboBoxItem
            $item.Content = $choice.label
            $item.Tag = $choice.id
            $item
        })
        if ($selection -and ($choices.id -contains $selection)) { $ui.Threads.SelectedValue = $selection }
        else { $ui.Threads.SelectedIndex = 0 }
        $script:refreshing = $false
    }
    Render-Progress
}

$ui.Threads.Add_SelectionChanged({ Render-Progress })
$ui.TitleBar.Add_MouseLeftButtonDown({
    param($sender, $eventArgs)
    if ($eventArgs.Handled) { return }
    $script:dragging = $true
    try {
        $window.DragMove()
        if ($script:following) {
            $handle = $script:following.handle
            $target = [TaskProgress.WindowApi]::Bounds($handle)
            $panel = [TaskProgress.WindowApi]::Bounds($script:windowHandle)
            $scale = [Math]::Max(96, [TaskProgress.WindowApi]::GetDpiForWindow($script:windowHandle)) / 96.0
            if ($target -and $panel) { $script:savedAnchor = Get-ProgressDockAnchor $target $panel $scale }
        }
        Save-Placement
    } finally { $script:dragging = $false }
})
$ui.Follow.Add_Click({
    if ($script:following -or $script:chooseUntil) {
        Stop-Following
        return
    }
    $script:chooseUntil = [datetime]::UtcNow.AddSeconds(15)
    $ui.Follow.Content = '取消'
    Set-DockHint '請切換到要跟隨的視窗，再拖動進度視窗到輸入框上方。'
})
$ui.Pin.Add_Click({
    $window.Topmost = !$window.Topmost
    $ui.Pin.Content = if ($window.Topmost) { '置頂' } else { '未置頂' }
})
$ui.Minimize.Add_Click({ $window.WindowState = 'Minimized' })
$ui.Close.Add_Click({ $window.Close() })
$window.Add_Closing({ Save-Placement })

if ($ThreadId -and $ThreadId -notmatch '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$') {
    throw 'ThreadId must be a UUID.'
}
$node = (Get-Command node.exe).Source
$scriptPath = Join-Path $PSScriptRoot 'progress.mjs'
$mode = if ($Demo -or ($PreviewImage -and !$ThreadId)) { 'demo' } else { 'watch' }
$startInfo = New-Object Diagnostics.ProcessStartInfo
$startInfo.FileName = $node
$startInfo.Arguments = '"{0}" {1}' -f $scriptPath, $mode
if ($ThreadId -and $mode -eq 'watch') { $startInfo.Arguments += " $ThreadId" }
$startInfo.UseShellExecute = $false
$startInfo.CreateNoWindow = $true
$startInfo.RedirectStandardOutput = $true
$startInfo.RedirectStandardError = $true
$startInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
$worker = [Diagnostics.Process]::Start($startInfo)
$script:read = $worker.StandardOutput.ReadLineAsync()
$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(200)
$timer.Add_Tick({
    try {
        if (!$script:read.IsCompleted) { return }
        $line = $script:read.GetAwaiter().GetResult()
        if ($null -eq $line) { throw $worker.StandardError.ReadToEnd().Trim() }
        $script:read = $worker.StandardOutput.ReadLineAsync()
        Set-Views $line
    } catch {
        $timer.Stop()
        $ui.Heading.Text = '無法讀取 Codex 進度'
        $ui.Note.Text = $_.Exception.Message
        Set-Visible $ui.Note $true
        Set-Visible $ui.Working $false
    }
})

try {
    Set-Views '[]'
    Restore-Placement
    if ($PreviewImage) {
        if (!$script:read.Wait(5000)) { throw 'Preview data timed out.' }
        Set-Views $script:read.GetAwaiter().GetResult()
        $visual = $window.Content
        $visual.Measure([Windows.Size]::new($window.Width, [double]::PositiveInfinity))
        $height = [Math]::Ceiling($visual.DesiredSize.Height)
        $visual.Arrange([Windows.Rect]::new(0, 0, $window.Width, $height))
        $visual.UpdateLayout()
        $image = [Windows.Media.Imaging.RenderTargetBitmap]::new($window.Width, $height, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
        $image.Render($visual)
        $encoder = New-Object Windows.Media.Imaging.PngBitmapEncoder
        $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($image))
        $stream = [IO.File]::Create($PreviewImage)
        try { $encoder.Save($stream) } finally { $stream.Dispose() }
    } else {
        Initialize-ProgressWindowApi
        $window.Add_SourceInitialized({
            $script:windowHandle = ([Windows.Interop.WindowInteropHelper]::new($window)).Handle
        })
        $placementTimer = New-Object Windows.Threading.DispatcherTimer
        $placementTimer.Interval = [TimeSpan]::FromMilliseconds(200)
        $placementTimer.Add_Tick({ Update-Placement })
        $placementTimer.Start()
        $timer.Start()
        [void]$window.ShowDialog()
    }
} finally {
    $timer.Stop()
    if ($placementTimer) { $placementTimer.Stop() }
    if (!$worker.HasExited) { $worker.Kill() }
    $worker.Dispose()
}
) { $releaseVersion = $candidate }
} catch {}
if ($releaseVersion) {
    $window.Title = "Task Progress v$releaseVersion"
    $window.FindName('ProductTitle').ToolTip = $window.Title
}
$ui = @{}
foreach ($name in 'TitleBar','Threads','Follow','PlacementHint','Pin','Minimize','Close','Heading','Percent','Overall','Note','TaskScroll','Tasks','Working','Elapsed') {
    $ui[$name] = $window.FindName($name)
}
$colors = @{
    pending = $window.Resources['Muted']
    in_progress = $window.Resources['Blue']
    completed = $window.Resources['Mint']
}
$labels = @{ pending = '○'; in_progress = '◉'; completed = '✓' }
$script:views = @()
$script:threadOptions = ''
$script:displayed = $null
$script:refreshing = $false
$script:following = $null
$script:chooseUntil = $null
$script:dragging = $false
$script:panelHidden = $false
$script:windowHandle = [IntPtr]::Zero
$placementFile = Join-Path $PSScriptRoot '.panel-position.json'

function Format-Duration([int]$Seconds) {
    $hours = [Math]::Floor($Seconds / 3600)
    $minutes = [Math]::Floor(($Seconds % 3600) / 60)
    if ($hours -gt 0) { return ('{0}h {1:00}m' -f $hours, $minutes) }
    if ($minutes -gt 0) { return ('{0}m {1:00}s' -f $minutes, ($Seconds % 60)) }
    return "${Seconds}s"
}

function Set-Visible($Element, [bool]$Show) {
    if ($Show) { $Element.Visibility = 'Visible' }
    else { $Element.Visibility = 'Collapsed' }
}

function Save-Placement {
    if ($Demo -or $PreviewImage -or $script:panelHidden) { return }
    try {
        @{
            left = $window.Left
            top = $window.Top
            anchor = $script:savedAnchor
        } | ConvertTo-Json -Compress | Set-Content -LiteralPath $placementFile -Encoding UTF8
    } catch {
        Write-Warning '無法儲存進度視窗位置。'
    }
}

function Restore-Placement {
    $area = [Windows.SystemParameters]::WorkArea
    $window.Left = $area.Left + ($area.Width - $window.Width) / 2
    $window.Top = [Math]::Max($area.Top, $area.Bottom - 420)
    $script:savedAnchor = [pscustomobject]@{ OffsetX = 0; BottomGap = 168 }
    if ($Demo -or $PreviewImage -or !(Test-Path -LiteralPath $placementFile -PathType Leaf)) { return }
    try {
        $saved = Get-Content -Raw -LiteralPath $placementFile | ConvertFrom-Json
        $left = [double]$saved.left
        $top = [double]$saved.top
        if ($null -ne $saved.left -and $null -ne $saved.top -and
            $left -ge $area.Left -and ($left + $window.MinWidth) -le $area.Right -and
            $top -ge $area.Top -and $top -le ($area.Bottom - 72)) {
            $window.Left = $left
            $window.Top = $top
        }
        if ($null -ne $saved.anchor.OffsetX -and $null -ne $saved.anchor.BottomGap -and
            [Math]::Abs([double]$saved.anchor.OffsetX) -lt 10000 -and
            [double]$saved.anchor.BottomGap -ge 0 -and [double]$saved.anchor.BottomGap -lt 10000) {
            $script:savedAnchor = $saved.anchor
        }
    } catch {
        Write-Warning '無法載入進度視窗位置。'
    }
}

function Set-DockHint([string]$Text) {
    $ui.PlacementHint.Text = $Text
    Set-Visible $ui.PlacementHint ([bool]$Text)
}

function Set-PanelShown([bool]$Show) {
    if ($script:panelHidden -eq !$Show) { return }
    [TaskProgress.WindowApi]::ShowPanel($script:windowHandle, $Show)
    $script:panelHidden = !$Show
}

function Stop-Following {
    $script:following = $null
    $script:chooseUntil = $null
    $ui.Follow.Content = '跟隨視窗'
    $ui.TaskScroll.MaxHeight = 312
    $ui.Pin.IsEnabled = $true
    Set-DockHint ''
    Set-PanelShown $true
}

function Update-Placement {
    if ($script:dragging -or $script:windowHandle -eq [IntPtr]::Zero) { return }
    if (!$script:chooseUntil -and !$script:following) { return }
    $foreground = [TaskProgress.WindowApi]::GetForegroundWindow()
    $foregroundPid = [TaskProgress.WindowApi]::ProcessId($foreground)
    if ($script:chooseUntil) {
        if ([datetime]::UtcNow -gt $script:chooseUntil) {
            Stop-Following
            return
        }
        if (!$foregroundPid -or $foregroundPid -eq $PID) { return }
        $target = [TaskProgress.WindowApi]::Bounds($foreground)
        if (!$target -or ($target.Bottom - $target.Top) -lt 240) { return }
        $script:following = @{ handle = $foreground; processId = $foregroundPid }
        $script:chooseUntil = $null
        $ui.Follow.Content = '解除跟隨'
        $ui.TaskScroll.MaxHeight = 138
        $window.Topmost = $true
        $ui.Pin.Content = '置頂'
        $ui.Pin.IsEnabled = $false
        Set-DockHint ''
    }
    $handle = $script:following.handle
    $target = [TaskProgress.WindowApi]::Bounds($handle)
    if (!$target -or [TaskProgress.WindowApi]::ProcessId($handle) -ne $script:following.processId) {
        Stop-Following
        return
    }
    $show = ($foreground -eq $handle -or $foregroundPid -eq $PID) -and
        [TaskProgress.WindowApi]::IsWindowVisible($handle) -and ![TaskProgress.WindowApi]::IsIconic($handle)
    Set-PanelShown $show
    if (!$show) { return }

    $panel = [TaskProgress.WindowApi]::Bounds($script:windowHandle)
    if (!$panel) { return }
    $scale = [Math]::Max(96, [TaskProgress.WindowApi]::GetDpiForWindow($script:windowHandle)) / 96.0
    $position = Get-ProgressDockPosition $target $panel $script:savedAnchor $scale
    if ($panel.Left -ne $position.X -or $panel.Top -ne $position.Y) {
        [TaskProgress.WindowApi]::MovePanel($script:windowHandle, $position.X, $position.Y)
    }
}

function Add-Text($Grid, [int]$Column, [string]$Text, $Brush, [switch]$Numeric) {
    $block = New-Object Windows.Controls.TextBlock
    $block.Text = $Text
    $block.Foreground = $Brush
    $block.VerticalAlignment = 'Center'
    $block.FontSize = 12
    $block.TextTrimming = 'CharacterEllipsis'
    if ($Numeric) {
        $block.FontFamily = 'Consolas'
        $block.TextAlignment = 'Right'
    }
    [Windows.Controls.Grid]::SetColumn($block, $Column)
    [void]$Grid.Children.Add($block)
}

function Add-Task($Task) {
    $grid = New-Object Windows.Controls.Grid
    $grid.Height = 43
    $grid.Margin = '4,0,5,0'
    foreach ($width in '23','*','95','68','64') {
        $definition = New-Object Windows.Controls.ColumnDefinition
        $definition.Width = $width
        [void]$grid.ColumnDefinitions.Add($definition)
    }
    $brush = $colors[$Task.status]
    Add-Text $grid 0 $labels[$Task.status] $brush
    Add-Text $grid 1 $Task.title $window.Foreground
    $grid.ToolTip = $Task.title
    $bar = New-Object Windows.Controls.ProgressBar
    $bar.Height = 7
    $bar.Margin = '5,0,0,0'
    $bar.Foreground = $brush
    if ($null -eq $Task.percent) { Set-Visible $bar $false }
    else { $bar.Value = $Task.percent }
    [Windows.Controls.Grid]::SetColumn($bar, 2)
    [void]$grid.Children.Add($bar)
    $metric = if ($Task.count) { "$($Task.count.done)/$($Task.count.total)" }
              elseif ($null -ne $Task.percent) { "$($Task.percent)%" } else { '—' }
    Add-Text $grid 3 $metric $brush -Numeric
    $duration = if ($null -ne $Task.seconds) { Format-Duration $Task.seconds } else { '' }
    Add-Text $grid 4 $duration $window.Resources['Muted'] -Numeric
    [void]$ui.Tasks.Children.Add($grid)
}

function Render-Progress {
    if ($script:refreshing) { return }
    $selectedId = $ui.Threads.SelectedValue
    $view = if (!$selectedId -or $selectedId -eq 'auto') { $script:views | Select-Object -First 1 }
            else { $script:views | Where-Object id -EQ $selectedId | Select-Object -First 1 }
    $data = ConvertTo-Json -InputObject $view -Depth 7 -Compress
    if ($script:displayed -eq $data) { return }
    $script:displayed = $data

    $running = $null -ne $view -and $view.status -eq 'running'
    $count = if ($view) { $view.tasks.Count } else { 0 }
    $percent = if ($view -and !$view.hasUnknown -and $null -ne $view.percent) {
        if ($view.completed -lt $count) { [Math]::Min(99, $view.percent) }
        else { $view.percent }
    } else { $null }
    $ui.Tasks.Children.Clear()
    Set-Visible $ui.TaskScroll ($count -gt 0)
    Set-Visible $ui.Working ($running -and !$view.stale)
    Set-Visible $ui.Overall ($null -ne $percent)

    if ($count -gt 0) {
        $ui.Heading.Text = "$($view.completed) / $count 項完成"
    } elseif ($running) {
        $ui.Heading.Text = '等候任務回報'
    } elseif ($view.status -eq 'interrupted') {
        $ui.Heading.Text = '本輪已中斷'
    } elseif ($view.failed) {
        $ui.Heading.Text = '本輪失敗'
    } elseif ($view.status -eq 'ended') {
        $ui.Heading.Text = '本輪已結束'
    } else {
        $ui.Heading.Text = '等待 Codex 開始工作'
    }
    $ui.Percent.Text = if ($null -eq $percent) { '' } else { "$percent%" }
    if ($null -ne $percent) { $ui.Overall.Value = $percent }

    $notes = @()
    if ($count -eq 0 -and $running) { $notes += '已偵測到這輪工作。工作計時已開始。' }
    if ($view.hasUnknown) { $notes += '有任務的總數尚待確認' }
    if ($null -ne $view.eta -and !$view.stale) { $notes += ('預估剩餘 ' + (Format-Duration $view.eta)) }
    if ($view.stale) { $notes += '最近 30 分鐘未收到新事件' }
    if ($view.status -in 'ended','interrupted') { $notes += ('本輪用時 ' + (Format-Duration $view.elapsed)) }
    if ($view.status -eq 'interrupted') { $notes += '本輪已中斷' }
    if ($view.failed -and $count -gt 0) { $notes += '本輪失敗' }
    $ui.Note.Text = $notes -join '  ·  '
    Set-Visible $ui.Note ($notes.Count -gt 0)

    foreach ($task in $view.tasks) { Add-Task $task }
    if ($running) { $ui.Elapsed.Text = Format-Duration $view.elapsed }
}

function Set-Views([string]$Line) {
    $decoded = ConvertFrom-Json -InputObject $Line
    $script:views = @($decoded | Where-Object id)
    $choices = @([pscustomobject]@{ id = 'auto'; label = '自動追蹤最近活動的對話' })
    foreach ($view in $script:views) {
        $id = $view.id.Substring(0, [Math]::Min(8, $view.id.Length))
        $label = if ($view.project) { "$($view.project)  ·  $id" } else { $id }
        if ($view.status -eq 'running' -and !$view.stale) { $label += '  ·  處理中' }
        $choices += [pscustomobject]@{ id = $view.id; label = $label }
    }
    if ($Demo -or $ThreadId -or $PreviewImage) { $choices = @($choices | Where-Object id -NE 'auto') }
    $keys = ($choices | ForEach-Object { "$($_.id) $($_.label)" }) -join "`n"
    if ($keys -ne $script:threadOptions) {
        $script:threadOptions = $keys
        $selection = $ui.Threads.SelectedValue
        $script:refreshing = $true
        $ui.Threads.ItemsSource = @(foreach ($choice in $choices) {
            $item = New-Object Windows.Controls.ComboBoxItem
            $item.Content = $choice.label
            $item.Tag = $choice.id
            $item
        })
        if ($selection -and ($choices.id -contains $selection)) { $ui.Threads.SelectedValue = $selection }
        else { $ui.Threads.SelectedIndex = 0 }
        $script:refreshing = $false
    }
    Render-Progress
}

$ui.Threads.Add_SelectionChanged({ Render-Progress })
$ui.TitleBar.Add_MouseLeftButtonDown({
    param($sender, $eventArgs)
    if ($eventArgs.Handled) { return }
    $script:dragging = $true
    try {
        $window.DragMove()
        if ($script:following) {
            $handle = $script:following.handle
            $target = [TaskProgress.WindowApi]::Bounds($handle)
            $panel = [TaskProgress.WindowApi]::Bounds($script:windowHandle)
            $scale = [Math]::Max(96, [TaskProgress.WindowApi]::GetDpiForWindow($script:windowHandle)) / 96.0
            if ($target -and $panel) { $script:savedAnchor = Get-ProgressDockAnchor $target $panel $scale }
        }
        Save-Placement
    } finally { $script:dragging = $false }
})
$ui.Follow.Add_Click({
    if ($script:following -or $script:chooseUntil) {
        Stop-Following
        return
    }
    $script:chooseUntil = [datetime]::UtcNow.AddSeconds(15)
    $ui.Follow.Content = '取消'
    Set-DockHint '請切換到要跟隨的視窗，再拖動進度視窗到輸入框上方。'
})
$ui.Pin.Add_Click({
    $window.Topmost = !$window.Topmost
    $ui.Pin.Content = if ($window.Topmost) { '置頂' } else { '未置頂' }
})
$ui.Minimize.Add_Click({ $window.WindowState = 'Minimized' })
$ui.Close.Add_Click({ $window.Close() })
$window.Add_Closing({ Save-Placement })

if ($ThreadId -and $ThreadId -notmatch '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$') {
    throw 'ThreadId must be a UUID.'
}
$node = (Get-Command node.exe).Source
$scriptPath = Join-Path $PSScriptRoot 'progress.mjs'
$mode = if ($Demo -or ($PreviewImage -and !$ThreadId)) { 'demo' } else { 'watch' }
$startInfo = New-Object Diagnostics.ProcessStartInfo
$startInfo.FileName = $node
$startInfo.Arguments = '"{0}" {1}' -f $scriptPath, $mode
if ($ThreadId -and $mode -eq 'watch') { $startInfo.Arguments += " $ThreadId" }
$startInfo.UseShellExecute = $false
$startInfo.CreateNoWindow = $true
$startInfo.RedirectStandardOutput = $true
$startInfo.RedirectStandardError = $true
$startInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
$worker = [Diagnostics.Process]::Start($startInfo)
$script:read = $worker.StandardOutput.ReadLineAsync()
$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(200)
$timer.Add_Tick({
    try {
        if (!$script:read.IsCompleted) { return }
        $line = $script:read.GetAwaiter().GetResult()
        if ($null -eq $line) { throw $worker.StandardError.ReadToEnd().Trim() }
        $script:read = $worker.StandardOutput.ReadLineAsync()
        Set-Views $line
    } catch {
        $timer.Stop()
        $ui.Heading.Text = '無法讀取 Codex 進度'
        $ui.Note.Text = $_.Exception.Message
        Set-Visible $ui.Note $true
        Set-Visible $ui.Working $false
    }
})

try {
    Set-Views '[]'
    Restore-Placement
    if ($PreviewImage) {
        if (!$script:read.Wait(5000)) { throw 'Preview data timed out.' }
        Set-Views $script:read.GetAwaiter().GetResult()
        $visual = $window.Content
        $visual.Measure([Windows.Size]::new($window.Width, [double]::PositiveInfinity))
        $height = [Math]::Ceiling($visual.DesiredSize.Height)
        $visual.Arrange([Windows.Rect]::new(0, 0, $window.Width, $height))
        $visual.UpdateLayout()
        $image = [Windows.Media.Imaging.RenderTargetBitmap]::new($window.Width, $height, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
        $image.Render($visual)
        $encoder = New-Object Windows.Media.Imaging.PngBitmapEncoder
        $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($image))
        $stream = [IO.File]::Create($PreviewImage)
        try { $encoder.Save($stream) } finally { $stream.Dispose() }
    } else {
        Initialize-ProgressWindowApi
        $window.Add_SourceInitialized({
            $script:windowHandle = ([Windows.Interop.WindowInteropHelper]::new($window)).Handle
        })
        $placementTimer = New-Object Windows.Threading.DispatcherTimer
        $placementTimer.Interval = [TimeSpan]::FromMilliseconds(200)
        $placementTimer.Add_Tick({ Update-Placement })
        $placementTimer.Start()
        $timer.Start()
        [void]$window.ShowDialog()
    }
} finally {
    $timer.Stop()
    if ($placementTimer) { $placementTimer.Stop() }
    if (!$worker.HasExited) { $worker.Kill() }
    $worker.Dispose()
}
