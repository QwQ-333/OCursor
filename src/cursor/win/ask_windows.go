package main

import (
	"encoding/binary"
	"runtime"

	"golang.org/x/sys/windows"
)

// 给第一次见他的人：电脑不是中文的就说英文；头一回打开，问一句以后开机来不来。

var (
	getLanguage = proc(kernel, "GetUserDefaultUILanguage")
	taskDialog  = proc(windows.NewLazySystemDLL("comctl32.dll"), "TaskDialogIndirect")

	english = getLanguage()&0x3ff != 4 // 4 是中文，简体繁体都算
)

func say(zh, en string) string {
	if english {
		return en
	}
	return zh
}

// ask 头一回打开，等他跳出来站定了才问。窗口开着的时候他照样动。答过一次就不再问，以后在菜单里改。
func (a *app) ask() {
	if remembered("settled", 0, 1) != 0 {
		return
	}
	const come, notNow = 100, 101
	title, head, text := utf(say("OCursor · 栖迟光标", "OCursor")), utf(say("是否开机自动启动 OCursor？", "Start OCursor automatically when Windows starts?")), utf(say("可随时在托盘菜单中更改此设置。", "You can change this setting at any time in the tray menu."))
	yes, no := utf(say("启用", "Enable")), utf(say("不启用", "Don't enable"))
	seen := windows.NewCallback(func(h, what, w, l, ref uintptr) uintptr {
		if what == 0 { // 窗口刚建好：记下是哪个，叫他走的时候好先把它关上
			a.asking = h
		}
		return 0
	})
	// TASKDIALOGCONFIG 一个字节也不空，Go 的结构体会自己留空，只好按位置写
	le, buttons, c := binary.LittleEndian, make([]byte, 24), make([]byte, 160)
	le.PutUint32(buttons[0:], come)
	le.PutUint64(buttons[4:], uint64(addr(yes)))
	le.PutUint32(buttons[12:], notNow)
	le.PutUint64(buttons[16:], uint64(addr(no)))
	le.PutUint32(c[0:], uint32(len(c)))
	le.PutUint32(c[20:], 0x2|0x8) // 用他的头当图标；按 Esc、点叉也能关
	le.PutUint64(c[28:], uint64(addr(title)))
	le.PutUint64(c[36:], uint64(a.icon))
	le.PutUint64(c[44:], uint64(addr(head)))
	le.PutUint64(c[52:], uint64(addr(text)))
	le.PutUint32(c[60:], 2)
	le.PutUint64(c[64:], uint64(addr(&buttons[0])))
	le.PutUint32(c[72:], come)
	le.PutUint64(c[140:], uint64(seen))
	var picked int32
	a.inMenu = true
	setTimer(a.host, 1, 15, 0)
	r := taskDialog(addr(&c[0]), addr(&picked), 0, 0)
	killTimer(a.host, 1)
	a.inMenu, a.asking = false, 0
	runtime.KeepAlive([]any{title, head, text, yes, no, buttons, c})
	if r != 0 || picked == 0 || a.leaving > 0 { // 没问成，下回再问
		a.note("没问成")
		return
	}
	setStartup(picked == come)
	remember("settled", 1)
	a.tray(1, say("OCursor 正在运行", "OCursor is running"), say("点击托盘图标可更换服装、调整大小或退出。", "Click the tray icon to change the outfit or size, or to exit."))
}
