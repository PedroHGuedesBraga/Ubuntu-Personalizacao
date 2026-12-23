// MacBar: barra superior estilo macOS, feita só com módulos do próprio GNOME Shell.
//  - botão com o logo do Ubuntu (menu: sobre, configurações, visão geral, bloquear, sair, desligar)
//  - nome do app em foco ao lado
//  - clima (via GWeather, a biblioteca do próprio GNOME) ao lado do relógio
import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Shell from 'gi://Shell';
import GWeather from 'gi://GWeather?version=4.0';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

// Cidade do clima (graus). Troque pela sua; o padrão é São Paulo.
const CITY = {lat: -23.55, lon: -46.63};
const WEATHER_REFRESH_SECONDS = 900;

// Ícones da barra de cima vêm do tema Yaru (só o painel; os apps seguem o tema do sistema).
const YARU_DIR = '/usr/share/icons/Yaru/scalable';
const YARU_SECTIONS = ['status', 'devices', 'actions', 'apps', 'categories', 'places'];
const yaruCache = new Map();

function yaruFile(name) {
    if (!name)
        return null;
    if (yaruCache.has(name))
        return yaruCache.get(name);
    let found = null;
    for (const section of YARU_SECTIONS) {
        const path = `${YARU_DIR}/${section}/${name}.svg`;
        if (GLib.file_test(path, GLib.FileTest.EXISTS)) {
            found = path;
            break;
        }
    }
    yaruCache.set(name, found);
    return found;
}

function run(cmd) {
    try {
        GLib.spawn_command_line_async(cmd);
    } catch (e) {
        console.error(`macbar: falha ao rodar "${cmd}": ${e.message}`);
    }
}

const SUF = (import.meta.url.split('?v=')[1] ?? '0').replace(/\D/g, '');

const UbuntuButton = GObject.registerClass({GTypeName: `MacBarUbuntuButton${SUF}`},
class MacBarUbuntuButton extends PanelMenu.Button {
    _init() {
        super._init(0.0, 'MacBar Ubuntu', false);

        this.add_child(new St.Icon({
            icon_name: 'macbar-ubuntu-symbolic',
            style_class: 'system-status-icon',
        }));

        this.menu.addAction('Sobre este computador', () => run('gnome-control-center system about'));
        this.menu.addAction('Configurações do sistema', () => run('gnome-control-center'));
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this.menu.addAction('Visão geral das janelas', () => Main.overview.toggle());
        this.menu.addAction('Bloquear tela', () => Main.screenShield.lock(true));
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this.menu.addAction('Encerrar sessão…', () => run('gnome-session-quit --logout'));
        this.menu.addAction('Desligar…', () => run('gnome-session-quit --power-off'));
    }
});

const AppNameButton = GObject.registerClass({GTypeName: `MacBarAppName${SUF}`},
class MacBarAppName extends PanelMenu.Button {
    _init() {
        super._init(0.0, 'MacBar App', true);
        this._label = new St.Label({
            style_class: 'macbar-app-label',
            y_align: 2, // Clutter.ActorAlign.CENTER
        });
        this.add_child(this._label);
    }

    setText(text) {
        this._label.text = text ?? '';
        this.visible = !!text;
    }
});

