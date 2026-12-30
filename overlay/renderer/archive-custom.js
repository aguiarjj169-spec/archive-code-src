(() => {
  const api = window.archive;
  if (!api) { console.error('[Archive] API ausente no preload.'); return; }

  let settings, original, toastTimer, rotating = false, wallpaperFile = null, wallpaperUrl = '';

  function toast(message, duration = 7000) {
    document.getElementById('archive-toast')?.remove();
    const el = document.createElement('div');
    el.id = 'archive-toast';
    el.className = 'archive-toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    document.body.append(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), duration);
  }

  function setWallpaperImage(dataUrl) {
    const root = document.documentElement;
    if (dataUrl) root.style.setProperty('--archive-wallpaper-image', 'url("' + String(dataUrl).replace(/["\\]/g, '\\$&') + '")');
    else root.style.removeProperty('--archive-wallpaper-image');
  }

  function updateWallpaperButton() {
    const mode = !settings ? 'default' : settings.wallpaper === false ? 'off' : settings.wallpaperImage ? 'custom' : 'default';
    const name = settings?.wallpaperImage ? String(settings.wallpaperImage).split(/[\\/]/).pop() : '';
    document.querySelectorAll('.archive-wallpaper').forEach(b => {
      b.dataset.active = mode;
      b.title = mode === 'off'
        ? 'Fundo desligado · escolher uma imagem do PC'
        : mode === 'custom'
          ? 'Fundo personalizado: ' + (name || 'imagem') + ' · trocar imagem'
          : 'Fundo padrão · escolher uma imagem do PC';
    });
  }

  // O main devolve a imagem como data URL (file:// e bloqueado no renderer). O token
  // wallpaperFile descarta respostas de uma troca anterior que cheguem fora de ordem.
  function applyWallpaper(file) {
    const target = typeof file === 'string' ? file : '';
    if (!target) {
      wallpaperUrl = '';
      setWallpaperImage('');
      updateWallpaperButton();
      return Promise.resolve(null);
    }
    return api.wallpaperGet().then(result => {
      if (wallpaperFile !== target) return result;
      if (result?.dataUrl) {
        wallpaperUrl = result.dataUrl;
        setWallpaperImage(result.dataUrl);
      } else {
        wallpaperUrl = '';
        setWallpaperImage('');
        if (result?.error) toast('Fundo personalizado indisponível: ' + result.error);
      }
      updateWallpaperButton();
      return result;
    }).catch(error => {
      if (wallpaperFile !== target) return null;
      wallpaperUrl = '';
      setWallpaperImage('');
      toast('Não foi possível carregar o fundo: ' + (error?.message || String(error)));
      return null;
    });
  }

  function apply(value) {
    settings = value;
    const root = document.documentElement;
    root.style.setProperty('--archive-wallpaper-opacity', String(Number(value.opacity) || 0.72));
    root.style.setProperty('--archive-wallpaper-blur', (Number(value.blur) || 0) + 'px');
    root.dataset.archiveCompact = String(!!value.compact);
    root.dataset.archivePalette = ['tropa', 'aurora', 'nebula', 'grid', 'mono'].includes(value.background) ? value.background : 'tropa';
    root.dataset.archiveWallpaper = value.wallpaper === false ? 'off' : 'on';
    const active = value.activeJailbreak || '';
    document.querySelectorAll('.archive-jailbreak-lib').forEach(b => {
      b.dataset.active = active ? 'true' : 'false';
      b.title = active ? 'Jailbreak ativo: ' + active + ' · abrir biblioteca' : 'Biblioteca de jailbreaks do projeto e colar texto';
    });
    syncNetPanel(value);
    const image = typeof value.wallpaperImage === 'string' ? value.wallpaperImage : '';
    if (image !== wallpaperFile) {
      wallpaperFile = image;
      applyWallpaper(image);
    } else {
      updateWallpaperButton();
    }
    refreshArchiveSettings();
    try { window.dispatchEvent(new CustomEvent('archive:settings', { detail: value })); } catch {}
  }

  window.addEventListener('archive:settings-sync', event => {
    if (event.detail && typeof event.detail === 'object') apply(event.detail);
  });

  async function refreshSettings() {
    try { apply(await api.get()); }
    catch (error) { console.error('[Archive] Falha ao ler preferências:', error); }
  }

  function closeModal(dialog) {
    try { dialog.close(); } catch {}
    dialog.remove();
  }

  function formatDate(ms) {
    try {
      const d = new Date(ms);
      const p = n => String(n).padStart(2, '0');
      return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch { return ''; }
  }

  function openJailbreakModal() {
    document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-jailbreak-modal';
    dialog.innerHTML = `
      <h2>Archive Code · Jailbreak</h2>
      <p>Escolha um arquivo <code>.txt</code> da pasta <code>jailbreaks</code> do projeto ou cole um jailbreak copiado da internet. O jailbreak ativo é anexado ao <code>AGENTS.md</code> e seguido nas próximas mensagens.</p>
      <div class="archive-jb-status" data-active="false"><span class="archive-jb-dot"></span><span class="archive-jb-status-text">Carregando…</span></div>
      <p class="archive-jb-folder" title=""></p>
      <div class="archive-jb-toolbar">
        <input class="archive-jb-search" type="search" placeholder="Filtrar arquivos da pasta…" aria-label="Filtrar arquivos de jailbreak" autocomplete="off">
        <button type="button" class="archive-jb-refresh" title="Reler a pasta de jailbreaks do projeto">Atualizar lista</button>
        <button type="button" class="archive-jb-openfolder" title="Abrir a pasta de jailbreaks no Explorador">Abrir pasta</button>
      </div>
      <ul class="archive-jb-list" role="listbox" aria-label="Jailbreaks do projeto"></ul>
      <div class="archive-jb-editor-head">
        <span>Texto do jailbreak</span>
        <span class="archive-jb-chars">0 caracteres</span>
      </div>
      <textarea class="archive-jb-text" spellcheck="false" placeholder="Cole aqui o conteúdo de um .txt de jailbreak copiado da internet, ou selecione um arquivo da lista acima…"></textarea>
      <label class="archive-jb-name-label">Nome do arquivo na pasta do projeto
        <input class="archive-jb-name" type="text" maxlength="90" placeholder="meu-jailbreak.txt (opcional)" autocomplete="off" spellcheck="false">
      </label>
      <footer class="archive-jb-footer">
        <button type="button" class="archive-jb-deactivate" disabled>Desativar</button>
        <span class="archive-jb-spacer"></span>
        <button type="button" class="archive-jb-close archive-cancel">Fechar</button>
        <button type="button" class="archive-jb-save">Salvar .txt</button>
        <button type="button" class="archive-jb-activate archive-primary">Ativar jailbreak</button>
      </footer>`;

    const status = dialog.querySelector('.archive-jb-status');
    const statusText = dialog.querySelector('.archive-jb-status-text');
    const folderEl = dialog.querySelector('.archive-jb-folder');
    const search = dialog.querySelector('.archive-jb-search');
    const list = dialog.querySelector('.archive-jb-list');
    const text = dialog.querySelector('.archive-jb-text');
    const nameInput = dialog.querySelector('.archive-jb-name');
    const chars = dialog.querySelector('.archive-jb-chars');
    const btnRefresh = dialog.querySelector('.archive-jb-refresh');
    const btnOpen = dialog.querySelector('.archive-jb-openfolder');
    const btnDeactivate = dialog.querySelector('.archive-jb-deactivate');
    const btnClose = dialog.querySelector('.archive-jb-close');
    const btnSave = dialog.querySelector('.archive-jb-save');
    const btnActivate = dialog.querySelector('.archive-jb-activate');

    let state = { projectDir: settings?.projectDir || '', folder: '', files: [], active: null };
    let selectedName = '';
    let busy = false;

    function projectDir() { return state.projectDir || settings?.projectDir || undefined; }

    function updateChars() {
      chars.textContent = text.value.length.toLocaleString('pt-BR') + ' caracteres';
    }

    function setBusy(value) {
      busy = value;
      [btnRefresh, btnOpen, btnSave, btnActivate, btnDeactivate].forEach(b => { b.disabled = value; });
      if (!value) btnDeactivate.disabled = !state.active;
      list.querySelectorAll('button').forEach(b => { b.disabled = value; });
    }

    function updateStatus() {
      const active = state.active?.name || '';
      status.dataset.active = active ? 'true' : 'false';
      statusText.textContent = active
        ? `Ativo agora: ${active} — vale para as próximas mensagens.`
        : 'Nenhum jailbreak ativo. O AGENTS.md base do Archive Code continua valendo.';
      folderEl.textContent = state.folder ? 'Pasta: ' + state.folder : '';
      folderEl.title = state.folder || '';
      btnDeactivate.disabled = busy || !state.active;
      const barButton = document.querySelector('.archive-jailbreak-lib');
      if (barButton) {
        barButton.dataset.active = active ? 'true' : 'false';
        barButton.title = active ? 'Jailbreak ativo: ' + active + ' · abrir biblioteca' : 'Biblioteca de jailbreaks do projeto e colar texto';
      }
    }

    function renderList() {
      if (!list) return;
      list.replaceChildren();
      const filter = search.value.trim().toLowerCase();
      const files = state.files.filter(f => !filter || f.name.toLowerCase().includes(filter));
      if (!files.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-jb-empty';
        empty.textContent = state.files.length ? 'Nenhum arquivo corresponde ao filtro.' : 'Nenhum .txt nesta pasta ainda. Cole um texto abaixo e salve.';
        list.append(empty);
        return;
      }
      for (const file of files) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-jb-item';
        button.dataset.name = file.name;
        button.setAttribute('role', 'option');
        const isActive = state.active?.name === file.name;
        const isSelected = selectedName === file.name;
        button.setAttribute('aria-selected', String(isSelected));
        if (isActive) button.dataset.active = 'true';
        if (isSelected) button.dataset.selected = 'true';
        const name = document.createElement('span');
        name.className = 'archive-jb-file-name';
        name.textContent = file.name;
        const meta = document.createElement('span');
        meta.className = 'archive-jb-file-meta';
        meta.textContent = `${file.sizeLabel} · ${formatDate(file.modified)}` + (isActive ? ' · ATIVO' : '');
        button.append(name, meta);
        button.onclick = () => loadFile(file.name);
        item.append(button);
        list.append(item);
      }
    }

    async function reloadState(projectState) {
      state = projectState || await api.jailbreakState({ projectDir: projectDir() });
      updateStatus();
      renderList();
    }

    async function loadFile(name) {
      if (busy) return;
      setBusy(true);
      try {
        const file = await api.jailbreakRead({ projectDir: projectDir(), name });
        selectedName = file.name;
        text.value = file.text;
        nameInput.value = file.name;
        updateChars();
        renderList();
        text.focus();
        text.selectionStart = 0;
        text.selectionEnd = 0;
        text.scrollTop = 0;
      } catch (error) {
        toast(error.message || String(error));
      } finally { setBusy(false); }
    }

    search.oninput = renderList;
    text.oninput = updateChars;

    btnRefresh.onclick = async () => {
      if (busy) return;
      setBusy(true);
      try { await reloadState(); toast('Lista de jailbreaks atualizada.'); }
      catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnOpen.onclick = async () => {
      try {
        const result = await api.jailbreakFolder({ projectDir: projectDir() });
        if (!result?.opened && result?.error) toast('Não foi possível abrir a pasta: ' + result.error);
      } catch (error) { toast(error.message || String(error)); }
    };

    btnClose.onclick = () => { closeModal(dialog); };

    btnSave.onclick = async () => {
      if (busy) return;
      const content = text.value;
      if (!content.trim()) return toast('Escolha um arquivo ou cole o texto do jailbreak para salvar.');
      setBusy(true);
      try {
        const result = await api.jailbreakSave({ projectDir: projectDir(), name: nameInput.value.trim(), text: content });
        nameInput.value = result.saved?.name || nameInput.value;
        selectedName = result.saved?.name || selectedName;
        await reloadState(result);
        toast('Jailbreak salvo em ' + (result.saved?.name || 'jailbreaks'));
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnActivate.onclick = async () => {
      if (busy) return;
      const content = text.value;
      if (!content.trim()) return toast('Escolha um arquivo da lista ou cole o texto do jailbreak antes de ativar.');
      setBusy(true);
      try {
        const result = await api.jailbreakActivate({ projectDir: projectDir(), name: nameInput.value.trim(), text: content });
        nameInput.value = result.activated || nameInput.value;
        selectedName = result.activated || selectedName;
        await reloadState(result);
        await refreshSettings();
        toast(result.reloaded
          ? `Jailbreak ativo: ${result.activated}. A IA segue esse texto nas próximas mensagens.`
          : `Jailbreak ativo: ${result.activated}. O serviço recarrega as instruções na próxima chamada.`);
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnDeactivate.onclick = async () => {
      if (busy) return;
      setBusy(true);
      try {
        const result = await api.jailbreakDeactivate({ projectDir: projectDir() });
        await reloadState(result);
        await refreshSettings();
        toast(result.reloaded
          ? 'Jailbreak desativado. O AGENTS.md base do Archive Code voltou a valer sozinho.'
          : 'Jailbreak desativado. O serviço recarrega as instruções na próxima chamada.');
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
    document.body.append(dialog);
    dialog.showModal();
    updateChars();
    reloadState().catch(error => {
      statusText.textContent = 'Falha ao ler a biblioteca: ' + (error.message || String(error));
      toast(error.message || String(error));
    });
  }

  function normalizeText(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  // Modal de Skills: lista as skills nativas (instalacao + usuario), filtra em memoria e
  // abre o SKILL.md ou a pasta no editor/Explorador. Nunca monta mais de 200 itens de DOM.
  const SKILLS_RENDER_CAP = 200;

  function openSkillsModal(host) {
    if (!host) document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement(host ? 'section' : 'dialog');
    dialog.className = 'archive-modal archive-skills-modal';
    dialog.innerHTML = `
      <h2>Archive Code · Skills</h2>
      <p>Skills nativas carregadas de <code>runtime/defaults/skills</code> e da pasta do usuário <code>~/.config/archive/skills</code>. Filtre por nome, id ou descrição; abra o <code>SKILL.md</code> no editor padrão ou a pasta no Explorador.</p>
      <div class="archive-sk-toolbar">
        <input class="archive-sk-search" type="search" placeholder="Filtrar skills por nome, id ou descrição…" aria-label="Filtrar skills" autocomplete="off">
        <button type="button" class="archive-sk-open-folder" data-target="install" title="Abrir a pasta de skills da instalação">Pasta da instalação</button>
        <button type="button" class="archive-sk-open-folder" data-target="config" title="Abrir a pasta de skills do usuário">Pasta do usuário</button>
        <button type="button" class="archive-sk-refresh" title="Reler as pastas de skills">Atualizar</button>
      </div>
      <p class="archive-sk-count" role="status">Carregando skills…</p>
      <ul class="archive-sk-list" role="list" aria-label="Skills"></ul>
      <footer class="archive-sk-footer">
        <button type="button" class="archive-sk-close archive-cancel">Fechar</button>
      </footer>`;

    const search = dialog.querySelector('.archive-sk-search');
    const list = dialog.querySelector('.archive-sk-list');
    const count = dialog.querySelector('.archive-sk-count');
    const btnRefresh = dialog.querySelector('.archive-sk-refresh');
    const btnClose = dialog.querySelector('.archive-sk-close');
    let skills = [];
    let busy = false;

    function render() {
      if (!list) return;
      list.replaceChildren();
      const terms = normalizeText(search.value.trim()).split(/\s+/).filter(Boolean);
      const matched = skills.filter(skill => {
        if (!terms.length) return true;
        const haystack = normalizeText([skill.name, skill.id, skill.description].join(' '));
        return terms.every(term => haystack.includes(term));
      });
      const shown = matched.slice(0, SKILLS_RENDER_CAP);
      count.textContent = (terms.length ? matched.length + ' de ' + skills.length : String(skills.length))
        + (skills.length === 1 ? ' skill' : ' skills')
        + (terms.length ? ' · filtro: ' + search.value.trim() : '')
        + (matched.length > shown.length ? ' · mostrando as ' + shown.length + ' primeiras' : '');
      if (!shown.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-sk-empty';
        empty.textContent = skills.length ? 'Nenhuma skill corresponde ao filtro.' : 'Nenhuma skill encontrada nas pastas de skills.';
        list.append(empty);
        return;
      }
      for (const skill of shown) {
        const item = document.createElement('li');
        item.className = 'archive-sk-item';
        const main = document.createElement('div');
        main.className = 'archive-sk-main';
        const name = document.createElement('span');
        name.className = 'archive-sk-name';
        name.textContent = skill.name || skill.id;
        const id = document.createElement('span');
        id.className = 'archive-sk-id';
        id.textContent = skill.id + ' · ' + (skill.source === 'install' ? 'instalação' : 'usuário');
        main.append(name, id);
        if (skill.description) {
          const desc = document.createElement('span');
          desc.className = 'archive-sk-desc';
          desc.textContent = skill.description;
          main.append(desc);
        }
        const actions = document.createElement('div');
        actions.className = 'archive-sk-actions';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'archive-sk-open';
        open.dataset.id = skill.id;
        open.textContent = 'Abrir SKILL.md';
        open.title = skill.file || '';
        const folder = document.createElement('button');
        folder.type = 'button';
        folder.className = 'archive-sk-dir';
        folder.dataset.id = skill.id;
        folder.textContent = 'Pasta';
        folder.title = skill.dir || '';
        actions.append(open, folder);
        item.append(main, actions);
        list.append(item);
      }
    }

    async function load() {
      if (busy) return;
      busy = true;
      btnRefresh.disabled = true;
      count.textContent = 'Lendo skills…';
      try {
        const data = await api.skillsList();
        skills = Array.isArray(data?.skills) ? data.skills : [];
        render();
      } catch (error) {
        skills = [];
        list.replaceChildren();
        count.textContent = 'Não foi possível ler as skills: ' + (error?.message || String(error));
      } finally {
        busy = false;
        btnRefresh.disabled = false;
      }
    }

    search.oninput = render;
    btnRefresh.onclick = () => load();
    btnClose.hidden = !!host;
    btnClose.onclick = () => closeModal(dialog);
    dialog.querySelectorAll('.archive-sk-open-folder').forEach(btn => {
      btn.onclick = async () => {
        try {
          const result = await api.skillsFolder({ target: btn.dataset.target });
          if (!result?.opened && result?.error) toast('Não foi possível abrir a pasta: ' + result.error);
        } catch (error) { toast(error.message || String(error)); }
      };
    });
    list.onclick = async event => {
      const btn = event.target.closest('button');
      if (!btn || !btn.dataset.id) return;
      btn.disabled = true;
      try {
        const result = btn.classList.contains('archive-sk-open')
          ? await api.skillsOpen({ id: btn.dataset.id })
          : await api.skillsFolder({ target: btn.dataset.id });
        if (!result?.opened && result?.error) count.textContent = 'Não foi possível abrir: ' + result.error;
      } catch (error) { count.textContent = 'Não foi possível abrir: ' + (error.message || String(error)); }
      finally { btn.disabled = false; }
    };
    if (host) host.append(dialog);
    else {
      dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
      document.body.append(dialog);
      dialog.showModal();
    }
    load();
  }

  // Modal de Fundo: escolhe uma imagem do PC (dialogo nativo no main), volta ao padrao ou
  // desliga o fundo. O preview usa a mesma data URL ja carregada pelo applyWallpaper.
  function openWallpaperModal(host) {
    if (!host) document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement(host ? 'section' : 'dialog');
    dialog.className = 'archive-modal archive-wallpaper-modal';
    dialog.innerHTML = `
      <h2>Archive Code · Plano de fundo</h2>
      <p>Escolha uma imagem do seu PC (PNG, JPG, WEBP, GIF, BMP ou AVIF, até 30 MB). O fundo escolhido vale na hora, em toda a interface. “Usar fundo padrão” volta à arte original; “Sem fundo” deixa a tela escura lisa.</p>
      <div class="archive-wp-preview" aria-hidden="true"></div>
      <p class="archive-wp-current"></p>
      <p class="archive-wp-note" role="status"></p>
      <div class="archive-wp-actions">
        <button type="button" class="archive-wp-choose archive-primary">Escolher imagem do PC…</button>
        <button type="button" class="archive-wp-default">Usar fundo padrão</button>
        <button type="button" class="archive-wp-off">Sem fundo</button>
        <span class="archive-wp-spacer"></span>
        <button type="button" class="archive-wp-close archive-cancel">Fechar</button>
      </div>`;

    const preview = dialog.querySelector('.archive-wp-preview');
    const current = dialog.querySelector('.archive-wp-current');
    const note = dialog.querySelector('.archive-wp-note');
    const btnChoose = dialog.querySelector('.archive-wp-choose');
    const btnDefault = dialog.querySelector('.archive-wp-default');
    const btnOff = dialog.querySelector('.archive-wp-off');
    const btnClose = dialog.querySelector('.archive-wp-close');
    let busy = false;

    function update() {
      const off = settings?.wallpaper === false;
      const file = settings?.wallpaperImage || '';
      const mode = off ? 'off' : file ? 'custom' : 'default';
      preview.dataset.mode = mode;
      preview.style.backgroundImage = mode === 'custom' && wallpaperUrl ? 'url("' + String(wallpaperUrl).replace(/["\\]/g, '\\$&') + '")' : '';
      if (mode === 'off') current.textContent = 'Sem fundo: a interface usa o fundo escuro liso.';
      else if (mode === 'custom') current.textContent = 'Fundo personalizado: ' + file;
      else current.textContent = 'Fundo padrão: arte original do Archive Code (Tropa.jpg).';
      current.title = mode === 'custom' ? file : '';
      btnDefault.disabled = busy || mode === 'default';
      btnOff.disabled = busy || mode === 'off';
      btnChoose.disabled = busy;
      btnChoose.textContent = busy ? 'Abrindo…' : 'Escolher imagem do PC…';
    }

    async function refreshPreview() {
      if (settings?.wallpaper !== false && settings?.wallpaperImage && !wallpaperUrl) {
        try {
          const result = await api.wallpaperGet();
          if (result?.dataUrl) { wallpaperUrl = result.dataUrl; setWallpaperImage(result.dataUrl); }
          else if (result?.error) note.textContent = 'Imagem atual indisponível: ' + result.error;
        } catch (error) { note.textContent = error.message || String(error); }
      }
      update();
    }

    btnChoose.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const result = await api.wallpaperChoose();
        if (result?.canceled) return;
        wallpaperUrl = result?.dataUrl || '';
        if (result?.settings) {
          settings = result.settings;
          wallpaperFile = result.settings.wallpaperImage || '';
        }
        setWallpaperImage(wallpaperUrl);
        updateWallpaperButton();
        update();
        note.textContent = 'Fundo aplicado: ' + (result?.name || 'imagem');
      } catch (error) {
        note.textContent = 'Não foi possível usar essa imagem: ' + (error?.message || String(error));
      } finally {
        busy = false;
        update();
      }
    };

    btnDefault.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const next = await api.save({ wallpaperImage: '', wallpaper: true });
        settings = next;
        wallpaperFile = '';
        wallpaperUrl = '';
        setWallpaperImage('');
        apply(next);
        note.textContent = 'Fundo padrão restaurado.';
      } catch (error) { note.textContent = 'Não foi possível restaurar o fundo: ' + (error.message || String(error)); }
      finally { busy = false; update(); }
    };

    btnOff.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const next = await api.save({ wallpaper: false });
        settings = next;
        apply(next);
        note.textContent = 'Fundo desligado.';
      } catch (error) { note.textContent = 'Não foi possível desligar o fundo: ' + (error.message || String(error)); }
      finally { busy = false; update(); }
    };

    btnClose.hidden = !!host;
    btnClose.onclick = () => closeModal(dialog);
    if (host) host.append(dialog);
    else {
      dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
      document.body.append(dialog);
      dialog.showModal();
    }
    update();
    refreshPreview();
  }

  function editorFor(anchor) {
    return anchor?.closest('[data-component="composer"]')?.querySelector('[data-component="composer-editor"][contenteditable=true]');
  }

  function replace(editor, text) {
    editor.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    selection.removeAllRanges();
    selection.addRange(range);
    if (!document.execCommand('insertText', false, text)) throw new Error('Não foi possível atualizar o editor. Seu texto foi preservado.');
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
  }

  async function improve(toolbar, button) {
    const editor = editorFor(toolbar);
    if (!editor) return toast('Abra uma conversa para editar o prompt.');
    if (editor.querySelector('[data-mention]')) return toast('Melhore o texto antes de adicionar menções. Seus anexos foram preservados.');
    const before = editor.innerText.trim();
    if (!before) return toast('Escreva seu pedido antes de melhorar.');
    button.disabled = true; button.textContent = 'Melhorando…';
    try {
      const result = await api.improve(before);
      if (!editor.isConnected || editor.innerText.trim() !== before) return toast('O prompt mudou durante a melhoria. Seu texto atual foi preservado.');
      original = { editor, text: before };
      replace(editor, result.text);
      toolbar.querySelector('.archive-undo').hidden = false;
      if (result.mode === 'local' && result.reason) console.info('[Archive] Melhorar usou o modo local:', result.reason);
      toast(result.mode === 'local'
        ? 'Prompt organizado localmente. Revise antes de enviar.'
        : 'Prompt melhorado por IA. Revise antes de enviar.');
    } catch (error) { toast(error.message || String(error)); }
    finally { button.disabled = false; button.textContent = '✦ Melhorar'; }
  }

  async function rotateWarp() {
    if (rotating) return;
    rotating = true;
    document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = true; });
    document.querySelectorAll('.archive-rotate').forEach(button => { button.textContent = 'Trocando…'; });
    try {
      const state = await api.rotate();
      const ok = state?.Reason === 'ok';
      const via = state?.Method === 'custom' ? 'comando próprio' : state?.Method === 'auto' ? 'VPN detectada' : state?.Method && state.Method !== 'warp' ? String(state.Method).toUpperCase() : 'WARP';
      if (state?.Reason === 'manual') toast(state.Message || 'Rotação manual neste método.', 12000);
      else toast(ok ? ('IP novo verificado (' + via + (state?.Address ? ': ' + state.Address : '') + ')') : ('Não foi possível trocar o IP: ' + (state?.Message || 'erro desconhecido')), ok ? 6000 : 14000);
      await warpStatus();
    }
    catch (error) { toast(error.message || String(error)); }
    finally {
      rotating = false;
      document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = false; });
      document.querySelectorAll('.archive-rotate').forEach(button => { button.textContent = 'Rotacionar IP'; });
    }
  }

  async function useSystem() {
    if (rotating) return;
    rotating = true;
    document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = true; });
    try { const state = await api.useSystem(); toast(state.Message); await warpStatus(); }
    catch (error) { toast(error.message || String(error)); }
    finally {
      rotating = false;
      document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = false; });
    }
  }

  // O roteador do app usa abas em memoria e um link interno real: history.pushState muda a URL
  // mas nao cria aba. A rota precisa do serverKey em base64url (ex.: sidecar -> c2lkZWNhcg)
  // e a aba so abre quando o clique passa pela interceptacao de links do app.
  function encodeServerKey(raw) {
    const bytes = new TextEncoder().encode(String(raw || 'sidecar'));
    let bin = '';
    for (const byte of bytes) bin += String.fromCharCode(byte);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function openSessionTab(sessionId, serverKey) {
    const openTab = document.querySelector('a[href^="/server/"]')?.getAttribute('href') || '';
    const encoded = openTab.match(/^\/server\/([^/]+)\/session\//)?.[1] || encodeServerKey(serverKey || 'sidecar');
    const route = `/server/${encoded}/session/${sessionId}`;
    const anchor = document.createElement('a');
    anchor.href = route;
    anchor.textContent = 'abrir sessao';
    anchor.tabIndex = -1;
    anchor.setAttribute('aria-hidden', 'true');
    anchor.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(anchor);
    try {
      anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, button: 0 }));
    } finally {
      anchor.remove();
    }
    return new Promise(resolve => {
      const started = Date.now();
      const check = () => {
        const opened = !!document.querySelector(`a[href="${route}"]`);
        if (opened || Date.now() - started > 1500) resolve(opened);
        else setTimeout(check, 80);
      };
      check();
    });
  }

  async function createJailbreak(button) {
    if (button.dataset.busy === '1') return;
    button.dataset.busy = '1';
    const buttons = document.querySelectorAll('.archive-jailbreak');
    const labels = new Map();
    buttons.forEach(b => { labels.set(b, b.textContent); b.disabled = true; b.textContent = 'Criando…'; });
    try {
      const result = await api.jailbreak({});
      const opened = result.id ? await openSessionTab(result.id, result.serverKey) : false;
      toast(result.promptAccepted
        ? (opened ? 'Conversa de jailbreak criada. Responda a entrevista curta na conversa.' : 'Conversa criada. Abra a sessão criada na busca de sessões.')
        : 'Conversa criada, mas o envio da entrevista falhou: ' + (result.warning || 'erro desconhecido'));
    } catch (error) { toast(error.message || String(error)); }
    finally {
      button.dataset.busy = '0';
      buttons.forEach(b => { b.disabled = false; b.textContent = labels.get(b) || 'Criar Jailbreak'; });
    }
  }

  function friendlyNetMessage(state) {
    const raw = String(state?.Message || '');
    if (/Status update:\s*Connected/i.test(raw)) return 'WARP conectado';
    if (/Status update:\s*Disconnected/i.test(raw) && state?.Mode === 'system') return 'Internet normal (sem WARP)';
    return raw || 'Sem estado da rede';
  }

  function netMethodLabel(state) {
    const method = state?.Method || settings?.ipMethod || 'warp';
    const labels = { custom: 'MANUAL', auto: 'AUTO', warp: 'WARP', mullvad: 'MULLVAD', ivpn: 'IVPN', proton: 'PROTON', kaspersky: 'KASPERSKY' };
    return labels[method] || String(method).toUpperCase();
  }

  async function warpStatus() {
    try {
      const state = await api.warp();
      const method = state?.Method || '';
      const prefix = method === 'custom' ? 'MANUAL' : method === 'warp' || !method ? 'WARP' : String(method).toUpperCase();
      document.querySelectorAll('.archive-proxy').forEach(el => {
        el.textContent = state.Busy ? (prefix + ' · rotacionando') : state.Connected ? (prefix + ' ON') : state.Mode === 'system' ? 'INTERNET NORMAL' : (prefix + ' OFF');
        el.title = state.Busy ? 'Reconectando o túnel Cloudflare WARP…'
          : state.Connected ? (state.Message || (method === 'custom' ? 'Troca por comando próprio' : 'Cloudflare WARP conectado'))
          : state.Mode === 'system' ? 'Internet normal do computador'
          : (state.Message || 'Rede indisponível');
        el.dataset.state = state.Connected ? 'on' : state.Mode === 'system' ? 'system' : 'off';
        el.dataset.reason = state.Reason || '';
      });
      document.querySelectorAll('.archive-net-state').forEach(el => { el.textContent = netMethodLabel(state); });
      document.querySelectorAll('.archive-net-status').forEach(el => {
        const ip = state?.Address ? ' · IP ' + state.Address : '';
        let text = state.Busy ? 'Rotacionando…' : friendlyNetMessage(state);
        el.textContent = text + ip;
        el.dataset.state = state.Connected ? 'on' : state.Mode === 'system' ? 'system' : 'off';
      });
      document.querySelectorAll('.archive-net-detected').forEach(el => {
        el.textContent = state?.Detected ? ('Detectado agora: ' + state.Detected + ' (' + (state.DetectedMethod || '') + ')') : '';
      });
      document.querySelectorAll('.archive-system').forEach(button => button.setAttribute('aria-pressed', String(state.Mode === 'system')));
    } catch {
      document.querySelectorAll('.archive-proxy').forEach(el => { el.textContent = 'REDE OFF'; el.title = 'Troca de IP indisponível'; el.dataset.state = 'off'; });
      document.querySelectorAll('.archive-net-status').forEach(el => { el.textContent = 'Troca de IP indisponível neste build.'; });
    }
  }

  // ---------------------------------------------------------------- Rede (botao na barra do compositor)
  // O botao Rede fica na barrinha do compositor e abre o painel de metodos (WARP, VPN,
  // comando proprio). O painel e posicionado acima do botao (posicao fixa, fora do overflow
  // do composer). Rotacionar, Auto-rotacao e Internet normal seguem na mesma barra.
  // Downloads sao paginas oficiais (allowlist no main).
  const NET_METHOD_TEXT = {
    auto: 'Detecta a VPN ativa no sistema (WARP, Mullvad, IVPN, Proton, Kaspersky) e rotaciona pelo método dela. Kaspersky e VPNs sem CLI são detectadas, mas a rotação fica no app delas ou no Comando próprio.',
    warp: 'Cloudflare WARP: cliente oficial, IP novo a cada reconexão. O Archive põe o WARP em modo proxy HTTP (WarpProxy on port N, em 127.0.0.1:<porta>) ao iniciar, como o Infinity: o motor e a sonda saem por esse proxy e a porta vem do próprio cliente. Trocar de método com o app aberto pede reiniciar o Archive Code.',
    custom: 'Comando próprio: o comando de troca roda em Rotacionar IP; o de restauração roda em Internet normal. O IP novo é confirmado pela sonda cdn-cgi/trace.'
  };

  function syncNetPanel(value) {
    const method = value?.ipMethod || 'warp';
    document.querySelectorAll('input[name="archive-net-method"]').forEach(radio => { radio.checked = radio.value === method; });
    document.querySelectorAll('.archive-net-desc').forEach(el => { el.textContent = NET_METHOD_TEXT[method] || ''; });
    document.querySelectorAll('.archive-net-custom').forEach(el => { el.hidden = method !== 'custom'; });
    const cmd = document.querySelector('.archive-net-cmd');
    const restore = document.querySelector('.archive-net-restore');
    if (cmd && document.activeElement !== cmd) cmd.value = value?.ipCommand || '';
    if (restore && document.activeElement !== restore) restore.value = value?.ipRestore || '';
    const panel = document.querySelector('.archive-net-panel');
    const pill = document.querySelector('.archive-net-pill');
    if (panel && pill && !panel.hidden) placeNetPanel(panel, pill);
  }

  function placeNetPanel(panel, pill) {
    const rect = pill.getBoundingClientRect();
    const margin = 8;
    const gap = 8;
    // O painel vive dentro da janela: largura limitada pela viewport e altura pelo lado
    // (acima ou abaixo do botao Rede) que tiver mais espaco. Sem isso, janela baixa corta
    // o topo do painel para fora da tela.
    const width = Math.min(360, Math.max(240, window.innerWidth - margin * 2));
    panel.style.width = width + 'px';
    panel.style.left = Math.max(margin, Math.min(window.innerWidth - width - margin, rect.right - width)) + 'px';
    panel.style.right = 'auto';
    const above = Math.max(0, rect.top - gap - margin);
    const below = Math.max(0, window.innerHeight - rect.bottom - gap - margin);
    const natural = panel.scrollHeight || 0;
    // Prefere o lado onde o conteudo inteiro cabe; se nenhum cabe, o lado com mais espaco.
    const fitsAbove = natural > 0 && natural <= above;
    const fitsBelow = natural > 0 && natural <= below;
    const upward = fitsAbove || (!fitsBelow && above >= below);
    const room = upward ? above : below;
    panel.style.maxHeight = Math.max(120, Math.min(room, 620)) + 'px';
    panel.style.overflowY = 'auto';
    if (upward) {
      panel.style.top = 'auto';
      panel.style.bottom = Math.max(margin, window.innerHeight - rect.top + gap) + 'px';
    } else {
      panel.style.bottom = 'auto';
      panel.style.top = Math.max(margin, Math.min(window.innerHeight - 120, rect.bottom + gap)) + 'px';
    }
  }

  let netPill = null;

  function wireNet(root) {
    const pill = root.querySelector('.archive-net-pill');
    const panel = root.querySelector('.archive-net-panel');
    netPill = pill;
    pill.onclick = () => {
      const open = panel.hidden;
      panel.hidden = !open;
      if (open) {
        syncNetPanel(settings);
        warpStatus();
        // Depois de visivel: scrollHeight existe para escolher o lado e limitar a altura.
        placeNetPanel(panel, pill);
      }
      pill.setAttribute('aria-expanded', String(open));
      root.dataset.open = String(open);
    };
    window.addEventListener('resize', () => { if (!panel.hidden && netPill) placeNetPanel(panel, netPill); });
    root.querySelectorAll('input[name="archive-net-method"]').forEach(radio => {
      radio.onchange = async () => {
        if (!radio.checked) return;
        try {
          const previous = settings?.ipMethod || '';
          apply(await api.save({ ipMethod: radio.value }));
          const proxied = method => method === 'warp';
          const needsRestart = proxied(radio.value) || proxied(previous);
          toast('Método de rede: ' + radio.closest('label').textContent.trim() + '.' + (needsRestart ? ' Reinicie o Archive Code para o motor usar o novo caminho de rede.' : ''));
          await warpStatus();
        } catch (error) { toast(error.message || String(error)); syncNetPanel(settings); }
      };
    });
    root.querySelector('.archive-net-savecmd').onclick = async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        apply(await api.save({
          ipCommand: root.querySelector('.archive-net-cmd').value,
          ipRestore: root.querySelector('.archive-net-restore').value
        }));
        toast('Comando de troca de IP salvo.');
      } catch (error) { toast(error.message || String(error)); }
      finally { button.disabled = false; }
    };
    root.querySelectorAll('[data-net-url]').forEach(button => {
      button.onclick = async () => {
        try { await api.openExternal({ url: button.dataset.netUrl }); }
        catch (error) { toast(error.message || String(error)); }
      };
    });
  }

    function mountNet() {
    if (document.querySelector('.archive-net')) return;
    const root = document.createElement('div');
    root.className = 'archive-net';
    root.dataset.open = 'false';
    root.innerHTML = `
      <div class="archive-net-panel" hidden role="dialog" aria-label="Troca de IP">
        <div class="archive-net-title">Rede / Trocar IP</div>
        <p class="archive-net-hint">Escolha o método. Os botões Rotacionar IP, Auto-rotação e Internet normal ficam na barrinha do compositor.</p>
        <label><input type="radio" name="archive-net-method" value="warp"> Cloudflare WARP</label>
        <label><input type="radio" name="archive-net-method" value="auto"> VPN conectada (detectar automaticamente)</label>
        <label><input type="radio" name="archive-net-method" value="custom"> Comando próprio</label>
        <p class="archive-net-desc"></p>
        <p class="archive-net-detected"></p>
        <p class="archive-net-status" role="status">Verificando rede...</p>
        <div class="archive-net-custom" hidden>
          <label>Comando de troca de IP<input class="archive-net-cmd" type="text" spellcheck="false" placeholder="ex.: meu-rotador.exe --next"></label>
          <label>Comando de restauração<input class="archive-net-restore" type="text" spellcheck="false" placeholder="ex.: meu-rotador.exe --restore"></label>
          <div class="archive-net-downloads"><button type="button" class="archive-net-savecmd">Salvar comando</button></div>
        </div>
      </div>
      <button type="button" class="archive-net-pill" aria-expanded="false" aria-haspopup="true" hidden title="Escolher método de troca de IP (WARP / VPN / comando)">
        <span class="archive-net-label">Rede</span><span class="archive-net-state">...</span>
      </button>`;
    document.body.append(root);
    wireNet(root);
    if (settings) syncNetPanel(settings);
    applyAutoWarpButtons();
  }
  document.addEventListener('click', event => {
    const root = document.querySelector('.archive-net');
    if (!root || root.dataset.open !== 'true') return;
    if (event.target instanceof Element && event.target.closest('.archive-net-panel, .archive-net-pill')) return;
    const panel = root.querySelector('.archive-net-panel');
    if (panel) panel.hidden = true;
    root.dataset.open = 'false';
    document.querySelector('.archive-net-pill')?.setAttribute('aria-expanded', 'false');
  }, true);

  // ---------------------------------------------------------------- Auto WARP
  // Motor padrão: daemon AutoWARP do main (runtime/autowarp.mjs, upstream ckfranckk/autowarp).
  // Ele vigia o serviço local, detecta o limite grátis pela API, troca o IP pelo Cloudflare WARP
  // e reenvia a continuação na mesma sessão. Quando o main responde daemon: true, o detector
  // abaixo não roda para não duplicar troca de IP nem continuação.
  // Reserva (daemon fora do ar): ao aparecer a mensagem de limite grátis no chat (linhas
  // Error/Notice recentes da timeline, desde da última mensagem do usuário) com o toggle ligado:
  // fecha o aviso de upsell, troca o IP do Cloudflare WARP e envia a continuação pelo compositor.
  // Qualquer etapa que ainda não esteja pronta só reagenda a tentativa: o ciclo insiste até a
  // mensagem sair, ou até o toggle ser desligado. O estado do toggle fica gravado no perfil (main).
  const AUTO_WARP_MESSAGE = 'Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.';
  // Além dos textos antigos de limite grátis, cobre a resposta real do gateway
  // ("Free usage limit reached. Free models work in OpenCode...") e o erro de compactação que
  // aparece no lugar dela quando o contexto estoura o teto de saída do modelo grátis.
  const AUTO_WARP_LIMIT = /Voc[eê] usou as mensagens gratuitas de hoje|Limite de uso gratuito excedido|Limite gratuito atingido|FreeUsageLimitError|You['’]ve used today['’]s free messages|Free limit reached|Free usage exceeded|Free usage limit reached|Free models work in OpenCode|usage limit reached|rate limit reached|Compaction summary reached the output token limit|compaction\.failed/i;
  const AUTO_WARP_DISMISS = ['Não mostrar novamente', "Don't show again", 'No mostrar de nuevo', 'Ne plus afficher à nouveau', 'Non mostrare più', 'Nicht mehr anzeigen', 'No volver a mostrar', 'Nie pokazuj ponownie', '不再显示', '今後表示しない'];
  const AUTO_WARP_RETRY_MS = 2500;
  const autoWarpHandled = new Set();
  let autoWarpEnabled = false;
  let autoWarpDaemon = false;
  let autoWarpBusy = false;
  let autoWarpCheckTimer = 0;
  let autoWarpDismissTimer = 0;

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const autoWarpLog = (...args) => console.info('[Archive][AutoWARP]', ...args);

  function applyAutoWarpButtons() {
    document.querySelectorAll('.archive-autowarp').forEach(button => {
      button.setAttribute('aria-pressed', String(autoWarpEnabled));
      button.dataset.busy = autoWarpBusy ? '1' : '0';
      button.title = autoWarpEnabled
        ? (autoWarpDaemon
          ? 'Auto-rotação ligada (daemon AutoWARP): quando a mensagem de limite grátis aparecer no chat, troca o IP pelo Cloudflare WARP e envia a continuação, insistindo até conseguir'
          : 'Auto-rotação ligada: quando a mensagem de limite grátis aparecer no chat, troca o IP pelo método escolhido (WARP ou comando próprio) e envia a continuação, insistindo até conseguir')
        : 'Auto-rotação desligada: clicar liga a troca do IP pelo método escolhido + envio automático da continuação quando a mensagem de limite grátis aparecer no chat';
    });
  }

  function applyAutoWarp(enabled, info) {
    autoWarpEnabled = !!enabled;
    autoWarpDaemon = autoWarpEnabled && !!info?.daemon;
    applyAutoWarpButtons();
  }

  async function toggleAutoWarp() {
    if (!api.autoWarpSet) return toast('Auto WARP indisponível neste build.');
    const next = !autoWarpEnabled;
    try {
      const saved = await api.autoWarpSet({ enabled: next });
      applyAutoWarp(saved?.enabled === true, saved);
      toast(autoWarpEnabled
        ? (autoWarpDaemon
          ? 'Auto-rotação ativada (daemon AutoWARP): ao aparecer a mensagem de limite grátis no chat, o daemon troca o IP pelo Cloudflare WARP e envia a continuação até conseguir.'
          : 'Auto-rotação ativada: ao aparecer a mensagem de limite grátis no chat, troca o IP pelo método escolhido e envia a continuação até conseguir.')
        : 'Auto-rotação desativada.', 9000);
    } catch (error) { toast('Auto WARP: ' + (error?.message || String(error))); }
  }

  function normalizeLabel(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  // Fecha o diálogo de upsell pelo botão "Não mostrar novamente"/"Don't show again" (persiste go_upsell_dont_show).
  // Nunca clica no X nem no botão de assinar: o X abre o diálogo de conectar provedor.
  function dismissUpsell() {
    const stack = document.querySelector('[data-component="dialog-stack"]');
    if (!stack) return false;
    const wanted = new Set(AUTO_WARP_DISMISS.map(normalizeLabel));
    const buttons = [...stack.querySelectorAll('button, [role="button"]')];
    const target = buttons.find(b => wanted.has(normalizeLabel(b.textContent)) || wanted.has(normalizeLabel(b.getAttribute('aria-label'))));
    if (!target) return false;
    autoWarpLog('diálogo de upsell fechado pelo botão:', normalizeLabel(target.textContent) || normalizeLabel(target.getAttribute('aria-label')));
    target.click();
    return true;
  }

  // Linhas reais da timeline (o app monta cada uma dentro de um [data-timeline-key]);
  // TurnGap e bottom-spacer ficam fora do conjunto de mensagens.
  function timelineRows() {
    return [...document.querySelectorAll('[data-timeline-key] [data-timeline-row]')].filter(row => row.getAttribute('data-timeline-row') !== 'TurnGap');
  }

  function composerEditor() {
    const editors = [...document.querySelectorAll('[data-component="composer-editor"][contenteditable="true"]')];
    return editors.find(ed => ed.offsetParent !== null) || editors[0] || null;
  }

  function sendButton() {
    const buttons = [...document.querySelectorAll('form[data-component="composer"] button[aria-label]')];
    return buttons.find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()) && !b.disabled)
      || buttons.find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()))
      || null;
  }

  async function waitFor(getter, timeoutMs, intervalMs = 120) {
    const started = Date.now();
    while (Date.now() - started <= timeoutMs) {
      const value = getter();
      if (value) return value;
      await sleep(intervalMs);
    }
    return null;
  }

  function scheduleAutoWarpCheck(delay = 350) {
    clearTimeout(autoWarpCheckTimer);
    autoWarpCheckTimer = setTimeout(checkAutoWarp, delay);
  }

  // Procura o limite nas linhas desde a última mensagem do usuário até o fim da timeline:
  // o erro de limite pode ser seguido por aviso/erro de compactação no mesmo turno, então
  // olhar só a última linha perdia o gatilho. A chave é o data-message-id (userMessageID)
  // da linha, que muda a cada continuação enviada.
  function checkAutoWarp() {
    if (!autoWarpEnabled || autoWarpDaemon || autoWarpBusy) return;
    const rows = timelineRows();
    if (!rows.length) return;
    let match = null, matchIndex = -1;
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      const tag = row.getAttribute('data-timeline-row');
      if (tag === 'UserMessage') break;
      if (tag !== 'Error' && tag !== 'Notice') continue;
      const text = String(row.innerText || row.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || !AUTO_WARP_LIMIT.test(text)) continue;
      match = { row, text };
      matchIndex = i;
      break;
    }
    if (!match) return;
    const key = match.row.getAttribute('data-message-id') || ('idx:' + matchIndex + ':' + match.text.slice(0, 120));
    if (autoWarpHandled.has(key)) return;
    autoWarpLog('limite grátis detectado na timeline; chave:', key, '| texto:', match.text.slice(0, 140));
    runAutoWarpCycle(key);
  }

  // Uma tentativa do ciclo: sem IP novo verificado, rotaciona; com o IP novo, preenche o
  // compositor e clica em Enviar. Só devolve sent: true quando a continuação saiu.
  async function autoWarpAttempt(verified) {
    if (!verified) {
      let state = null;
      try {
        state = await api.rotate();
      } catch (error) {
        autoWarpLog('rotação falhou; nova tentativa em instantes:', error?.message || String(error));
        return { verified: null, sent: false };
      }
      if (!state || state.Reason !== 'ok' || !state.Address) {
        autoWarpLog('rotação sem confirmação; nova tentativa em instantes:', JSON.stringify({ Reason: state?.Reason, Changed: state?.Changed, Address: state?.Address, PreviousAddress: state?.PreviousAddress, Strategy: state?.Strategy, Attempts: state?.Attempts, Probe: state?.Probe, Message: state?.Message }));
        if (state?.Reason === 'manual') return { verified: null, sent: false, stop: state.Message || 'Rotação manual necessária neste método.' };
        return { verified: null, sent: false };
      }
      autoWarpLog('rotação:', JSON.stringify({ Address: state.Address, PreviousAddress: state.PreviousAddress, Changed: state.Changed, Reason: state.Reason, Strategy: state.Strategy, Attempts: state.Attempts, Probe: state.Probe, Message: state.Message }));
      verified = state;
    }
    if (!autoWarpEnabled) return { verified, sent: false };
    dismissUpsell();
    const editor = composerEditor();
    if (!editor) {
      autoWarpLog('compositor não encontrado; nova tentativa em instantes');
      return { verified, sent: false };
    }
    replace(editor, AUTO_WARP_MESSAGE);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(250);
    const send = await waitFor(() => {
      const btn = sendButton();
      return btn && !btn.disabled ? btn : null;
    }, 3000, 100);
    if (!send) {
      autoWarpLog('botão Enviar não habilitou; nova tentativa em instantes');
      return { verified, sent: false };
    }
    if (!autoWarpEnabled) return { verified, sent: false };
    send.click();
    return { verified, sent: true };
  }

  async function runAutoWarpCycle(key) {
    if (autoWarpBusy || autoWarpDaemon) return;
    autoWarpBusy = true;
    applyAutoWarpButtons();
    autoWarpDismissTimer = setInterval(dismissUpsell, 250);
    toast('Auto-rotação: mensagem de limite grátis detectada. Trocando o IP e enviando a continuação…', 20000);
    try {
      let verified = null;
      while (autoWarpEnabled) {
        let result = { verified, sent: false };
        try {
          result = await autoWarpAttempt(verified);
        } catch (error) {
          autoWarpLog('tentativa falhou; nova tentativa em instantes:', error?.message || String(error));
        }
        verified = result.verified;
        if (result.stop) {
          toast('Auto-rotação: ' + result.stop, 14000);
          break;
        }
        if (result.sent) {
          autoWarpHandled.add(key);
          if (autoWarpHandled.size > 300) autoWarpHandled.delete(autoWarpHandled.values().next().value);
          autoWarpLog('continuação enviada:', JSON.stringify({ key, address: verified.Address, previous: verified.PreviousAddress, strategy: verified.Strategy, attempts: verified.Attempts, probe: verified.Probe }));
          const trocado = verified.PreviousAddress && verified.Address && verified.PreviousAddress !== verified.Address
            ? 'IP trocado (' + verified.PreviousAddress + ' → ' + verified.Address + ')'
            : 'WARP em ' + (verified.Address || '?');
          toast('Auto WARP: ' + trocado + '. Continuação enviada.', 20000);
          return;
        }
        if (!autoWarpEnabled) break;
        await sleep(AUTO_WARP_RETRY_MS);
      }
    } finally {
      if (autoWarpDismissTimer) { clearInterval(autoWarpDismissTimer); autoWarpDismissTimer = 0; }
      autoWarpBusy = false;
      applyAutoWarpButtons();
    }
  }

  // ---------------------------------------------------------------- Ditado por voz (microfone)
  // Botao de microfone ao lado do Enviar: grava PCM mono pelo Web Audio (16 kHz), mostra parciais
  // em streaming (base-q5_1 no hub do main) num balao acima do compositor e, ao parar, envia o
  // PCM completo ao main (archive:speech-transcribe -> small-q5_1 local) para o texto final.
  const MIC_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/><path d="M8.5 21h7"/></svg>';
  const STOP_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
  const SPIN_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  const MIC_STATES = {
    idle: { label: 'Ditar por voz', title: 'Ditar por voz: fale o prompt e o Archive Code transcreve no compositor (whisper.cpp local)', icon: MIC_ICON },
    starting: { label: 'Abrindo microfone', title: 'Abrindo o microfone…', icon: SPIN_ICON },
    recording: { label: 'Parar gravação e transcrever', title: 'Gravando… clique para parar e transcrever o prompt', icon: STOP_ICON },
    transcribing: { label: 'Transcrevendo áudio', title: 'Transcrevendo o áudio com o whisper.cpp local…', icon: SPIN_ICON }
  };
  const DICTATION_MAX_MS = 180000;
  // ScriptProcessor entrega blocos de 2048 amostras (~128 ms a 16 kHz): ao parar, espera uma
  // cauda para o ultimo bloco chegar antes de cortar tracks/contexto.
  const DICTATION_TAIL_MS = 320;
  const DICTATION_PUSH_SAMPLES = 6144; // ~384 ms a 16 kHz por bloco enviado aos parciais
  const dictation = { state: 'idle', stream: null, ctx: null, source: null, proc: null, mute: null, timer: 0, chunks: [], frames: 0, sampleRate: 16000, sessionId: '', pushParts: [], pushFrames: 0, lastPartial: '' };
  let dictationPendingSend = false;
  let dictationPreviewEl = null;
  const dictationLog = (...args) => console.info('[Archive][Ditado]', ...args);

  function floatChunkToPcm16(input) {
    const pcm = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
    return pcm;
  }

  function pcm16Base64Of(pcm) {
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    let binary = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    return btoa(binary);
  }

  function ensureDictationPreview() {
    if (dictationPreviewEl && document.body.contains(dictationPreviewEl)) return dictationPreviewEl;
    const el = document.createElement('div');
    el.className = 'archive-dict-preview';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    const dot = document.createElement('span');
    dot.className = 'archive-dict-preview-dot';
    dot.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'archive-dict-preview-label';
    const body = document.createElement('span');
    body.className = 'archive-dict-preview-text';
    el.append(dot, label, body);
    document.body.appendChild(el);
    dictationPreviewEl = el;
    return el;
  }

  function placeDictationPreview(el) {
    const form = document.querySelector('form[data-component="composer"]');
    const rect = (form || composerEditor())?.getBoundingClientRect?.();
    if (!rect || !rect.width) return;
    const width = Math.max(260, Math.min(rect.width - 24, 760));
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + 12));
    el.style.left = Math.round(left) + 'px';
    el.style.bottom = Math.round(Math.max(12, window.innerHeight - rect.top + 10)) + 'px';
    el.style.width = Math.round(width) + 'px';
  }

  function showDictationPreview(text, finalizing) {
    const el = ensureDictationPreview();
    placeDictationPreview(el);
    el.dataset.mode = finalizing ? 'finalizing' : 'listening';
    const label = el.querySelector('.archive-dict-preview-label');
    const body = el.querySelector('.archive-dict-preview-text');
    if (label) label.textContent = finalizing ? 'Finalizando' : 'Ouvindo';
    if (body) body.textContent = text || (finalizing ? 'Transcrevendo a fala…' : 'Fale que o texto aparece aqui…');
    el.classList.add('is-open');
  }

  function hideDictationPreview() {
    if (dictationPreviewEl) dictationPreviewEl.classList.remove('is-open');
  }

  function resetDictationPartial() {
    dictation.sessionId = '';
    dictation.pushParts = [];
    dictation.pushFrames = 0;
  }

  async function cancelDictationPartial() {
    const id = dictation.sessionId;
    if (!id) { resetDictationPartial(); return; }
    resetDictationPartial();
    try { if (api.speechPartialCancel) await api.speechPartialCancel({ id }); } catch {}
  }

  async function flushDictationPartial(force) {
    const id = dictation.sessionId;
    if (!id) { dictation.pushParts = []; dictation.pushFrames = 0; return; }
    if (!dictation.pushFrames || (!force && dictation.pushFrames < DICTATION_PUSH_SAMPLES)) return;
    const all = new Int16Array(dictation.pushFrames);
    let offset = 0;
    for (const part of dictation.pushParts) { all.set(part, offset); offset += part.length; }
    dictation.pushParts = [];
    dictation.pushFrames = 0;
    if (!api.speechPartialPush) return;
    try { await api.speechPartialPush({ id, pcm16Base64: pcm16Base64Of(all), sampleRate: dictation.sampleRate || 16000 }); } catch {}
  }

  async function startDictationPartial() {
    if (typeof api.speechPartialStart !== 'function') return;
    try {
      const started = await api.speechPartialStart({ language: 'pt' });
      if (started?.ok && started.id) {
        dictation.sessionId = started.id;
        dictationLog('parciais:', JSON.stringify({ partial: started.partialModel, final: started.finalModel }));
      } else if (started && started.ok === false) {
        dictationLog('parciais indisponiveis:', started.code || started.error || '?');
      }
    } catch (error) {
      dictationLog('parciais indisponiveis:', error?.message || String(error));
    }
  }

  if (typeof api.onSpeechPartial === 'function') {
    api.onSpeechPartial(payload => {
      if (!payload || !dictation.sessionId || payload.id !== dictation.sessionId) return;
      if (dictation.state !== 'recording' && dictation.state !== 'transcribing') return;
      const text = String(payload.text || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      dictation.lastPartial = text;
      showDictationPreview(text, dictation.state === 'transcribing');
    });
  }

  function applyDictationButtons() {
    const meta = MIC_STATES[dictation.state] || MIC_STATES.idle;
    document.querySelectorAll('.archive-mic').forEach(button => {
      button.dataset.state = dictation.state;
      button.setAttribute('aria-label', meta.label);
      button.setAttribute('aria-pressed', String(dictation.state === 'recording'));
      button.title = meta.title;
      if (button.dataset.icon !== dictation.state) {
        button.innerHTML = meta.icon;
        button.dataset.icon = dictation.state;
      }
    });
  }

  function setDictationState(state) {
    dictation.state = state;
    if (state === 'idle') {
      dictation.lastPartial = '';
      hideDictationPreview();
    }
    applyDictationButtons();
  }

  function cleanupDictationAudio() {
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    const { stream, ctx, source, proc, mute } = dictation;
    dictation.stream = dictation.ctx = dictation.source = dictation.proc = dictation.mute = null;
    if (proc) { try { proc.onaudioprocess = null; proc.disconnect(); } catch {} }
    if (source) { try { source.disconnect(); } catch {} }
    if (mute) { try { mute.disconnect(); } catch {} }
    if (stream) { for (const track of stream.getTracks()) { try { track.stop(); } catch {} } }
    if (ctx) { try { ctx.close(); } catch {} }
  }

  function insertDictation(editor, text) {
    editor.focus({ preventScroll: true });
    const selection = window.getSelection();
    const inside = !!(selection && selection.rangeCount && editor.contains(selection.anchorNode));
    const current = (editor.innerText || '').replace(/\u200b/g, '');
    const trimmed = current.trim();
    let insert = text;
    if (!inside) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      if (trimmed && !/\s$/.test(current)) insert = ' ' + text;
    } else {
      // Com o cursor dentro do editor, separa do texto vizinho com um espaco quando faltar.
      const range = selection.getRangeAt(0);
      const before = range.cloneRange();
      before.selectNodeContents(editor);
      before.setEnd(range.startContainer, range.startOffset);
      const after = range.cloneRange();
      after.selectNodeContents(editor);
      after.setStart(range.endContainer, range.endOffset);
      const beforeText = before.toString().replace(/\u200b/g, '');
      const afterText = after.toString().replace(/\u200b/g, '');
      if (beforeText && !/\s$/.test(beforeText)) insert = ' ' + insert;
      if (afterText && !/^\s/.test(afterText)) insert = insert + ' ';
    }
    let applied = false;
    try { applied = document.execCommand('insertText', false, insert); } catch { applied = false; }
    if (!applied) {
      replace(editor, trimmed ? trimmed + ' ' + text : text);
      return;
    }
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: insert }));
  }

  async function startDictation() {
    if (dictation.state !== 'idle') return;
    if (!api.speechTranscribe || !api.speechStatus) return toast('Ditado por voz indisponível neste build.');
    resetDictationPartial();
    dictation.lastPartial = '';
    if (!navigator.mediaDevices?.getUserMedia) return toast('Este computador não expôs o microfone para o app.');
    setDictationState('starting');
    let micStatus;
    try { micStatus = await api.speechStatus(); }
    catch (error) { setDictationState('idle'); return toast('Ditado: ' + (error?.message || String(error)), 12000); }
    if (!micStatus?.available) {
      setDictationState('idle');
      const detail = micStatus && micStatus.binaryExists === false
        ? 'binário whisper-cli.exe ausente'
        : 'modelo do Whisper ausente em ' + ((micStatus?.modelDirs || [])[0] || 'runtime\\whisper\\models');
      return toast('Ditado indisponível: ' + detail + '. Rode tools\\whisper-setup.js para instalar.', 14000);
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx({ sampleRate: 16000 });
      await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      const mute = ctx.createGain();
      mute.gain.value = 0;
      dictation.stream = stream; dictation.ctx = ctx; dictation.source = source; dictation.proc = proc; dictation.mute = mute;
      dictation.chunks = []; dictation.frames = 0; dictation.sampleRate = ctx.sampleRate || 16000;
      dictationPendingSend = false;
      proc.onaudioprocess = event => {
        if (dictation.proc !== proc) return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        dictation.chunks.push(copy);
        dictation.frames += copy.length;
        if (dictation.sessionId) {
          const pcm = floatChunkToPcm16(input);
          dictation.pushParts.push(pcm);
          dictation.pushFrames += pcm.length;
          if (dictation.pushFrames >= DICTATION_PUSH_SAMPLES) flushDictationPartial(false);
        }
      };
      source.connect(proc);
      proc.connect(mute);
      mute.connect(ctx.destination);
      for (const track of stream.getAudioTracks()) track.onended = () => { if (dictation.state === 'recording') stopDictation(); };
      dictation.timer = setTimeout(() => {
        if (dictation.state === 'recording') { toast('Ditado: limite de 3 minutos atingido; transcrevendo…', 6000); stopDictation(); }
      }, DICTATION_MAX_MS);
      await startDictationPartial();
      showDictationPreview('', false);
      setDictationState('recording');
      dictationLog('gravação iniciada | sampleRate:', dictation.sampleRate, '| microfone:', stream.getAudioTracks()[0]?.label || '?');
      toast('Gravando… fale o prompt; o texto aparece acima enquanto você fala. Clique no microfone de novo para parar e transcrever.', 6000);
    } catch (error) {
      cleanupDictationAudio();
      cancelDictationPartial();
      setDictationState('idle');
      const name = error?.name || '';
      toast(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Microfone bloqueado: permita o acesso ao microfone nas configurações de privacidade do Windows.'
        : 'Não foi possível abrir o microfone: ' + (error?.message || String(error)), 12000);
    }
  }

  async function stopDictation() {
    if (dictation.state !== 'recording') return;
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    setDictationState('transcribing');
    // Deixa o ultimo bloco do ScriptProcessor chegar antes de cortar tracks/contexto.
    await sleep(DICTATION_TAIL_MS);
    // Fecha os parciais (mata o whisper base em andamento) para liberar CPU para o final.
    await flushDictationPartial(true);
    await cancelDictationPartial();
    showDictationPreview(dictation.lastPartial, true);
    const chunks = dictation.chunks;
    const frames = dictation.frames;
    const rate = dictation.sampleRate;
    const seconds = frames / Math.max(1, rate);
    cleanupDictationAudio();
    try {
      if (!frames) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Nenhum áudio capturado. Clique no microfone e fale de novo.', 6000);
      }
      const all = new Float32Array(frames);
      let offset = 0;
      for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
      const pcm = new Int16Array(frames);
      for (let i = 0; i < frames; i++) {
        const s = Math.max(-1, Math.min(1, all[i]));
        pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
      const bytes = new Uint8Array(pcm.buffer);
      let binary = '';
      const step = 0x8000;
      for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
      const pcm16Base64 = btoa(binary);
      dictationLog('gravação parada | segundos:', seconds.toFixed(2), '| PCM bytes:', bytes.length);
      toast('Transcrevendo o áudio…', 8000);
      const result = await api.speechTranscribe({ pcm16Base64, sampleRate: rate, language: 'pt' });
      dictationLog('transcrição:', JSON.stringify({ ok: result?.ok, ms: result?.ms, silent: result?.silent, code: result?.code, text: result?.text ? String(result.text).slice(0, 120) : '' }));
      if (!result?.ok) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Ditado: ' + (result?.error || 'falha ao transcrever.'), 12000);
      }
      const text = String(result.text || '').replace(/\s+/g, ' ').trim();
      if (!text) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast(result?.silent ? 'Nenhuma fala reconhecida. Fale mais perto do microfone e tente de novo.' : 'Nada foi reconhecido. Fale mais perto do microfone e tente de novo.', 8000);
      }
      const editor = composerEditor();
      if (!editor) {
        dictationPendingSend = false;
        try { await navigator.clipboard.writeText(text); toast('Texto ditado copiado para a área de transferência. Abra uma conversa e cole.', 10000); }
        catch { toast('Texto ditado: ' + text, 12000); }
        setDictationState('idle');
        return;
      }
      const sendNow = dictationPendingSend;
      dictationPendingSend = false;
      insertDictation(editor, text);
      setDictationState('idle');
      if (sendNow) {
        await sleep(120);
        const send = await waitFor(() => sendButton(), 3000, 80);
        if (send) {
          send.click();
          toast('Prompt ditado e enviado.', 6000);
          return;
        }
        toast('Prompt ditado inserido, mas o botão Enviar não habilitou. Revise e envie manualmente.', 10000);
        return;
      }
      toast('Prompt ditado e inserido (' + (seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)) + 's de áudio). Revise antes de enviar.', 6000);
    } catch (error) {
      dictationPendingSend = false;
      setDictationState('idle');
      toast('Ditado: ' + (error?.message || String(error)), 12000);
    }
  }

  function toggleDictation() {
    if (dictation.state === 'idle') startDictation();
    else if (dictation.state === 'recording') stopDictation();
  }

  function dictationActive() {
    return dictation.state === 'recording' || dictation.state === 'transcribing';
  }

  function sendControlFrom(target) {
    if (!(target instanceof Element)) return null;
    const button = target.closest('form[data-component="composer"] button[aria-label]');
    if (!button) return null;
    return /^(Enviar|Send)$/i.test((button.getAttribute('aria-label') || '').trim()) ? button : null;
  }

  // Enviar durante a gravação/transcrição não descarta a fala: termina de capturar a cauda,
  // transcreve, insere o texto no compositor e só então dispara o envio.
  function queueDictationSend(event) {
    if (!dictationActive()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    dictationPendingSend = true;
    if (dictation.state === 'recording') stopDictation();
    else toast('Terminando a transcrição e enviando o prompt ditado…', 6000);
  }

  document.addEventListener('click', event => {
    if (!dictationActive() || !sendControlFrom(event.target)) return;
    queueDictationSend(event);
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    if (!dictationActive()) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('[data-component="composer-editor"]')) return;
    queueDictationSend(event);
  }, true);

  // Insere o botao de microfone imediatamente a esquerda do Enviar (composer-actions).
  function mountMic() {
    for (const composer of document.querySelectorAll('form[data-component="composer"]')) {
      // O React remonta o composer durante a navegacao e o Enviar pode ficar momentaneamente
      // dentro de outro no; ancora no filho direto de composer-actions que contem o Enviar.
      try {
        const actions = composer.querySelector('[data-slot="composer-actions"]');
        if (!actions || actions.querySelector('.archive-mic')) continue;
        const send = [...actions.querySelectorAll('button[aria-label]')].find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()));
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-mic';
        button.dataset.state = dictation.state;
        button.onclick = toggleDictation;
        let anchor = send || null;
        while (anchor && anchor.parentNode !== actions) anchor = anchor.parentNode;
        if (anchor && anchor.parentNode === actions) actions.insertBefore(button, anchor);
        else actions.prepend(button);
      } catch (error) {
        console.warn('[Archive][Ditado] falha ao montar o microfone:', error?.message || String(error));
      }
    }
    applyDictationButtons();
  }

  // ---------------------------------------------------------------- Densidade da barra
  // A barra e nowrap: nunca quebra para segunda linha. Em compositor estreito (ou com label
  // temporario maior, como "Trocando…" e "Criando…"), a densidade compacta
  // padding/fonte/esconde a marca antes de faltar espaco. Medida pela largura real da barra.
  const toolbarObservers = new WeakMap();
  // Sem marca na barra (so chip de rede + acoes), os limites desceram em relacao a 2.11.2;
  // o loop de overflow abaixo cobre qualquer estimativa otimista.
  function updateToolbarDensity(bar) {
    // Skin Infinity: os botoes ficam no tamanho normal e a barra quebra em linha quando
    // falta espaco; densidade compacta so existe no visual padrao.
    if (document.documentElement.dataset.archiveSkin === 'infinity') {
      if (bar.dataset.density !== 'wide') bar.dataset.density = 'wide';
      return;
    }
    // Largura border-box da barra: estavel mesmo quando a densidade muda o padding.
    const width = bar.clientWidth;
    let density = width < 520 ? 'tight' : width < 590 ? 'narrow' : width < 668 ? 'medium' : 'wide';
    if (bar.dataset.density !== density) bar.dataset.density = density;
    // Label temporario pode crescer depois do ultimo resize; sobe a compactacao ate caber.
    while (bar.scrollWidth > bar.clientWidth && density !== 'tight') {
      density = density === 'wide' ? 'medium' : density === 'medium' ? 'narrow' : 'tight';
      bar.dataset.density = density;
    }
  }
  function refreshToolbarDensity() {
    document.querySelectorAll('.archive-tools').forEach(updateToolbarDensity);
  }
  function observeToolbar(bar) {
    updateToolbarDensity(bar);
    if (toolbarObservers.has(bar)) return;
    const observer = new ResizeObserver(() => updateToolbarDensity(bar));
    observer.observe(bar, { box: 'border-box' });
    toolbarObservers.set(bar, observer);
  }

  let updateProgressUnsub = null;
  function wireUpdateSection(host) {
    const status = host.querySelector('.archive-update-status');
    const btnCheck = host.querySelector('.archive-update-check');
    const btnInstall = host.querySelector('.archive-update-install');
    const auto = host.querySelector('.archive-autoupdate');
    if (!updateProgressUnsub && api.onUpdateProgress) {
      updateProgressUnsub = api.onUpdateProgress(progress => {
        // A secao e remontada a cada abertura das Configuracoes; resolve o status vivo.
        const live = document.querySelector('[data-archive-settings] .archive-update-status') || status;
        if (!live) return;
        if (progress?.phase === 'download' && progress.total > 0) {
          live.textContent = 'Baixando atualização… ' + Math.round(progress.received / progress.total * 100) + '%';
        } else if (progress?.phase === 'done') {
          live.textContent = 'Download conferido (SHA-256 ok). Instalando…';
        } else if (progress?.phase === 'installing') {
          live.textContent = 'Instalando a atualização v' + (progress.version || '') + ' — o app fecha e reabre sozinho.';
        } else if (progress?.phase === 'auto-found') {
          live.textContent = 'Nova versão v' + (progress.latestVersion || '') + ' encontrada ao abrir: baixando em segundo plano…';
        } else if (progress?.phase === 'auto-retry') {
          live.textContent = 'Atualização automática: nova tentativa em instantes (' + (progress.message || 'falha de rede') + ')…';
        } else if (progress?.phase === 'auto-error') {
          live.textContent = 'Atualização automática falhou: ' + (progress.message || 'erro desconhecido') + '. Use "Verificar agora".';
        }
      });
    }
    auto.checked = settings?.autoUpdate !== false;
    auto.onchange = async () => {
      try { apply(await api.save({ autoUpdate: auto.checked })); }
      catch (error) { toast(error.message || String(error)); auto.checked = settings?.autoUpdate !== false; }
    };
    async function refresh() {
      btnCheck.disabled = true;
      status.textContent = 'Consultando o GitHub…';
      try {
        const info = await api.updateCheck();
        status.textContent = info.message || '';
        btnInstall.hidden = !(info && !info.upToDate && !info.disabled);
        btnInstall.textContent = info.latestVersion ? ('Baixar e instalar v' + info.latestVersion) : 'Baixar e instalar';
        return info;
      } catch (error) {
        status.textContent = 'Falha ao verificar: ' + (error?.message || String(error));
        return null;
      } finally { btnCheck.disabled = false; }
    }
    btnCheck.onclick = () => { refresh(); };
    btnInstall.onclick = async () => {
      btnInstall.disabled = true;
      btnCheck.disabled = true;
      try {
        status.textContent = 'Baixando o instalador…';
        const down = await api.updateDownload();
        status.textContent = 'SHA-256 conferido (' + (down.sha256 || '').slice(0, 12) + '…). Instalando v' + (down.version || '') + ' — o app vai fechar e reabrir atualizado.';
        await api.updateInstall();
      } catch (error) {
        status.textContent = 'Falha na atualização: ' + (error?.message || String(error));
        btnInstall.disabled = false;
        btnCheck.disabled = false;
      }
    };
    refresh();
  }

  // ---------------------------------------------------------------- Archive nas Configuracoes
  // A secao Archive vive na aba Preferencias das Configuracoes nativas do app, com as
  // mesmas classes e tokens das linhas nativas (settings-section / settings-row).
  // Nao existe botao proprio nem modal de engrenagem na barra do compositor.
  const PREFERENCES_TITLE = /^(prefer[êe]ncias|preferences)$/i;
  const ARCHIVE_THEMES = [['tropa', 'Padrão'], ['aurora', 'Aurora'], ['nebula', 'Nebulosa'], ['grid', 'Grade'], ['mono', 'Monocromático']];
  const ARCHIVE_SETTINGS_HTML = `
    <h3 class="settings-section-title">Archive Code</h3>
    <div data-component="settings-list">
      <div data-component="settings-row" data-align="start">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Atualizações</div>
          <div data-slot="settings-row-description">Verifica o último release no GitHub, baixa o instalador, confere o SHA-256 e instala por cima. Chats, configurações e perfil ficam fora da pasta do programa e não são tocados.</div>
          <div class="archive-settings-status" role="status" aria-live="polite">
            <p class="archive-update-status">Carregando…</p>
            <div class="archive-settings-actions">
              <button type="button" class="archive-update-check">Verificar agora</button>
              <button type="button" class="archive-update-install" hidden>Baixar e instalar</button>
            </div>
          </div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Atualizar automaticamente ao abrir</div>
          <div data-slot="settings-row-description">A cada abertura procura versão nova no GitHub; se houver, baixa, confere o SHA-256, instala e reabre o app atualizado sozinho. Desligado, só atualiza pelo botão acima.</div>
        </div>
        <div data-slot="settings-row-control">
          <label data-component="switch" class="archive-switch">
            <input type="checkbox" data-slot="switch-input" class="archive-autoupdate">
            <span data-slot="switch-control"><span data-slot="switch-thumb"></span></span>
            <span data-slot="switch-label" class="archive-visually-hidden">Atualizar automaticamente ao abrir</span>
          </label>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Tema do Archive</div>
          <div data-slot="settings-row-description">Paleta completa do app: fundo, textos, botões e destaques.</div>
        </div>
        <div data-slot="settings-row-control">
          <select class="archive-native-select archive-theme" aria-label="Tema do Archive"></select>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Papel de parede</div>
          <div data-slot="settings-row-description">Imagem de fundo atrás da interface, ou o fundo escuro liso com as estrelas.</div>
        </div>
        <div data-slot="settings-row-control">
          <button type="button" class="archive-wallpaper-open">Escolher imagem…</button>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Opacidade do fundo</div>
          <div data-slot="settings-row-description">Quanto a imagem de fundo aparece atrás da interface.</div>
        </div>
        <div data-slot="settings-row-control">
          <div class="archive-native-range-wrap"><input type="range" class="archive-native-range archive-opacity" min="0.05" max="1" step="0.01" aria-label="Opacidade do fundo"><output class="archive-native-range-out archive-opacity-out"></output></div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Desfoque do fundo</div>
          <div data-slot="settings-row-description">Desfoque somente na imagem de fundo (padrão 0).</div>
        </div>
        <div data-slot="settings-row-control">
          <div class="archive-native-range-wrap"><input type="range" class="archive-native-range archive-blur" min="0" max="16" step="1" aria-label="Desfoque do fundo"><output class="archive-native-range-out archive-blur-out"></output></div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Efeitos e animações</div>
          <div data-slot="settings-row-description">Campo de estrelas, halo de matriz sob o compositor, aura do logo e respiração da borda. Atalho: Ctrl+Alt+X.</div>
        </div>
        <div data-slot="settings-row-control">
          <label data-component="switch" class="archive-switch">
            <input type="checkbox" data-slot="switch-input" class="archive-fx">
            <span data-slot="switch-control"><span data-slot="switch-thumb"></span></span>
            <span data-slot="switch-label" class="archive-visually-hidden">Efeitos e animações</span>
          </label>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Sons da interface</div>
          <div data-slot="settings-row-description">Cliques, abertura de menus e avisos. Atalho: Ctrl+Alt+S.</div>
        </div>
        <div data-slot="settings-row-control">
          <label data-component="switch" class="archive-switch">
            <input type="checkbox" data-slot="switch-input" class="archive-sound">
            <span data-slot="switch-control"><span data-slot="switch-thumb"></span></span>
            <span data-slot="switch-label" class="archive-visually-hidden">Sons da interface</span>
          </label>
        </div>
      </div>
      <div data-component="settings-row" data-align="start">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Som do clique</div>
          <div data-slot="settings-row-description">Escolhe um áudio do PC para cliques, abertura de menus e avisos (MP3, WAV, OGG, M4A, AAC, FLAC, OPUS ou WEBM, até 8 MB). Hover e latido continuam os do Archive.</div>
          <div class="archive-sound-status"><span class="archive-sound-name">Padrão do Archive</span></div>
        </div>
        <div data-slot="settings-row-control">
          <div class="archive-sound-actions">
            <button type="button" class="archive-sound-choose">Escolher som…</button>
            <button type="button" class="archive-sound-clear" hidden>Usar padrão</button>
          </div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Habilidades</div>
          <div data-slot="settings-row-description">Biblioteca completa de skills da instalação e do usuário.</div>
        </div>
        <div data-slot="settings-row-control">
          <button type="button" class="archive-skills-open">Abrir biblioteca</button>
        </div>
      </div>
    </div>`;

  function syncArchiveSwitch(input) {
    const sw = input?.closest('[data-component="switch"]');
    if (sw) sw.toggleAttribute('data-checked', !!input.checked);
  }

  // Som de clique personalizado: o main guarda o arquivo no perfil e devolve um data URL.
  // archive-motion.js e um script defer posterior; se o payload chegar antes dele existir,
  // fica pendente e e aplicado no primeiro flush com ArchiveMotion disponivel.
  let clickSoundPending = null;
  let clickSoundToken = 0;
  let clickSoundBooted = false;

  function motionReady() {
    return !!(window.ArchiveMotion && typeof window.ArchiveMotion.setClickSound === 'function');
  }

  function pushClickSound(payload) {
    clickSoundPending = payload;
    if (!motionReady()) return false;
    window.ArchiveMotion.setClickSound(payload);
    clickSoundPending = null;
    return true;
  }

  function flushClickSound() {
    if (clickSoundPending && motionReady()) {
      window.ArchiveMotion.setClickSound(clickSoundPending);
      clickSoundPending = null;
    }
  }

  function hydrateClickSound() {
    if (clickSoundBooted || !motionReady() || typeof api.soundGet !== 'function') return;
    clickSoundBooted = true;
    const token = clickSoundToken;
    api.soundGet().then(result => {
      if (token !== clickSoundToken) return;
      if (result && result.dataUrl) pushClickSound({ src: result.dataUrl, name: result.name || '' });
    }).catch(() => {});
  }

  let motionPoll = 0;
  function waitForMotion() {
    if (motionReady()) { hydrateClickSound(); return; }
    if (++motionPoll > 150) return;
    setTimeout(waitForMotion, 40);
  }

  function refreshArchiveSettings() {
    document.querySelectorAll('[data-archive-settings]').forEach(section => {
      const theme = section.querySelector('.archive-theme');
      if (theme && document.activeElement !== theme) {
        theme.value = ARCHIVE_THEMES.some(([id]) => id === settings?.background) ? settings.background : 'tropa';
      }
      const opacity = section.querySelector('.archive-opacity');
      const opacityOut = section.querySelector('.archive-opacity-out');
      if (opacity && document.activeElement !== opacity) opacity.value = String(settings?.opacity ?? 0.72);
      if (opacity && opacityOut) opacityOut.textContent = Math.round(Number(opacity.value) * 100) + '%';
      const blur = section.querySelector('.archive-blur');
      const blurOut = section.querySelector('.archive-blur-out');
      if (blur && document.activeElement !== blur) blur.value = String(settings?.blur ?? 0);
      if (blur && blurOut) blurOut.textContent = blur.value + ' px';
      const auto = section.querySelector('.archive-autoupdate');
      if (auto) { auto.checked = settings?.autoUpdate !== false; syncArchiveSwitch(auto); }
      const fx = section.querySelector('.archive-fx');
      if (fx) { fx.checked = window.ArchiveMotion ? !!window.ArchiveMotion.fx : true; syncArchiveSwitch(fx); }
      const sound = section.querySelector('.archive-sound');
      if (sound) { sound.checked = window.ArchiveMotion ? !!window.ArchiveMotion.sounds : true; syncArchiveSwitch(sound); }
      const soundName = section.querySelector('.archive-sound-name');
      const soundClear = section.querySelector('.archive-sound-clear');
      const hasClickSound = !!(settings && settings.clickSound);
      if (soundName) {
        const label = hasClickSound ? (settings.clickSoundName || 'Som personalizado') : 'Padrão do Archive';
        if (soundName.textContent !== label) soundName.textContent = label;
      }
      if (soundClear && soundClear.hidden === hasClickSound) soundClear.hidden = !hasClickSound;
    });
  }

  function wireArchiveSettings(section) {
    wireUpdateSection(section);

    const theme = section.querySelector('.archive-theme');
    for (const [id, name] of ARCHIVE_THEMES) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = name;
      theme.append(option);
    }
    theme.onchange = async () => {
      theme.disabled = true;
      try { apply(await api.save({ background: theme.value })); }
      catch (error) { theme.value = settings?.background || 'tropa'; toast(error.message || String(error)); }
      finally { theme.disabled = false; }
    };

    section.querySelector('.archive-wallpaper-open').onclick = () => openWallpaperModal();

    const opacity = section.querySelector('.archive-opacity');
    const opacityOut = section.querySelector('.archive-opacity-out');
    const blur = section.querySelector('.archive-blur');
    const blurOut = section.querySelector('.archive-blur-out');
    opacity.oninput = () => {
      opacityOut.textContent = Math.round(Number(opacity.value) * 100) + '%';
      apply({ ...(settings || {}), opacity: Number(opacity.value) });
    };
    blur.oninput = () => {
      blurOut.textContent = blur.value + ' px';
      apply({ ...(settings || {}), blur: Number(blur.value) });
    };
    opacity.onchange = async () => { try { apply(await api.save({ opacity: Number(opacity.value) })); } catch (error) { toast(error.message || String(error)); } };
    blur.onchange = async () => { try { apply(await api.save({ blur: Number(blur.value) })); } catch (error) { toast(error.message || String(error)); } };

    const fx = section.querySelector('.archive-fx');
    fx.onchange = () => {
      syncArchiveSwitch(fx);
      if (window.ArchiveMotion) window.ArchiveMotion.setFx(fx.checked);
    };
    const sound = section.querySelector('.archive-sound');
    sound.onchange = () => {
      syncArchiveSwitch(sound);
      if (window.ArchiveMotion) window.ArchiveMotion.setSounds(sound.checked);
    };
    const soundChoose = section.querySelector('.archive-sound-choose');
    const soundClear = section.querySelector('.archive-sound-clear');
    soundChoose.onclick = async () => {
      soundChoose.disabled = true;
      try {
        const result = await api.soundChoose();
        if (!result || result.canceled) return;
        clickSoundToken++;
        clickSoundBooted = true;
        if (result.settings) apply(result.settings);
        pushClickSound({ src: result.dataUrl || '', name: result.name || '' });
        refreshArchiveSettings();
        toast(result.name ? 'Som do clique: ' + result.name : 'Som do clique definido.');
      } catch (error) {
        toast('Não foi possível usar esse som: ' + (error?.message || String(error)));
      } finally { soundChoose.disabled = false; }
    };
    soundClear.onclick = async () => {
      soundClear.disabled = true;
      try {
        const result = await api.soundClear();
        clickSoundToken++;
        clickSoundBooted = true;
        if (result?.settings) apply(result.settings);
        pushClickSound({ src: '', name: '' });
        refreshArchiveSettings();
        toast('Som do clique voltou ao padrão.');
      } catch (error) {
        toast('Não foi possível restaurar o som: ' + (error?.message || String(error)));
      } finally { soundClear.disabled = false; }
    };
    const auto = section.querySelector('.archive-autoupdate');
    auto.addEventListener('change', () => syncArchiveSwitch(auto));

    section.querySelector('.archive-skills-open').onclick = () => openSkillsModal();

    refreshArchiveSettings();
  }

  function mountNativeSettings() {
    for (const panel of document.querySelectorAll('.settings-panel')) {
      if (panel.hidden) continue;
      const title = panel.querySelector('.settings-tab-title');
      if (!title || !PREFERENCES_TITLE.test((title.textContent || '').trim())) continue;
      if (panel.querySelector('[data-archive-settings]')) continue;
      const body = panel.querySelector('.settings-tab-body');
      if (!body) continue;
      const section = document.createElement('section');
      section.className = 'settings-section archive-settings-section';
      section.setAttribute('data-archive-settings', '');
      section.innerHTML = ARCHIVE_SETTINGS_HTML;
      body.append(section);
      wireArchiveSettings(section);
    }
  }

  // ---------------------------------------------------------------- Extensoes (Habilidades, Plug-ins, MCP)
  // A tela nativa so lista as poucas skills que o servidor conhece; a biblioteca do Archive
  // vive em runtime/defaults/skills + perfil/skills. O bloco abaixo injeta a lista completa
  // na aba Habilidades com as mesmas classes das linhas nativas, e um botao no cabecalho da
  // pagina abre a pasta certa conforme a subaba ativa (MCP / Plug-ins / Habilidades).
  const EXT_FOLDER_TABS = [
    { target: 'mcp', label: 'Abrir pasta do MCP', test: /^mcp$/i },
    { target: 'plugins', label: 'Abrir pasta de plug-ins', test: /^(plugins?|plug-ins?)$/i },
    { target: 'skills-install', label: 'Abrir pasta de habilidades', test: /^(habilidades|skills)$/i }
  ];
  const EXT_SKILLS_PAGE = 120;
  const extSkills = { status: 'idle', list: [], error: '', query: '', limit: EXT_SKILLS_PAGE, sig: '' };

  function extTabsRoot() {
    return document.querySelector('.settings-extensions-tabs');
  }

  function extFolderButton(actions) {
    let btn = actions.querySelector('.archive-ext-folder');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'archive-ext-folder';
    btn.addEventListener('click', async () => {
      const target = btn.dataset.target || '';
      if (!target) return;
      btn.disabled = true;
      try {
        const result = await api.extFolder(target);
        if (result && result.opened === false) toast('Não foi possível abrir a pasta: ' + (result.error || 'erro desconhecido'));
      } catch (error) {
        toast('Não foi possível abrir a pasta: ' + (error?.message || String(error)));
      } finally { btn.disabled = false; }
    });
    actions.append(btn);
    return btn;
  }

  function loadExtSkills(force) {
    if (extSkills.status === 'loading') return;
    if (extSkills.status === 'ready' && !force) return;
    if (typeof api.skillsList !== 'function') return;
    extSkills.status = 'loading';
    extSkills.error = '';
    api.skillsList().then(result => {
      extSkills.list = Array.isArray(result?.skills) ? result.skills.slice() : [];
      extSkills.status = 'ready';
      extSkills.sig = '';
      document.querySelectorAll('.archive-ext-skills').forEach(renderExtSkills);
    }).catch(error => {
      extSkills.status = 'error';
      extSkills.error = error?.message || String(error);
      extSkills.sig = '';
      document.querySelectorAll('.archive-ext-skills').forEach(renderExtSkills);
    });
  }

  function filteredExtSkills() {
    const query = extSkills.query.trim().toLowerCase();
    if (!query) return extSkills.list;
    return extSkills.list.filter(skill => ((skill.name || '') + ' ' + (skill.id || '') + ' ' + (skill.description || '')).toLowerCase().includes(query));
  }

  function extSkillIcon() {
    const icon = document.createElement('span');
    icon.className = 'archive-ext-skill-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/></svg>';
    return icon;
  }

  async function openExtSkill(skill, btn) {
    btn.disabled = true;
    try {
      const result = await api.skillsOpen({ id: skill.id });
      if (result && result.opened === false) toast('Não foi possível abrir a habilidade: ' + (result.error || 'erro desconhecido'));
    } catch (error) {
      toast('Não foi possível abrir a habilidade: ' + (error?.message || String(error)));
    } finally { btn.disabled = false; }
  }

  async function openExtSkillFolder(skill, btn) {
    btn.disabled = true;
    try {
      const result = await api.skillsFolder({ target: skill.id });
      if (result && result.opened === false) toast('Não foi possível abrir a pasta: ' + (result.error || 'erro desconhecido'));
    } catch (error) {
      toast('Não foi possível abrir a pasta: ' + (error?.message || String(error)));
    } finally { btn.disabled = false; }
  }

  function renderExtSkills(block) {
    const listEl = block.querySelector('.archive-ext-list');
    const countEl = block.querySelector('.archive-ext-skills-count');
    const moreEl = block.querySelector('.archive-ext-more');
    if (!listEl || !countEl || !moreEl) return;
    if (extSkills.status === 'error') {
      const sig = 'error:' + extSkills.error;
      if (extSkills.sig !== sig) {
        extSkills.sig = sig;
        listEl.replaceChildren();
        const err = document.createElement('div');
        err.className = 'archive-ext-empty';
        err.textContent = 'Não foi possível ler a biblioteca: ' + extSkills.error;
        listEl.append(err);
      }
      if (countEl.textContent !== 'falhou') countEl.textContent = 'falhou';
      if (!moreEl.hidden) moreEl.hidden = true;
      return;
    }
    if (extSkills.status !== 'ready') {
      if (countEl.textContent !== 'Carregando…') countEl.textContent = 'Carregando…';
      return;
    }
    const filtered = filteredExtSkills();
    const shown = filtered.slice(0, extSkills.limit);
    const countText = filtered.length === extSkills.list.length
      ? extSkills.list.length + ' habilidades'
      : filtered.length + ' de ' + extSkills.list.length;
    if (countEl.textContent !== countText) countEl.textContent = countText;
    const moreHidden = filtered.length <= shown.length;
    if (moreEl.hidden !== moreHidden) moreEl.hidden = moreHidden;
    if (!moreHidden) {
      const moreText = 'Mostrar mais (' + (filtered.length - shown.length) + ')';
      if (moreEl.textContent !== moreText) moreEl.textContent = moreText;
    }
    const sig = [extSkills.query.trim().toLowerCase(), extSkills.limit, extSkills.list.length, filtered.length].join('|');
    if (extSkills.sig === sig) return;
    extSkills.sig = sig;
    listEl.replaceChildren();
    if (!shown.length) {
      const empty = document.createElement('div');
      empty.className = 'archive-ext-empty';
      empty.textContent = extSkills.list.length ? 'Nenhuma habilidade encontrada para "' + extSkills.query.trim() + '".' : 'Nenhuma habilidade instalada.';
      listEl.append(empty);
      return;
    }
    const frag = document.createDocumentFragment();
    for (const skill of shown) {
      const row = document.createElement('div');
      row.className = 'settings-extension-row archive-ext-skill-row';
      if (skill.description) row.title = skill.description;
      const lead = document.createElement('div');
      lead.className = 'settings-extension-lead';
      const name = document.createElement('span');
      name.className = 'settings-extension-name truncate';
      name.textContent = skill.name || skill.id || 'skill';
      lead.append(extSkillIcon(), name);
      const trailing = document.createElement('div');
      trailing.className = 'settings-extension-trailing archive-ext-row-actions';
      const source = document.createElement('span');
      source.className = 'archive-ext-source';
      source.textContent = skill.source === 'config' ? 'usuário' : 'instalação';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'archive-ext-row-btn';
      open.textContent = 'Abrir';
      open.title = 'Abrir o SKILL.md desta habilidade';
      open.onclick = () => openExtSkill(skill, open);
      const folder = document.createElement('button');
      folder.type = 'button';
      folder.className = 'archive-ext-row-btn';
      folder.textContent = 'Pasta';
      folder.title = 'Abrir a pasta desta habilidade';
      folder.onclick = () => openExtSkillFolder(skill, folder);
      trailing.append(source, open, folder);
      row.append(lead, trailing);
      frag.append(row);
    }
    listEl.append(frag);
  }

  function wireExtSkillsBlock(block) {
    const input = block.querySelector('.archive-ext-search-input');
    input.addEventListener('input', () => {
      extSkills.query = input.value || '';
      extSkills.limit = EXT_SKILLS_PAGE;
      renderExtSkills(block);
    });
    block.querySelectorAll('.archive-ext-folder-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const target = btn.dataset.target || 'skills-install';
        btn.disabled = true;
        try {
          const result = await api.skillsFolder({ target });
          if (result && result.opened === false) toast('Não foi possível abrir a pasta: ' + (result.error || 'erro desconhecido'));
        } catch (error) {
          toast('Não foi possível abrir a pasta: ' + (error?.message || String(error)));
        } finally { btn.disabled = false; }
      });
    });
    block.querySelector('.archive-ext-more').addEventListener('click', () => {
      extSkills.limit += EXT_SKILLS_PAGE;
      renderExtSkills(block);
    });
  }

  function createExtSkillsBlock() {
    const block = document.createElement('div');
    block.className = 'archive-ext-skills';
    block.innerHTML = `
      <div class="archive-ext-skills-head">
        <span class="settings-extension-heading text-13-medium">Archive Code · Biblioteca de habilidades</span>
        <span class="archive-ext-skills-count text-13-regular">Carregando…</span>
      </div>
      <div class="archive-ext-skills-tools">
        <div class="archive-ext-search"><input type="search" class="archive-ext-search-input" placeholder="Buscar habilidade…" aria-label="Buscar habilidade" autocomplete="off" spellcheck="false"></div>
        <button type="button" class="archive-ext-folder-btn" data-target="skills-install">Pasta da instalação</button>
        <button type="button" class="archive-ext-folder-btn" data-target="skills-config">Pasta do usuário</button>
      </div>
      <div data-component="settings-list" data-variant="catalog" class="archive-ext-list"></div>
      <div class="archive-ext-skills-foot"><button type="button" class="archive-ext-more" hidden>Mostrar mais</button></div>`;
    wireExtSkillsBlock(block);
    return block;
  }

  function watchExtTabs(root) {
    if (root.dataset.archiveExtWatch === '1') return;
    root.dataset.archiveExtWatch = '1';
    // O observer geral so ve childList/characterData; a troca de subaba nativa muda
    // aria-selected/hidden por atributo, entao o botao de pasta precisa deste gatilho proprio.
    const refresh = () => requestAnimationFrame(() => mountExtensions());
    root.addEventListener('click', refresh, true);
    root.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Home' || event.key === 'End') refresh();
    }, true);
    new MutationObserver(refresh).observe(root, { attributes: true, subtree: true, attributeFilter: ['aria-selected', 'hidden', 'data-state'] });
  }

  function mountExtensions() {
    const root = extTabsRoot();
    if (!root) return;
    watchExtTabs(root);
    const triggers = Array.from(root.querySelectorAll('[role="tab"]'));
    const activeTrigger = triggers.find(t => t.getAttribute('aria-selected') === 'true');
    const activeLabel = (activeTrigger?.textContent || '').trim();
    const folderTab = EXT_FOLDER_TABS.find(tab => tab.test.test(activeLabel)) || null;

    // Botao de pasta no cabecalho da pagina Extensoes, seguindo a subaba ativa.
    let actions = null;
    let page = root.parentElement;
    for (let depth = 0; page && depth < 8 && !actions; depth++, page = page.parentElement) {
      actions = page.querySelector('.settings-tab-header-actions');
    }
    if (actions) {
      const btn = extFolderButton(actions);
      if (folderTab) {
        if (btn.dataset.target !== folderTab.target) btn.dataset.target = folderTab.target;
        if (btn.textContent !== folderTab.label) btn.textContent = folderTab.label;
        if (btn.hidden) btn.hidden = false;
      } else if (!btn.hidden) {
        btn.hidden = true;
      }
    }

    // Biblioteca completa dentro do painel de Habilidades.
    const link = root.querySelector('a[href*="docs/skills"], .settings-extension-link[href*="skills"]');
    const section = link ? link.closest('.settings-section') : null;
    if (!section) return;
    let block = section.querySelector('.archive-ext-skills');
    if (!block) {
      block = createExtSkillsBlock();
      section.append(block);
      loadExtSkills(false);
    }
    renderExtSkills(block);
  }

  // ---------------------------------------------------------------- Menu do hamburguer
  // Mantem so o essencial: Recarregar, Reiniciar, Arquivo > Configuracoes e Ajuda > Exportar logs.
  // O restante (Editar, Visualizar, Ir, Janela, Nova sessao, Nova janela, Fechar janela) some.
  const MENU_ROOT_HIDE = /^(editar|visualizar|ir|janela|edit|view|go|window)$/i;
  const MENU_FILE_KEEP = /^(configura[çc][õo]es|settings)$/i;
  const MENU_HELP_KEEP = /^(exportar logs|export logs|export debug logs)/i;

  function menuItemLabel(item) {
    const content = item.querySelector('[data-slot="menu-v2-item-content"]');
    return ((content || item).textContent || '').replace(/\s+/g, ' ').trim();
  }

  function hideMenuNode(el) {
    if (!el || el.dataset.archiveMenuHidden === '1') return;
    el.dataset.archiveMenuHidden = '1';
    el.style.setProperty('display', 'none', 'important');
  }

  function archiveMenuItem(id, label, action) {
    const item = document.createElement('div');
    item.setAttribute('data-component', 'menu-v2-item');
    item.setAttribute('data-archive-menu-item', id);
    item.setAttribute('role', 'menuitem');
    item.setAttribute('tabindex', '0');
    const content = document.createElement('span');
    content.setAttribute('data-slot', 'menu-v2-item-content');
    content.textContent = label;
    item.append(content);
    const on = () => item.setAttribute('data-highlighted', '');
    const off = () => item.removeAttribute('data-highlighted');
    item.addEventListener('mouseenter', on);
    item.addEventListener('mouseleave', off);
    item.addEventListener('focus', on);
    item.addEventListener('blur', off);
    item.addEventListener('click', action);
    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action(); }
    });
    return item;
  }

  function pruneDesktopMenu() {
    const root = document.querySelector('[data-component="menu-v2-content"].desktop-app-menu:not(.desktop-app-menu-sub)');
    if (!root) return;
    const isOurs = el => el.hasAttribute('data-archive-menu-item');

    // Submenus: Arquivo > so Configuracoes; Ajuda > so Exportar logs; qualquer outro esvazia.
    document.querySelectorAll('.desktop-app-menu-sub').forEach(menu => {
      const items = Array.from(menu.querySelectorAll('[data-component="menu-v2-item"]')).filter(el => !isOurs(el));
      const keep = items.find(el => MENU_FILE_KEEP.test(menuItemLabel(el))) || items.find(el => MENU_HELP_KEEP.test(menuItemLabel(el))) || null;
      for (const el of items) {
        if (el !== keep) hideMenuNode(el);
      }
      menu.querySelectorAll('[data-slot="menu-v2-separator"]').forEach(hideMenuNode);
    });

    // Raiz: some Editar/Visualizar/Ir/Janela; localiza Arquivo para inserir os itens proprios antes.
    const rootItems = Array.from(root.querySelectorAll('[data-component="menu-v2-item"]')).filter(el => !isOurs(el));
    let arquivo = null;
    for (const el of rootItems) {
      if (!el.querySelector('[data-slot="menu-v2-item-chevron"]')) continue;
      const label = menuItemLabel(el);
      if (MENU_ROOT_HIDE.test(label)) hideMenuNode(el);
      else if (/^(arquivo|file)$/i.test(label)) arquivo = el;
    }
    root.querySelectorAll('[data-slot="menu-v2-separator"]').forEach(hideMenuNode);

    if (arquivo && !root.querySelector('[data-archive-menu-item]')) {
      const reload = archiveMenuItem('reload', 'Recarregar', () => { location.reload(); });
      const relaunch = archiveMenuItem('relaunch', 'Reiniciar', () => {
        if (relaunch.dataset.busy === '1') return;
        relaunch.dataset.busy = '1';
        Promise.resolve(typeof api.relaunch === 'function' ? api.relaunch() : null)
          .catch(error => { relaunch.dataset.busy = '0'; toast('Não foi possível reiniciar: ' + (error?.message || String(error))); });
      });
      const sep = document.createElement('div');
      sep.className = 'archive-menu-sep';
      sep.setAttribute('role', 'separator');
      arquivo.parentElement.insertBefore(reload, arquivo);
      arquivo.parentElement.insertBefore(relaunch, arquivo);
      arquivo.parentElement.insertBefore(sep, arquivo);
    }
  }

  // ---------------------------------------------------------------- Colagem de imagem no compositor
  // Alguns apps colocam a imagem no clipboard como data URL ou base64 dentro de text/plain
  // (as vezes junto com text/html). O editor nativo so le text/plain e despeja a base64
  // inteira no chat. Aqui esse texto vira File e e reentregue ao handler nativo como um
  // paste de arquivo, que o anexo do compositor ja sabe tratar.
  const PASTE_IMAGE_DATA_URL = /^data:(image\/(?:png|jpe?g|gif|webp|bmp|avif));base64,([\s\S]+)$/i;
  const syntheticPastes = new WeakSet();

  function imageMimeFromBase64(clean) {
    if (clean.startsWith('iVBORw0KGgo')) return 'image/png';
    if (clean.startsWith('/9j/')) return 'image/jpeg';
    if (clean.startsWith('R0lGOD')) return 'image/gif';
    if (clean.startsWith('UklGR')) return 'image/webp';
    if (/^Qk[0-9A-Za-z]/.test(clean)) return 'image/bmp';
    return '';
  }

  function dataUrlToImageFile(dataUrl) {
    const match = PASTE_IMAGE_DATA_URL.exec(String(dataUrl || '').trim());
    if (!match) return null;
    const mime = match[1].toLowerCase();
    const clean = match[2].replace(/\s+/g, '');
    if (clean.length < 64 || clean.length > 30000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
    let bytes;
    try {
      const bin = atob(clean);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } catch { return null; }
    if (bytes.length < 32) return null;
    const ext = mime === 'image/jpeg' ? 'jpg' : mime.slice(6);
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    try { return new File([bytes], 'imagem-colada-' + stamp + '.' + ext, { type: mime }); }
    catch { return null; }
  }

  function imageFileFromClipboard(cd) {
    if (!cd) return null;
    try {
      if (Array.from(cd.items || []).some(item => item.kind === 'file')) return null;
    } catch {}
    let plain = '';
    let html = '';
    try { plain = String(cd.getData('text/plain') || '').trim(); } catch {}
    try { html = String(cd.getData('text/html') || ''); } catch {}
    if (plain && PASTE_IMAGE_DATA_URL.test(plain)) {
      const file = dataUrlToImageFile(plain);
      if (file) return file;
    }
    if (plain && plain.length >= 128 && plain.length <= 30000000 && /^[A-Za-z0-9+/=\s]+$/.test(plain)) {
      const clean = plain.replace(/\s+/g, '');
      const mime = imageMimeFromBase64(clean);
      if (mime) {
        const file = dataUrlToImageFile('data:' + mime + ';base64,' + clean);
        if (file) return file;
      }
    }
    if (html) {
      const match = /<img\b[^>]*\bsrc\s*=\s*["'](data:image\/[^"']+)["']/i.exec(html);
      if (match) {
        const file = dataUrlToImageFile(match[1].replace(/&amp;/g, '&'));
        if (file) return file;
      }
    }
    return null;
  }

  function dispatchImagePaste(editor, file) {
    const dt = new DataTransfer();
    dt.items.add(file);
    try {
      const pasted = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      if (pasted.clipboardData) {
        syntheticPastes.add(pasted);
        editor.dispatchEvent(pasted);
        if (pasted.defaultPrevented) return true;
      }
    } catch {}
    try {
      const dropped = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
      syntheticPastes.add(dropped);
      editor.dispatchEvent(dropped);
      return true;
    } catch { return false; }
  }

  document.addEventListener('paste', event => {
    if (syntheticPastes.has(event)) return;
    const target = event.target instanceof Element ? event.target.closest('[data-component="composer-editor"]') : null;
    if (!target) return;
    const file = imageFileFromClipboard(event.clipboardData);
    if (!file) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    event.stopPropagation();
    if (!dispatchImagePaste(target, file)) toast('Não foi possível anexar a imagem colada.');
  }, true);

  // O fluxo automatico roda no main (archive-updates.js): ao abrir, procura release novo,
  // baixa, confere o SHA-256, instala e reabre o app. Aqui so ouvimos o progresso e avisamos.
  let startupUpdateChecked = false;
  let startupAutoToast = '';
  function checkUpdateOnStartup() {
    if (startupUpdateChecked) return;
    startupUpdateChecked = true;
    if (!api.onUpdateProgress) return;
    api.onUpdateProgress(progress => {
      const phase = progress?.phase;
      if (!phase || (!String(phase).startsWith('auto') && phase !== 'installing')) return;
      if (phase === 'auto-found') {
        const key = 'found:' + (progress.latestVersion || '');
        if (startupAutoToast === key) return;
        startupAutoToast = key;
        const version = progress.latestVersion ? ' v' + progress.latestVersion : '';
        toast('Atualização' + version + ' encontrada. Baixando e instalando em segundo plano — o app reabre atualizado.', 14000);
      } else if (phase === 'installing') {
        toast('Instalando a atualização v' + (progress.version || '') + '. O app vai fechar e reabrir sozinho.', 8000);
      } else if (phase === 'auto-error') {
        toast('Atualização automática falhou: ' + (progress.message || 'erro desconhecido') + '. Tente de novo em Configurações → Preferências.', 14000);
      }
    });
  }

  function wire(bar) {
    // Rotacionar, auto-rotação e internet normal ficam na barrinha do compositor. O botão Rede também.
    bar.querySelectorAll('.archive-rotate').forEach(b => { b.onclick = rotateWarp; });
    bar.querySelectorAll('.archive-system').forEach(b => { b.onclick = useSystem; });
    bar.querySelectorAll('.archive-autowarp').forEach(b => { b.onclick = toggleAutoWarp; });
    bar.querySelectorAll('.archive-jailbreak').forEach(b => { b.onclick = e => createJailbreak(e.currentTarget); });
    bar.querySelectorAll('.archive-improve').forEach(b => { b.onclick = e => improve(bar, e.currentTarget); });
    bar.querySelectorAll('.archive-jailbreak-lib').forEach(b => { b.onclick = () => openJailbreakModal(); });
    bar.querySelectorAll('.archive-undo').forEach(b => {
      b.onclick = () => {
        const editor = editorFor(bar);
        if (original && original.editor === editor) {
          replace(editor, original.text);
          original = undefined;
          bar.querySelectorAll('.archive-undo').forEach(u => { u.hidden = true; });
          toast('Texto original restaurado.');
        }
      };
    });
  }

  function mountWordmark() {
    for (const host of document.querySelectorAll('[data-component="new-session-wordmark"]')) {
      if (host.querySelector('.archive-wordmark')) continue;
      const mark = document.createElement('div');
      mark.className = 'archive-wordmark';
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<span class="archive-wordmark-mark">A</span><span class="archive-wordmark-name">ARCHIVE</span><span class="archive-wordmark-code">CODE</span>';
      host.append(mark);
    }
  }

  function mount() {
    mountWordmark();
    mountNet();
    refreshToolbarDensity();
    for (const composer of document.querySelectorAll('[data-component="composer"]')) {
      if (composer.querySelector('.archive-tools')) continue;
      const bar = document.createElement('div');
      bar.className = 'archive-tools';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', 'Archive Code');
      bar.innerHTML = `
        <span class="archive-proxy" title="Estado da rede (WARP)">…</span>
        <button type="button" class="archive-rotate" title="Rotacionar o IP pelo método escolhido no botão Rede (na barra)">Rotacionar IP</button>
        <button type="button" class="archive-autowarp" aria-pressed="false" title="Auto-rotação: ao aparecer a mensagem de limite grátis no chat, troca o IP pelo método escolhido e envia a continuação">Auto-rotação</button>
        <button type="button" class="archive-system" title="Voltar à conexão normal do computador (sem WARP/VPN)">Internet normal</button>
        <button type="button" class="archive-jailbreak" title="Cria uma conversa nova com a skill jailbreak-creator-v12: entrevista curta com persona, apelido e nível de agressividade personalizados">Criar Jailbreak</button>
        <button type="button" class="archive-improve" title="Reescreve o prompt do compositor: usa o modelo conectado e cai para organização local se a IA falhar">✦ Melhorar</button>
        <button type="button" class="archive-undo" hidden title="Restaurar o texto original">Desfazer</button>
        <button type="button" class="archive-jailbreak-lib" data-active="false" title="Biblioteca de jailbreaks do projeto e colar texto">Jailbreak</button>
`;
      composer.prepend(bar);
      if (netPill) { netPill.hidden = false; bar.append(netPill); }
      observeToolbar(bar);
      wire(bar);
      applyAutoWarpButtons();
      if (settings) apply(settings);
    }
    mountMic();
    mountNativeSettings();
    mountExtensions();
    pruneDesktopMenu();
    flushClickSound();
    warpStatusIfNeeded();
  }

  let warpTick = 0;
  function warpStatusIfNeeded() {
    if (Date.now() - warpTick < 15000) return;
    warpTick = Date.now();
    warpStatus();
  }

  const wallpaper = document.createElement('div');
  wallpaper.id = 'archive-wallpaper';
  wallpaper.setAttribute('aria-hidden', 'true');
  const shade = document.createElement('div');
  shade.id = 'archive-shade';
  shade.setAttribute('aria-hidden', 'true');
  document.body.append(wallpaper, shade);
  // O campo de estrelas e o halo de matriz vem da camada archive-motion.js.

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; mount(); });
    scheduleAutoWarpCheck();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  mount();
  api.get().then(value => { apply(value); checkUpdateOnStartup(); }).catch(error => toast(error.message || String(error)));
  api.autoWarpGet?.().then(value => { applyAutoWarp(!!value?.enabled, value); if (autoWarpEnabled) scheduleAutoWarpCheck(800); }).catch(() => {});
  waitForMotion();
  setInterval(warpStatus, 15000);
  setInterval(checkAutoWarp, 5000);

  window.addEventListener('error', event => { console.error('[Archive] erro na página:', event.message); });
})();
