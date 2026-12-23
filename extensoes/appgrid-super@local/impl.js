import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export default class AppGridSuper {
    constructor(ext) { this._ext = ext; }

    _controls() {
        const o = Main.overview._overview;
        return o?.controls ?? o?._controls ?? null;
    }

    _log(tag) {
        const c = this._controls();
        const btn = Main.overview.dash?.showAppsButton;
        console.log(`[appgrid-super] ${tag} state=${c?._stateAdjustment?.value} checked=${btn?.checked} keys=${c ? Object.keys(c).filter(k => /apps|state|toggle/i.test(k)).join(',') : ''}`);
    }

    _go() {
        const c = this._controls();
        const btn = Main.overview.dash?.showAppsButton;
        if (btn) { btn.checked = false; btn.checked = true; }
        else if (c?._toggleAppsPage) c._toggleAppsPage();
    }

    enable() {
        this._ids = [];
        this._ids.push(Main.overview.connect('showing', () => {
            // aberto pelo botão Mostrar aplicativos: já vai para a gaveta, não mexer
            // (desmarcar o botão aqui fazia o dock fechar tudo)
            this._porBotao = !!Main.overview.dash?.showAppsButton?.checked;
            if (this._porBotao) return;
            this._idle = GLib.idle_add(GLib.PRIORITY_HIGH, () => {
                this._idle = 0;
                this._go();
                this._log('idle-go');
                return GLib.SOURCE_REMOVE;
            });
            this._t = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 400, () => {
                this._log('t400');
                this._t = 0;
                return GLib.SOURCE_REMOVE;
            });
        }));
        this._ids.push(Main.overview.connect('shown', () => {
            if (this._porBotao) return;
            const c = this._controls();
            if (c?._stateAdjustment?.value < 1.9) {
                this._log('shown-fix');
                this._go();
            }
        }));
    }

    disable() {
        this._ids?.forEach(i => Main.overview.disconnect(i));
        this._ids = null;
        if (this._t) GLib.source_remove(this._t);
        if (this._idle) GLib.source_remove(this._idle);
    }
}
