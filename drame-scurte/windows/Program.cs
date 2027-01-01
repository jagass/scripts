using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program
{
    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        foreach (string f in new[] { "web\\index.html", "web\\app.js", "web\\surse.js", "web\\style.css", "player.js", "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll" })
            if (!File.Exists(Path.Combine(Application.StartupPath, f.Replace('\\', Path.DirectorySeparatorChar))))
            {
                MessageBox.Show("Lipsește fișierul " + f + ".\n\nDezarhivează tot fișierul zip și pornește DrameScurte.exe din folderul dezarhivat.", "Drame Scurte", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
        Deschide();
    }

    // Separat, ca verificarea de mai sus să meargă și când lipsesc bibliotecile WebView2.
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Deschide() { Application.Run(new Fereastra()); }
}

class Fereastra : Form
{
    const string Origine = "https://drame.example/";
    readonly WebView2 catalog = new WebView2(), player = new WebView2();
    readonly Panel zonaPlayer = new Panel(), bara = new Panel();
    FormWindowState stareVeche;
    string adresa = "https://www.youtube.com/";

    public Fereastra()
    {
        Text = "Drame Scurte";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(23, 18, 27);
        StartPosition = FormStartPosition.CenterScreen;
        Rectangle ecran = Screen.PrimaryScreen.WorkingArea;
        Size = new Size(ecran.Width * 85 / 100, ecran.Height * 88 / 100);
        MinimumSize = new Size(420, 400);

        catalog.Dock = player.Dock = zonaPlayer.Dock = DockStyle.Fill;
        catalog.DefaultBackgroundColor = player.DefaultBackgroundColor = BackColor;
        float s;
        using (Graphics g = CreateGraphics()) s = g.DpiX / 96f;
        bara.Dock = DockStyle.Top;
        bara.Height = (int)(44 * s);
        bara.Controls.Add(Buton("Deschide în browser", DockStyle.Right, (int)(170 * s), delegate { InBrowser(player.Source.ToString()); InapoiLaCatalog(); }));
        bara.Controls.Add(Buton("←  Înapoi la catalog", DockStyle.Left, (int)(190 * s), delegate { InapoiLaCatalog(); }));
        zonaPlayer.Controls.Add(player);
        zonaPlayer.Controls.Add(bara);
        zonaPlayer.Visible = false;
        Controls.Add(zonaPlayer);
        Controls.Add(catalog);
        Load += Porneste;
    }

    Button Buton(string text, DockStyle unde, int latime, EventHandler click)
    {
        Button b = new Button { Text = text, Dock = unde, Width = latime, FlatStyle = FlatStyle.Flat, ForeColor = Color.FromArgb(246, 238, 230), Font = new Font("Segoe UI", 10f) };
        b.FlatAppearance.BorderSize = 0;
        b.Click += click;
        return b;
    }

    async void Porneste(object sender, EventArgs e)
    {
        try
        {
            string date = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DrameScurte");
            CoreWebView2Environment mediu = await CoreWebView2Environment.CreateAsync(null, date);
            await catalog.EnsureCoreWebView2Async(mediu);
            CoreWebView2 c = catalog.CoreWebView2;
            c.Settings.AreDefaultContextMenusEnabled = false;
            c.Settings.IsStatusBarEnabled = false;
            c.AddWebResourceRequestedFilter(Origine + "*", CoreWebView2WebResourceContext.All);
            c.WebResourceRequested += Raspunde;
            c.WebMessageReceived += Mesaj;
            c.NavigationStarting += delegate(object o, CoreWebView2NavigationStartingEventArgs a) { if (!a.Uri.StartsWith(Origine)) a.Cancel = true; };
            c.Navigate(Origine + "index.html");
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show(this, "Lipsește componenta gratuită Microsoft Edge WebView2.\n\nDeschid pagina de unde o instalezi? Alege „Evergreen Bootstrapper”, apoi pornește din nou aplicația.", Text, MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                InBrowser("https://developer.microsoft.com/microsoft-edge/webview2/");
            Close();
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, "Aplicația nu a putut porni:\n" + ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    // Servește fișierele din folderul "web".
    void Raspunde(object sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        CoreWebView2Environment mediu = catalog.CoreWebView2.Environment;
        try
        {
            Uri u = new Uri(e.Request.Uri);
            byte[] corp;
            string tip = "text/html; charset=utf-8";
            string nume = Path.GetFileName(u.AbsolutePath);
            corp = File.ReadAllBytes(Path.Combine(Application.StartupPath, "web", nume));
            if (nume.EndsWith(".js")) tip = "text/javascript; charset=utf-8";
            if (nume.EndsWith(".css")) tip = "text/css; charset=utf-8";
            e.Response = mediu.CreateWebResourceResponse(new MemoryStream(corp), 200, "OK", "Content-Type: " + tip + "\r\nCache-Control: no-store");
        }
        catch (Exception ex)
        {
            e.Response = mediu.CreateWebResourceResponse(new MemoryStream(Encoding.UTF8.GetBytes(ex.Message)), ex is FileNotFoundException ? 404 : 502, "Eroare", "Content-Type: text/plain; charset=utf-8");
        }
    }

    void Mesaj(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!e.Source.StartsWith(Origine)) return;
        string m = e.TryGetWebMessageAsString();
        if (m == "cont") Arata("https://www.youtube.com/");
        else if (m != null && Regex.IsMatch(m, @"^reda:[\w-]{11}$")) Arata("https://www.youtube.com/watch?v=" + m.Substring(5));
        else if (m != null && m.StartsWith("deschide:")) InBrowser(m.Substring(9));
    }

    async void Arata(string url)
    {
        adresa = url;
        zonaPlayer.Visible = true;
        zonaPlayer.BringToFront();
        try
        {
            if (player.CoreWebView2 == null)
            {
                await player.EnsureCoreWebView2Async(catalog.CoreWebView2.Environment);
                CoreWebView2 p = player.CoreWebView2;
                await p.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(Path.Combine(Application.StartupPath, "player.js")));
                p.ContainsFullScreenElementChanged += delegate { EcranComplet(p.ContainsFullScreenElement); };
                p.NewWindowRequested += delegate(object o, CoreWebView2NewWindowRequestedEventArgs a) { a.Handled = true; InBrowser(a.Uri); };
            }
            player.CoreWebView2.Navigate(adresa);
            player.Focus();
        }
        catch (Exception) { InBrowser(url); InapoiLaCatalog(); }
    }

    void InapoiLaCatalog()
    {
        if (player.CoreWebView2 != null) player.CoreWebView2.Navigate("about:blank");
        zonaPlayer.Visible = false;
        catalog.Focus();
    }

    void EcranComplet(bool da)
    {
        bara.Visible = !da;
        if (da)
        {
            stareVeche = WindowState;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Maximized;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            WindowState = stareVeche;
        }
    }

    static void InBrowser(string url)
    {
        if (url.StartsWith("https://") || url.StartsWith("http://")) Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
    }
}
