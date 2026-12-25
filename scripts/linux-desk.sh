#!/bin/sh
# Runs a command on a small Linux desktop of its own, for tests on a machine without a screen: an X server in memory (Xvfb), a light window manager
# (Openbox) and a session bus, over which the accessibility service starts by itself. Nothing of a desktop that is there already is touched.
#   sh scripts/linux-desk.sh node test/linux-live.js pictures      (needs: xvfb openbox dbus at-spi2-core x11-utils)
# Where gnome-keyring is installed, this desktop has a keyring of its own, which is open as after signing in. KEYRING=new: there is none yet, as for
# somebody who was signed in without a password, so the first program that wants to keep a secret makes the system ask for one.
set -eu
if [ "${1:-}" = --inside ]; then
  shift; exec 2>&4 4>&- # what the command itself has to say is said again; the services of the bus stay quiet
  openbox >/dev/null 2>&1 & wm=$!
  # The keyring lies in folders of its own, so that the person's is not touched.
  ring=
  if command -v gnome-keyring-daemon >/dev/null 2>&1; then
    way=--unlock; [ "${KEYRING:-open}" != new ] || way=
    mkdir -p "$DESK_DIR/data" "$DESK_DIR/run"; chmod 700 "$DESK_DIR/run"
    printf 'only for this test' | XDG_DATA_HOME="$DESK_DIR/data" gnome-keyring-daemon --foreground --components=secrets --control-directory="$DESK_DIR/run" $way >/dev/null 2>&1 & ring=$!
    i=0; while [ $i -lt 50 ] && ! dbus-send --session --print-reply --dest=org.freedesktop.DBus /org/freedesktop/DBus org.freedesktop.DBus.NameHasOwner string:org.freedesktop.secrets 2>/dev/null | grep -q true; do i=$((i + 1)); sleep 0.1; done
  fi
  # A window manager is there when it has put its name on the root window.
  i=0; while [ $i -lt 100 ] && ! xprop -root _NET_SUPPORTING_WM_CHECK 2>/dev/null | grep -q 'window id'; do i=$((i + 1)); sleep 0.1; done
  code=0; "$@" || code=$?
  kill $wm $ring 2>/dev/null || true
  exit $code
fi
[ $# -gt 0 ] || { echo "Which command? sh scripts/linux-desk.sh <command> [arguments]" >&2; exit 2; }
for p in Xvfb openbox dbus-run-session xprop; do command -v $p >/dev/null 2>&1 || { echo "$p is missing: sudo apt install xvfb openbox dbus at-spi2-core x11-utils" >&2; exit 2; }; done
dir=$(mktemp -d); server=
end() { [ -z "$server" ] || kill "$server" 2>/dev/null || true; rm -rf "$dir"; }
trap end EXIT; trap 'exit 130' INT TERM
: > "$dir/number"
Xvfb -displayfd 3 -screen 0 "${DESK:-1440x900}x24" -nolisten tcp 3>"$dir/number" 2>"$dir/log" & server=$!
i=0; while [ $i -lt 100 ] && [ ! -s "$dir/number" ]; do i=$((i + 1)); sleep 0.1; done
[ -s "$dir/number" ] || { echo "the X server did not start:" >&2; cat "$dir/log" >&2; exit 1; }
unset WAYLAND_DISPLAY; code=0
env DESK_DIR="$dir" DISPLAY=":$(cat "$dir/number")" XDG_SESSION_TYPE=x11 XDG_CURRENT_DESKTOP=openbox dbus-run-session -- sh "$0" --inside "$@" 4>&2 2>/dev/null || code=$?
exit $code
