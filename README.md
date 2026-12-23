# Personalização do Ubuntu (GNOME 50)

Ubuntu 26.04, Wayland.

| Pasta | O que é |
|---|---|
| `extensoes/macbar@local` | barra superior estilo macOS, com clima (troque `CITY` no `core.js`) |
| `extensoes/showdesktop@local` | barrinha para mostrar a área de trabalho |
| `extensoes/appgrid-super@local` | a tecla Super abre direto os aplicativos |
| `extensoes/ocultar-app@local` | botão direito no app: ocultar da grade |
| `gtk-4.0` | translucidez dos apps libadwaita |
| `config` | ajustes de aparência, dock e Blur my Shell |
| `grub/asuka` | tema do GRUB |
| `wallpapers` | plano de fundo |
| `login` | fundo desfocado na tela de login (opcional) |
| `scripts/steam-desligar` | desliga, suspende ou avisa quando a Steam termina de baixar (abre um menu; veja `--help`) |

## Instalar

```bash
./install.sh
```

Instale à parte o [Blur my Shell](https://github.com/aunetx/blur-my-shell) e, para o tema da barra, o [WhiteSur](https://github.com/vinceliuice/WhiteSur-gtk-theme).

### GRUB

```bash
sudo cp -r grub/asuka /usr/share/grub/themes/
```

Em `/etc/default/grub`, defina `GRUB_THEME="/usr/share/grub/themes/asuka/theme.txt"` e rode `sudo update-grub`.

## Créditos

- Tema do GRUB baseado no [WhiteSur GRUB](https://github.com/vinceliuice/grub2-themes); fundo do [Asuka_grub_theme](https://github.com/Shammanik/Asuka_grub_theme).
- Asuka é personagem de Evangelion (khara). As artes pertencem aos seus autores e não são minhas.