export class MacBar {
    enable() {
        this._timeoutId = 0;
        this._tracker = Shell.WindowTracker.get_default();

        // Botão do Ubuntu no lugar do Activities
        this._ubuntu = new UbuntuButton();
        Main.panel.addToStatusArea('macbar-ubuntu', this._ubuntu, 0, 'left');
        this._activities = Main.panel.statusArea.activities ?? null;
        this._activities?.container.hide();

        // Nome do app em foco
        this._app = new AppNameButton();
        Main.panel.addToStatusArea('macbar-app', this._app, 1, 'left');
        this._focusId = this._tracker.connect('notify::focus-app', () => this._updateApp());
        this._updateApp();

        // Painel translúcido, estilo macOS. Estilo inline vence qualquer tema.
        Main.panel.set_style(
            'background-color: rgba(0, 0, 0, 0.18); box-shadow: none; font-weight: 500;');

        this._enableWeather();
        this._enableIconSkin();
        this._scanDock();
        this._dockTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 4, () => {
            this._scanDock();
            return GLib.SOURCE_CONTINUE;
        });
    }

    // Procura, no dock, o St.Icon do botão de mostrar aplicativos e põe o logo do Ubuntu.
    _scanDock() {
        const file = GLib.build_filenamev([GLib.get_user_data_dir(), 'icons', 'hicolor',
            'scalable', 'actions', 'macbar-ubuntu-symbolic.svg']);
        const visit = actor => {
            if (actor instanceof St.Icon) {
                const n = actor.icon_name ?? '';
                if (n.startsWith('view-app-grid') && !actor._macbarDone) {
                    actor._macbarDone = true;
                    actor.gicon = Gio.icon_new_for_string(file);
                    return;
                }
            }
            for (const child of actor.get_children?.() ?? [])
                visit(child);
        };
        for (const child of Main.layoutManager.uiGroup.get_children()) {
            // só os contêineres do dock, para não varrer a tela inteira
            if (child.constructor?.name?.includes('Dock') || child.name?.includes('dash') ||
                child.get_style_class_name?.()?.includes('dash'))
                visit(child);
        }
    }

    disable() {
        Main.panel.set_style(null);
        if (this._dockTimer) {
            GLib.source_remove(this._dockTimer);
            this._dockTimer = 0;
        }
        this._disableIconSkin();

        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
        if (this._focusId) {
            this._tracker.disconnect(this._focusId);
            this._focusId = 0;
        }
        this._disableWeather();

        this._app?.destroy();
        this._app = null;
        this._ubuntu?.destroy();
        this._ubuntu = null;
        this._activities?.container.show();
        this._activities = null;
        this._tracker = null;
    }

    _updateApp() {
        const app = this._tracker.focus_app;
        this._app.setText(app ? app.get_name() : '');
    }

    // ---- Ícones Yaru só no painel ----
    _enableIconSkin() {
        this._skinned = new Map();   // St.Icon -> {id, original}
        this._watched = [];          // [actor, signalId]
        this._skinBusy = false;

        const roots = [
            Main.panel._rightBox,
            Main.panel._centerBox,
            Main.panel.statusArea.quickSettings?._indicators,
        ].filter(Boolean);

        for (const root of roots) {
            this._skinTree(root);
            const id = root.connect('child-added', (_a, child) => this._skinTree(child));
            this._watched.push([root, id]);
        }
    }

    _skinTree(actor) {
        if (actor instanceof St.Icon)
            this._skinIcon(actor);
        for (const child of actor.get_children?.() ?? [])
            this._skinTree(child);
    }

    _skinIcon(icon) {
        if (this._skinned.has(icon))
            return;
        const entry = {id: 0, original: icon.icon_name};
        const apply = () => {
            if (this._skinBusy)
                return;
            const name = icon.icon_name;
            if (!name)
                return;
            const file = yaruFile(name);
            if (!file)
                return;
            entry.original = name;
            this._skinBusy = true;
            icon.gicon = Gio.icon_new_for_string(file);
            this._skinBusy = false;
        };
        entry.id = icon.connect('notify::icon-name', apply);
        icon.connect('destroy', () => this._skinned?.delete(icon));
        this._skinned.set(icon, entry);
        apply();
    }

    _disableIconSkin() {
        for (const [actor, id] of this._watched ?? [])
            actor.disconnect(id);
        this._watched = [];
        for (const [icon, entry] of this._skinned ?? []) {
            try {
                icon.disconnect(entry.id);
                if (entry.original)
                    icon.icon_name = entry.original;
            } catch (_e) {
                // ícone já destruído
            }
        }
        this._skinned = null;
    }

    // ---- Clima ao lado do relógio ----
    _enableWeather() {
        const clock = Main.panel.statusArea.dateMenu?._clockDisplay;
        const parent = clock?.get_parent();
        if (!parent) {
            console.error('macbar: relógio do painel não encontrado, clima desativado');
            return;
        }

        this._wBox = new St.BoxLayout({style_class: 'macbar-weather', y_align: 2});
        this._wIcon = new St.Icon({style_class: 'macbar-weather-icon', icon_name: 'weather-clear-symbolic'});
        this._wLabel = new St.Label({y_align: 2, text: ''});
        this._wBox.add_child(this._wIcon);
        this._wBox.add_child(this._wLabel);
        this._wBox.hide();
        parent.insert_child_above(this._wBox, clock);

        const world = GWeather.Location.get_world();
        const location = world.find_nearest_city(CITY.lat, CITY.lon);
        this._info = new GWeather.Info({location});
        this._info.set_application_id('local.macbar.Panel');
        this._info.set_contact_info('macbar@local');
        this._info.set_enabled_providers(GWeather.Provider.METAR | GWeather.Provider.MET_NO | GWeather.Provider.OWM);
        this._infoId = this._info.connect('updated', () => this._renderWeather());
        this._info.update();

        this._timeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, WEATHER_REFRESH_SECONDS, () => {
            this._info?.update();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _renderWeather() {
        if (!this._info || !this._wBox)
            return;
        if (!this._info.is_valid()) {
            this._wBox.hide();
            return;
        }
        this._wIcon.icon_name = this._info.get_symbolic_icon_name();
        this._wLabel.text = this._info.get_temp_summary();
        this._wBox.show();
    }

    _disableWeather() {
        if (this._info && this._infoId)
            this._info.disconnect(this._infoId);
        this._infoId = 0;
        this._info = null;
        this._wBox?.destroy();
        this._wBox = null;
        this._wIcon = null;
        this._wLabel = null;
    }
}
