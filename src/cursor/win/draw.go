package main

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"image"
	"image/png"
	"math"
	"strconv"
	"strings"
)

//go:embed atlas.png
var atlasPNG []byte

type ink [4]uint8 // 蓝绿红透明，颜色先乘过透明度，Windows 的透明窗口要的就是这个样子

// art 所有小图。先后和颜色照网页里的画法，一格不差。
type art struct {
	pix    []uint8
	stride int
	inks   [256]ink
	rects  []int
	lids   map[int][]int
	skin   []ink
	bits   []stamp
	puff   []bool // 画在他身后的
	lights []light
	names  map[byte]ink
}
type stamp struct {
	w, h int
	pix  []ink
}

func newArt(l looks, pic, table []byte) (*art, error) {
	img, err := png.Decode(bytes.NewReader(pic))
	if err != nil {
		return nil, err
	}
	p := img.(*image.Paletted)
	a := &art{pix: p.Pix, stride: p.Stride, lids: map[int][]int{}, names: map[byte]ink{}, lights: l.Lights}
	for i, c := range p.Palette {
		r, g, b, al := c.RGBA()
		a.inks[i] = ink{uint8(b >> 8), uint8(g >> 8), uint8(r >> 8), uint8(al >> 8)}
	}
	var book struct {
		Rects []int            `json:"rects"`
		Lids  map[string][]int `json:"lids"`
		Skin  [][3]uint8       `json:"skin"`
	}
	if err := json.Unmarshal(table, &book); err != nil {
		return nil, err
	}
	a.rects = book.Rects
	for k, v := range book.Lids {
		n, _ := strconv.Atoi(k)
		a.lids[n] = v
	}
	for _, c := range book.Skin {
		a.skin = append(a.skin, ink{c[2], c[1], c[0], 255})
	}
	for k, v := range l.Ink {
		n, _ := strconv.ParseUint(v[1:], 16, 32)
		a.names[k[0]] = ink{uint8(n), uint8(n >> 8), uint8(n >> 16), 255}
	}
	for i, rows := range l.Bits {
		a.bits = append(a.bits, a.stamp(rows))
		a.puff = append(a.puff, strings.HasPrefix(l.Names[i], "puff") || strings.HasPrefix(l.Names[i], "_"))
	}
	return a, nil
}

func (a *art) stamp(rows []string) stamp {
	s := stamp{w: len(rows[0]), h: len(rows)}
	for _, r := range rows {
		for x := 0; x < s.w; x++ {
			s.pix = append(s.pix, a.names[r[x]])
		}
	}
	return s
}

// canvas 一块透明的画布：左上角在屏幕的 x0,y0。used 是上一张画在画布的哪一块，画新的之前只擦那一块。
type canvas struct {
	x0, y0, w, h, stride int
	pix                  []uint8
	used                 box
}

func (c *canvas) clear() {
	for y := c.used.y0; y < c.used.y1; y++ {
		clear(c.pix[y*c.stride+c.used.x0*4 : y*c.stride+c.used.x1*4])
	}
	c.used = box{}
}

// place 屏幕上的这一块在画布里是哪一块，出去的部分不算。
func (c *canvas) place(b box) box {
	b = box{max(b.x0-c.x0, 0), max(b.y0-c.y0, 0), min(b.x1-c.x0, c.w), min(b.y1-c.y0, c.h)}
	if b.x0 >= b.x1 || b.y0 >= b.y1 {
		return box{}
	}
	return b
}

// cell 填一块 n×m 的真像素。al 不到 1 就和底下的混在一起。
func (c *canvas) cell(x, y, n, m int, k ink, al float64) {
	x, y = x-c.x0, y-c.y0
	x1, y1 := min(x+n, c.w), min(y+m, c.h)
	x, y = max(x, 0), max(y, 0)
	if x >= x1 || y >= y1 {
		return
	}
	if al >= 1 && k[3] == 255 {
		for ; y < y1; y++ {
			row := c.pix[y*c.stride+x*4 : y*c.stride+x1*4]
			for i := 0; i < len(row); i += 4 {
				row[i], row[i+1], row[i+2], row[i+3] = k[0], k[1], k[2], 255
			}
		}
		return
	}
	keep := 1 - al // 这些颜色自己都是不透明的，只看 al
	for ; y < y1; y++ {
		row := c.pix[y*c.stride+x*4 : y*c.stride+x1*4]
		for i := range row {
			row[i] = uint8(math.Round(float64(k[i&3])*al + float64(row[i])*keep))
		}
	}
}

func (a *art) pic(c *canvas, f, x, y, s int) {
	r := a.rects[f*6 : f*6+6]
	for j := 0; j < r[3]; j++ {
		row := a.pix[(r[1]+j)*a.stride+r[0]:]
		for i := 0; i < r[2]; {
			k, i0 := row[i], i
			for i++; i < r[2] && row[i] == k; i++ {
			}
			if k != 0 {
				c.cell(x+(r[4]+i0)*s, y+(r[5]+j)*s, (i-i0)*s, s, a.inks[k], 1)
			}
		}
	}
}

