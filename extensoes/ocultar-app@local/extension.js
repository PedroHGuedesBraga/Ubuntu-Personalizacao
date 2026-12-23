import GLib from 'gi://GLib';
import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import {AppMenu} from 'resource:///org/gnome/shell/ui/appMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const GRUPO = 'Desktop Entry';
const MARCA = 'X-OcultoPeloMenu';   // ocultado por esta extensão
const COPIA = 'X-OcultoCopia';      // o arquivo foi criado por nós (pode apagar ao restaurar)

const pasta = () => GLib.build_filenamev([GLib.get_user_data_dir(), 'applications']);

function abrir(caminho) {
    const kf = new GLib.KeyFile();
    kf.load_from_file(caminho, GLib.KeyFileFlags.KEEP_COMMENTS | GLib.KeyFileFlags.KEEP_TRANSLATIONS);
    return kf;
}

function ocultar(app) {
    const destino = GLib.build_filenamev([pasta(), app.get_id()]);
    const jaExistia = GLib.file_test(destino, GLib.FileTest.EXISTS);
    const kf = abrir(jaExistia ? destino : app.app_info.get_filename());
    kf.set_boolean(GRUPO, 'NoDisplay', true);
    kf.set_boolean(GRUPO, MARCA, true);
    kf.set_boolean(GRUPO, COPIA, !jaExistia);
    GLib.mkdir_with_parents(pasta(), 0o755);
    kf.save_to_file(destino);
}

function restaurar(caminho) {
    const kf = abrir(caminho);
    if (kf.get_boolean(GRUPO, COPIA)) {
        GLib.unlink(caminho);
        return;
    }
    kf.set_boolean(GRUPO, 'NoDisplay', false);
    kf.remove_key(GRUPO, MARCA);
    kf.remove_key(GRUPO, COPIA);
    kf.save_to_file(caminho);
}

function ocultos() {
    const lista = [];
    let dir;
    try {
        dir = GLib.Dir.open(pasta(), 0);
    } catch {
        return lista;
    }
    let nome;
    while ((nome = dir.read_name()) !== null) {
        if (!nome.endsWith('.desktop'))
            continue;
        const caminho = GLib.build_filenamev([pasta(), nome]);
        try {
            const kf = abrir(caminho);
            if (kf.get_boolean(GRUPO, MARCA))
                lista.push({caminho, titulo: kf.get_locale_string(GRUPO, 'Name', null)});
        } catch {
            // sem a marca: não é nosso
        }
    }
    return lista.sort((a, b) => a.titulo.localeCompare(b.titulo));
}

export default class OcultarApp extends Extension {
    enable() {
        const itens = this._itens = new Map();   // menu -> itens que adicionamos
        this._injecoes = new InjectionManager();
        this._injecoes.overrideMethod(AppMenu.prototype, 'open', original => function (...args) {
            let meus = itens.get(this);
            if (!meus) {
                const item = new PopupMenu.PopupMenuItem('Ocultar app');
                item.connect('activate', () => ocultar(this._app));
                const sub = new PopupMenu.PopupSubMenuMenuItem('Apps ocultos');
                const pos = this._getMenuItems().indexOf(this._toggleFavoriteItem) + 1;
                this.addMenuItem(item, pos);
                this.addMenuItem(sub, pos + 1);
                meus = {item, sub};
                itens.set(this, meus);
                this.actor.connect('destroy', () => itens.delete(this));
            }
            meus.item.visible = !!this._app?.app_info?.get_filename?.();
            const lista = ocultos();
            meus.sub.visible = lista.length > 0;
            meus.sub.menu.removeAll();
            for (const {caminho, titulo} of lista)
                meus.sub.menu.addAction(`Mostrar ${titulo}`, () => restaurar(caminho));
            return original.apply(this, args);
        });
    }

    disable() {
        this._injecoes.clear();
        this._injecoes = null;
        for (const {item, sub} of this._itens.values()) {
            item.destroy();
            sub.destroy();
        }
        this._itens = null;
    }
}
