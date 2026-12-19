// =============================================================================
// ★★★ R161 1 — 한/영 키 재현 장치의 운영체제 수준 키 넣기(SendInput) · 입력기 상태 읽기
//   빌드: C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /out:tmp\r161\keys.exe scripts\ime-rig\keys.cs
//   keys.exe fg                         — 앞 창의 pid · 제목
//   keys.exe front <pid>                — pid 의 보이는 최상위 창을 앞으로(실패하면 종료 코드 2)
//   keys.exe send <pid> <토큰...>       — 토큰마다 "앞 창이 pid 인가"를 확인하고 아니면 넣지 않고 종료 코드 3
//   keys.exe click <pid> <x> <y>        — 화면 좌표(물리 화소) 누름 · 앞 창이 pid 일 때만
//        토큰: HANGUL · RALT · ALT · ALT+<글자> · CTRL+<글자> · CTRL+SHIFT+<글자> · ESC · ENTER · TAB · F11 · CAPS · a~z · 0~9 · WAIT:<ms>
//   keys.exe ime <pid>                  — 앞 창(초점 창)의 입력기 열림 · 변환 모드(1 = 한글) — pid 가 앞이 아니면 3
// ★ 찬종의 다른 창에 키가 들어가지 않게: 키 하나를 넣기 직전마다 앞 창 pid 를 다시 본다(12-19 밤 사고).
// =============================================================================
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

