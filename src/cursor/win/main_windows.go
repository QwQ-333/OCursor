package main

import (
	"fmt"
	"hash/fnv"
	"math"
	"os"
	"os/exec"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// 栖迟当鼠标：一个透明、点得穿、永远在最上面的小窗口跟着鼠标走，里面画他；系统自己的箭头、小手、竖线……换成各种样子的光，
// 那点光是 Windows 自己画的，所以点哪儿一点不慢。收起来的时候把系统的鼠标原样还回去。
//   只看这些：鼠标在哪、是哪种光标、按着哪个鼠标键、滚轮、底下是哪个窗口（只要四条边，不看标题和内容）、多久没人碰过电脑。不读键盘，不联网，不写别的文件。

var (
	user32  = windows.NewLazySystemDLL("user32.dll")
	gdi32   = windows.NewLazySystemDLL("gdi32.dll")
	shell32 = windows.NewLazySystemDLL("shell32.dll")
	shcore  = windows.NewLazySystemDLL("shcore.dll")
	dwmapi  = windows.NewLazySystemDLL("dwmapi.dll")
	kernel  = windows.NewLazySystemDLL("kernel32.dll")
)

func proc(d *windows.LazyDLL, n string) func(...uintptr) uintptr {
	p := d.NewProc(n)
	return func(v ...uintptr) uintptr {
		if p.Find() != nil { // 老一点的 Windows 没有这一样，就当没这回事
			return 0
		}
		r, _, _ := p.Call(v...)
		return r
	}
}

var (
	setDpiAware     = proc(user32, "SetProcessDpiAwarenessContext")
	registerClass   = proc(user32, "RegisterClassExW")
	createWindow    = proc(user32, "CreateWindowExW")
	defWindowProc   = proc(user32, "DefWindowProcW")
	destroyWindow   = proc(user32, "DestroyWindow")
	showWindow      = proc(user32, "ShowWindow")
	setWindowPos    = proc(user32, "SetWindowPos")
	peekMessage     = proc(user32, "PeekMessageW")
	dispatch        = proc(user32, "DispatchMessageW")
	postMessage     = proc(user32, "PostMessageW")
	findWindow      = proc(user32, "FindWindowW")
	setProp         = proc(user32, "SetPropW")
	getProp         = proc(user32, "GetPropW")
	updateLayered   = proc(user32, "UpdateLayeredWindowIndirect")
	nextWindow      = proc(user32, "GetWindow")
	isVisible       = proc(user32, "IsWindowVisible")
	setAffinity     = proc(user32, "SetWindowDisplayAffinity")
	getCursorInfo   = proc(user32, "GetCursorInfo")
	getKey          = proc(user32, "GetAsyncKeyState") // 只问鼠标的三个键
	getMetrics      = proc(user32, "GetSystemMetrics")
	getMetricsFor   = proc(user32, "GetSystemMetricsForDpi")
	loadCursor      = proc(user32, "LoadCursorW")
	loadImage       = proc(user32, "LoadImageW")
	setSystemCursor = proc(user32, "SetSystemCursor")
	systemParams    = proc(user32, "SystemParametersInfoW")
	createIcon      = proc(user32, "CreateIconIndirect")
	getIconInfo     = proc(user32, "GetIconInfo")
	getDC           = proc(user32, "GetDC")
	releaseDC       = proc(user32, "ReleaseDC")
	monitorFrom     = proc(user32, "MonitorFromPoint")
	getMonitorInfo  = proc(user32, "GetMonitorInfoW")
	windowFrom      = proc(user32, "WindowFromPoint")
	getAncestor     = proc(user32, "GetAncestor")
	getWindowRect   = proc(user32, "GetWindowRect")
	getWindowLong   = proc(user32, "GetWindowLongPtrW")
	getClassName    = proc(user32, "GetClassNameW")
	getProcessOf    = proc(user32, "GetWindowThreadProcessId")
	setTimer        = proc(user32, "SetTimer")
	killTimer       = proc(user32, "KillTimer")
	createMenu      = proc(user32, "CreatePopupMenu")
	appendMenu      = proc(user32, "AppendMenuW")
	setMenuItem     = proc(user32, "SetMenuItemInfoW")
	trackMenu       = proc(user32, "TrackPopupMenu")
	destroyMenu     = proc(user32, "DestroyMenu")
	endMenu         = proc(user32, "EndMenu")
	setForeground   = proc(user32, "SetForegroundWindow")
	registerMessage = proc(user32, "RegisterWindowMessageW")
	messageBox      = proc(user32, "MessageBoxW")
	registerRaw     = proc(user32, "RegisterRawInputDevices")
	getRaw          = proc(user32, "GetRawInputData")
	lastInput       = proc(user32, "GetLastInputInfo") // 上一次有人碰鼠标键盘是什么时候；碰的是什么，它不说

	createDC      = proc(gdi32, "CreateCompatibleDC")
	createDIB     = proc(gdi32, "CreateDIBSection")
	createBitmap  = proc(gdi32, "CreateBitmap")
	selectObject  = proc(gdi32, "SelectObject")
	deleteObject  = proc(gdi32, "DeleteObject")
	getObject     = proc(gdi32, "GetObjectW")
	getDIBits     = proc(gdi32, "GetDIBits")
	notifyIcon    = proc(shell32, "Shell_NotifyIconW")
	userState     = proc(shell32, "SHQueryUserNotificationState")
	getMonitorDpi = proc(shcore, "GetDpiForMonitor")
	dwmFlush      = proc(dwmapi, "DwmFlush")
	dwmGet        = proc(dwmapi, "DwmGetWindowAttribute")
	getModule     = proc(kernel, "GetModuleHandleW")
	tickCount     = proc(kernel, "GetTickCount")
	powerStatus   = proc(kernel, "GetSystemPowerStatus")
)

type point struct{ X, Y int32 }
type size struct{ CX, CY int32 }
type rect struct{ L, T, R, B int32 }
type msg struct {
	Hwnd           uintptr
	Message        uint32
	WParam, LParam uintptr
	Time           uint32
	Pt             point
	Private        uint32
}
type wndClassEx struct {
	Size, Style                        uint32
	WndProc                            uintptr
	ClsExtra, WndExtra                 int32
	Instance, Icon, Cursor, Background uintptr
	MenuName, ClassName                *uint16
	IconSm                             uintptr
}
type cursorInfo struct {
	Size, Flags uint32
	Cursor      uintptr
	Pt          point
}
type iconInfo struct {
	Icon        int32
	XHot, YHot  uint32
	Mask, Color uintptr
}
type layeredInfo struct {
	Size       uint32
	Dst        uintptr
	At, Extent uintptr
	Src, From  uintptr
	Key        uint32
	Blend      uintptr
	Flags      uint32
	Dirty      uintptr
}
type bitmap struct {
	Type, Width, Height, Stride int32
	Planes, Bits                uint16
	At                          uintptr
}
type monitorInfo struct {
	Size          uint32
	Monitor, Work rect
	Flags         uint32
}
type bitmapInfoHeader struct {
	Size          uint32
	Width, Height int32
	Planes, Bits  uint16
	Compression   uint32
	SizeImage     uint32
	XPels, YPels  int32
	Used, Import  uint32
}
type rawDevice struct {
	Page, Usage uint16
	Flags       uint32
	Target      uintptr
}
type menuItemInfo struct {
	Size, Mask, Type, State, ID         uint32
	Sub, Checked, Unchecked, Data, Text uintptr
	Len                                 uint32
	Bitmap                              uintptr
}
type notifyIconData struct {
	Size                   uint32
	Wnd                    uintptr
	ID, Flags, CallbackMsg uint32
	Icon                   uintptr
	Tip                    [128]uint16
	State, StateMask       uint32
	Info                   [256]uint16
	Version                uint32
	InfoTitle              [64]uint16
	InfoFlags              uint32
	GUID                   windows.GUID
	BalloonIcon            uintptr
}

const (
	hostClass, petClass = "QichiCursorHost", "QichiCursor"

	wmClose, wmEndSession, wmSettingChange, wmDisplayChange = 0x0010, 0x0016, 0x001A, 0x007E
	wmInput, wmTimer, wmLButtonUp, wmRButtonUp, wmTheme     = 0x00FF, 0x0113, 0x0202, 0x0205, 0x031A
	wmTray, wmAway                                          = 0x8001, 0x8002

	cmdSmall, cmdMiddle, cmdBig, cmdStartup, cmdSeen, cmdAway, cmdSuit = 1, 2, 3, 10, 11, 12, 20
	cmdRest, cmdLonger, cmdShorter, cmdBreak, cmdEvery                 = 40, 41, 42, 43, 1000 // cmdEvery 后面加几分钟

	bedtime, winter, summer, festive, dino = 4, 3, 5, 8, 11 // 没挑过的时候穿睡觉那身
	byClock, parade, own                   = 6, 9, 10       // 看时候自己换；parade 只给自己测试用，三秒换一身；own 是放在程序旁边的「角色.png」「角色.json」

	hourly, soonest, latest = 60, 15, 240 // 坐多少分钟就起来动一动：没挑过是一小时，最短一刻钟，最长四小时

	regHome, regRun, regName = `Software\QichiCursor`, `Software\Microsoft\Windows\CurrentVersion\Run`, "QichiCursor"
	regApproved              = `Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run`
)

// 系统里每一种光标的编号，对着 brain.js 里的哪一种光。
var systemKinds = map[uintptr]string{
	32512: "arrow", 32649: "hand", 32513: "text", 32514: "wait", 32650: "busy", 32648: "no", 32645: "ns", 32644: "we",
	32642: "nwse", 32643: "nesw", 32646: "move", 32515: "cross", 32651: "help", 32516: "up", 32631: "pen",
}

func utf(s string) *uint16 { p, _ := windows.UTF16PtrFromString(s); return p }
func ptr(s string) uintptr { return addr(utf(s)) }

// addr 把一样东西的地址交给 Windows。Go 的栈会搬家，搬走以后 Windows 就写到别的地方去了；存进 held 的东西住在堆上，堆不搬家，也不会用到一半被收走。
var (
	held   [64]unsafe.Pointer
	heldNo int
)

func addr[T any](p *T) uintptr {
	heldNo = (heldNo + 1) % len(held)
	held[heldNo] = unsafe.Pointer(p)
	return uintptr(unsafe.Pointer(p))
}
func kindNo(s string) int {
	for i, k := range kinds {
		if k == s {
			return i
		}
	}
	return 0
}

type screen struct {
	box, work [4]float64 // 整块屏幕；去掉任务栏还剩哪一块
	dpi       int
}
type seen struct {
	at   float64
	r    [4]float64
	id   float64
	menu bool
}
type foreign struct {
	at    float64
	blank bool
}

type app struct {
	host, pet, inst uintptr
	dc, bmp         uintptr
	paper           canvas // 透明小窗口里的那块画布，比他大一圈；他还在里面，窗口就不用挪
	mind            *brain
	art             *art
	start           time.Time
	now, thought    float64
	scale, want     int // 他身上一格几个真像素；小、中、大
	suit, on        int // 挑的是哪一身；身上是哪一身
	changing        float64
	dpi             int
	kindOf          map[uintptr]int
	hot             point // 我们换上去的箭头，点到的是图里哪一格，用来认它还在不在
	swapped         bool
	shown, up       bool // 画布上有没有东西；小窗口开没开着
	beaten          map[uintptr]float64
	away, enter     bool
	awayAt          float64
	last            input
	was             frame
	drawn           bool
	busyTill        float64
	hit             int
	downAt          [5]float64
	wheel           float64
	screens         map[uintptr]screen
	windows         map[uintptr]seen
	others          map[uintptr]foreign // 软件自己带的鼠标：是不是一张空图
	checked, topped float64
	raised          float64
	stood           struct{ x, y int }
	full, filmed    bool
	unsure          bool // 换上去也认不出来：那就不一秒一秒地换
	inMenu, done    bool
	asking          uintptr // 头一回打开问的那句话，窗口还开着
	asked           bool
	leaving         float64
	resting         bool // 「定时提醒」开着没有
	every           int  // 坐多少分钟
	quick           float64
	nudge           bool    // 刚点了「现在就动一下」
	play            int     // 只给自己测试用：打开四秒以后点名演哪一段
	longest         float64 // 他没在想事的时候，最久有几秒没人碰鼠标键盘
	fuel            int     // 笔记本还剩百分之几的电（battery），两秒问一次
	fuelAt          float64
	guest           guest
	icon            uintptr
	taskbar         uint32
	log             *os.File
	logged          float64
	thinks, paints  int
	beats           int
	spent, slowest  time.Duration
	beatAt          time.Time
}

var me app

func main() {
	runtime.LockOSThread()
	args := os.Args[1:]
	if len(args) == 2 && args[0] == "--watch" {
		watch(args[1])
		return
	}
	setDpiAware(^uintptr(3)) // 每块屏幕各按自己的真像素来
	// 已经开着，再双击一次就是收起来。开着的是别处的另一个，或者同一个地方换过文件了（多半是旧版）：请它走，换自己来
	mark := made()
	if _, err := windows.CreateMutex(nil, false, utf("QichiCursorOnlyOne")); err == windows.ERROR_ALREADY_EXISTS {
		if h := findWindow(ptr(hostClass), 0); h != 0 {
			mine, _ := os.Executable()
			postMessage(h, wmAway, 0, 0)
			if strings.EqualFold(whereIs(h), mine) && getProp(h, ptr("QichiMade")) == mark {
				return
			}
			for i := 0; i < 80 && findWindow(ptr(hostClass), 0) != 0; i++ {
				time.Sleep(50 * time.Millisecond)
			}
			time.Sleep(400 * time.Millisecond) // 等它把系统的鼠标还完
		}
	}
	a := &me
	a.want, a.start, a.filmed = remembered("size", 2, 3), time.Now(), remembered("filmed", 1, 1) == 1
	a.suit = remembered("outfit", bedtime, dino) // 以前记在 suit 里；默认改成睡觉那身时换了名字，旧版挑过的不盖过新默认
	a.resting, a.every = remembered("rest", 1, 1) == 1, min(latest, max(soonest, remembered("every", hourly, latest)))
	a.screens, a.windows, a.others, a.enter = map[uintptr]screen{}, map[uintptr]seen{}, map[uintptr]foreign{}, true
	a.beaten = map[uintptr]float64{}
	until := math.Inf(1)
	for i := 0; i+1 < len(args); i += 2 { // 只给自己测试用：--log 记一份在做什么，--for 几秒后自己收起来，--filmed 截图拍得到
		switch args[i] {
		case "--log":
			a.log, _ = os.Create(args[i+1])
		case "--for":
			until, _ = strconv.ParseFloat(args[i+1], 64)
		case "--filmed":
			a.filmed = args[i+1] == "1"
		case "--size":
			a.want, _ = strconv.Atoi(args[i+1])
		case "--suit":
			a.suit, _ = strconv.Atoi(args[i+1])
		case "--speak":
			english = args[i+1] == "en"
		case "--rest": // 坐几秒就动，不用真等一小时
			a.quick, _ = strconv.ParseFloat(args[i+1], 64)
		case "--play":
			a.play = max(0, slices.Index(wants, args[i+1]))
		}
	}
	defer giveBack()
	a.visit()
	if err := a.wake(); err != nil {
		a.note(err.Error())
		messageBox(0, ptr(say("启动失败：", "Couldn't start: ")+err.Error()), ptr(say("OCursor · 栖迟光标", "OCursor")), 0x30)
		return
	}
	guard()
	a.open()
	setProp(a.host, ptr("QichiMade"), mark)
	settle()
	a.tray(0, "", "")
	for !a.done {
		a.beat()
		if a.now > 3 && !a.asked && a.leaving == 0 {
			a.asked = true
			a.ask()
		}
		if a.now > until {
			a.leave()
		}
	}
	a.tray(2, "", "")
	destroyWindow(a.pet)
}

// made 自己是哪一份文件：大小和改动时间揉成一个数，挂在窗口上，后来的一看就知道是不是同一份。
func made() uintptr {
	p, _ := os.Executable()
	h := fnv.New32a()
	if f, err := os.Stat(p); err == nil {
		fmt.Fprint(h, f.Size(), f.ModTime().UnixNano())
	}
	return uintptr(h.Sum32() | 1)
}

// whereIs 这个窗口是哪个文件开出来的。
func whereIs(h uintptr) string {
	var id uint32
	getProcessOf(h, addr(&id))
	p, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, id)
	if err != nil {
		return ""
	}
	defer windows.CloseHandle(p)
	b, n := make([]uint16, 1024), uint32(1024)
	if windows.QueryFullProcessImageName(p, 0, &b[0], &n) != nil {
		return ""
	}
	return windows.UTF16ToString(b[:n])
}

