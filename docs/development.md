# Windows 本地构建与验证

[返回项目首页](../README.md)

系统满足[运行要求](../README.md#成品数据与源码)时，下载 `SensLab.exe` 即可使用。下面的步骤适合要修改程序或复现测试的开发者。

## 环境

使用 Windows x64、.NET Framework 4.8、Microsoft Edge WebView2 Runtime、PowerShell 和 Node.js 18 或更新版本。桌面端通过 WinForms 接收原始鼠标输入，WebView2 加载内嵌界面资源，运行时无需网站服务。

## 构建

在项目根目录中用 PowerShell 执行以下命令。

```powershell
npm.cmd test
npm.cmd run build:win
```

首次构建会从 NuGet 获取并校验固定版本的 Microsoft.Web.WebView2 SDK，生成根目录下的 `SensLab.exe`。WebView2 SDK 的许可及通知文件随程序内嵌，运行时与加载器一起写入 `用户数据\Runtime`。

## 桌面回归

```powershell
npm.cmd ci
npm.cmd run test:desktop
```

关闭已运行的 SensLab 后再执行。测试会启动本机 EXE，临时锁定鼠标并切换全屏。请在运行期间保持程序处于前台。自动化在独立的临时配置中使用模拟鼠标输入和加速计时，检查校准、六项练习、三种模式、复核、报告、CSV 数据和历史回读。它不验证玩家个人成绩，也没有实测真人对局效果。

## 目录

| 路径 | 内容 |
| --- | --- |
| [desktop](../desktop/) | Windows 窗口、原始鼠标输入和内嵌界面 |
| [scripts](../scripts/) | 构建脚本和桌面测试入口 |
| [tests](../tests/) | 算法单元测试和桌面回归 |
| `.work` | 本地 SDK、测试截图等临时文件 |
| `用户数据\Profile` | 个人偏好和历史记录 |
| `用户数据\smoke-*` | 仅供桌面回归的隔离数据 |

提交源码时请排除 `用户数据`、`.work`、`node_modules`、编译产物和个人 CSV。Windows 下载文件随 GitHub Release 单独发布。
