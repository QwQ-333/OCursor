package main

import (
	"encoding/json"
	"strings"
	"testing"
)

// 老一版白模拍的角色少了后来加的动作，照样要收；缺了走路这种最早就有的，就不收。
func TestOlderGuest(t *testing.T) {
	if !strings.Contains(brainJS, "LATER = /"+strings.ReplaceAll(later.String(), "/", `\/`)+"/") {
		t.Error("后来才加的动作，brain.js 和这里写的不一样")
	}
	drop := func(gone func(string) bool) []byte {
		var book map[string]any
		if err := json.Unmarshal(atlasJSON, &book); err != nil {
			t.Fatal(err)
		}
		moves := book["moves"].(map[string]any)
		for k := range moves {
			if gone(k) {
				delete(moves, k)
			}
		}
		b, _ := json.Marshal(book)
		return b
	}
	if _, err := fits(atlasPNG, atlasJSON); err != nil {
		t.Error("他自己都不收：", err)
	}
	if _, err := fits(atlasPNG, drop(later.MatchString)); err != nil {
		t.Error("老角色不收：", err)
	}
	if _, err := fits(atlasPNG, drop(func(k string) bool { return k == "walk" })); err == nil {
		t.Error("不会走路的也收了")
	}
}