func (a *art) stick(c *canvas, b bit, s int) {
	p := a.bits[b.art]
	for j := 0; j < p.h; j++ {
		for i := 0; i < p.w; i++ {
			if k := p.pix[j*p.w+i]; k[3] > 0 {
				c.cell(b.x+(i-p.w/2)*s, b.y+(j-p.h/2)*s, s, s, k, b.a)
			}
		}
	}
}

type box struct{ x0, y0, x1, y1 int }

func (b *box) add(x, y, w, h int) {
	if w <= 0 || h <= 0 {
		return
	}
	if b.x1 == b.x0 {
		*b = box{x, y, x + w, y + h}
		return
	}
	b.x0, b.y0, b.x1, b.y1 = min(b.x0, x), min(b.y0, y), max(b.x1, x+w), max(b.y1, y+h)
}

// around 这一刻画的东西一共占多大一块屏幕。
func (a *art) around(d *frame, s int) (b box) {
	pic := func(f, x, y int) {
		r := a.rects[f*6 : f*6+6]
		b.add(x+r[4]*s, y+r[5]*s, r[2]*s, r[3]*s)
	}
	if d.f >= 0 {
		pic(d.f, d.x, d.y)
	}
	if d.lamp {
		pic(d.lf, d.lx, d.ly)
		if d.lg >= 0 {
			pic(d.lg, d.lx, d.ly)
		}
	}
	if w := int(math.Round(d.sw)); w > 0 {
		b.add(d.sx-w*s, d.sy-3*s, 2*w*s, 6*s)
	}
	for _, q := range d.bits[:d.n] {
		p := a.bits[q.art]
		b.add(q.x-p.w/2*s, q.y-p.h/2*s, p.w*s, p.h*s)
	}
	return
}

var shade = ink{40, 14, 16, 255}

// paint 先影子，再灰，再灯，再他，再眼皮，再盖上灯身子，最后火星汗珠音符。
func (a *art) paint(c *canvas, d *frame, s int) {
	c.clear()
	c.used = c.place(a.around(d, s))
	for j := -3; j < 3; j++ {
		q := (float64(j) + 0.5) / 3
		w := int(math.Floor(d.sw*math.Sqrt(1-q*q) + 0.5))
		c.cell(d.sx-w*s, d.sy+j*s, 2*w*s, s, shade, 0.29)
	}
	for _, b := range d.bits[:d.n] {
		if a.puff[b.art] {
			a.stick(c, b, s)
		}
	}
	if d.lamp {
		a.pic(c, d.lf, d.lx, d.ly, s)
	}
	if d.f >= 0 {
		a.pic(c, d.f, d.x, d.y, s)
	}
	if d.shut {
		l := a.lids[d.f]
		for i := 0; i+2 < len(l); i += 3 {
			c.cell(d.x+l[i]*s, d.y+l[i+1]*s, s, s, a.skin[l[i+2]], 1)
		}
	}
	if d.lamp && d.lg >= 0 {
		a.pic(c, d.lg, d.lx, d.ly, s)
	}
	for _, b := range d.bits[:d.n] {
		if !a.puff[b.art] {
			a.stick(c, b, s)
		}
	}
}

// pointer 这一种光标的那点光，画在 n×n 的透明图里，尽量按 s 倍放大，放不下就小一点。回来的是图和点到的那个像素。
func (a *art) pointer(kind, n, s int) (pix []uint8, x, y int) {
	l := a.lights[kind]
	p := a.stamp(l.Rows)
	s = max(1, min(s, n/max(p.w, p.h)))
	c := canvas{w: n, h: n, stride: n * 4, pix: make([]uint8, n*n*4)}
	for i, k := range p.pix {
		if k[3] > 0 {
			c.cell(i%p.w*s, i/p.w*s, s, s, k, 1)
		}
	}
	return c.pix, l.X*s + s/2, l.Y*s + s/2
}

// samples 衣柜里的小样：每一身正面站着的那一张，裁成一样大，放大 s 倍。给右下角的菜单用。
func samples(s int) (all [][]uint8, w, h int, err error) {
	img, err := png.Decode(bytes.NewReader(closetPNG))
	if err != nil {
		return nil, 0, 0, err
	}
	const cw, ch = 46, 58 // closet.mjs 里一格多大
	b, rows := box{cw, ch, 0, 0}, img.Bounds().Dy()/ch
	at := func(n, x, y int) (uint8, uint8, uint8, bool) {
		r, g, l, a := img.At(x, n*ch+y).RGBA()
		return uint8(r >> 8), uint8(g >> 8), uint8(l >> 8), a > 0
	}
	for n := range rows {
		for y := range ch {
			for x := range cw {
				if _, _, _, ok := at(n, x, y); ok {
					b = box{min(b.x0, x), min(b.y0, y), max(b.x1, x+1), max(b.y1, y+1)}
				}
			}
		}
	}
	w, h = (b.x1-b.x0+2)*s, (b.y1-b.y0+2)*s
	for n := range rows {
		px := make([]uint8, w*h*4)
		for y := s; y < h-s; y++ {
			for x := s; x < w-s; x++ {
				if r, g, l, ok := at(n, b.x0+x/s-1, b.y0+y/s-1); ok {
					copy(px[(y*w+x)*4:], []uint8{l, g, r, 255})
				}
			}
		}
		all = append(all, px)
	}
	return
}
