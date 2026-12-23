import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// Carrega impl.js com sufixo novo a cada enable: editar o codigo so exige desligar/ligar a extensao.
export default class Loader extends Extension {
    async enable() {
        const m = await import(`./impl.js?v=${Date.now()}`);
        this._impl = new m.default(this);
        this._impl.enable();
    }

    disable() {
        this._impl?.disable();
        this._impl = null;
    }
}