// wake 把他脑子和小图准备好。
func (a *app) wake() (err error) {
	if a.mind, err = newBrain(a.windowAt); err == nil {
		err = a.dress()
	}
	return
}

// pick 这会儿该穿哪一身。看时候自己换：夜里睡衣，过年那半个月红棉袄，六一那天恐龙，冬天羽绒服，夏天海魂衫，别的时候原来那身。
func (a *app) pick() int {
	switch t := time.Now(); {
	case a.suit == own && !a.guest.here:
		return bedtime
	case a.suit == parade:
		n := int(a.now/3) % len(suits)
		for suits[n].name == "" {
			n++
		}
		return n
	case a.suit != byClock:
		return a.suit
	case t.Hour() >= 22 || t.Hour() < 6:
		return bedtime
	case newYear(t):
		return festive
	case t.Month() == 6 && t.Day() == 1:
		return dino
	case t.Month() == 12 || t.Month() < 3:
		return winter
	case t.Month() > 5 && t.Month() < 9:
		return summer
	}
	return 0
}

// dress 穿上。只在他钻进光里、看不见的时候换。
func (a *app) dress() error {
	a.on = a.pick()
	if a.on == own {
		return a.invite()
	}
	pic, table, err := suitOf(a.on)
	if err != nil {
		return err
	}
	art, err := newArt(a.mind.look, pic, table)
	if err == nil {
		err = a.mind.wear(suits[a.on].file, table)
	}
	if err == nil {
		a.art, a.drawn = art, false
	}
	return err
}

