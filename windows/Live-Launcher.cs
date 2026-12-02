// GUI-subsystem launcher: no console is allocated at Windows login.
// The owned PowerShell supervisor remains alive for the lifetime of this scheduled task.
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
namespace TaskProgress {
  internal static class LiveLauncher {
    [StructLayout(LayoutKind.Sequential)] struct Basic {
      public long PerProcessUserTimeLimit, PerJobUserTimeLimit;
      public uint LimitFlags;
      public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize;
      public uint ActiveProcessLimit;
      public UIntPtr Affinity;
      public uint PriorityClass, SchedulingClass;
    }
    [StructLayout(LayoutKind.Sequential)] struct Io {
      public ulong ReadOperationCount, WriteOperationCount, OtherOperationCount,
        ReadTransferCount, WriteTransferCount, OtherTransferCount;
    }
    [StructLayout(LayoutKind.Sequential)] struct Extended {
      public Basic BasicLimitInformation;
      public Io IoInfo;
      public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
    }
    [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
    static extern SafeFileHandle CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool SetInformationJobObject(SafeFileHandle job, int kind, ref Extended info, uint size);
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool AssignProcessToJobObject(SafeFileHandle job, IntPtr process);
    [STAThread]
    static int Main(string[] args) {
      // The installer supplies the absolute supervisor script path; no secrets are arguments.
      if (args.Length != 1 || !Path.IsPathRooted(args[0]) || !File.Exists(args[0])) return 2;
      string script = Path.GetFullPath(args[0]);
      string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CodexTaskProgressLive");
      try {
        var job = CreateJobObject(IntPtr.Zero, null);
        {
          if (job.IsInvalid) throw new InvalidOperationException();
          var limits = new Extended();
          limits.BasicLimitInformation.LimitFlags = 0x2000; // KILL_ON_JOB_CLOSE
          if (!SetInformationJobObject(job, 9, ref limits, (uint)Marshal.SizeOf(typeof(Extended)))) throw new InvalidOperationException();
          // Assign the launcher itself before spawning, eliminating the child-start ownership race.
          // Its descendants inherit this job; the supervisor retains its own nested child jobs.
          if (!AssignProcessToJobObject(job, Process.GetCurrentProcess().Handle)) throw new InvalidOperationException();
          var info = new ProcessStartInfo {
            FileName = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"WindowsPowerShell\v1.0\powershell.exe"),
            Arguments = "-NoProfile -NonInteractive -STA -File \"" + script + "\"",
            WorkingDirectory = Path.GetDirectoryName(Path.GetDirectoryName(script)),
            UseShellExecute = false,
            CreateNoWindow = true
          };
          using (var child = Process.Start(info)) {
            child.WaitForExit();
            int code = child.ExitCode;
            // The launcher belongs to its job. Closing the last handle terminates it too,
            // so keep the handle alive until process teardown (not a managed Dispose).
            GC.KeepAlive(job);
            Environment.Exit(code);
            return code;
          }
        }
      } catch {
        try { File.AppendAllText(Path.Combine(home, "supervisor.log"), DateTime.Now.ToString("o") + " GUI launcher failed.\r\n"); } catch {}
        return 1;
      }
    }
  }
}
