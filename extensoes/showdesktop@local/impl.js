import St from 'gi://St';
import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const WIDTH = 12;
const HEIGHT = 69;

export default class ShowDesktop {
    constructor(ext) { this._ext = ext; }
    enable() {
        this._hidden = [];
        this._btn = new St.Button({
            style_class: 'show-desktop-strip',
            reactive: true,
            track_hover: true,
            can_focus: false,
        });
        this._btn.connect('clicked', () => this._toggle());
        Main.layoutManager.addTopChrome(this._btn, {affectsStruts: false, trackFullscreen: true});
        this._place();
        this._mon = Main.layoutManager.connect('monitors-changed', () => this._place());
    }

    _place() {
        const m = Main.layoutManager.primaryMonitor;
        if (!m) return;
        let h = HEIGHT;
        try {
            const dm = Main.extensionManager.lookup('ubuntu-dock@ubuntu.com')?.stateObj?.dockManager;
            const dock = dm?._allDocks?.[0];
            const dh = dock?._box?.height ?? dock?.height;
            if (dh > 20) h = Math.round(dh);
            console.log(`[showdesktop] dock height=${dh}`);
        } catch (e) { console.log(`[showdesktop] dock lookup: ${e}`); }
        this._btn.set_size(WIDTH, h);
        this._btn.set_position(m.x + m.width - WIDTH, m.y + m.height - h);
        console.log(`[showdesktop] pos=${this._btn.x},${this._btn.y} size=${this._btn.width}x${this._btn.height} mon=${m.width}x${m.height} vis=${this._btn.visible}`);
    }

    _toggle() {
        const ws = global.workspace_manager.get_active_workspace();
        const wins = ws.list_windows().filter(w =>
            w.get_window_type() === Meta.WindowType.NORMAL && !w.skip_taskbar);
        const visible = wins.filter(w => !w.minimized);
        if (visible.length > 0) {
            this._hidden = visible;
            visible.forEach(w => w.minimize());
        } else {
            this._hidden.filter(w => wins.includes(w)).forEach(w => w.unminimize());
            this._hidden = [];
        }
    }

    disable() {
        if (this._mon) Main.layoutManager.disconnect(this._mon);
        this._btn?.destroy();
        this._btn = null;
        this._mon = null;
        this._hidden = [];
    }
}
