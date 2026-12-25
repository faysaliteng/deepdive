package main

import (
	"fmt"
	"os"
	"strconv"
)

// composited: does a program put the windows together, so that one can be see-through?
func composited(x *X) bool {
	b, err := x.Call(rq(23, 0).u32(x.Atom("_NET_WM_CM_S0")))
	return err == nil && len(b) >= 12 && le.Uint32(b[8:]) != 0
}

// windowMode changes one thing about a window of the app that Electron cannot: whether a click in it takes the keyboard away from the window in front
// (`--window <id> keys` or `nokeys`). It is the "input" hint every window manager reads.
func windowMode(args []string) int {
	if len(args) < 2 || (args[1] != "keys" && args[1] != "nokeys") {
		fmt.Fprintln(os.Stderr, "--window <id> keys|nokeys")
		return 2
	}
	id, err := strconv.ParseUint(args[0], 0, 32)
	if err != nil || id == 0 {
		return 2
	}
	x, err := dialX(displayName())
	if err != nil {
		return 1
	}
	defer x.c.Close()
	v := x.Prop(uint32(id), "WM_HINTS").u32s()
	for len(v) < 9 {
		v = append(v, 0)
	}
	v[0] |= 1
	v[1] = 0
	if args[1] == "keys" {
		v[1] = 1
	}
	x.SetProp32(uint32(id), "WM_HINTS", "WM_HINTS", v...)
	x.Sync()
	return 0
}
