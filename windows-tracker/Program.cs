using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace TrackO2.Windows
{
    sealed class Model
    {
        public string id { get; set; }
        public string provider { get; set; }
        public string name { get; set; }
        public string profile { get; set; }
        public Dictionary<string, double?> energy { get; set; }
        public override string ToString() { return provider + " · " + name; }
    }

    sealed class Country
    {
        public string code { get; set; }
        public string name { get; set; }
        public double cif { get; set; }
        public int year { get; set; }
        public override string ToString() { return name; }
    }

    sealed class WaterProfile
    {
        public double pue { get; set; }
        public double wueOnsite { get; set; }
        public double wueOffsite { get; set; }
    }

    sealed class Category
    {
        public readonly string Key;
        private readonly string title;
        public Category(string key, string title) { Key = key; this.title = title; }
        public override string ToString() { return title; }
    }

    sealed class Calculator
    {
        public readonly Model[] Models = Read<Model[]>("models").OrderBy(m => m.provider).ThenBy(m => m.name).ToArray();
        public readonly Country[] Countries = Read<Country[]>("countries").OrderBy(c => c.name).ToArray();
        private readonly Dictionary<string, WaterProfile> water = Read<Dictionary<string, WaterProfile>>("water");
        public static readonly Category[] Categories = {
            new Category("short", "Pendek · 100 / 300 token"),
            new Category("medium", "Menengah · 1.000 / 1.000 token"),
            new Category("long", "Panjang · 10.000 / 1.500 token"),
            new Category("published", "Median terpublikasi")
        };

        public sealed class Estimate
        {
            public double PerWh, TotalWh, Carbon;
            public double? DirectWater, IndirectWater;
        }

        private static T Read<T>(string resource)
        {
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(resource))
            using (var reader = new StreamReader(stream))
                return new JavaScriptSerializer().Deserialize<T>(reader.ReadToEnd());
        }

        public Estimate Calculate(Model model, Category category, Country country, int count)
        {
            double? per;
            if (!model.energy.TryGetValue(category.Key, out per) || !per.HasValue || count < 1)
                throw new ArgumentException("Pilih skenario yang tersedia dan isi jumlah permintaan.");
            double wh = per.Value * count;
            var result = new Estimate { PerWh = per.Value, TotalWh = wh, Carbon = wh / 1000 * country.cif };
            WaterProfile profile;
            if (model.profile != null && water.TryGetValue(model.profile, out profile))
            {
                result.DirectWater = wh / profile.pue * profile.wueOnsite;
                result.IndirectWater = wh * profile.wueOffsite;
            }
            return result;
        }

        public bool Verify()
        {
            var example = Calculate(Models.First(m => m.id == "gpt-4o"), Categories[0], Countries.First(c => c.code == "IDN"), 100);
            var reference = Calculate(Models.First(m => m.id == "gemini-apps-reference"), Categories[3], Countries.First(c => c.code == "IDN"), 1);
            return Math.Abs(example.TotalWh - 42.3) < 1e-9 &&
                Math.Abs(example.Carbon - 29.83419) < 1e-9 &&
                Math.Abs(example.DirectWater.Value - 42.3 / 1.12 * 0.30) < 1e-9 &&
                Math.Abs(example.IndirectWater.Value - 42.3 * 4.35) < 1e-9 &&
                !reference.DirectWater.HasValue && !reference.IndirectWater.HasValue;
        }
    }

    sealed class CalculatorWindow : Form
    {
        private static readonly Color Forest = Color.FromArgb(16, 63, 53);
        private static readonly Color Paper = Color.FromArgb(244, 247, 239);
        private readonly Calculator calculator;
        private readonly ComboBox models = new ComboBox();
        private readonly ComboBox categories = new ComboBox();
        private readonly ComboBox countries = new ComboBox();
        private readonly NumericUpDown count = new NumericUpDown { Minimum = 1, Maximum = 100000000, Value = 1, ThousandsSeparator = true };
        private readonly Label energy = TextLabel("", 13);
        private readonly Label carbon = TextLabel("", 13);
        private readonly Label water = TextLabel("", 11);
        private readonly Label formula = TextLabel("", 10);
        private readonly BrowserBridge bridge = BrowserBridge.ForCurrentUser();
        private readonly Label activity = TextLabel("", 10);
        private readonly Timer activityTimer = new Timer { Interval = 600 };

        public CalculatorWindow(Calculator calculator)
        {
            this.calculator = calculator;
            Text = "TraCkO₂ · CarbsCulator V2";
            Font = new Font("Segoe UI", 10);
            BackColor = Paper;
            ForeColor = Forest;
            ClientSize = new Size(890, 630);
            MinimumSize = new Size(710, 570);
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.Font;

            var root = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(24), ColumnCount = 2, RowCount = 2 };
            root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 47));
            root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 53));
            root.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            root.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
            Controls.Add(root);
            var heading = TextLabel("TraCkO₂  /  CarbsCulator V2", 23);
            heading.Margin = new Padding(0, 0, 0, 20);
            root.Controls.Add(heading, 0, 0);
            root.SetColumnSpan(heading, 2);

            var inputs = Panel();
            var results = Panel();
            root.Controls.Add(inputs, 0, 1);
            root.Controls.Add(results, 1, 1);
            results.BackColor = Color.White;
            inputs.Margin = new Padding(0, 0, 16, 0);

            AddField(inputs, "Model AI", models);
            AddField(inputs, "Panjang permintaan", categories);
            AddField(inputs, "Jumlah permintaan", count);
            AddField(inputs, "Negara skenario listrik", countries);
            var headingResult = TextLabel("Hasil estimasi", 19);
            results.Controls.Add(headingResult);
            foreach (var label in new[] { energy, carbon, water, formula })
            {
                label.MaximumSize = new Size(330, 0);
                results.Controls.Add(label);
            }
            results.Controls.Add(TextLabel("Sumber energi · CarbsCulator V2\r\nCIF · Ember melalui BizStats Dashboard", 10));
            var enable = new Button { AutoSize = true, Text = "Pakai negara ini untuk pemantauan" };
            var disable = new Button { AutoSize = true, Text = "Hentikan pemantauan" };
            inputs.Controls.Add(enable);
            inputs.Controls.Add(disable);
            results.Controls.Add(TextLabel("Aktivitas browser", 14));
            activity.MaximumSize = new Size(350, 0);
            results.Controls.Add(activity);

            Populate(models, calculator.Models);
            Populate(countries, calculator.Countries);
            countries.SelectedItem = calculator.Countries.First(c => c.code == "IDN");
            var savedCountry = calculator.Countries.FirstOrDefault(c => c.code == TryReadCountry());
            if (savedCountry != null) countries.SelectedItem = savedCountry;
            models.SelectedItem = calculator.Models.First(m => m.id == "gpt-4o");
            UpdateCategories();
            models.SelectedIndexChanged += delegate { UpdateCategories(); UpdateEstimate(); };
            categories.SelectedIndexChanged += delegate { UpdateEstimate(); };
            countries.SelectedIndexChanged += delegate { UpdateEstimate(); };
            count.ValueChanged += delegate { UpdateEstimate(); };
            enable.Click += delegate { UpdateMonitoring(((Country)countries.SelectedItem).code); };
            disable.Click += delegate { UpdateMonitoring(null); };
            activityTimer.Tick += delegate { UpdateActivity(); };
            FormClosed += delegate { activityTimer.Dispose(); };
            UpdateEstimate();
            UpdateActivity();
            activityTimer.Start();
        }

        private string TryReadCountry()
        {
            try { return bridge.Read().Country; }
            catch (IOException) { return null; }
        }

        private void UpdateMonitoring(string code)
        {
            try { bridge.SetCountry(code); UpdateActivity(); }
            catch (IOException error) { MessageBox.Show(error.Message, "TraCkO₂"); }
        }

        private void UpdateActivity()
        {
            try
            {
                var state = bridge.Read();
                var country = calculator.Countries.FirstOrDefault(c => c.code == state.Country);
                string status = country == null ? "Pemantauan nonaktif" : "Negara pemantauan · " + country.name;
                string text = status + "\r\n" + state.Count + " permintaan · " + Format(state.Grams) + " gCO₂e" +
                    (String.IsNullOrEmpty(state.Latest) ? "" : "\r\nTerakhir · " + state.Latest) +
                    "\r\nReferensi · GPT-4o pendek / median Gemini";
                if (activity.Text != text) activity.Text = text;
            }
            catch (IOException) { }
        }

        private static TableLayoutPanel Panel()
        {
            var panel = new TableLayoutPanel { Dock = DockStyle.Fill, AutoScroll = true, ColumnCount = 1, Padding = new Padding(16) };
            panel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            return panel;
        }

        private static Label TextLabel(string value, int size)
        {
            return new Label { Text = value, AutoSize = true, ForeColor = Forest, Font = new Font("Segoe UI", size), Margin = new Padding(0, 0, 0, 9) };
        }

        private static void AddField(TableLayoutPanel panel, string caption, Control control)
        {
            panel.Controls.Add(TextLabel(caption, 10));
            control.AccessibleName = caption;
            control.Dock = DockStyle.Top;
            control.Margin = new Padding(0, 0, 0, 16);
            if (control is ComboBox) ((ComboBox)control).DropDownStyle = ComboBoxStyle.DropDownList;
            panel.Controls.Add(control);
        }

        private static void Populate<T>(ComboBox combo, T[] items)
        {
            combo.Items.Clear();
            combo.Items.AddRange(items.Cast<object>().ToArray());
            if (combo.Items.Count > 0) combo.SelectedIndex = 0;
        }

        private void UpdateCategories()
        {
            var model = (Model)models.SelectedItem;
            var selected = categories.SelectedItem;
            Populate(categories, Calculator.Categories.Where(c => model.energy.ContainsKey(c.Key) && model.energy[c.Key].HasValue).ToArray());
            if (selected != null && categories.Items.Contains(selected)) categories.SelectedItem = selected;
        }

        private void UpdateEstimate()
        {
            var category = categories.SelectedItem as Category;
            var country = countries.SelectedItem as Country;
            if (category == null || country == null || models.SelectedItem == null) return;
            var result = calculator.Calculate((Model)models.SelectedItem, category, country, (int)count.Value);
            energy.Text = Format(result.TotalWh) + " Wh total · " + Format(result.PerWh) + " Wh/permintaan";
            carbon.Text = Format(result.Carbon) + " gCO₂e";
            water.Text = result.DirectWater.HasValue
                ? Format(result.DirectWater.Value + result.IndirectWater.Value) + " mL total air\r\n" +
                  Format(result.DirectWater.Value) + " mL langsung · " + Format(result.IndirectWater.Value) + " mL tidak langsung"
                : "Air · data profil belum tersedia";
            formula.Text = "Energi = jumlah × Wh per permintaan\r\nEmisi = (" + Format(result.TotalWh) + " Wh ÷ 1.000) × " +
                Format(country.cif) + " gCO₂e/kWh\r\n" + country.name + " · CIF " + country.year;
        }

        private static string Format(double number)
        {
            return number.ToString("0.########", CultureInfo.GetCultureInfo("id-ID"));
        }
    }

    static class Program
    {
        [STAThread]
        private static int Main(string[] args)
        {
            try
            {
                var calculator = new Calculator();
                if (args.Length == 1 && args[0] == "--verify") return calculator.Verify() && BrowserBridge.Verify(calculator) ? 0 : 1;
                if (args.Length >= 1 && args[0] == BrowserBridge.Origin)
                {
                    using (var input = Console.OpenStandardInput())
                    using (var output = Console.OpenStandardOutput())
                        BrowserBridge.ForCurrentUser().Process(calculator, input, output);
                    return 0;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new CalculatorWindow(calculator));
                return 0;
            }
            catch (Exception error)
            {
                if (args.Length == 0) MessageBox.Show(error.Message, "TraCkO₂", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
        }
    }
}
