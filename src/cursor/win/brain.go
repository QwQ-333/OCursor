package main

import (
	"embed"
	"encoding/binary"
	"encoding/json"
	"math"

	"github.com/dop251/goja"
)

// 他脑子里想什么，全在 brain.js：和预览网页是同一份，一个字不差（../build.mjs 拼出来的）。
// 这里只管把鼠标的情况告诉它，把它的回答拿回来。两边都写在同一块内存里，不来回打包。

//go:embed brain.js
var brainJS string

//go:embed atlas.json
var atlasJSON []byte

//go:embed suits
var closet embed.FS

//go:embed closet.png
var closetPNG []byte

// 衣柜：第几身，次序就是记下来的编号。空着的 6 号是「看时候自己换」，9 号、10 号也另有用处（见 main_windows.go），早就记在别人电脑里了，不能挪。
var suits = []struct{ file, name, en string }{{"", "日常", "Everyday"}, {"rain", "雨衣", "Raincoat"}, {"cape", "斗篷", "Cape"}, {"winter", "冬装", "Winter"}, {"nap", "睡衣", "Pajamas"}, {"summer", "夏装", "Summer"}, {}, {"gown", "终章", "Finale"}, {"festive", "新年", "New Year"}, {}, {}, {"dino", "恐龙睡衣", "Dinosaur pajamas"}}

// suitOf 这一身的大图和那张表。
func suitOf(n int) (pic, table []byte, err error) {
	if n <= 0 || n >= len(suits) || suits[n].file == "" {
		return atlasPNG, atlasJSON, nil
	}
	if pic, err = closet.ReadFile("suits/" + suits[n].file + ".png"); err == nil {
		table, err = closet.ReadFile("suits/" + suits[n].file + ".json")
	}
	return
}

// 点名要他做的事。enter 是从光里跳出来，程序刚开、鼠标藏了一会儿又回来的时候用；break 是「现在就动一下」；后面那些只给自己对答案用。
var wants = []string{"", "enter", "swing", "warm", "sneeze", "crouch", "kick", "rock", "stretch", "yawn", "sit", "nod", "sleep", "break",
	"view", "music", "outing", "gym", "read", "book", "drink", "shine", "juggle", "firefly", "butterfly", "fallen", "rain", "snow", "snowman", "fanning", "orbit", "sparkler", "eyes", "far", "roof", "give", "hello", "chase", "bed", "climb", "fish", "shadow", "newyear", "dim"}

const wantEnter, wantBreak = 1, 13

// 光标的种类，次序就是说给 brain.js 听的编号。
var kinds = []string{"arrow", "hand", "text", "wait", "busy", "no", "ns", "we", "nwse", "nesw", "move", "cross", "help", "up", "pen"}

const glue = `(function (json, mem, at) {
  const F = new Float64Array(mem), book = JSON.parse(json), kinds = KINDS, wants = WANTS, step = qichi(book), bits = Object.keys(BITS), no = new Map(bits.map((k, i) => [k, i]));
  const q = { box: [0, 0, 0, 0], work: [0, 0, 0, 0], at(x, y) { F[20] = x; F[21] = y; const id = at(); return id ? { id, r: [F[22], F[23], F[24], F[25]], menu: F[26] > 0 } : null; } };
  return [() => {
    q.now = F[0]; q.x = F[1]; q.y = F[2]; q.scale = F[3]; q.buttons = F[4]; q.kind = kinds[F[5]]; q.wheel = F[6]; for (let i = 0; i < 4; i++) { q.box[i] = F[7 + i]; q.work[i] = F[27 + i]; } q.hour = F[11]; q.want = wants[F[12]] || null; q.away = F[13] > 0; q.month = F[14]; q.rest = F[15]; q.quiet = F[16] < 0 ? undefined : F[16]; q.brisk = F[17] > 0; q.full = F[18] > 0; q.date = F[19]; q.secs = F[31]; q.power = F[368];
    const d = step(q), L = d.lamp; F[45] = d.scene ? 1 : 0; F[46] = step.left(q.rest); F[32] = d.f; F[33] = d.x; F[34] = d.y; F[35] = d.shadow[0]; F[36] = d.shadow[1]; F[37] = d.shadow[2]; F[38] = d.shut ? 1 : 0; F[39] = L ? 1 : 0; if (L) { F[40] = L.f; F[41] = L.g; F[42] = L.x; F[43] = L.y; } const n = Math.min(80, d.bits.length); F[44] = n;
    for (let i = 0; i < n; i++) { const b = d.bits[i], o = 48 + i * 4; F[o] = no.get(b[0]); F[o + 1] = b[1]; F[o + 2] = b[2]; F[o + 3] = b[3]; } q.last = d;
  }, () => q.last ? q.last.mode + ' ' + q.last.doing : '', JSON.stringify({ lights: kinds.map((k) => LIGHTS[k]), bits: bits.map((k) => BITS[k]), names: bits, ink: INK }), (json, name) => step.wear(JSON.parse(json), name)];
})`

const memory = 48 + 80*4 + 1

type brain struct {
	mem   []byte
	step  goja.Callable
	doing goja.Callable
	dress goja.Callable
	look  looks
	vm    *goja.Runtime
	busy  bool    // 正演着一段
	left  float64 // 离下一次「定时提醒」还有几秒，关着是 -1
	awake bool    // 走过第一下了；没走过，上面那个数还不能信
}