// giveBack 把系统原来的鼠标还回去。哪怕中间出了错也要走到这里。
func giveBack() {
	if e := recover(); e != nil {
		me.note(fmt.Sprint("出错了：", e))
	}
	systemParams(0x57, 0, 0, 0)
}

// guard 再开一个自己，什么也不做，只等着：万一这一个被强行关掉，那一个负责把鼠标还给你。
func guard() {
	if exe, err := os.Executable(); err == nil {
		c := exec.Command(exe, "--watch", strconv.Itoa(os.Getpid()))
		c.SysProcAttr = &windows.SysProcAttr{HideWindow: true, CreationFlags: windows.DETACHED_PROCESS | windows.CREATE_BREAKAWAY_FROM_JOB}
		if c.Start() != nil {
			c = exec.Command(exe, "--watch", strconv.Itoa(os.Getpid()))
			c.SysProcAttr = &windows.SysProcAttr{HideWindow: true, CreationFlags: windows.DETACHED_PROCESS}
			c.Start()
		}
	}
}
func watch(pid string) {
	n, _ := strconv.Atoi(pid)
	if h, err := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(n)); err == nil {
		windows.WaitForSingleObject(h, windows.INFINITE)
	}
	if findWindow(ptr(hostClass), 0) == 0 { // 又开了一个新的，就不插手
		giveBack()
	}
}

func (a *app) note(s string) {
	if a.log != nil {
		fmt.Fprintf(a.log, "%.2f %s\n", a.now, s)
	}
}

func (a *app) open() {
	a.inst = getModule(0)
	cb := windows.NewCallback(wndProc)
	for _, n := range []string{hostClass, petClass} {
		c := wndClassEx{WndProc: cb, Instance: a.inst, Cursor: loadCursor(0, 32512), ClassName: utf(n)}
		c.Size = uint32(unsafe.Sizeof(c))
		registerClass(addr(&c))
	}
	a.taskbar = uint32(registerMessage(ptr("TaskbarCreated")))
	a.host = createWindow(0, ptr(hostClass), ptr("栖迟光标"), 0, 0, 0, 0, 0, 0, 0, a.inst, 0)
	const layered, through, top, tool, still, popup = 0x80000, 0x20, 0x8, 0x80, 0x8000000, 0x80000000
	a.pet = createWindow(layered|through|top|tool|still, ptr(petClass), ptr("栖迟"), popup, 0, 0, 1, 1, 0, 0, a.inst, 0)
	a.film()
	n := max(16, getMetrics(49))
	a.icon = loadImage(a.inst, ptr("APP"), 1, n, n, 0)
	d := rawDevice{Page: 1, Usage: 2, Flags: 0x100, Target: a.host} // 1-2 是鼠标。只登记鼠标，要的是滚轮
	registerRaw(addr(&d), 1, unsafe.Sizeof(d))
	a.dc = createDC(0)
}

