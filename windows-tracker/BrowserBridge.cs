using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

namespace TrackO2.Windows
{
    sealed class ActivityState
    {
        public string Country { get; set; }
        public long Count { get; set; }
        public double Grams { get; set; }
        public string Latest { get; set; }
    }

    sealed class BrowserBridge
    {
        public const string Origin = "chrome-extension://kijifflbnpdhclbcmmdjmfliekmlgefj/";
        private readonly string file;
        private readonly JavaScriptSerializer json = new JavaScriptSerializer();

        public BrowserBridge(string directory)
        {
            file = Path.Combine(directory, "activity.json");
        }

        public static BrowserBridge ForCurrentUser()
        {
            return new BrowserBridge(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TraCkO2"));
        }

        private T Access<T>(Func<ActivityState, T> action, bool write)
        {
            using (var gate = new Mutex(false, @"Local\TraCkO2.Windows.Activity"))
            {
                bool acquired = false;
                try
                {
                    try { acquired = gate.WaitOne(1500); }
                    catch (AbandonedMutexException) { acquired = true; }
                    if (!acquired) throw new IOException("Riwayat lokal sedang digunakan.");
                    var state = File.Exists(file) ? json.Deserialize<ActivityState>(File.ReadAllText(file)) : new ActivityState();
                    var result = action(state);
                    if (write)
                    {
                        Directory.CreateDirectory(Path.GetDirectoryName(file));
                        string temporary = file + ".tmp";
                        File.WriteAllText(temporary, json.Serialize(state), Encoding.UTF8);
                        if (File.Exists(file)) File.Replace(temporary, file, null);
                        else File.Move(temporary, file);
                    }
                    return result;
                }
                finally { if (acquired) gate.ReleaseMutex(); }
            }
        }

        public ActivityState Read() { return Access(state => state, false); }

        public void SetCountry(string code)
        {
            Access(state => { state.Country = code; return true; }, true);
        }

        public bool Process(Calculator calculator, Stream input, Stream output)
        {
            bool ok = false;
            using (var reader = new BinaryReader(input, Encoding.UTF8, true))
            {
                int length = reader.ReadInt32();
                if (length < 1 || length > 1024) throw new InvalidDataException("Ukuran pesan tidak valid.");
                byte[] data = reader.ReadBytes(length);
                if (data.Length != length) throw new EndOfStreamException();
                var message = json.Deserialize<System.Collections.Generic.Dictionary<string, string>>(Encoding.UTF8.GetString(data));
                string app;
                if (message != null && message.Count == 1 && message.TryGetValue("app", out app) && (app == "chatgpt" || app == "gemini"))
                {
                    ok = Access(state => {
                        var country = calculator.Countries.FirstOrDefault(c => c.code == state.Country);
                        if (country == null) return false;
                        bool chatgpt = app == "chatgpt";
                        var model = calculator.Models.First(m => m.id == (chatgpt ? "gpt-4o" : "gemini-apps-reference"));
                        var category = Calculator.Categories[chatgpt ? 0 : 3];
                        var estimate = calculator.Calculate(model, category, country, 1);
                        state.Count++;
                        state.Grams += estimate.Carbon;
                        state.Latest = (chatgpt ? "ChatGPT" : "Gemini") + " · " + country.name +
                            " · " + estimate.Carbon.ToString("0.####", System.Globalization.CultureInfo.GetCultureInfo("id-ID")) + " gCO₂e";
                        return true;
                    }, true);
                }
            }
            using (var writer = new BinaryWriter(output, Encoding.UTF8, true))
            {
                byte[] bytes = Encoding.UTF8.GetBytes(ok ? "{\"ok\":true}" : "{\"ok\":false}");
                writer.Write(bytes.Length);
                writer.Write(bytes);
                writer.Flush();
            }
            return ok;
        }

        public static bool Verify(Calculator calculator)
        {
            string directory = Path.Combine(Path.GetTempPath(), "tracko2-verify-" + Guid.NewGuid().ToString("N"));
            try
            {
                var bridge = new BrowserBridge(directory);
                Func<string, bool> send = app => {
                    byte[] payload = Encoding.UTF8.GetBytes("{\"app\":\"" + app + "\"}");
                    using (var input = new MemoryStream())
                    using (var output = new MemoryStream())
                    {
                        input.Write(BitConverter.GetBytes(payload.Length), 0, 4);
                        input.Write(payload, 0, payload.Length);
                        input.Position = 0;
                        bool result = bridge.Process(calculator, input, output);
                        byte[] response = output.ToArray();
                        return result && Encoding.UTF8.GetString(response, 4, response.Length - 4) == "{\"ok\":true}";
                    }
                };
                if (send("chatgpt")) return false;
                bridge.SetCountry("IDN");
                if (!send("chatgpt") || send("other")) return false;
                var first = bridge.Read();
                if (first.Count != 1 || Math.Abs(first.Grams - 0.2983419) > 1e-10) return false;
                bridge.SetCountry("USA");
                var usa = calculator.Countries.First(c => c.code == "USA");
                if (!send("gemini")) return false;
                var second = bridge.Read();
                if (second.Count != 2 || Math.Abs(second.Grams - first.Grams - 0.24 / 1000 * usa.cif) > 1e-10) return false;
                bridge.SetCountry(null);
                return !send("gemini") && bridge.Read().Count == 2;
            }
            finally
            {
                string testFile = Path.Combine(directory, "activity.json");
                if (File.Exists(testFile)) File.Delete(testFile);
                if (Directory.Exists(directory)) Directory.Delete(directory);
            }
        }
    }
}
