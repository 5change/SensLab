using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;

using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly:AssemblyTitle("SensLab")]
[assembly:AssemblyDescription("FPS 灵敏度测试")]
[assembly:AssemblyProduct("SensLab")]
[assembly:AssemblyVersion("2.0.0.0")]

internal static class Bootstrap
{
    static readonly Assembly Self = Assembly.GetExecutingAssembly();
    internal static readonly string Data = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"用户数据");
    internal static readonly string Assets = Path.Combine(Data,"Runtime");

    [DllImport("user32.dll")]
    private static extern bool SetProcessDpiAwarenessContext(IntPtr context);

    internal static byte[] Resource(string name) {
        using (var stream = Self.GetManifestResourceStream(name))
        using (var mem = new MemoryStream()) {
            stream.CopyTo(mem);
            return mem.ToArray();
        }
    }

    static Assembly Resolve(object sender, ResolveEventArgs args) {
        string name = new AssemblyName(args.Name).Name;
        if (name == "Microsoft.Web.WebView2.Core" || name == "Microsoft.Web.WebView2.WinForms")
            return Assembly.Load(Resource(name + ".dll"));
        return null;
    }

    static void WriteResource(string name) {
        string target = Path.Combine(Assets, name.Replace('/', Path.DirectorySeparatorChar));
        Directory.CreateDirectory(Path.GetDirectoryName(target));
        byte[] source = Resource(name);
        if (File.Exists(target) && System.Linq.Enumerable.SequenceEqual(File.ReadAllBytes(target),source)) return;
        File.WriteAllBytes(target,source);
    }

    [STAThread]
    public static void Main() {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) {}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        AppDomain.CurrentDomain.AssemblyResolve += Resolve;
        try {
            foreach (string name in Self.GetManifestResourceNames()) {
                if (name == "WebView2Loader.dll" || name.EndsWith(".txt"))
                    WriteResource(name);
            }
            Run();
        } catch (Exception e) { Fallback(e); }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run() { Application.Run(new MainWindow()); }

    internal static void Fallback(Exception ex) {
        try { Directory.CreateDirectory(Data); File.WriteAllText(Path.Combine(Data,"startup-error.log"),ex.ToString()); } catch {}
        if(Environment.GetEnvironmentVariable("SENSLAB_SMOKE")=="1"){Environment.ExitCode=2;return;}
        string message="无法启动桌面版，请检查 Microsoft Edge WebView2 运行环境。\n\n"+ex.Message;
        MessageBox.Show(message,"SensLab",MessageBoxButtons.OK,MessageBoxIcon.Error);
    }
}

internal sealed partial class MainWindow : Form
{
    private const string Host = "app.senslab.invalid";
    private readonly WebView2 browser = new WebView2();
    private FormWindowState priorState;
    private Rectangle priorBounds;
    private bool full;
    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hWnd, int attribute, ref int value, int size);

    internal MainWindow() {
        Text="SensLab  |  FPS 灵敏度测试";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        MinimumSize=new Size(760,560);
        ClientSize=new Size(1340,890);
        WindowState=FormWindowState.Maximized;
        BackColor=Color.FromArgb(12,14,18);
        browser.Dock=DockStyle.Fill;
        browser.DefaultBackgroundColor=BackColor;
        Controls.Add(browser);
    }

    protected override async void OnLoad(EventArgs e) {
        base.OnLoad(e);
        int dark=1;
        DwmSetWindowAttribute(Handle,20,ref dark,4);
        try {
            CoreWebView2Environment.SetLoaderDllFolderPath(Bootstrap.Assets);
            var environment=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Bootstrap.Data,"Profile"));
            if (IsDisposed) return;
            await browser.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            var view=browser.CoreWebView2;
            view.Settings.AreDefaultContextMenusEnabled=false;
            view.Settings.IsStatusBarEnabled=false;
            view.Settings.IsZoomControlEnabled=false;
            view.Settings.AreBrowserAcceleratorKeysEnabled=false;
            view.Settings.AreHostObjectsAllowed=false;
            view.Settings.IsWebMessageEnabled=true;
            // Serve only the embedded resources, retaining the previous local storage origin.
            view.AddWebResourceRequestedFilter("https://"+Host+"/*",CoreWebView2WebResourceContext.All);
            view.WebResourceRequested += (sender,args) => {
                var url=new Uri(args.Request.Uri);
                string name=url.AbsolutePath=="/index.html"?"Shell.view":url.AbsolutePath.TrimStart('/');
                string type;
                switch(Path.GetExtension(name)) {
                    case ".view": type="text/html; charset=utf-8";break;
                    case ".css": type="text/css; charset=utf-8";break;
                    case ".js": type="application/javascript; charset=utf-8";break;
                    case ".webp": type="image/webp";break;
                    case ".svg": type="image/svg+xml";break;
                    default: type=null;break;
                }
                var stream=type==null?null:Assembly.GetExecutingAssembly().GetManifestResourceStream("ui/"+name);
                if(stream==null) {
                    args.Response=environment.CreateWebResourceResponse(null,404,"Not Found","Content-Type: text/plain");
                } else {
                    string headers="Content-Type: "+type+"\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'";
                    args.Response=environment.CreateWebResourceResponse(stream,200,"OK",headers);
                }
            };
            view.NavigationStarting += (sender,args) => {
                ReleaseMouse(false);
                Uri url;
                if (!Uri.TryCreate(args.Uri,UriKind.Absolute,out url) || url.Scheme!="https" || url.Host!=Host)
                    args.Cancel=true;
            };
            view.NewWindowRequested += (sender,args) => { args.Handled=true; };
            view.WebMessageReceived += OnWebMessage;
            view.ProcessFailed += (sender,args) => ReleaseMouse(false);
            view.DownloadStarting += (sender,args) => {
                var deferral=args.GetDeferral();
                BeginInvoke(new Action(delegate {
                    try {
                        using (var pick = new SaveFileDialog()) {
                            pick.InitialDirectory=Bootstrap.Data;
                            pick.Filter="CSV 表格|*.csv";
                            pick.FileName=Path.GetFileName(args.ResultFilePath);
                            pick.OverwritePrompt=true;
                            args.Handled=true;
                            if(pick.ShowDialog(this)==DialogResult.OK) args.ResultFilePath=pick.FileName;
                            else args.Cancel=true;
                        }
                    } finally { deferral.Complete(); }
                }));
            };
            view.Navigate("https://"+Host+"/index.html");
            browser.Focus();
        } catch (Exception ex) {
            if(!IsDisposed) { Bootstrap.Fallback(ex); Close(); }
        }
    }

    private void SetFullScreen(bool enabled) {
        if (enabled==full || IsDisposed) return;
        full=enabled;
        if (full) {
            priorState=WindowState;
            priorBounds=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
            var area=Screen.FromControl(this).Bounds;
            WindowState=FormWindowState.Normal;
            FormBorderStyle=FormBorderStyle.None;
            Bounds=area;
        } else {
            FormBorderStyle=FormBorderStyle.Sizable;
            Bounds=priorBounds;
            WindowState=priorState;
        }
    }
}