// film 截图和录屏里要不要有他。系统自己的鼠标平时也不进截图。
func (a *app) film() {
	how := uintptr(0x11)
	if v := windows.RtlGetVersion(); a.filmed || v.BuildNumber < 19041 {
		how = 0
	}
	if setAffinity(a.pet, how) == 0 {
		a.note("截图开关没换成")
	}
}

// beat 转一圈：收消息，想一次，画一次，等屏幕下一次刷新。
func (a *app) beat() {
	var m msg
	for peekMessage(addr(&m), 0, 0, 0, 1) != 0 {
		if m.Message == wmInput {
			a.mouse(m.LParam)
		}
		dispatch(addr(&m))
	}
	a.tick()
	t := time.Now()
	if a.beats++; !a.beatAt.IsZero() {
		a.slowest = max(a.slowest, t.Sub(a.beatAt))
	}
	a.beatAt = t
	if a.away && !a.shown {
		time.Sleep(20 * time.Millisecond)
	} else if r := dwmFlush(); r != 0 || time.Since(t) < time.Millisecond { // 锁屏、远程桌面时等不到刷新，自己歇一会儿
		time.Sleep(8 * time.Millisecond)
	}
}

// mouse 滚轮转了多少；点得太快、两次刷新之间就松开的那一下也从这里接住。
func (a *app) mouse(l uintptr) {
	var b [64]byte
	n := uint32(len(b))
	if int32(getRaw(l, 0x10000003, addr(&b[0]), addr(&n), 24)) < 32 {
		return
	}
	flags, data := *(*uint16)(unsafe.Pointer(&b[28])), *(*int16)(unsafe.Pointer(&b[30]))
	if flags&0x400 != 0 {
		a.wheel -= float64(data) / 120 * 100
	}
	for i, f := range []uint16{0x1, 0x4, 0x10} {
		if flags&f != 0 {
			a.hit |= a.button(i)
		}
	}
}

// button 第几个鼠标键算左右中：左右手换过的照换过的来。
func (a *app) button(i int) int {
	if i < 2 && getMetrics(23) != 0 {
		i = 1 - i
	}
	return []int{1, 2, 4}[i]
}

func (r rect) floats() [4]float64 {
	return [4]float64{float64(r.L), float64(r.T), float64(r.R), float64(r.B)}
}

func (a *app) screenAt(p point) screen {
	m := monitorFrom(uintptr(uint32(p.X))|uintptr(uint32(p.Y))<<32, 2)
	s, ok := a.screens[m]
	if !ok {
		i := monitorInfo{Monitor: rect{0, 0, 1920, 1080}, Work: rect{0, 0, 1920, 1080}}
		i.Size = uint32(unsafe.Sizeof(i))
		getMonitorInfo(m, addr(&i))
		dx, dy := uint32(96), uint32(96)
		getMonitorDpi(m, 0, addr(&dx), addr(&dy))
		s = screen{i.Monitor.floats(), i.Work.floats(), int(dx)}
		a.screens[m] = s
	}
	return s
}

// windowAt 这一点底下是哪一块：只要四条边。够大的格子（文件夹的左边一栏、浏览器的网页那一块）自己算一块，小按钮不算。
func (a *app) windowAt(x, y float64) (float64, [4]float64, bool) {
	p := uintptr(uint32(int32(math.Floor(x)))) | uintptr(uint32(int32(math.Floor(y))))<<32
	h := windowFrom(p)
	if h == 0 || h == a.pet {
		return 0, [4]float64{}, false
	}
	s, ok := a.windows[h]
	if !ok || a.now-s.at > 0.08 {
		if len(a.windows) > 200 {
			clear(a.windows)
		}
		s = a.look(h)
		a.windows[h] = s
	}
	if s.id == 0 || x < s.r[0] || x >= s.r[2] || y < s.r[1] || y >= s.r[3] {
		return 0, [4]float64{}, false
	}
	return s.id, s.r, s.menu
}

func (a *app) look(h uintptr) seen {
	s, root := seen{at: a.now}, getAncestor(h, 2)
	class := className(root)
	if class == "Progman" || class == "WorkerW" { // 桌面不算窗口
		return s
	}
	var r rect
	if dwmGet(root, 9, addr(&r), unsafe.Sizeof(r)) != 0 || r.R <= r.L {
		getWindowRect(root, addr(&r))
	}
	dpi := int32(max(96, a.dpi))
	style, ex := uint32(getWindowLong(root, ^uintptr(15))), uint32(getWindowLong(root, ^uintptr(19)))
	small := r.R-r.L < 640*dpi/96 && r.R-r.L < (r.B-r.T)*6
	// 弹出来的菜单：老的那种有自己的类名；新的（浏览器、文件夹、任务栏）都是没有标题栏的小窗口，要么总在最上面，要么点了也不抢焦点
	s.menu = class == "#32768" || (small && class != "Shell_TrayWnd" && style&0x80000000 != 0 && style&0xC00000 != 0xC00000 && ex&(0x8|0x80|0x8000000) != 0)
	s.id = float64(root)
	if !s.menu {
		for c := h; c != 0 && c != root; c = getAncestor(c, 1) {
			var q rect
			getWindowRect(c, addr(&q))
			q = rect{max(q.L, r.L), max(q.T, r.T), min(q.R, r.R), min(q.B, r.B)}
			if q.R-q.L >= 200*dpi/96 && q.B-q.T >= 140*dpi/96 {
				s.id, r = float64(c), q
				break
			}
		}
	}
	s.r = r.floats()
	return s
}

// absent 这会儿鼠标其实看不见，或者正开着一个占满屏幕、自己画鼠标的游戏：他也不出来。
// 系统的那十几种我们都换过，认得；不认得的就是软件自己带的，有的软件拿一张空图把鼠标藏起来。
func (a *app) absent(h uintptr, p point) bool {
	if _, ok := a.kindOf[h]; ok || !a.swapped {
		return false
	}
	o, ok := a.others[h]
	if !ok || a.now-o.at > 2 {
		if len(a.others) > 200 {
			clear(a.others)
		}
		o = foreign{a.now, empty(h)}
		a.others[h] = o
	}
	if o.blank {
		return true
	}
	return a.fills(p)
}

// fills 底下是不是一个正好占满整个屏幕的窗口：全屏的游戏、视频。最大化的窗口会超出屏幕一圈，那不算。
func (a *app) fills(p point) bool {
	id, r, _ := a.windowAt(float64(p.X), float64(p.Y))
	if id == 0 {
		return false
	}
	var q rect
	getWindowRect(getAncestor(windowFrom(uintptr(uint32(p.X))|uintptr(uint32(p.Y))<<32), 2), addr(&q))
	b := a.screenAt(p).box
	return r[0] <= b[0] && r[1] <= b[1] && r[2] >= b[2] && r[3] >= b[3] && float64(q.L) >= b[0] && float64(q.T) >= b[1]
}

