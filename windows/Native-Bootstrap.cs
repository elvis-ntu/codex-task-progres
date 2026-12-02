using System;
using System.Collections.Generic;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// Browser Native Messaging host. Never listen on a socket or log credentials.
internal static class NativeBootstrap {
    private static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
    private static void Reply(object value) {
        byte[] body = Encoding.UTF8.GetBytes(Json.Serialize(value));
        using (var output = new BinaryWriter(Console.OpenStandardOutput())) {
            output.Write(body.Length);
            output.Write(body);
            output.Flush();
        }
    }
    public static void Main(string[] args) {
        byte[] key = null;
        try {
            string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CodexTaskProgressLive");
            string allowed = File.ReadAllText(Path.Combine(home, "native-origin.txt")).Trim().TrimEnd('/');
            if (args.Length == 0 || !Regex.IsMatch(allowed, @"^chrome-extension://[a-p]{32}$") ||
                !String.Equals(args[0].TrimEnd('/'), allowed, StringComparison.Ordinal))
                throw new InvalidOperationException();
            using (var input = new BinaryReader(Console.OpenStandardInput())) {
                int length = input.ReadInt32();
                if (length < 1 || length > 256) throw new InvalidOperationException();
                byte[] body = input.ReadBytes(length);
                if (body.Length != length) throw new EndOfStreamException();
                var request = Json.Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(body));
                if (request == null || request.Count != 1 || !request.ContainsKey("type") ||
                    !Object.Equals(request["type"], "get-native-install-key")) throw new InvalidOperationException();
            }
            byte[] cipher = Convert.FromBase64String(File.ReadAllText(Path.Combine(home, "native.dpapi")).Trim());
            key = ProtectedData.Unprotect(cipher, null, DataProtectionScope.CurrentUser);
            if (key.Length != 32) throw new InvalidOperationException();
            Reply(new { ok = true, installKey = BitConverter.ToString(key).Replace("-", "").ToLowerInvariant() });
        } catch {
            try { Reply(new { ok = false }); } catch { }
        } finally {
            if (key != null) Array.Clear(key, 0, key.Length);
        }
    }
}
