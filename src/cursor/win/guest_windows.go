package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"hash/fnv"
	"image/png"
	"math"
	"os"
	"path/filepath"
	"regexp"
)

// 客人：照 kit/ 里的说明捏好的角色，拍出来是两个文件，角色.png 和 角色.json。放在程序旁边，屏幕上的就换成他；
// 文件又换了新的，他钻进光里，出来就是新的样子。拿走这两个文件，栖迟回来。
type guest struct {
	here, fresh bool   // 有没有；是不是刚换过文件
	name        string // 他叫什么
	mark, seen  uint32 // 请进来的是哪一份；上一眼看见的是哪一份
	bad         uint32 // 哪一份读不出来，说过一次就不再说
	pic, table  []byte
}

// visit 一秒看一眼程序旁边。同一份连着看见两回才读：可能正写到一半。
func (a *app) visit() {
	g := &a.guest
	pic, table, mark := beside()
	if mark == 0 {
		g.here, g.mark, g.seen = false, 0, 0
		return
	}
	if mark == g.mark || mark == g.bad {
		return
	}
	if mark != g.seen && a.now > 1 {
		g.seen = mark
		return
	}
	p, err := os.ReadFile(pic)
	t, err2 := os.ReadFile(table)
	name := ""
	if err = errors.Join(err, err2); err == nil {
		name, err = fits(p, t)
	}
	if err != nil {
		g.bad = mark
		a.note("角色没读出来：" + err.Error())
		if a.host != 0 {
			a.tray(1, say("角色文件读取失败", "Couldn't load the character file"), err.Error())
		}
		return
	}
	g.here, g.fresh, g.name, g.mark, g.pic, g.table = true, a.on == own && g.mark != mark, name, mark, p, t
	if uint32(remembered("guest", 0, math.MaxUint32)) != mark { // 新来的，直接换上；以后在菜单里挑过别的，就听你的
		a.suit = own
		remember("outfit", own)
		remember("guest", mark)
	}
}

// invite 换成客人。
func (a *app) invite() error {
	art, err := newArt(a.mind.look, a.guest.pic, a.guest.table)
	if err == nil {
		err = a.mind.wear("guest", a.guest.table)
	}
	if err == nil {
		a.art, a.drawn = art, false
	}
	return err
}

// beside 程序旁边有没有那两个文件。名字中文英文都认。
func beside() (pic, table string, mark uint32) {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	for _, n := range []string{"角色", "character"} {
		pic, table = filepath.Join(filepath.Dir(exe), n+".png"), filepath.Join(filepath.Dir(exe), n+".json")
		a, err1 := os.Stat(pic)
		b, err2 := os.Stat(table)
		if err1 == nil && err2 == nil {
			h := fnv.New32a()
			fmt.Fprint(h, a.Size(), a.ModTime().UnixNano(), b.Size(), b.ModTime().UnixNano())
			return pic, table, h.Sum32() | 1
		}
	}
	return "", "", 0
}

// later 后来才加的动作（brain.js 里的 LATER，main_test.go 会对一遍）。用老一版白模拍的角色没有这些，照样能用，只是少演几段。
var later = regexp.MustCompile(`^(flop|tuck|lie|roll|squat|marvel|puppet|scoot|climb|scrabble|mount|fish|slide|latch|shin|count|coil|blast|greet|plop|admire|rattle|dazzle)$|_`)

// fits 这一份能不能用：最早就有的动作一个不能少，每个动作的图都在，图要读得开。
func fits(pic, table []byte) (string, error) {
	type book struct {
		Name  string `json:"name"`
		Moves map[string]struct {
			At   int             `json:"at"`
			N    int             `json:"n"`
			Dirs json.RawMessage `json:"dirs"`
		} `json:"moves"`
		Rects []int            `json:"rects"`
		Hang  []int            `json:"hang"`
		Lids  map[string][]int `json:"lids"`
	}
	var his, ours book
	if json.Unmarshal(table, &his) != nil {
		return "", errors.New(say("character.json 已损坏，请重新生成。", "character.json is damaged. Generate it again."))
	}
	json.Unmarshal(atlasJSON, &ours)
	other := errors.New(say("角色文件与当前版本不兼容，请使用相同版本的工具重新生成。", "This character file isn't compatible with this version. Generate it again with the same version of the kit."))
	all := len(his.Hang) / 3
	if all == 0 || len(his.Rects) < all*6 || his.Lids == nil {
		return "", other
	}
	for k, m := range ours.Moves {
		o, ok := his.Moves[k]
		if !ok && later.MatchString(k) {
			continue
		}
		if !ok || o.N < 1 || !bytes.Equal(o.Dirs, m.Dirs) {
			return "", other
		}
		ways := 0
		if json.Unmarshal(o.Dirs, &ways) != nil { // 不是一个数，就是写明了朝哪几边
			var list []float64
			json.Unmarshal(o.Dirs, &list)
			ways = len(list)
		}
		if o.At < 0 || o.At+ways*o.N > all {
			return "", other
		}
	}
	c, err := png.DecodeConfig(bytes.NewReader(pic))
	if err != nil {
		return "", errors.New(say("无法打开 character.png。", "Couldn't open character.png."))
	}
	for i := 0; i+3 < len(his.Rects); i += 6 {
		if r := his.Rects[i:]; r[0] < 0 || r[1] < 0 || r[0]+r[2] > c.Width || r[1]+r[3] > c.Height {
			return "", errors.New(say("character.png 与 character.json 不匹配，请使用同一次生成的两个文件。", "character.png and character.json don't match. Use two files generated together."))
		}
	}
	name := []rune(his.Name)
	return string(name[:min(len(name), 24)]), nil
}