// empty 这个鼠标是不是一张什么也没有的图。
func empty(h uintptr) bool {
	var i iconInfo
	if getIconInfo(h, addr(&i)) == 0 {
		return false
	}
	defer deleteObject(i.Mask)
	mask, w, high := pixels(i.Mask)
	if len(mask) == 0 {
		return false
	}
	if i.Color == 0 { // 黑白的：上半张管透不透，下半张管反不反色
		half := w * (high / 2)
		for n := range half {
			if mask[n]&0xffffff == 0 || mask[n+half]&0xffffff != 0 {
				return false
			}
		}
		return true
	}
	defer deleteObject(i.Color)
	color, _, _ := pixels(i.Color)
	solid := false
	for _, c := range color {
		solid = solid || c>>24 != 0
	}
	if solid || len(color) == 0 {
		return false
	}
	for n, c := range color {
		if c&0xffffff != 0 || n < len(mask) && mask[n]&0xffffff == 0 {
			return false
		}
	}
	return true
}
func pixels(b uintptr) ([]uint32, int, int) {
	var m bitmap
	if getObject(b, unsafe.Sizeof(m), addr(&m)) == 0 || m.Width <= 0 || m.Height <= 0 || m.Width > 512 || m.Height > 1024 {
		return nil, 0, 0
	}
	i := struct {
		bitmapInfoHeader
		Colors [4]uint32
	}{bitmapInfoHeader: bitmapInfoHeader{Width: m.Width, Height: -m.Height, Planes: 1, Bits: 32}}
	i.Size = uint32(unsafe.Sizeof(i.bitmapInfoHeader))
	out := make([]uint32, m.Width*m.Height)
	dc := getDC(0)
	defer releaseDC(0, dc)
	if getDIBits(dc, b, 0, uintptr(m.Height), addr(&out[0]), addr(&i), 0) == 0 {
		return nil, 0, 0
	}
	return out, int(m.Width), int(m.Height)
}

func className(h uintptr) string {
	var b [80]uint16
	getClassName(h, addr(&b[0]), uintptr(len(b)))
	return windows.UTF16ToString(b[:])
}

func (a *app) tick() {
	a.now = time.Since(a.start).Seconds()
	if a.now-a.checked > 1 {
		a.checked = a.now
		a.check()
	}
	ci := cursorInfo{}
	ci.Size = uint32(unsafe.Sizeof(ci))
	ok := getCursorInfo(addr(&ci)) != 0
	hidden := !ok || ci.Flags&1 == 0 || ci.Cursor == 0 || a.full || a.leaving > 0 // 打字、看视频时系统把鼠标藏起来，他也跟着藏
	if a.leaving > 0 && a.now-a.leaving > 0.55 {
		a.done = true
		return
	}
	hidden = hidden || a.absent(ci.Cursor, ci.Pt)
	if a.changing == 0 && (a.pick() != a.on || a.guest.fresh) && !(a.suit == byClock && a.mind.busy) { // 到了该换的时候他正演着，等他演完
		a.changing = max(a.now, 0.001)
	}
	if a.changing > 0 { // 换衣服：钻进光里，换好，再跳出来
		if hidden = true; a.now-a.changing > 0.5 {
			if err := a.dress(); err != nil {
				a.note(err.Error())
			}
			a.changing, a.guest.fresh = 0, false
		}
	}
	if !hidden && a.now < a.awayAt+0.04 && a.away {
		hidden = true // 有的软件会让鼠标闪一下，不跟着闪
	}
	in := a.last
	in.now, in.away, in.quiet = a.now, hidden, still()
	today := time.Now()
	in.hour, in.month, in.date = today.Hour(), int(today.Month()), today.Year()*10000+int(today.Month())*100+today.Day()
	in.secs = float64(today.Hour()*3600+today.Minute()*60+today.Second()) + float64(today.Nanosecond())/1e9
	a.longest = max(a.longest, in.quiet)
	if a.now > a.fuelAt {
		a.fuelAt, a.fuel = a.now+2, battery()
	}
	in.power = a.fuel
	if !hidden {
		s := a.screenAt(ci.Pt)
		if s.dpi != a.dpi || a.scale == 0 {
			a.dpi, a.swapped = s.dpi, false
			clear(a.windows)
		}
		a.scale = max(1, int(math.Round(float64(a.want)*0.85*float64(a.dpi)/96)))
		if !a.swapped {
			a.swap()
			return // 刚换上，下一圈再看它是哪一种
		}
		in.x, in.y, in.scale, in.box, in.work = float64(ci.Pt.X), float64(ci.Pt.Y), float64(a.scale), s.box, s.work
		in.kind = a.kindOf[ci.Cursor]
	} else if a.scale == 0 {
		return
	}
	in.buttons = 0
	for i, k := range []uintptr{1, 2, 4} {
		if v := getKey(k); v&0x8000 != 0 {
			in.buttons |= a.button(i)
		} else if v&1 != 0 && k != 4 {
			a.hit |= a.button(i)
		}
	}
	if hidden {
		if !a.away {
			a.awayAt = a.now
		}
		if a.away && !a.shown {
			if a.up && a.now-a.awayAt > 3 && (a.full || a.fills(ci.Pt)) { // 全屏的游戏、视频：连空窗口也收走，不拖慢它
				a.up = false
				showWindow(a.pet, 0)
			}
			return
		}
	}
	a.away = hidden
	in.full = hidden && (a.changing > 0 || a.leaving > 0 || a.full || a.fills(ci.Pt)) // 只是打字把鼠标藏了，正演着的接着演；开了全屏、要换衣服、要走，就收
	if in.rest = 0; a.quick > 0 {
		in.rest = a.quick
	} else if a.resting {
		in.rest = float64(a.every * 60)
	}
	// 鼠标没动、他也没在动：不用想得那么勤
	moved := in.x != a.last.x || in.y != a.last.y || in.buttons != a.last.buttons || in.kind != a.last.kind || in.scale != a.last.scale || in.away != a.last.away || a.hit != 0 || a.wheel != 0
	if !moved && a.now > a.busyTill && a.now-a.thought < 0.03 || a.now-a.thought < 0.006 {
		return
	}
	a.thought = a.now
	in.wheel, a.wheel = a.wheel*float64(a.dpi)/96, 0
	for _, b := range []int{1, 2, 4} { // 刚刚已经看见按着了，就不再算一次
		if in.buttons&b != 0 {
			a.downAt[b] = a.now
		} else if a.hit&b != 0 && a.now-a.downAt[b] > 0.15 {
			in.buttons |= b
			a.downAt[b] = a.now
		}
	}
	a.hit = 0
	in.want = 0
	if a.enter && !hidden {
		in.want, a.enter = wantEnter, false
	} else if a.nudge && !hidden {
		in.want, a.nudge = wantBreak, false
	} else if a.play > 0 && a.now > 4 && !hidden {
		in.want, a.play = a.play, 0
	}
	if a.longest >= 300 && in.quiet < 300 { // 他藏着的时候你离开过五分钟：这一次告诉他，好从头算
		in.quiet = a.longest
	}
	a.longest = 0
	t := time.Now()
	var f frame
	if err := a.mind.think(in, &f); err != nil { // 想岔了：换一个新脑子接着来，鼠标不能停
		a.note(err.Error())
		if a.wake() != nil {
			a.done = true
		}
		return
	}
	a.last = in
	if moved || f.x != a.was.x || f.y != a.was.y || f.n > 0 {
		a.busyTill = a.now + 0.25
	}
	if f != a.was || !a.drawn {
		a.was, a.drawn = f, true
		a.paint(&f)
	}
	a.spent += time.Since(t)
	a.thinks++
	if a.shown && a.now-a.topped > 0.1 {
		if a.topped = a.now; a.covered() {
			a.raised = a.now
			setWindowPos(a.pet, ^uintptr(0), 0, 0, 0, 0, 0x1|0x2|0x10|0x200)
		}
	}
	if a.log != nil && a.now-a.logged > 0.05 {
		a.logged = a.now
		id, r, menu := a.windowAt(in.x, in.y)
		root := getAncestor(windowFrom(uintptr(uint32(int32(in.x)))|uintptr(uint32(int32(in.y)))<<32), 2)
		whose := "（它自己的）"
		if _, ok := a.kindOf[ci.Cursor]; ok {
			whose = ""
		}
		fmt.Fprintf(a.log, "%.2f %s 光标 %s%s 按 %d 光 %.0f,%.0f 他 %d,%d 格 %d 底下 %.0f %v 菜单 %v 类 %s %x %x 圈 %d 想 %d 画 %d 用时 %v 最慢 %v\n", a.now, a.mind.what(), kinds[in.kind], whose, in.buttons, in.x, in.y, f.x, f.y, a.scale, id, r, menu, className(root), uint32(getWindowLong(root, ^uintptr(15))), uint32(getWindowLong(root, ^uintptr(19))), a.beats, a.thinks, a.paints, a.spent.Round(time.Millisecond), a.slowest.Round(time.Millisecond))
		a.slowest = 0
	}
}

