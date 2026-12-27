using System;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;

internal sealed partial class MainWindow
{
    [StructLayout(LayoutKind.Sequential)]
    private struct Device {
        internal ushort UsagePage, Usage;
        internal uint Flags;
        internal IntPtr Target;
    }

    // This app is built x64. A 24-byte RAWINPUTHEADER precedes RAWMOUSE.
    [StructLayout(LayoutKind.Explicit, Size = 48)]
    private struct MousePacket {
        [FieldOffset(0)] internal uint Type;
        [FieldOffset(24)] internal ushort Flags;
        [FieldOffset(28)] internal ushort Buttons;
        [FieldOffset(36)] internal int X;
        [FieldOffset(40)] internal int Y;
    }

    [DllImport("user32.dll", SetLastError=true)]
    private static extern bool RegisterRawInputDevices(Device[] devices, uint count, uint size);
    [DllImport("user32.dll", SetLastError=true)]
    private static extern uint GetRawInputData(IntPtr input, uint command, out MousePacket packet, ref uint size, uint header);
    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    private bool listening;
    private Point priorCursor;

    private bool RegisterMouse(bool enable) {
        // The WebView renderer has focus in a separate process. Subscribe only
        // during the active task, and reject events unless our form is foreground.
        var device = new Device { UsagePage=1, Usage=2,
            Flags=enable ? 0x100u : 1u, Target=enable ? Handle : IntPtr.Zero };
        return RegisterRawInputDevices(new []{device},1,(uint)Marshal.SizeOf(typeof(Device)));
    }

    private void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs args) {
        if (args.Source != "https://"+Host+"/index.html") return;
        string op=args.TryGetWebMessageAsString();
        if (op=="release") { ReleaseMouse(false); return; }
        if (listening || (op!="start" && op!="full")) return;
        if (GetForegroundWindow()!=Handle) {
            browser.CoreWebView2.PostWebMessageAsString("focus");
            return;
        }
        priorCursor=Cursor.Position;
        SetFullScreen(op=="full");
        browser.Focus();
        if (GetForegroundWindow()!=Handle || !RegisterMouse(true)) {
            SetFullScreen(false);
            browser.CoreWebView2.PostWebMessageAsString("blocked");
            return;
        }
        listening=true;
        Point center=PointToScreen(new Point(ClientSize.Width/2,ClientSize.Height/2));
        Cursor.Clip=new Rectangle(center.X,center.Y,1,1);
        browser.CoreWebView2.PostWebMessageAsString("ready");
    }

    private void ReleaseMouse(bool notify) {
        if (!listening) return;
        listening=false;
        Cursor.Clip=Rectangle.Empty;
        RegisterMouse(false);
        if (GetForegroundWindow()==Handle) Cursor.Position=priorCursor;
        SetFullScreen(false);
        if (notify && !browser.IsDisposed && browser.CoreWebView2!=null)
            browser.CoreWebView2.PostWebMessageAsString("pause");
    }

    protected override void WndProc(ref Message message) {
        const int WM_INPUT=0x00FF;
        if (listening && message.Msg==WM_INPUT && GetForegroundWindow()==Handle) {
            uint size=48;
            MousePacket packet;
            if (GetRawInputData(message.LParam,0x10000003,out packet,ref size,24)==48 &&
                packet.Type==0 && (packet.Flags & 1)==0) {
                int shot=packet.Buttons & 1;
                if(packet.X!=0 || packet.Y!=0 || shot!=0)
                    browser.CoreWebView2.PostWebMessageAsJson("["+packet.X+","+packet.Y+","+shot+"]");
            }
        }
        base.WndProc(ref message);
    }
    protected override void OnDeactivate(EventArgs e) {
        ReleaseMouse(true);
        base.OnDeactivate(e);
    }
    protected override void OnFormClosing(FormClosingEventArgs e) {
        ReleaseMouse(false);
        base.OnFormClosing(e);
    }
}
