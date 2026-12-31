<h1 align="center">OCursor</h1>

<p align="center">用会动的像素角色代替 Windows 的鼠标指针</p>

<p align="center">
<a href="https://github.com/QwQ-333/OCursor/releases/latest/download/OCursor.exe">下载</a> · <a href="https://qwq-333.github.io/OCursor/">网页试玩</a> · <a href="#自定义角色">自定义角色</a> · <a href="README.en.md">English</a>
</p>

<p align="center"><img src="pictures/newyear.gif" width="820" alt="跨年动作：最后十秒倒数，零点放烟花，天上出现 2027"></p>

<p align="center"><sub>12 月 31 日最后十秒，角色会倒数，零点放烟花</sub></p>

默认角色是我的 OC 栖迟，共 108 套动作、九套服装。也可以用仓库里的白模[换成你自己的角色](#自定义角色)。

- [下载](https://github.com/QwQ-333/OCursor/releases/latest/download/OCursor.exe)：Windows 10 / 11，21 MB，双击运行，不需要安装
- [网页试玩](https://qwq-333.github.io/OCursor/)：不需要下载，手机也可以打开
- 视频介绍：[B 站](https://www.bilibili.com/video/BV1Ja2UzBEEv/)、[YouTube](https://www.youtube.com/watch?v=I1N6xA7yy3w)（英文），4 分 40 秒

## 光标交互

程序运行后，鼠标指针显示为一个光点，角色跟随光点移动。

<p align="center"><img src="pictures/hero.gif" width="820" alt="角色跟随鼠标翻过窗口，长按左键时被拎起来"></p>

| 操作 | 角色的动作 |
| --- | --- |
| 移动鼠标 | 按速度走路或跑步，变向时急停、掉头 |
| 快速穿过窗口 | 翻窗 |
| 快速甩动鼠标 | 抓住光点飞行 |
| 单击 | 跳起拍一下 |
| 长按左键 | 被拎起来，晃动鼠标会摆荡 |
| 拖拽文件 | 帮忙拖动 |
| 拖拽窗口 | 双手抬着移动 |
| 停在链接或按钮上 | 踮脚伸手 |
| 单击右键 | 举灯照亮菜单 |
| 快速滚动滚轮 | 向下坐滑梯，向上爬绳 |
| 离开一段时间后返回 | 挥手 |
| 笔记本电量不足 | 提灯变暗，接通电源后恢复 |
| 跨年 | 最后十秒倒数，零点放烟花 |

<table>
<tr>
<td align="center" width="33%"><img src="pictures/slide.gif" alt="快速向下滚动"><br>快速向下滚动</td>
<td align="center" width="33%"><img src="pictures/shin.gif" alt="快速向上滚动"><br>快速向上滚动</td>
<td align="center" width="33%"><img src="pictures/weak.gif" alt="电量不足"><br>电量不足</td>
</tr>
</table>

## 待机动作

鼠标不动时，角色会播放待机动作，包括抛橘子、看书、钓鱼、手影等。长时间不操作会睡着。

<table>
<tr>
<td align="center" width="33%"><img src="pictures/fish.gif" alt="钓鱼"><br>钓鱼</td>
<td align="center" width="33%"><img src="pictures/shadow.gif" alt="手影"><br>手影</td>
<td align="center" width="33%"><img src="pictures/bed.gif" alt="睡觉"><br>睡觉</td>
</tr>
</table>

## 服装系统

共九套：日常、雨衣、斗篷、冬装、睡衣、夏装、终章、新年、恐龙睡衣。可以在托盘菜单里手动选择，也可以设为按季节和时间自动切换。

<p align="center"><img src="pictures/wear.gif" width="640" alt="九套服装"></p>

## 定时提醒

连续使用电脑达到设定时间后，角色会离开鼠标休息半分多钟，动作有看窗外、听歌、做操、出门四种，轮流播放。没有声音和弹窗，期间鼠标可以正常使用。把鼠标移到角色身上可以提前结束。

默认间隔为 1 小时，可以在托盘菜单里调整或关闭。离开电脑超过 5 分钟后重新计时。

<p align="center"><img src="pictures/break.gif" width="640" alt="定时提醒：角色看窗外、听歌、做操"></p>

## 自定义角色

`kit/` 文件夹里是一个没有头发、五官和服装的白模，108 套动作都已经做好。修改 `character.js` 一个文件就能得到新角色，不需要重做动作。生成一个角色约 4800 帧，由程序自动完成，需要几分钟到十几分钟。

<p align="center"><img src="pictures/kit.gif" width="760" alt="白模逐步修改成小狐狸"></p>

1. 点击页面上方的 Code，选择 Download ZIP，下载后解压。
2. 安装 [Node.js](https://nodejs.org) 18 或更高版本。
3. 把整个文件夹和角色图交给能看图、能运行命令的 AI（例如 Claude Code、Codex、Cursor），并发送下面这段话：

```
阅读 kit/说明-给AI看.md，按照我提供的角色图修改 kit/character.js。
每次修改后运行 node kit/preview.mjs，对比 preview.png 和角色图的差别，继续修改，至少三轮。
完成后把 preview.png 发给我确认，我确认后再运行 node kit/bake.mjs。
```

4. 把生成的 `character.png` 和 `character.json` 放到程序所在的文件夹，程序会自动切换到新角色。网页版也可以打开这两个文件。

也可以不用 AI，按说明自己修改。`kit/examples/` 里有四个示例角色：戴眼镜的女孩、小狐狸、女巫、宇航员。

左边是设定图，右边是用白模制作的角色：

<p align="center"><img src="pictures/oc.png" width="760" alt="左边是设定图，右边是用白模制作的角色"></p>

<p align="center"><img src="pictures/banner.gif" width="820" alt="栖迟、白模和两个示例角色在做不同的动作"></p>

限制：身材比例固定，约两头半高；翅膀可以添加，但不会扇动。其他限制见说明的最后一节。

## 第一次运行

程序没有购买数字签名，浏览器和 Windows 可能会显示安全提示。

1. 如果浏览器提示该文件不常见，点击文件旁边的「…」，选择「保留」。再次询问时，点击「显示更多」，选择「仍然保留」。
2. 双击运行后如果出现「Windows 已保护你的电脑」，点击「更多信息」，再点击「仍要运行」。
3. 按提示选择是否开机自动启动。

如果提示里没有「更多信息」，说明电脑开启了「智能应用控制」，无法运行没有签名的程序，可以使用网页版。目前没有 macOS 版本。

## 隐私

- 程序读取的信息：鼠标的位置、按键、滚轮和指针样式，屏幕上窗口的位置、大小和类型，距离上次操作的时间，电池电量，系统日期和时间。
- 程序不读取键盘输入的内容，不读取窗口里的内容，不联网。
- 全屏运行游戏时，程序会自动隐藏角色，恢复系统鼠标。
- 截图和录屏默认会拍到角色，可以在托盘菜单里关闭。
- 内存占用约 40 到 70 MB。

## 退出和卸载

点击屏幕右下角的托盘图标，选择「退出」。系统的鼠标指针会自动恢复。

卸载前先关闭「开机自动启动」，然后退出程序，删除文件即可。

## 源代码

全部源代码在 [`src/`](src/) 文件夹，添加动作和编译程序的方法见其中的说明。

## 参与开发

提交问题前请先看 [CONTRIBUTING.md](CONTRIBUTING.md)。版本变化见 [CHANGELOG.md](CHANGELOG.md)，安全问题的反馈方式见 [SECURITY.md](SECURITY.md)。

## 素材和许可

- 代码使用 [MIT 许可证](LICENSE)。
- 栖迟的名字、形象和图片不包含在 MIT 许可证内，使用规则见 [CHARACTER.md](CHARACTER.md)。用白模制作的角色归制作者所有。
- 网页背景来自我在 Wallpaper Engine 创意工坊发布的动态壁纸：《[米洛的美梦](https://steamcommunity.com/sharedfiles/filedetails/?id=3825378950)》《[被遗忘的时间线](https://steamcommunity.com/sharedfiles/filedetails/?id=3827099307)》《[鲸日列车](https://steamcommunity.com/sharedfiles/filedetails/?id=3827132011)》。
- 字体为缝合像素字体。第三方代码和字体的许可证见 [THIRD-PARTY.txt](THIRD-PARTY.txt)。
