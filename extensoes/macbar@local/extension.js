// Carregador do MacBar. O código real fica em core.js e é relido a cada ativação
// (o "?v=" burla o cache de módulos do GJS), então dá para editar sem sair da sessão.
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class MacBarLoader extends Extension {
    enable() {
        this._active = true;
        import(`file://${this.path}/core.js?v=${Date.now()}`).then(mod => {
            if (!this._active)
                return;
            this._core = new mod.MacBar();
            this._core.enable();
        }).catch(e => console.error(`macbar: falha ao carregar core.js: ${e.message}\n${e.stack}`));
    }

    disable() {
        this._active = false;
        this._core?.disable();
        this._core = null;
    }
}
