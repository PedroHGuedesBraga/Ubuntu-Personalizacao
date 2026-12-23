#!/bin/bash
# Rodar UMA vez com: sudo ~/.local/bin/gdm-bg-install.sh
set -e
U=${SUDO_USER:?rode com sudo}
H=$(getent passwd $U | cut -d: -f6)
install -d -o $U -g $U -m 755 /usr/local/share/gdm-bg
install -D -m 644 $H/.local/share/gdm-bg-build/gdm-bg-theme.gresource /usr/local/share/gdm-bg/gdm-bg-theme.gresource
update-alternatives --install /usr/share/gnome-shell/gdm-theme.gresource gdm-theme.gresource /usr/local/share/gdm-bg/gdm-bg-theme.gresource 100
update-alternatives --set gdm-theme.gresource /usr/local/share/gdm-bg/gdm-bg-theme.gresource
sudo -u $U XDG_RUNTIME_DIR=/run/user/$(id -u $U) $H/.local/bin/gdm-bg-update || true
echo "Pronto. Reinicie para ver. Para desfazer: sudo update-alternatives --set gdm-theme.gresource /usr/share/gnome-shell/theme/Yaru/gnome-shell-theme.gresource"
