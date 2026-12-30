package main

import (
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"os"
	"slices"
	"strings"
	"testing"
	"time"
)

// 和网页对一遍：同一条鼠标轨迹，这边画出来的每一张要和 node 那边（film.mjs 的画法）一格不差。
// 轨迹和标准答案由 ../same.mjs 存进 QICHI_SAME 这个文件夹；没有这个变量就跳过。
type shot struct {
	In   []float64    `json:"in"`
	Wins [][4]float64 `json:"wins"`
	Do   string       `json:"do"`
	Sum  int64        `json:"sum"` // -1 是只想不画
	Kind int          `json:"kind"`
	Menu bool         `json:"menu"`
}

func same(t *testing.T) []shot {
	dir := os.Getenv("QICHI_SAME")
	if dir == "" {
		t.Skip("没给轨迹")
	}
	b, err := os.ReadFile(dir + "/shots.json")
	if err != nil {
		t.Fatal(err)
	}
	var s []shot
	if err := json.Unmarshal(b, &s); err != nil {
		t.Fatal(err)
	}
	return s
}

func TestSameAsPage(t *testing.T) {
	shots, bad := same(t), 0
	var wins [][4]float64
	var menu bool
	var br *brain
	var a *art
	var f frame
	c := canvas{w: 700, h: 500, stride: 700 * 4, pix: make([]uint8, 700*500*4)}
	var spent time.Duration
	for i, s := range shots {
		if s.In[0] < 0.02 { // 新的一段：从头来
			var err error
			if br, err = newBrain(func(x, y float64) (float64, [4]float64, bool) {
				for i, r := range wins {
					if x >= r[0] && x < r[2] && y >= r[1] && y < r[3] {
						return float64(i + 1), r, menu
					}
				}
				return 0, [4]float64{}, false
			}); err != nil {
				t.Fatal(err)
			}
			if a, err = newArt(br.look, atlasPNG, atlasJSON); err != nil {
				t.Fatal(err)
			}
		}
		wins, menu = s.Wins, s.Menu
		in := input{now: s.In[0], x: s.In[1], y: s.In[2], scale: s.In[3], buttons: int(s.In[4]), kind: s.Kind, wheel: s.In[6], box: [4]float64{s.In[7], s.In[8], s.In[9], s.In[10]}, want: int(s.In[11]), away: s.In[12] > 0, hour: int(s.In[13]), month: int(s.In[14]), rest: s.In[15], quiet: s.In[16], brisk: s.In[17] > 0, full: s.In[18] > 0, work: [4]float64{s.In[19], s.In[20], s.In[21], s.In[22]}, date: int(s.In[23]), secs: s.In[24], power: int(s.In[25])}
		t0 := time.Now()
		if err := br.think(in, &f); err != nil {
			t.Fatal(i, err)
		}
		if s.Sum >= 0 {
			c.x0, c.y0 = f.x-350, f.y-350
			a.paint(&c, &f, int(in.scale))
		}
		spent += time.Since(t0)
		if w := br.what(); w != s.Do {
			t.Errorf("第 %d 张在做别的：%s，网页是 %s", i, w, s.Do)
			bad++
		}
		sum := uint32(2166136261)
		for _, v := range c.pix {
			if s.Sum < 0 {
				break
			}
			sum = (sum ^ uint32(v)) * 16777619
		}
		if s.Sum >= 0 && int64(sum) != s.Sum {
			bad++
			if bad < 4 {
				img := image.NewNRGBA(image.Rect(0, 0, c.w, c.h))
				for y := 0; y < c.h; y++ {
					for x := 0; x < c.w; x++ {
						p := c.pix[y*c.stride+x*4:]
						img.Set(x, y, color.RGBA{p[2], p[1], p[0], p[3]})
					}
				}
				o, _ := os.Create(os.Getenv("QICHI_SAME") + "/bad.png")
				png.Encode(o, img)
				o.Close()
				t.Errorf("第 %d 张画得不一样（%s）", i, s.Do)
			}
		}
		if bad > 12 {
			t.Fatal("太多了，先看前面几张")
		}
	}
	t.Logf("%d 张都一样，想一次加画一次平均 %v", len(shots), spent/time.Duration(len(shots)))
}

// 每一身都穿一遍，把每一张都画一次：图没丢、没出界、颜色认得，动作还是那些动作。
func TestSuits(t *testing.T) {
	br, err := newBrain(func(x, y float64) (float64, [4]float64, bool) { return 0, [4]float64{}, false })
	if err != nil {
		t.Fatal(err)
	}
	c, frames := canvas{w: 400, h: 400, stride: 400 * 4, pix: make([]uint8, 400*400*4)}, 0
	at := 0.0
	for n, s := range suits {
		if s.name == "" {
			continue
		}
		pic, table, err := suitOf(n)
		if err != nil {
			t.Fatal(s.name, err)
		}
		a, err := newArt(br.look, pic, table)
		if err != nil {
			t.Fatal(s.name, err)
		}
		if err := br.wear(s.file, table); err != nil {
			t.Fatal(s.name, err)
		}
		if n == 0 {
			frames = len(a.rects)
		} else if len(a.rects) != frames || len(a.lids) == 0 {
			t.Fatal(s.name, "张数不对", len(a.rects), frames)
		}
		for k := 0; k < len(a.rects)/6; k++ {
			f := frame{f: k, x: 200, y: 300}
			a.paint(&c, &f, 2)
			if c.used == (box{}) {
				t.Fatal(s.name, "第几张是空的", k)
			}
		}
		// 钻进光里半秒，换上，跳出来：要转一圈，然后去做这一身爱做的事
		var f frame
		turned, did := map[float64]bool{}, map[string]bool{}
		// 闲下来做什么是洗过牌的，一回轮不到就挪一下鼠标把他叫醒，再等一回
		his := [][]string{{"rock"}, {"palm", "crouch"}, {"scan", "stretch"}, {"place", "warm", "sneeze"}, {"rubeye", "yawn"}, {"fan", "swing"}, {}, {"lampup"}, {"wave", "offer"}, {}, {}, {"nope"}}[n]
		likes := func() bool { return slices.ContainsFunc(his, func(k string) bool { return did[k] }) }
		for i := 0; i < 60*70 || (i < 60*70*6 && !likes()); i++ {
			at += 1.0 / 60
			if err := br.think(input{now: at, x: 200 + 60*float64(i/(60*70)%2), y: 200, scale: 2, box: [4]float64{0, 0, 1000, 1000}, work: [4]float64{0, 0, 1000, 952}, hour: 12, month: 5, quiet: -1, brisk: true, away: i < 30}, &f); err != nil {
				t.Fatal(s.name, err)
			}
			a.paint(&c, &f, 2)
			if i < 60*4 {
				turned[float64(f.f)] = true
			}
			_, what, _ := strings.Cut(br.what(), " ")
			did[what] = true
		}
		if n > 0 && len(turned) < 20 {
			t.Error(s.name, "没转一圈", len(turned))
		}
		if !likes() {
			t.Error(s.name, "没做他爱做的事", did)
		}
	}
	t.Logf("%d 身，每身 %d 张", len(suits), frames/6)
}