class K {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool f);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] i, int sz);
  [DllImport("user32.dll")] static extern short VkKeyScan(char c);
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("imm32.dll")] static extern IntPtr ImmGetDefaultIMEWnd(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint tid, ref GUITHREADINFO g);
  [DllImport("user32.dll")] static extern short GetKeyState(int vk);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

  [StructLayout(LayoutKind.Sequential)] struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] struct GUITHREADINFO { public int cbSize, flags; public IntPtr hwndActive, hwndFocus, hwndCapture, hwndMenuOwner, hwndMoveSize, hwndCaret; public RECT rc; }
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public KEYBDINPUT k; [FieldOffset(0)] public MOUSEINPUT m; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public U u; }
  const uint KEYUP = 2, EXT = 1;

  static uint FgPid() { uint p; GetWindowThreadProcessId(GetForegroundWindow(), out p); return p; }
  static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }

  static IntPtr MainWin(uint pid) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => {
      uint p; GetWindowThreadProcessId(h, out p);
      if (p == pid && IsWindowVisible(h) && GetWindow(h, 4) == IntPtr.Zero && Title(h).Length > 0) { found = h; return false; }
      return true;
    }, IntPtr.Zero);
    return found;
  }

  static void Key(ushort vk, bool up, bool ext) {
    var i = new INPUT[1];
    i[0].type = 1;
    i[0].u.k.wVk = vk;
    i[0].u.k.wScan = (ushort)MapVirtualKey(vk, 0);
    i[0].u.k.dwFlags = (up ? KEYUP : 0) | (ext ? EXT : 0);
    SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
  }
  static void Tap(ushort vk, bool ext = false) { Key(vk, false, ext); Thread.Sleep(25); Key(vk, true, ext); Thread.Sleep(35); }

  static ushort Vk(string t) {
    if (t.Length == 1) return (ushort)(VkKeyScan(char.ToLowerInvariant(t[0])) & 0xff);
    switch (t) {
      case "HANGUL": return 0x15;
      case "ESC": return 0x1B;
      case "ENTER": return 0x0D;
      case "TAB": return 0x09;
      case "F11": return 0x7A;
      case "CAPS": return 0x14;
      case "SPACE": return 0x20;
      case "BS": return 0x08;
    }
    throw new Exception("모르는 토큰 " + t);
  }

  static int Main(string[] a) {
    try {
      if (a.Length == 0) { Console.Error.WriteLine("keys.exe fg|front|send|ime"); return 1; }
      if (a[0] == "fg") { var h = GetForegroundWindow(); Console.WriteLine(FgPid() + "\t" + Title(h)); return 0; }
      uint pid = uint.Parse(a[1]);
      if (a[0] == "front") {
        var w = MainWin(pid);
        if (w == IntPtr.Zero) { Console.WriteLine("창 없음"); return 2; }
        if (IsIconic(w)) ShowWindow(w, 9);
        uint fp; uint ft = GetWindowThreadProcessId(GetForegroundWindow(), out fp);
        uint me = GetCurrentThreadId();
        AttachThreadInput(me, ft, true);
        BringWindowToTop(w); SetForegroundWindow(w);
        AttachThreadInput(me, ft, false);
        Thread.Sleep(250);
        Console.WriteLine(FgPid() == pid ? "ok" : "fail fg=" + FgPid());
        return FgPid() == pid ? 0 : 2;
      }
      if (a[0] == "ime") {
        if (FgPid() != pid) { Console.WriteLine("notfg " + FgPid()); return 3; }
        var fg = GetForegroundWindow(); uint p2; uint tid = GetWindowThreadProcessId(fg, out p2);
        var g = new GUITHREADINFO(); g.cbSize = Marshal.SizeOf(typeof(GUITHREADINFO));
        GetGUIThreadInfo(tid, ref g);
        var target = g.hwndFocus != IntPtr.Zero ? g.hwndFocus : fg;
        var ime = ImmGetDefaultIMEWnd(target);
        long open = (long)SendMessage(ime, 0x283, (IntPtr)5, IntPtr.Zero);
        long conv = (long)SendMessage(ime, 0x283, (IntPtr)1, IntPtr.Zero);
        Console.WriteLine("open=" + open + " conv=" + conv + " caps=" + (GetKeyState(0x14) & 1));
        return 0;
      }
      if (a[0] == "click") {
        // keys.exe click <pid> <x> <y> — 화면 좌표(물리 화소)에 왼쪽 누름 · 앞 창이 pid 일 때만
        SetProcessDPIAware();
        if (FgPid() != pid) { Console.WriteLine("notfg " + FgPid()); return 3; }
        SetCursorPos(int.Parse(a[2]), int.Parse(a[3])); Thread.Sleep(40);
        if (FgPid() != pid) { Console.WriteLine("notfg " + FgPid()); return 3; }
        var mi = new INPUT[2]; mi[0].type = 0; mi[0].u.m.flags = 2; mi[1].type = 0; mi[1].u.m.flags = 4;
        SendInput(1, new[] { mi[0] }, Marshal.SizeOf(typeof(INPUT))); Thread.Sleep(40);
        SendInput(1, new[] { mi[1] }, Marshal.SizeOf(typeof(INPUT)));
        Console.WriteLine("ok"); return 0;
      }
      if (a[0] == "send") {
        for (int i = 2; i < a.Length; i++) {
          string t = a[i];
          if (t.StartsWith("WAIT:")) { Thread.Sleep(int.Parse(t.Substring(5))); continue; }
          if (FgPid() != pid) { Console.WriteLine("notfg at " + i + " fg=" + FgPid()); return 3; }
          if (t == "RALT") { Tap(0xA5, true); continue; }
          if (t == "ALT") { Tap(0xA4); continue; }
          if (t.StartsWith("ALT+")) { Key(0xA4, false, false); Thread.Sleep(30); Tap(Vk(t.Substring(4))); Key(0xA4, true, false); Thread.Sleep(40); continue; }
          if (t.StartsWith("CTRL+SHIFT+")) { Key(0xA2, false, false); Key(0xA0, false, false); Thread.Sleep(30); Tap(Vk(t.Substring(11))); Key(0xA0, true, false); Key(0xA2, true, false); Thread.Sleep(40); continue; }
          if (t.StartsWith("CTRL+")) { Key(0xA2, false, false); Thread.Sleep(30); Tap(Vk(t.Substring(5))); Key(0xA2, true, false); Thread.Sleep(40); continue; }
          Tap(Vk(t));
        }
        Console.WriteLine("ok");
        return 0;
      }
      return 1;
    } catch (Exception e) { Console.WriteLine("err " + e.Message); return 1; }
  }
}
