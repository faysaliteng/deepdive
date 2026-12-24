# The independent judge. It reads the screen's real state itself (UI Automation and window messages) and never asks a tool.
# One JSON command per line in, one JSON answer per line out.
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing, System.Windows.Forms
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class W {
  public delegate bool P(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(P p, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h, P p, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, StringBuilder s);
  [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, [Out] int[] r);
  public static int[] Rect(IntPtr h) { var r = new int[4]; GetWindowRect(h, r); return r; }
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public static string Class(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  public static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  public static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  public static IntPtr[] Tops(string cls) { var r = new List<IntPtr>(); EnumWindows((h, l) => { if (IsWindowVisible(h) && (cls == "" || Class(h) == cls)) r.Add(h); return true; }, IntPtr.Zero); return r.ToArray(); }
  public static IntPtr[] Kids(IntPtr w) { var r = new List<IntPtr>(); EnumChildWindows(w, (h, l) => { r.Add(h); return true; }, IntPtr.Zero); return r.ToArray(); }
  public static string Text(IntPtr h) { int n = (int)SendMessage(h, 14, IntPtr.Zero, IntPtr.Zero); var s = new StringBuilder(n + 2); SendMessage(h, 13, (IntPtr)(n + 1), s); return s.ToString(); }
}
'@
[void][W]::SetProcessDPIAware()
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$AE = [System.Windows.Automation.AutomationElement]; $T = [System.Windows.Automation.TreeScope]; $all = [System.Windows.Automation.Condition]::TrueCondition
function Top($cls) { $w = [W]::Tops($cls); if ($w.Count) { $w[0] } else { [IntPtr]::Zero } }
function Tree($h) { foreach ($e in $AE::FromHandle($h).FindAll($T::Descendants, $all)) { $c = $e.Current; $r = $c.BoundingRectangle; if (-not $r.IsEmpty) { @{ type = $c.ControlType.ProgrammaticName -replace 'ControlType.', ''; name = $c.Name; id = $c.AutomationId; cls = $c.ClassName; x = [int]$r.X; y = [int]$r.Y; w = [int]$r.Width; h = [int]$r.Height } } } }
function Answer($c) {
  switch ($c.cmd) {
    'ready' { return @{ screen = "$([System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Width)x$([System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Height)" } }
    'windows' { return @{ windows = @([W]::Tops('') | ForEach-Object { @{ cls = [W]::Class($_); title = [W]::Title($_); pid = [W]::Pid($_) } }); front = [W]::Title([W]::GetForegroundWindow()) } }
    'window' { $h = Top $c.cls; return @{ hwnd = [int64]$h; pid = $(if ($h -ne [IntPtr]::Zero) { [W]::Pid($h) } else { 0 }); front = ($h -ne [IntPtr]::Zero -and [W]::GetForegroundWindow() -eq $h); rect = $(if ($h -ne [IntPtr]::Zero) { [W]::Rect($h) } else { $null }) } }
    'minimize' { foreach ($h in [W]::Tops('CASCADIA_HOSTING_WINDOW_CLASS')) { [void][W]::ShowWindow($h, 6) }; return @{ ok = $true } }
    'tree' { return @{ tree = @(Tree (Top $c.cls)) } }
    'calc' { $h = Top 'CalcFrame'; if ($h -eq [IntPtr]::Zero) { return @{ display = $null } }
      $e = $AE::FromHandle($h).FindFirst($T::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::AutomationIdProperty, '150'))); return @{ display = $(if ($e) { $e.Current.Name } else { $null }) } }
    'notepad' { $h = Top 'Notepad'; if ($h -eq [IntPtr]::Zero) { return @{ text = $null } }
      foreach ($k in [W]::Kids($h)) { if ([W]::Class($k) -match '^(Edit|RichEdit)') { return @{ text = [W]::Text($k) } } }; return @{ text = $null } }
    'shot' { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $m = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($m); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $m.Save($c.file); $g.Dispose(); $m.Dispose(); return @{ file = $c.file } }
  }
}
[Console]::Out.WriteLine('{"ok":true}'); [Console]::Out.Flush()
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try { $a = Answer ($line | ConvertFrom-Json) } catch { $a = @{ error = "$_" } }
  [Console]::Out.WriteLine((ConvertTo-Json $a -Compress -Depth 6)); [Console]::Out.Flush()
}
