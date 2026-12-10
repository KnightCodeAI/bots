#!/bin/bash
set -euo pipefail
display="$1"
vnc_port="$2"
export XAUTHORITY="${XAUTHORITY:?the bridge sets XAUTHORITY}"

umask 077
rm -f "${XAUTHORITY}"
cookie="$(od -An -tx1 -N16 /dev/urandom | tr -d ' \n')"
xauth -q -f "${XAUTHORITY}" add ":${display}" MIT-MAGIC-COOKIE-1 "${cookie}"
Xvfb ":${display}" -screen 0 1280x800x24 -nolisten tcp -auth "${XAUTHORITY}" &
for _ in $(seq 1 50); do
	[ -S "/tmp/.X11-unix/X${display}" ] && break
	sleep 0.1
done
export DISPLAY=":${display}"
umask 022

config="${HOME}/.config/xfce4"
if [ ! -f "${config}/xfconf/xfce-perchannel-xml/xfce4-panel.xml" ]; then
	mkdir -p "${config}/xfconf/xfce-perchannel-xml" "${config}/panel"
	cp /opt/computer/desktop/xfce/xfce4-panel.xml /opt/computer/desktop/xfce/xsettings.xml /opt/computer/desktop/xfce/xfwm4.xml \
		"${config}/xfconf/xfce-perchannel-xml/"
	cp -r /opt/computer/desktop/xfce/panel/. "${config}/panel/"
fi

eval "$(dbus-launch --sh-syntax)"
xfsettingsd --daemon || true
xfwm4 --compositor=off &
xfdesktop &
xfce4-panel &
x11vnc -display ":${display}" -auth "${XAUTHORITY}" -rfbport "${vnc_port}" -localhost -forever -shared -nopw -quiet -noxdamage &
wait
