# 源代码

需要 Node.js 18 或更高版本。编译 Windows 程序还需要 Go。以下命令都在仓库的根目录运行。

如果只需要制作自己的角色，请看 [`kit/`](../kit/)。

| 文件 | 内容 |
| --- | --- |
| `moves/clips.js`、`daily.js` | 动作定义。每个动作由几个关键姿势组成，中间的画面自动补全 |
| `moves/gait.js` | 走路和跑步，根据速度计算 |
| `moves/list.js` | 动作清单：每个动作的方向数和帧数 |
| `moves/bake.mjs` | 按清单生成全部图片 |
| `qichi/`、`cast/` | 角色的身体、头发、脸和衣服 |
| `cursor/wear.js`、`oc.js` | 九套服装；白模和自定义角色 |
| `cursor/brain.js` | 行为逻辑：根据鼠标的位置和按键决定当前显示哪一帧 |
| `cursor/skits.js`、`props.js` | 定时提醒和待机动作的流程；窗、门、杯子等道具图 |
| `cursor/win/` | Windows 程序：读取鼠标状态并显示图片，行为由 `brain.js` 决定 |

## 加一个动作

以鞠躬为例。

**一、编写姿势。** 在 `moves/clips.js` 的 `CLIPS` 中添加一段。每行第一个数字是时间（秒），没有写到的部分使用站立姿势：

```js
  bow: { len: 1.3, keys: [
    [0, STAND],
    [0.35, pose({ hip: [-1.6, 12.8], lean: 36, head: [1.2, -0.6, 0], air: [0.6, 0] })],
    [0.85, pose({ hip: [-1.6, 12.8], lean: 38, head: [1.2, -0.7, 0], air: [0.2, 0] })],
    [1.3, STAND]] },
```

常用参数：`hip` 胯部位置（向前、高度、向左），`lean` 前倾角度，`L` `R` 两只脚，`lamp` 提灯的手，`free` 空着的手，`head` 头部偏移，`air` 衣角和头发的飘动幅度。完整列表见 `moves/take.js` 开头。

**二、加入清单。** 在 `moves/list.js` 的 `MOVES` 中添加一行，正面方向，12 帧：

```js
  bow: [[0], 12, clip('bow', 12)],
```

方向写 `16` 表示生成全部 16 个方向，写 `8` 表示 8 个方向。

**三、检查。**

```
node src/moves/sheet.mjs out/bow.png 4 bow
node src/moves/bones.mjs bow
```

第一条命令输出每一帧的总图。第二条命令检查骨骼：手臂是否被拉长、脚是否穿入地面、重心是否稳定。两条命令各需要几秒。

**四、设置触发条件。** 待机动作需要修改 `cursor/brain.js` 的两处：在 `PASTIME` 中添加 `['bow', 1.3]`（名称、秒数），再把 `'bow'` 加入 `HABITS` 中对应服装的列表。需要道具或移动的动作，参考 `cursor/skits.js` 中已有的写法。

**五、重新生成和编译。**

```
node src/cursor/suits.mjs
node src/cursor/build.mjs out/web
```

第一次运行会生成九套服装的全部图片，每套需要几分钟到十几分钟。已生成的图片会缓存，之后只生成新增的部分。`out/web/` 是网页版使用的文件。编译 Windows 程序：

```
cd src/cursor/win
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-H windowsgui -s -w" -o OCursor.exe .
```

添加动作后，自定义角色也需要用 `kit/bake.mjs` 重新生成，否则版本不兼容。

## 测试

```
node --test src/cursor/rest.test.mjs
node src/cursor/same.mjs out/same
cd src/cursor/win && QICHI_SAME=$PWD/../../../out/same go test
```

第一条测试定时提醒是否按时开始和结束。后两条让网页版和 Windows 版使用相同的鼠标路线，逐帧对比三万多张图片，任何一个像素不同都会报错。