// check 一秒看一次：是不是开了独占全屏的游戏；换上去的鼠标还在不在（换主题、解锁屏幕时系统会换回去）。
func (a *app) check() {
	var s uint32
	userState(addr(&s))
	if full := s == 3; full != a.full {
		a.full = full
		if full {
			a.swapped = false
			systemParams(0x57, 0, 0, 0)
		}
	}
	if a.swapped && !a.unsure && !a.ours() {
		a.swapped = false
		a.note("鼠标被系统换回去了，再换一次")
	}
	a.visit()
}

// still 鼠标和键盘多少秒没人碰了。只问 Windows 上一次是什么时候，不知道动了什么、按了哪个键。
func still() float64 {
	i := struct{ Size, Time uint32 }{Size: 8}
	if lastInput(addr(&i)) == 0 {
		return -1
	}
	return float64(uint32(tickCount())-i.Time) / 1000
}

// battery 没插电的笔记本还剩百分之几。插着电、台式机没有电池、系统自己也说不清，都是 -1。
func battery() int {
	var p struct {
		AC, Flag, Percent, Saver byte
		Left, Full               uint32
	}
	if powerStatus(addr(&p)) == 0 || p.AC != 0 || p.Flag&128 != 0 || p.Percent > 100 {
		return -1
	}
	return int(p.Percent)
}

// newYear 除夕到正月十五。
func newYear(t time.Time) bool {
	first, ok := map[int][2]int{2027: {2, 6}, 2028: {1, 26}, 2029: {2, 13}, 2030: {2, 3}, 2031: {1, 23}, 2032: {2, 11}, 2033: {1, 31}, 2034: {2, 19}, 2035: {2, 8}, 2036: {1, 28}}[t.Year()]
	d := t.YearDay() - time.Date(t.Year(), time.Month(first[0]), first[1], 0, 0, 0, 0, t.Location()).YearDay()
	return ok && d >= -1 && d < 15
}

// ours 现在的箭头还是不是我们换上去的那一个：看点到的是图里哪一格。
func (a *app) ours() bool {
	var i iconInfo
	if getIconInfo(loadCursor(0, 32512), addr(&i)) == 0 {
		return true
	}
	deleteObject(i.Mask)
	if i.Color != 0 {
		deleteObject(i.Color)
	}
	return int32(i.XHot) == a.hot.X && int32(i.YHot) == a.hot.Y
}

// paint 画一张。小窗口比他大一圈，他走出去了才挪：窗口一挪一藏，Windows 就以为鼠标动过，打字时藏起来的鼠标会自己冒出来。
func (a *app) paint(f *frame) {
	b, c, w, h := a.art.around(f, a.scale), &a.paper, 200*a.scale, 150*a.scale
	if b.x1-b.x0 > w || b.y1-b.y0 > h { // 灰飘得太远：只画他身边这一块
		b = box{max(b.x0, f.x-w/2), max(b.y0, f.y-h*3/4), min(b.x1, f.x+w/2), min(b.y1, f.y+h/4)}
	}
	some, moved := b.x1 > b.x0 && b.y1 > b.y0, false
	if !some && !a.up {
		return
	}
	if c.w != w || c.h != h {
		old := a.bmp
		a.bmp, c.pix = dib(w, h)
		c.w, c.h, c.stride, c.used, moved = w, h, w*4, box{}, true
		selectObject(a.dc, a.bmp)
		if old != 0 {
			deleteObject(old)
		}
	}
	if some && (moved || b.x0 < c.x0 || b.y0 < c.y0 || b.x1 > c.x0+w || b.y1 > c.y0+h) {
		c.clear()
		ahead := func(v, most int) int { return max(-most, min(most, v)) } // 正往哪边走，就多留点那边的地方
		x, y := (b.x0+b.x1-w)/2+ahead((f.x-a.stood.x)*8, w/5), (b.y0+b.y1-h)/2+ahead((f.y-a.stood.y)*8, h/6)
		c.x0, c.y0, moved = max(b.x1-w, min(b.x0, x)), max(b.y1-h, min(b.y0, y)), true
	}
	a.stood = struct{ x, y int }{f.x, f.y}
	old := c.used
	a.art.paint(c, f, a.scale)
	dirty := old
	dirty.add(c.used.x0, c.used.y0, c.used.x1-c.used.x0, c.used.y1-c.used.y0)
	at, sz, from, blend, part := point{int32(c.x0), int32(c.y0)}, size{int32(w), int32(h)}, point{}, [4]byte{0, 0, 255, 1}, rect{int32(dirty.x0), int32(dirty.y0), int32(dirty.x1), int32(dirty.y1)}
	u := layeredInfo{Src: a.dc, From: addr(&from), Extent: addr(&sz), Blend: addr(&blend), Flags: 2}
	u.Size = uint32(unsafe.Sizeof(u))
	if moved {
		u.At = addr(&at)
	} else {
		u.Dirty = addr(&part)
	}
	if (moved || dirty.x1 > dirty.x0) && updateLayered(a.pet, addr(&u)) == 0 {
		a.note("没画上去")
		c.w = 0 // 下一张从头来
	}
	a.paints++
	if a.shown = some; some && !a.up {
		a.up = true
		showWindow(a.pet, 8)
	}
}

