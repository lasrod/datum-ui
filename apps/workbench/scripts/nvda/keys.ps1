# Presses real keys, for nvda.mjs: a screen reader hears only what comes through Windows, not what a browser is told.
# Reads one command a line: `press control+a`, `click 200 300`, `front` (the window in front) or `front <process id>`.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public static class Keys {
  [StructLayout(LayoutKind.Sequential)] struct KI { public ushort vk; public ushort scan; public uint flags; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct MI { public int dx; public int dy; public uint data; public uint flags; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MI mi; [FieldOffset(0)] public KI ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public U u; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] inputs, int size);
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code, uint type);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
  public static void Key(ushort vk, bool extended, bool up) {
    var i = new INPUT { type = 1 }; i.u.ki = new KI { vk = vk, scan = (ushort)MapVirtualKey(vk, 0), flags = (extended ? 1u : 0) | (up ? 2u : 0) };
    if (SendInput(1, new[] { i }, Marshal.SizeOf(typeof(INPUT))) != 1) throw new Exception("SendInput failed: " + Marshal.GetLastWin32Error());
    Thread.Sleep(15);
  }
  public static void Click(int x, int y) {
    SetCursorPos(x, y); Thread.Sleep(50);
    foreach (uint f in new uint[] { 2, 4 }) { var i = new INPUT { type = 0 }; i.u.mi = new MI { flags = f }; SendInput(1, new[] { i }, Marshal.SizeOf(typeof(INPUT))); Thread.Sleep(30); }
  }
  public static void Raise(IntPtr window) { SetForegroundWindow(window); Thread.Sleep(300); }
  public static string Front() {
    var w = GetForegroundWindow(); uint p; GetWindowThreadProcessId(w, out p); var t = new StringBuilder(300); GetWindowText(w, t, 300); return p + " " + t;
  }
}
'@
$code = @{ control = 0x11; shift = 0x10; alt = 0x12; insert = 0x2D; tab = 9; enter = 13; escape = 27; space = 32; backspace = 8; delete = 0x2E
  home = 0x24; end = 0x23; pageup = 0x21; pagedown = 0x22; left = 0x25; up = 0x26; right = 0x27; down = 0x28; f2 = 0x71; f6 = 0x75; f7 = 0x76; f10 = 0x79 }
$extended = 'insert', 'delete', 'home', 'end', 'pageup', 'pagedown', 'left', 'up', 'right', 'down'
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $what, $rest = $line -split ' ', 2
    if ($what -eq 'press') {
      $keys = $rest -split '\+'
      foreach ($k in $keys) { if (-not $code.ContainsKey($k) -and $k -notmatch '^[a-z0-9]$') { throw "no key $k" } }
      $vk = $keys | ForEach-Object { if ($code.ContainsKey($_)) { $code[$_] } else { [int][char]$_.ToUpper() } }
      $vk = @($vk)
      for ($i = 0; $i -lt $vk.Count; $i++) { [Keys]::Key($vk[$i], ($extended -contains $keys[$i]), $false) }
      for ($i = $vk.Count - 1; $i -ge 0; $i--) { [Keys]::Key($vk[$i], ($extended -contains $keys[$i]), $true) }
      'ok'
    } elseif ($what -eq 'click') { $x, $y = $rest -split ' '; [Keys]::Click([int]$x, [int]$y); 'ok' }
    elseif ($what -eq 'front') { if ($rest) { [Keys]::Raise((Get-Process -Id ([int]$rest)).MainWindowHandle) }; [Keys]::Front() }
    else { "error: no command $what" }
  } catch { "error: $($_.Exception.Message)" }
}
