#!/bin/sh
# Starts a built SwoopDive (the program of the .deb, or an AppImage) as a person would, and looks whether its window comes, whether it is still well
# some seconds later, and whether it ends when it is asked to. Run on a desktop of its own: sh scripts/linux-desk.sh sh test/linux-starts.sh <program>
# With KEYRING=new before all that, the desktop has no keyring yet: then a small window has to say what the system asks for, and "Cancel" there (Escape,
# pressed by xdotool) has to lead into the app.
set -u
home=$(mktemp -d); export XDG_CONFIG_HOME="$home"; code=0
title() { for w in $(xprop -root _NET_CLIENT_LIST 2>/dev/null | sed 's/.*# //;s/,//g'); do case "$(xprop -id "$w" WM_CLASS 2>/dev/null)" in *swoopdive*) xprop -id "$w" _NET_WM_NAME | sed 's/.*= //' ;; esac; done; }
comes() { i=0; while [ $i -lt 300 ] && ! title | grep -qx "\"$1\""; do i=$((i + 1)); sleep 0.1; done; if [ $i -lt 300 ]; then echo "its window \"$1\" is there after $((i / 10)).$((i % 10)) s"; else echo "no window \"$1\" came, but: $(title)"; code=1; fi; }
"$1" > "$home/log" 2>&1 & pid=$!
if [ "${KEYRING:-}" = new ]; then comes 'SwoopDive waits for the keyring'; sleep 3; echo 'now Escape'; xdotool key Escape; fi
comes SwoopDive
sleep 8; if kill -0 $pid 2>/dev/null; then echo 'it runs well'; else echo 'it ended by itself'; code=1; fi
kill $pid 2>/dev/null; i=0; while kill -0 $pid 2>/dev/null && [ $i -lt 100 ]; do i=$((i + 1)); sleep 0.1; done
if kill -0 $pid 2>/dev/null; then echo 'it does not end'; kill -9 $pid; code=1; else echo 'it ended when it was asked to'; fi
[ $code = 0 ] || cat "$home/log"
exit $code