// covered 有没有别的窗口盖在他上面：菜单、任务栏、提示条后开，就会压住他。压不过的（开始菜单那一层）过几秒再试。
func (a *app) covered() bool {
	c := &a.paper
	x0, y0, x1, y1 := int32(c.x0+c.used.x0), int32(c.y0+c.used.y0), int32(c.x0+c.used.x1), int32(c.y0+c.used.y1)
	yes := false
	for h, n := nextWindow(a.pet, 3), 0; h != 0 && n < 300; h, n = nextWindow(h, 3), n+1 {
		if isVisible(h) == 0 || a.now < a.beaten[h] {
			continue
		}
		var r rect
		getWindowRect(h, addr(&r))
		if r.L >= x1 || r.R <= x0 || r.T >= y1 || r.B <= y0 {
			continue
		}
		var cloaked uint32
		if dwmGet(h, 14, addr(&cloaked), 4) == 0 && cloaked != 0 {
			continue
		}
		if len(a.beaten) > 200 {
			clear(a.beaten)
		}
		if a.beaten[h] = a.now + 0.25; a.now-a.raised < 0.3 { // 刚站上去又被压住：别跟它抢
			a.beaten[h] = a.now + 4
		}
		yes = true
	}
	return yes
}

func dib(w, h int) (uintptr, []uint8) {
	b := bitmapInfoHeader{Width: int32(w), Height: -int32(h), Planes: 1, Bits: 32}
	b.Size = uint32(unsafe.Sizeof(b))
	var p unsafe.Pointer
	bmp := createDIB(0, addr(&b), 0, addr(&p), 0, 0)
	if bmp == 0 || p == nil {
		panic("CreateDIBSection")
	}
	return bmp, unsafe.Slice((*uint8)(p), w*h*4)
}

// swap 把系统的每一种光标换成那一种样子的光，再记下它们现在的号码，好认出屏幕上是哪一种。
func (a *app) swap() {
	a.swapped = true
	n := int(getMetricsFor(13, uintptr(a.dpi)))
	if n == 0 {
		n = 32
	}
	for id, name := range systemKinds {
		px, x, y := a.art.pointer(kindNo(name), n, a.scale)
		if h := makeCursor(px, n, x, y); h != 0 {
			setSystemCursor(h, id)
		}
		if name == "arrow" {
			a.hot = point{int32(x), int32(y)}
		}
	}
	a.kindOf = map[uintptr]int{}
	for id, name := range systemKinds {
		if h := loadCursor(0, id); h != 0 {
			a.kindOf[h] = kindNo(name)
		}
	}
	if a.unsure = !a.ours(); a.unsure {
		a.note("认不出自己换上去的鼠标")
	}
}

func makeCursor(px []uint8, n, x, y int) uintptr {
	color, bits := dib(n, n)
	copy(bits, px)
	line := (n + 15) / 16 * 2
	mask := make([]uint8, line*n)
	for i := 0; i < n*n; i++ {
		if px[i*4+3] == 0 {
			mask[i/n*line+i%n/8] |= 0x80 >> (i % n % 8)
		}
	}
	mb := createBitmap(uintptr(n), uintptr(n), 1, 1, addr(&mask[0]))
	i := iconInfo{XHot: uint32(x), YHot: uint32(y), Mask: mb, Color: color}
	h := createIcon(addr(&i))
	deleteObject(mb)
	deleteObject(color)
	return h
}

func put(dst []uint16, s string) { u, _ := windows.UTF16FromString(s); copy(dst[:len(dst)-1], u) }

// tray 右下角的图标：0 放上去，2 拿掉。
func (a *app) tray(what uintptr, title, text string) {
	d := notifyIconData{Wnd: a.host, ID: 1, Flags: 1 | 2 | 4, CallbackMsg: wmTray, Icon: a.icon}
	d.Size = uint32(unsafe.Sizeof(d))
	put(d.Tip[:], say("OCursor · 栖迟光标", "OCursor"))
	if title != "" {
		d.Flags |= 0x10
		put(d.InfoTitle[:], title)
		put(d.Info[:], text)
	}
	notifyIcon(what, addr(&d))
}

func (a *app) menu() {
	m, sub := createMenu(), createMenu()
	tick := func(on bool) uintptr {
		if on {
			return 8
		}
		return 0
	}
	for i, s := range []string{say("小", "Small"), say("中", "Medium"), say("大", "Large")} {
		appendMenu(sub, tick(a.want == i+1), uintptr(cmdSmall+i), ptr(s))
	}
	appendMenu(m, 0x10, sub, ptr(say("大小", "Size")))
	rack := createMenu()
	all, w, h, err := samples(max(1, a.dpi/96))
	no := 0
	for i, s := range suits {
		if s.name == "" {
			continue
		}
		appendMenu(rack, tick(a.suit == i), uintptr(cmdSuit+i), ptr(say(s.name, s.en)))
		if err == nil { // 名字旁边站着穿这一身的他
			b, bits := dib(w, h)
			copy(bits, all[no])
			defer deleteObject(b)
			m := menuItemInfo{Mask: 0x80, Bitmap: b}
			m.Size = uint32(unsafe.Sizeof(m))
			setMenuItem(rack, uintptr(no), 1, addr(&m))
		}
		no++
	}
	appendMenu(rack, 0x800, 0, 0)
	if a.guest.here {
		name := a.guest.name
		if name == "" {
			name = say("自定义角色", "Custom character")
		}
		appendMenu(rack, tick(a.suit == own), cmdSuit+own, ptr(strings.ReplaceAll(name, "&", "&&")))
	}
	appendMenu(rack, tick(a.suit == byClock), cmdSuit+byClock, ptr(say("自动切换（按季节和时间）", "Automatic (by season and time of day)")))
	appendMenu(m, 0x10, rack, ptr(say("服装", "Outfit")))
	appendMenu(m, 0x10, a.restMenu(tick), ptr(say("定时提醒", "Break reminder")))
	appendMenu(m, tick(startup()), cmdStartup, ptr(say("开机自动启动", "Start with Windows")))
	appendMenu(m, tick(a.filmed), cmdSeen, ptr(say("在截图和录屏中显示", "Show in screenshots and recordings")))
	appendMenu(m, 0x800, 0, 0)
	appendMenu(m, 0, cmdAway, ptr(say("退出", "Exit")))
	ci := cursorInfo{}
	ci.Size = uint32(unsafe.Sizeof(ci))
	getCursorInfo(addr(&ci))
	setForeground(a.host)
	a.inMenu = true
	setTimer(a.host, 1, 15, 0) // 菜单开着的时候主循环停在这里，靠它接着动
	cmd := trackMenu(m, 0x100|0x2, uintptr(ci.Pt.X), uintptr(ci.Pt.Y), 0, a.host, 0)
	killTimer(a.host, 1)
	a.inMenu = false
	postMessage(a.host, 0, 0, 0)
	destroyMenu(m)
	switch cmd {
	case cmdSmall, cmdMiddle, cmdBig:
		a.want, a.swapped = int(cmd), false
		remember("size", uint32(a.want))
	case cmdStartup:
		setStartup(!startup())
	case cmdSeen:
		a.filmed = !a.filmed
		remember("filmed", uint32(yes(a.filmed)))
		a.film()
	case cmdAway:
		a.leave()
	case cmdRest:
		a.setRest(!a.resting, a.every)
	case cmdLonger:
		a.setRest(true, a.every+5)
	case cmdShorter:
		a.setRest(true, a.every-5)
	case cmdBreak:
		a.nudge = true
	}
	if n := int(cmd) - cmdSuit; n >= 0 && n <= own {
		a.suit = n
		remember("outfit", uint32(n))
	}
	if n := int(cmd) - cmdEvery; n > 0 {
		a.setRest(true, n)
	}
}