// 光、灰、火星长什么样，也从 brain.js 里拿。
type looks struct {
	Lights []light           `json:"lights"`
	Bits   [][]string        `json:"bits"`
	Names  []string          `json:"names"`
	Ink    map[string]string `json:"ink"`
}
type light struct {
	Rows []string
	X, Y int
}

func (l *light) UnmarshalJSON(b []byte) error {
	return json.Unmarshal(b, &[]any{&l.Rows, &l.X, &l.Y})
}

type input struct {
	now, x, y, scale float64
	buttons, kind    int
	wheel            float64
	box, work        [4]float64 // 整块屏幕；去掉任务栏还剩哪一块
	hour, want       int
	away             bool
	month            int
	date             int // 今天几月几号，写成 20261231；secs 是从零点起过了几秒：除夕倒数用
	secs             float64
	power            int     // 没插电的时候还剩百分之几；插着电、没有电池都是 -1
	rest, quiet      float64 // 坐多少秒就起来动一动，0 是关着；鼠标和键盘多少秒没人碰了，不知道就写 -1
	brisk, full      bool    // brisk 给演示用，隔几秒就来一件；full 是正开着全屏的东西，正在演的也收掉
}

func newBrain(windowAt func(x, y float64) (id float64, r [4]float64, menu bool)) (*brain, error) {
	b, vm := &brain{mem: make([]byte, memory*8)}, goja.New()
	b.vm = vm
	names, _ := json.Marshal(kinds)
	asks, _ := json.Marshal(wants)
	if _, err := vm.RunString(brainJS); err != nil {
		return nil, err
	}
	made, err := vm.RunString(replaceOnce(replaceOnce(glue, "KINDS", string(names)), "WANTS", string(asks)))
	if err != nil {
		return nil, err
	}
	build, _ := goja.AssertFunction(made)
	at := func(goja.FunctionCall) goja.Value {
		id, r, menu := windowAt(b.get(20), b.get(21))
		b.set(26, yes(menu))
		for i, v := range r {
			b.set(22+i, v)
		}
		return vm.ToValue(id)
	}
	got, err := build(nil, vm.ToValue(string(atlasJSON)), vm.ToValue(vm.NewArrayBuffer(b.mem)), vm.ToValue(at))
	if err != nil {
		return nil, err
	}
	three := got.ToObject(vm)
	b.step, _ = goja.AssertFunction(three.Get("0"))
	b.doing, _ = goja.AssertFunction(three.Get("1"))
	b.dress, _ = goja.AssertFunction(three.Get("3"))
	return b, json.Unmarshal([]byte(three.Get("2").String()), &b.look)
}

func replaceOnce(s, a, b string) string {
	for i := 0; i+len(a) <= len(s); i++ {
		if s[i:i+len(a)] == a {
			return s[:i] + b + s[i+len(a):]
		}
	}
	return s
}

func (b *brain) get(i int) float64 {
	return math.Float64frombits(binary.LittleEndian.Uint64(b.mem[i*8:]))
}
func (b *brain) set(i int, v float64) {
	binary.LittleEndian.PutUint64(b.mem[i*8:], math.Float64bits(v))
}
func yes(v bool) float64 {
	if v {
		return 1
	}
	return 0
}

type bit struct {
	art, x, y int
	a         float64
}

// frame 这一刻画什么：哪一张小图、脚底在哪、灯、影子、旁边飘着的。
type frame struct {
	f, x, y        int
	sx, sy         int
	sw             float64
	shut, lamp     bool
	lf, lg, lx, ly int
	n              int
	bits           [80]bit
}

func (b *brain) think(in input, out *frame) error {
	for i, v := range []float64{in.now, in.x, in.y, in.scale, float64(in.buttons), float64(in.kind), in.wheel, in.box[0], in.box[1], in.box[2], in.box[3], float64(in.hour), float64(in.want), yes(in.away), float64(in.month), in.rest, in.quiet, yes(in.brisk), yes(in.full), float64(in.date)} {
		b.set(i, v)
	}
	for i, v := range in.work {
		b.set(27+i, v)
	}
	b.set(31, in.secs)
	b.set(368, float64(in.power))
	if _, err := b.step(nil); err != nil {
		return err
	}
	g := func(i int) int { return int(math.Round(b.get(i))) }
	*out = frame{f: g(32), x: g(33), y: g(34), sx: g(35), sy: g(36), sw: b.get(37), shut: b.get(38) > 0, lamp: b.get(39) > 0, n: g(44)}
	b.busy, b.left, b.awake = b.get(45) > 0, b.get(46), true
	if out.lamp {
		out.lf, out.lg, out.lx, out.ly = g(40), g(41), g(42), g(43)
	}
	for i := 0; i < out.n; i++ {
		o := 48 + i*4
		out.bits[i] = bit{g(o), g(o + 1), g(o + 2), b.get(o + 3)}
	}
	return nil
}

// wear 换一身：动作全一样，换的是那一套小图各在哪，和他闲下来爱做什么。
func (b *brain) wear(name string, table []byte) error {
	_, err := b.dress(nil, b.vm.ToValue(string(table)), b.vm.ToValue(name))
	return err
}

func (b *brain) what() string {
	v, err := b.doing(nil)
	if err != nil {
		return err.Error()
	}
	return v.String()
}
