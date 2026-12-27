# SensLab · 端游 FPS 灵敏度测试

同样一次甩枪，你更常停在目标前面，还是甩过头？SensLab 会隐藏当前灵敏度，让你用不同设置完成相同的瞄准任务，再用成绩比较哪几档更适合你。

**[下载 Windows x64 版](https://github.com/5change/SensLab/tree/main/release/SensLab.exe)**　·　[查看发布记录](https://github.com/5change/SensLab/releases)　·　[了解评分方法](docs/method.md)

支持 **无畏契约（VALORANT）、Counter-Strike 2（CS2）和 Apex 英雄**。中文界面，键鼠操作，单文件运行。测试在本机完成，无需注册。

![SensLab 测试首页，可选择游戏、DPI、测试范围和模式](docs/images/home.png)

## 第一次怎么测

1. 下载 `SensLab.exe`，放进一个可写的文件夹，双击启动。选择你玩的游戏，填入鼠标驱动中实际使用的 DPI。
2. 不清楚从哪个数值开始，就保留「自动范围」。点「鼠标校准」，对照直尺向右平移 10 厘米后按空格。可先做 20 秒单项练习热身。
3. 第一次建议选 **标准测试**。每组开始都有短暂的适应时间，这段不计分。点射时按鼠标左键，跟枪时只要让准星停在球内。按 `Esc` 暂停并释放鼠标。
4. 查看报告，保持相同 DPI，把建议值填进游戏的常规灵敏度，在游戏靶场试用。如果几档表现接近，可以隔天打开历史记录，选择「复核入围三档」。

| 模式 | 预计用时 | 怎么比较 |
| --- | ---: | --- |
| 快速 | 3 分钟 | 用甩枪、微调、平滑跟枪三项先测 5 档，再细测 3 档 |
| 标准 | 10 分钟 | 完成六项，入围的 3 档换成相反顺序再测一次 |
| 精密 | 18 分钟 | 先做两轮初筛，再让三档轮流排在第一、第二、第三位，每档共测三次 |
| 独立复核 | 10 分钟 | 从已有报告重新测试同样的 3 档，单独计算这次的成绩 |

## 六项测试分别看什么

| 测试项目 | 你要做什么 | 报告里可以看什么 |
| --- | --- | --- |
| 甩枪定位 | 大幅转向远处的球，允许补枪 | 命中速度、甩过或未到的次数 |
| 精准微调 | 小幅移动，点中附近的小球 | 首发误差、补枪后的命中表现 |
| 平滑跟枪 | 跟随沿曲线移动的球 | 跟准时间占比、平均角度偏差 |
| 水平首发 | 沿同一高度左右转移，每球一枪 | 第一枪的用时和命中率 |
| 横移点射 | 在球横向移动时单点 | 移动目标命中率 |
| 变向跟枪 | 跟住不定时改变方向的球 | 变向后重新跟准的次数和用时 |

| 靶场中的适应阶段 | 精密测试结果示例 |
| :---: | :---: |
| ![靶场](docs/images/range.png) | ![由自动化模拟输入生成的测试报告](docs/images/report.png) |

报告截图使用模拟输入生成。图中的数值只用于展示界面。

## 怎么读结果

报告会列出入围档位、各轮得分、建议灵敏度、eDPI，以及转一圈需要移动鼠标的距离（cm/360°）。展开成绩明细可以查看每组表现，也可以导出 CSV。

- **几档分数接近**时，先看各轮排名是否稳定，再决定是否换灵敏度。
- **最高分在区间边界**时，向该方向扩大范围再测一次。
- **切换游戏**时，可用报告里的换算值作为起点。相同的转身距离下，视野和开镜机制仍会影响手感。

SensLab 测的是常规腰射瞄准。游戏里的后坐力、开镜、移动和对战压力都会影响实战表现。

## 设计参考

- [NVIDIA · Mouse Sensitivity in First-person Targeting Tasks，IEEE CoG 2022](https://research.nvidia.com/index.php/publication/2022-08_mouse-sensitivity-first-person-targeting-tasks) 研究了目标难度与速度、精度之间的取舍。SensLab 用不同距离和大小的目标比较多档灵敏度。
- [FPS 玩家的瞄准表现与运动学研究，Frontiers in Human Neuroscience，2022](https://doi.org/10.3389/fnhum.2022.979293) 分析了 FPS 玩家在不同瞄准任务中的运动表现。报告会把首发用时与空间误差分开显示。
- [Rogers 等的复测可靠性研究，Frontiers in Sports and Active Living，2024](https://doi.org/10.3389/fspor.2024.1309991) 在一项小样本研究中考察了瞄准训练的复测可靠性。SensLab 借鉴了先熟悉任务、比较多次成绩和隔天复核的思路。

具体项目、权重和分差提示由 SensLab 自行设计，尚未经过独立玩家实验验证。详见[测试方法与参数来源](docs/method.md)。

## 成品、数据与源码

- **Windows 成品**　在 [GitHub Releases](https://github.com/5change/SensLab/releases/latest) 的 Assets 中下载 `SensLab.exe`。当前版本为 Windows x64 未签名程序，需要 .NET Framework 4.8 和 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。
- **个人数据**　程序在 EXE 同级的 `用户数据\Profile` 中保存设置和最近 50 次正式记录。更新时关闭程序，替换 EXE 并保留该目录。程序不读写游戏进程。
- **项目源码**　[桌面程序](desktop/) · [测试与评分逻辑](desktop/ui/engine.js) · [本地构建与验证](docs/development.md)。