// restMenu 「定时提醒」：开不开，坐多久动一次，还有「立即提醒」。
func (a *app) restMenu(tick func(bool) uintptr) uintptr {
	m, on := createMenu(), say("启用定时提醒", "Enable reminders")
	if a.resting && (a.mind.left > 0 || !a.mind.awake) {
		n := a.every // 刚打开，他还没走第一下：整段都还没过
		if a.mind.awake {
			n = min(n, int(a.mind.left/60)+1)
		}
		on += fmt.Sprintf(say("（下次：约 %s后）", " (next in about %s)"), long(n))
	}
	appendMenu(m, tick(a.resting), cmdRest, ptr(on))
	appendMenu(m, 0x800, 0, 0)
	every := []int{45, 60, 105}
	if !slices.Contains(every, a.every) {
		every = append(every, a.every)
		slices.Sort(every)
	}
	for _, n := range every {
		appendMenu(m, tick(a.every == n), uintptr(cmdEvery+n), ptr(say("每 ", "Every ")+long(n)))
	}
	appendMenu(m, tick(false), cmdLonger, ptr(say("间隔增加 5 分钟", "Increase by 5 minutes")))
	appendMenu(m, tick(false), cmdShorter, ptr(say("间隔减少 5 分钟", "Decrease by 5 minutes")))
	appendMenu(m, 0x800, 0, 0)
	appendMenu(m, 0, cmdBreak, ptr(say("立即提醒", "Remind me now")))
	return m
}

// long 多少分钟，写成「1 小时 45 分钟」。
func long(n int) string {
	h, m := n/60, n%60
	hours, minutes := fmt.Sprintf(say("%d 小时", "%d hour"), h), fmt.Sprintf(say("%d 分钟", "%d minute"), m)
	if english && h != 1 {
		hours += "s"
	}
	if english && m != 1 {
		minutes += "s"
	}
	switch {
	case h == 0:
		return minutes
	case m == 0:
		return hours
	}
	return hours + " " + minutes
}

func (a *app) setRest(on bool, every int) {
	a.resting, a.every = on, min(latest, max(soonest, every))
	remember("rest", uint32(yes(on)))
	remember("every", uint32(a.every))
}

// leave 收起来：他先跳回光里，再把鼠标换回去。
func (a *app) leave() {
	if a.leaving == 0 {
		a.leaving = max(a.now, 0.001)
	}
}

func wndProc(h uintptr, m uint32, w, l uintptr) uintptr {
	a := &me
	if h == a.host && a.host != 0 {
		switch m {
		case wmTray:
			if e := uint32(l) & 0xffff; (e == wmRButtonUp || e == wmLButtonUp) && !a.inMenu {
				a.menu()
			}
			return 0
		case wmTimer:
			if a.inMenu {
				a.tick()
			}
			return 0
		case wmAway, wmClose:
			if a.asking != 0 { // 问的那句话、菜单还开着就走不掉
				postMessage(a.asking, wmClose, 0, 0)
			} else if a.inMenu {
				endMenu()
			}
			a.leave()
			return 0
		case wmEndSession:
			if w != 0 {
				systemParams(0x57, 0, 0, 0)
			}
			return 0
		case wmSettingChange, wmDisplayChange, wmTheme: // 换分辨率、换主题：屏幕重新量，鼠标再看一眼
			clear(a.screens)
			a.checked = 0
		case a.taskbar:
			a.tray(0, "", "")
			return 0
		}
	}
	return defWindowProc(h, uintptr(m), w, l)
}

// ---------- 记住的事：大小、穿哪一身、截图里要不要有他、开机来不来问过没有。都在这个用户自己的注册表里 ----------
func remembered(name string, or, most int) int {
	if k, err := registry.OpenKey(registry.CURRENT_USER, regHome, registry.QUERY_VALUE); err == nil {
		defer k.Close()
		if v, _, err := k.GetIntegerValue(name); err == nil && v <= uint64(most) {
			return int(v)
		}
	}
	return or
}
func remember(name string, v uint32) {
	if k, _, err := registry.CreateKey(registry.CURRENT_USER, regHome, registry.SET_VALUE); err == nil {
		k.SetDWordValue(name, v)
		k.Close()
	}
}

// startup 开机时来不来。在任务管理器里关掉的也算不来：那边另记一笔，头一个数是单数就是关了。
func startup() bool {
	k, err := registry.OpenKey(registry.CURRENT_USER, regRun, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	if _, _, err = k.GetStringValue(regName); err != nil {
		return false
	}
	if k, err := registry.OpenKey(registry.CURRENT_USER, regApproved, registry.QUERY_VALUE); err == nil {
		defer k.Close()
		if v, _, err := k.GetBinaryValue(regName); err == nil && len(v) > 0 && v[0]&1 == 1 {
			return false
		}
	}
	return true
}

// settle 开机会自己来的，每次打开都把自己现在在哪重新记一遍，文件挪过也不怕。没答应过、关掉了的，不动它。
func settle() {
	if startup() {
		setStartup(true)
	}
}
func setStartup(on bool) bool {
	k, _, err := registry.CreateKey(registry.CURRENT_USER, regRun, registry.SET_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	if !on {
		return k.DeleteValue(regName) == nil
	}
	exe, err := os.Executable()
	if err != nil || k.SetStringValue(regName, `"`+exe+`"`) != nil {
		return false
	}
	if k, err := registry.OpenKey(registry.CURRENT_USER, regApproved, registry.SET_VALUE); err == nil {
		k.DeleteValue(regName)
		k.Close()
	}
	return true
}
