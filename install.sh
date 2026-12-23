#!/usr/bin/env bash
# Instala a personalização no usuário atual (sem sudo). GRUB e login ficam à parte (ver README).
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
mkdir -p ~/.local/share/gnome-shell/extensions ~/.config/gtk-4.0 ~/.local/share/backgrounds
for f in ~/.config/gtk-4.0/gtk.css ~/.config/gtk-4.0/gtk-dark.css; do
    [ -f "$f" ] && cp -n "$f" "$f.antes"
done
cp -r extensoes/* ~/.local/share/gnome-shell/extensions/
cp gtk-4.0/*.css ~/.config/gtk-4.0/
cp wallpapers/asuka-desktop.png ~/.local/share/backgrounds/
for k in picture-uri picture-uri-dark; do
    gsettings set org.gnome.desktop.background $k "file://$HOME/.local/share/backgrounds/asuka-desktop.png"
done
dconf load / < config/gnome.dconf
dconf load /org/gnome/shell/extensions/blur-my-shell/ < config/blur-my-shell.dconf
python3 - <<'PY'
import ast, subprocess
g = ["gsettings", "get", "org.gnome.shell", "enabled-extensions"]
atual = ast.literal_eval(subprocess.check_output(g, text=True).strip().replace("@as ", ""))
for e in ["macbar@local", "showdesktop@local", "appgrid-super@local", "ocultar-app@local"]:
    if e not in atual:
        atual.append(e)
subprocess.check_call(["gsettings", "set", "org.gnome.shell", "enabled-extensions", str(atual)])
PY
echo "Pronto. Saia da sessão e entre de novo."
