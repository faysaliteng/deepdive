package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// These need no desktop: `go test ./...` on any Linux computer.

func TestWordsNoReflexMayClick(t *testing.T) {
	out, err := exec.Command("node", "-e", "process.stdout.write(require('../../../src/gate').neverWords())").Output()
	if err != nil {
		t.Skip("Node.js is not here")
	}
	e := neverOf(string(out))
	for _, name := range []string{"Pay now", "Buy now", "Delete account"} {
		if !isNever(e, name) {
			t.Errorf("a reflex would click %q", name)
		}
	}
	for _, name := range []string{"Start", "Next page", "Blue", "5"} {
		if isNever(e, name) {
			t.Errorf("a reflex would stay away from %q", name)
		}
	}
}

func TestCoveredParts(t *testing.T) {
	box := Rect{0, 0, 200, 100}
	if l := uncovered(box, []Rect{{-50, -50, 400, 300}}, 1); len(l) != 0 {
		t.Errorf("wholly covered, still in sight: %v", l)
	}
	area := 0
	for _, r := range uncovered(box, []Rect{{100, -50, 200, 300}}, 1) {
		area += r.W * r.H
	}
	if area < 100*100 || area > 120*100 { // the edge of a window can be see-through, so a little more counts as in sight
		t.Errorf("half covered, %d points in sight", area)
	}
}

func TestLettersAndTheirNames(t *testing.T) {
	for r, want := range map[rune]uint32{'a': 'a', 'ß': 0xdf, '€': 0x20ac, 'я': 0x6d1, '你': 0x1004f60} {
		ok := false
		for _, s := range symsOf(r) {
			ok = ok || s == want
		}
		if !ok {
			t.Errorf("%c has the names %x, not %x", r, symsOf(r), want)
		}
	}
}

func TestDesktopFile(t *testing.T) {
	f := filepath.Join(t.TempDir(), "x.desktop")
	os.WriteFile(f, []byte("[Desktop Entry]\nType=Application\nName=Files\nName[de]=Dateien\nExec=files %U\n\n[Desktop Action new]\nName=New window\nExec=files --new\n"), 0o600)
	e, ok := readEntry(f, "x.desktop")
	if !ok || e.Name != "Files" || e.ID != "x" || strings.Join(e.Names, ",") != "Files,Dateien" || !strings.HasPrefix(e.Exec, "files") || strings.Contains(e.Exec, "--new") {
		t.Errorf("%v %+v", ok, e)
	}
}

func TestMessageBusValues(t *testing.T) {
	e := &enc{}
	e.value("a{sv}", map[string]Variant{"token": {"s", "x1"}})
	d := &dec{b: e.b}
	v, _ := d.value("a{sv}")
	if m, _ := v.(map[string]any); m["token"] != "x1" {
		t.Errorf("came back as %v", v)
	}
}

func TestPlainRequests(t *testing.T) {
	if r := answerTo(D{"id": 7.0, "cmd": "ping"}); r["ok"] != true || r["id"] != 7.0 || r["platform"] != "linux" {
		t.Errorf("%v", r)
	}
	t.Setenv("DISPLAY", "")
	t.Setenv("WAYLAND_DISPLAY", "")
	t.Setenv("XDG_SESSION_TYPE", "")
	if r := answerTo(D{"cmd": "click", "x": 1.0, "y": 1.0}); r["ok"] != false || r["code"] != "no_display" {
		t.Errorf("without a desktop: %v", r)
	}
	if c := check(); c["session"] != "none" || c["note"] == "" {
		t.Errorf("without a desktop: %v", c)
	}
}
