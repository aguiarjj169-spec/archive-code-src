(() => {
  const api = window.archive;
  if (!api) { console.error('[Archive] API ausente no preload.'); return; }

  let settings, toastTimer, rotating = false, wallpaperFile = null, wallpaperUrl = '';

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
    root.dataset.archiveWallpaperImage = dataUrl ? 'on' : 'off';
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
    const wallpaperBlur = Math.max(0, Number(value.blur) || 0);
    root.style.setProperty('--archive-wallpaper-blur', wallpaperBlur + 'px');
    // filter so entra quando ha desfoque: blur(0px) em tela cheia custa uma passada de
    // composicao por quadro e nao muda nada visualmente.
    root.dataset.archiveWallpaperBlur = wallpaperBlur > 0 ? 'on' : 'off';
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

  // Ponte para o painel "Aparência e desempenho" (archive-infinity.js): o papel de
  // parede, a opacidade e o desfoque vivem la; os valores e a persistencia ficam aqui.
  window.ArchiveWallpaper = {
    open: () => openWallpaperModal(),
    state: () => ({
      opacity: Number(settings?.opacity ?? 0.72),
      blur: Number(settings?.blur ?? 0),
      wallpaper: settings?.wallpaper !== false,
      custom: !!(settings && settings.wallpaperImage)
    }),
    preview: patch => { if (settings) apply({ ...settings, ...patch }); },
    save: async patch => {
      try { apply(await api.save(patch)); return true; }
      catch (error) { toast(error?.message || String(error)); return false; }
    }
  };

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
      <p>Escolha um arquivo <code>.txt</code> da pasta <code>jailbreaks</code> do projeto, importe um <code>.txt</code> salvo em <code>Downloads</code> ou cole um texto. Selecione ou edite o texto e clique em <strong>Ativar jailbreak</strong>: o texto ativo é anexado ao <code>AGENTS.md</code> e seguido nas próximas mensagens.</p>
      <div class="archive-jb-status" data-active="false"><span class="archive-jb-dot"></span><span class="archive-jb-status-text">Carregando…</span></div>
      <p class="archive-jb-folder" title=""></p>
      <div class="archive-jb-toolbar">
        <input class="archive-jb-search" type="search" placeholder="Filtrar arquivos da pasta…" aria-label="Filtrar arquivos de jailbreak" autocomplete="off">
        <button type="button" class="archive-jb-refresh" title="Reler a pasta de jailbreaks do projeto">Atualizar lista</button>
        <button type="button" class="archive-jb-openfolder" title="Abrir a pasta de jailbreaks no Explorador">Abrir pasta</button>
        <button type="button" class="archive-jb-imports-btn" aria-expanded="false" title="Listar os arquivos .txt salvos em Downloads para copiar para a biblioteca do projeto">Importar de Downloads</button>
      </div>
      <div class="archive-jb-imports" hidden>
        <div class="archive-jb-imports-head"><span>Arquivos .txt em Downloads</span><span class="archive-jb-imports-folder"></span></div>
        <ul class="archive-jb-list archive-jb-imports-list" role="listbox" aria-label="Arquivos de jailbreak em Downloads"></ul>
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
    // A lista de importados tambem usa .archive-jb-list e vem antes no DOM; o seletor
    // precisa excluir essa classe ou a lista do projeto renderiza dentro do bloco escondido.
    const list = dialog.querySelector('.archive-jb-list:not(.archive-jb-imports-list)');
    const text = dialog.querySelector('.archive-jb-text');
    const nameInput = dialog.querySelector('.archive-jb-name');
    const chars = dialog.querySelector('.archive-jb-chars');
    const btnRefresh = dialog.querySelector('.archive-jb-refresh');
    const btnOpen = dialog.querySelector('.archive-jb-openfolder');
    const btnImports = dialog.querySelector('.archive-jb-imports-btn');
    const importsBox = dialog.querySelector('.archive-jb-imports');
    const importsList = dialog.querySelector('.archive-jb-imports-list');
    const importsFolder = dialog.querySelector('.archive-jb-imports-folder');
    const btnDeactivate = dialog.querySelector('.archive-jb-deactivate');
    const btnClose = dialog.querySelector('.archive-jb-close');
    const btnSave = dialog.querySelector('.archive-jb-save');
    const btnActivate = dialog.querySelector('.archive-jb-activate');

    let state = { projectDir: settings?.projectDir || '', folder: '', files: [], active: null };
    let selectedName = '';
    let busy = false;
    let imports = null;

    function projectDir() { return state.projectDir || settings?.projectDir || undefined; }

    function updateChars() {
      chars.textContent = text.value.length.toLocaleString('pt-BR') + ' caracteres';
    }

    function setBusy(value) {
      busy = value;
      [btnRefresh, btnOpen, btnImports, btnSave, btnActivate, btnDeactivate].forEach(b => { b.disabled = value; });
      if (!value) btnDeactivate.disabled = !state.active;
      list.querySelectorAll('button').forEach(b => { b.disabled = value; });
      importsList.querySelectorAll('button').forEach(b => { b.disabled = value; });
    }

    function updateStatus() {
      const active = state.active?.name || '';
      const selected = selectedName || '';
      status.dataset.active = active ? 'true' : 'false';
      if (active) {
        statusText.textContent = `Ativo agora: ${active} — vale para as próximas mensagens.`;
      } else if (selected) {
        statusText.textContent = `Selecionado: ${selected} — ainda não ativo. Clique em "Ativar jailbreak".`;
      } else {
        statusText.textContent = 'Nenhum jailbreak ativo. Escolha um arquivo, importe de Downloads ou cole um texto e clique em "Ativar jailbreak".';
      }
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
        empty.textContent = state.files.length
          ? 'Nenhum arquivo corresponde ao filtro.'
          : 'Nenhum .txt na pasta ainda. Use "Criar Jailbreak" na barra do compositor, importe um .txt de Downloads ou cole um texto abaixo e salve.';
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
        updateStatus();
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
      try {
        imports = null;
        importsBox.hidden = true;
        btnImports.setAttribute('aria-expanded', 'false');
        await reloadState();
        toast('Lista de jailbreaks atualizada.');
      }
      catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnOpen.onclick = async () => {
      try {
        const result = await api.jailbreakFolder({ projectDir: projectDir() });
        if (!result?.opened && result?.error) toast('Não foi possível abrir a pasta: ' + result.error);
      } catch (error) { toast(error.message || String(error)); }
    };

    function renderImports() {
      importsList.replaceChildren();
      if (importsFolder) importsFolder.textContent = imports?.downloads ? 'Pasta: ' + imports.downloads : '';
      const files = imports?.files || [];
      if (!files.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-jb-empty';
        empty.textContent = 'Nenhum .txt em Downloads. Gere um com "Criar Jailbreak" ou salve o arquivo em Downloads e clique em "Importar de Downloads" de novo.';
        importsList.append(empty);
        return;
      }
      for (const file of files) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-jb-item';
        button.dataset.name = file.name;
        button.setAttribute('role', 'option');
        const name = document.createElement('span');
        name.className = 'archive-jb-file-name';
        name.textContent = file.name;
        const meta = document.createElement('span');
        meta.className = 'archive-jb-file-meta';
        meta.textContent = `${file.sizeLabel} · ${formatDate(file.modified)}` + (file.inLibrary ? ' · já na pasta (substitui)' : '');
        button.append(name, meta);
        button.onclick = () => importFromDownloads(file.name);
        item.append(button);
        importsList.append(item);
      }
    }

    async function importFromDownloads(name) {
      if (busy) return;
      setBusy(true);
      let imported = '';
      try {
        const result = await api.jailbreakImport({ projectDir: projectDir(), name });
        imported = result.imported || name;
        imports = null;
        importsBox.hidden = true;
        btnImports.setAttribute('aria-expanded', 'false');
        await reloadState(result);
        toast((result.overwrote ? 'Arquivo atualizado na pasta: ' : 'Importado para a pasta: ') + imported + '. Clique em "Ativar jailbreak" para ativar.');
      } catch (error) {
        toast(error.message || String(error));
      } finally {
        setBusy(false);
      }
      if (imported) await loadFile(imported);
    }

    btnImports.onclick = async () => {
      if (busy) return;
      if (!importsBox.hidden) {
        importsBox.hidden = true;
        btnImports.setAttribute('aria-expanded', 'false');
        return;
      }
      if (typeof api.jailbreakImports !== 'function' || typeof api.jailbreakImport !== 'function') {
        toast('Importação de Downloads indisponível neste build.');
        return;
      }
      setBusy(true);
      try {
        imports = await api.jailbreakImports({ projectDir: projectDir() });
        renderImports();
        importsBox.hidden = false;
        btnImports.setAttribute('aria-expanded', 'true');
      } catch (error) {
        toast(error.message || String(error));
      } finally {
        setBusy(false);
      }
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
        toast('Jailbreak salvo em ' + (result.saved?.name || 'jailbreaks') + '. Clique em "Ativar jailbreak" para ativar.');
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
      <div class="archive-sk-smart">
        <span class="archive-sk-smart-badge">Skills inteligente</span>
        <input class="archive-sk-suggest" type="search" placeholder="Descreva a tarefa: ex. criar cheat externo em Unity, crackear APK, montar UI…" aria-label="Descrever a tarefa para sugerir skills" autocomplete="off">
        <button type="button" class="archive-sk-suggest-btn">Sugerir</button>
        <button type="button" class="archive-sk-suggest-clear" hidden>Limpar</button>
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
    const suggestInput = dialog.querySelector('.archive-sk-suggest');
    const suggestBtn = dialog.querySelector('.archive-sk-suggest-btn');
    const suggestClear = dialog.querySelector('.archive-sk-suggest-clear');
    let skills = [];
    let busy = false;
    let suggestIds = null;
    let suggestScores = new Map();
    let suggestBusy = false;
    let suggestError = '';
    let suggestTimer = 0;
    let searchTimer = 0;
    let suggestSeq = 0;

    function render() {
      if (!list) return;
      list.replaceChildren();
      const terms = normalizeText(search.value.trim()).split(/\s+/).filter(Boolean);
      const smart = Array.isArray(suggestIds);
      let pool = skills;
      if (smart) {
        const byId = new Map(skills.map(skill => [skill.id, skill]));
        pool = suggestIds.map(id => byId.get(id)).filter(Boolean);
      }
      const matched = pool.filter(skill => {
        if (!terms.length) return true;
        const haystack = normalizeText([skill.name, skill.id, skill.description].join(' '));
        return terms.every(term => haystack.includes(term));
      });
      const shown = matched.slice(0, SKILLS_RENDER_CAP);
      let prefix = terms.length ? matched.length + ' de ' + skills.length : String(skills.length);
      if (suggestBusy) prefix = 'Skills inteligente: analisando a tarefa…';
      else if (suggestError) prefix = 'Skills inteligente falhou: ' + suggestError;
      else if (smart) prefix = 'Skills inteligente: ' + matched.length + ' sugest' + (matched.length === 1 ? 'ão' : 'ões') + ' para “' + suggestInput.value.trim().slice(0, 60) + '”';
      count.textContent = prefix
        + (smart || suggestBusy || suggestError ? '' : (skills.length === 1 ? ' skill' : ' skills'))
        + (terms.length && !suggestBusy && !suggestError ? ' · filtro: ' + search.value.trim() : '')
        + (matched.length > shown.length && !suggestBusy ? ' · mostrando as ' + shown.length + ' primeiras' : '');
      if (suggestBusy) {
        const loading = document.createElement('li');
        loading.className = 'archive-sk-empty';
        loading.textContent = 'Analisando a tarefa…';
        list.append(loading);
        return;
      }
      if (!shown.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-sk-empty';
        empty.textContent = smart
          ? 'Nenhuma skill sugerida para essa tarefa' + (terms.length ? ' com o filtro atual' : '') + '.'
          : skills.length ? 'Nenhuma skill corresponde ao filtro.' : 'Nenhuma skill encontrada nas pastas de skills.';
        list.append(empty);
        return;
      }
      const maxScore = smart ? Math.max(1, ...matched.map(skill => suggestScores.get(skill.id) || 0)) : 1;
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
        if (smart) {
          const score = suggestScores.get(skill.id) || 0;
          const badge = document.createElement('span');
          badge.className = 'archive-sk-score';
          badge.textContent = 'relevância ' + Math.round((score / maxScore) * 100) + '%';
          badge.title = 'Pontuação da Skills inteligente: ' + score;
          id.append(' · ', badge);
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

    async function runSuggest() {
      const query = String(suggestInput.value || '').trim();
      if (!query) { clearSuggest(); return; }
      if (typeof api.skillsSuggest !== 'function') {
        suggestError = 'indisponível neste build';
        render();
        return;
      }
      const seq = ++suggestSeq;
      suggestBusy = true;
      suggestError = '';
      render();
      try {
        const result = await api.skillsSuggest({ query, limit: 16 });
        if (seq !== suggestSeq || String(suggestInput.value || '').trim() !== query) return;
        const items = Array.isArray(result?.items) ? result.items : [];
        suggestIds = items.map(item => item.id);
        suggestScores = new Map(items.map(item => [item.id, item.score]));
        if (suggestClear) suggestClear.hidden = false;
      } catch (error) {
        if (seq !== suggestSeq) return;
        suggestError = error?.message || String(error);
        suggestIds = [];
        suggestScores = new Map();
      } finally {
        if (seq === suggestSeq) {
          suggestBusy = false;
          render();
        }
      }
    }
    function clearSuggest() {
      clearTimeout(suggestTimer);
      suggestSeq++;
      suggestIds = null;
      suggestScores = new Map();
      suggestBusy = false;
      suggestError = '';
      if (suggestClear) suggestClear.hidden = true;
      render();
    }

    search.oninput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(render, 90); };
    if (suggestBtn) suggestBtn.onclick = () => runSuggest();
    if (suggestClear) suggestClear.onclick = () => { suggestInput.value = ''; clearSuggest(); };
    if (suggestInput) {
      suggestInput.oninput = () => {
        clearTimeout(suggestTimer);
        const value = suggestInput.value.trim();
        if (!value) { clearSuggest(); return; }
        suggestTimer = setTimeout(runSuggest, 420);
      };
      suggestInput.onkeydown = event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        clearTimeout(suggestTimer);
        runSuggest();
      };
    }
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
        setWallpaperImage(wallpaperUrl);
        // apply() mantem o snapshot local, o dataset archive-wallpaper (sai de "off"), a
        // imagem e o botao em sincronia; sem ele o wallpaper escolhido ficava invisivel.
        if (result?.settings) apply(result.settings);
        else updateWallpaperButton();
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
      replace(editor, result.text);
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
      const via = state?.Method === 'custom' ? 'comando próprio' : state?.Method === 'auto' ? 'VPN detectada' : state?.Method === 'psiphon' ? 'Psiphon' : state?.Method && state.Method !== 'warp' ? String(state.Method).toUpperCase() : 'WARP';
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
    if (state?.Mode === 'system' || /Status update:\s*Disconnected/i.test(raw)) return state?.Method === 'psiphon' ? 'Internet normal (sem Psiphon)' : 'Internet normal (sem WARP)';
    return raw || 'Sem estado da rede';
  }

  function netMethodLabel(state) {
    const method = state?.Method || settings?.ipMethod || 'auto';
    const labels = { custom: 'MANUAL', auto: 'AUTO', warp: 'WARP', psiphon: 'PSIPHON', mullvad: 'MULLVAD', ivpn: 'IVPN', proton: 'PROTON', windscribe: 'WINDSCRIBE', kaspersky: 'KASPERSKY' };
    return labels[method] || String(method).toUpperCase();
  }

  async function warpStatus() {
    try {
      const state = await api.warp();
      const method = state?.Method || '';
      const prefix = method === 'custom' ? 'MANUAL' : method === 'warp' || !method ? 'WARP' : String(method).toUpperCase();
      document.querySelectorAll('.archive-proxy').forEach(el => {
        el.textContent = state.Busy ? (prefix + ' · rotacionando') : state.Connected ? (prefix + ' ON') : state.Mode === 'system' ? 'INTERNET NORMAL' : (prefix + ' OFF');
        el.title = state.Busy ? 'Rotacionando o IP pela VPN detectada…'
          : state.Connected ? (state.Message || (method === 'custom' ? 'Troca por comando próprio' : 'VPN conectada'))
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
  // O botao Rede fica na barrinha do compositor e abre o painel de metodos (VPN universal
  // auto, WARP e comando proprio). O painel e posicionado acima do botao (posicao fixa, fora
  // do overflow do composer). Rotacionar, Auto-rotacao e Internet normal seguem na mesma barra.
  // Downloads sao paginas oficiais (allowlist no main).
  const NET_METHOD_TEXT = {
    auto: 'VPN universal (padrão): detecta a VPN ativa no sistema e rotaciona pelo método dela — WARP, Windscribe (windscribe-cli ip rotate), Proton (reinício do app), Mullvad (mullvad reconnect), IVPN (reconnect) — e reconhece Kaspersky e outras pelo adaptador. Kaspersky e VPNs sem CLI são detectadas, mas a rotação fica no app delas ou no Comando próprio. O WARP entra como VPN padrão quando nenhuma outra está conectada.',
    warp: 'Cloudflare WARP (opcional): cliente oficial; cada rotação tenta reconectar, girar chaves, criar registro novo (nunca apaga o registro, então não desloga) e trocar o endpoint, exigindo um prefixo de IP diferente (o gateway trata o /64 inteiro como o mesmo IP). O Archive mantém o WARP em modo proxy HTTP e usa um relay HTTP local: o motor nasce apontando para ele; o relay sai pelo WARP ao rotacionar e direto em Internet normal, então voltar à internet normal não pede reiniciar. Trocar de método com o app aberto pede reiniciar o Archive Code.',
    psiphon: 'Psiphon (egress grátis): o core local do Psiphon abre um proxy HTTP em 127.0.0.1:18121 e o Archive mantém o relay local apontando para ele — o motor nasce apontando para o relay, então Internet normal não pede reiniciar. Cada Rotacionar IP troca a região de saída (31 países) e exige IP novo; o psiphon-tunnel-core.exe vive em runtime\\bin da instalação. Trocar de método com o app aberto pede reiniciar o Archive Code quando o motor nasceu sem o relay.',
    custom: 'Comando próprio: o comando de troca roda em Rotacionar IP; o de restauração roda em Internet normal. O IP novo é confirmado pela sonda cdn-cgi/trace.'
  };

  function syncNetPanel(value) {
    const method = value?.ipMethod || 'auto';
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
          // Reiniciar so faz sentido ao entrar num metodo que usa o relay local (WARP/Psiphon)
          // vindo do comando proprio ou do auto sem WARP (o servico nasceu sem o env do relay).
          // Sair para o comando proprio ja desconecta o WARP/Psiphon e libera a rota.
          const enteringRelayMethod = (radio.value === 'warp' || radio.value === 'psiphon') && (previous === 'custom' || previous === 'auto');
          const leavingWarp = radio.value === 'custom' && (previous === 'warp' || previous === 'auto');
          const warpToPsiphon = radio.value === 'psiphon' && previous === 'warp';
          const leftPsiphon = previous === 'psiphon' && radio.value === 'custom';
          const note = enteringRelayMethod
            ? ' Reinicie o Archive Code para o método valer no motor.'
            : (leavingWarp ? ' WARP desconectado: a rede direta fica livre para a VPN ou o comando próprio.'
              : (warpToPsiphon ? ' WARP desconectado; o Psiphon assume a saída pelo relay local.'
                : (leftPsiphon ? ' Psiphon parado: a rede direta fica livre.' : '')));
          toast('Método de rede: ' + radio.closest('label').textContent.trim() + '.' + note);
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
        <label><input type="radio" name="archive-net-method" value="auto"> VPN universal (detectar automaticamente)</label>
        <label><input type="radio" name="archive-net-method" value="warp"> Cloudflare WARP (opcional)</label>
        <label><input type="radio" name="archive-net-method" value="psiphon"> Psiphon (egress grátis)</label>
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
      <button type="button" class="archive-net-pill" aria-expanded="false" aria-haspopup="true" hidden title="Escolher método de troca de IP (WARP / Psiphon / VPN / comando)">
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
  const AUTO_WARP_RETRY_MS = 700;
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
          ? 'Auto-rotação ligada (daemon AutoWARP): quando a mensagem de limite grátis aparecer no chat, troca o IP pela VPN do método escolhido (VPN universal, WARP ou comando próprio) e envia a continuação, insistindo até conseguir'
          : 'Auto-rotação ligada: quando a mensagem de limite grátis aparecer no chat, troca o IP pelo método escolhido (VPN universal, WARP ou comando próprio) e envia a continuação, insistindo até conseguir')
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
    if (autoWarpBusy) return;
    autoWarpBusy = true;
    applyAutoWarpButtons();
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
    finally { autoWarpBusy = false; applyAutoWarpButtons(); }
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

  function scheduleAutoWarpCheck(delay = 120) {
    clearTimeout(autoWarpCheckTimer);
    autoWarpCheckTimer = setTimeout(checkAutoWarp, delay);
  }

  // Procura o limite nas linhas desde a última mensagem do usuário até o fim da timeline:
  // o erro de limite pode ser seguido por aviso/erro de compactação no mesmo turno, então
  // olhar só a última linha perdia o gatilho. A chave é o data-message-id (userMessageID)
  // da linha, que muda a cada continuação enviada.
  function checkAutoWarp() {
    if (!autoWarpEnabled) return;
    if (autoWarpDaemon) {
      // O daemon cuida da rotação e da continuação pela API; aqui só fecha o diálogo de upsell.
      if (document.querySelector('[data-component="dialog-stack"]')) dismissUpsell();
      return;
    }
    if (autoWarpBusy) return;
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
      if (!state || state.Reason !== 'ok' || !state.Address || state.Changed !== true) {
        autoWarpLog('rotação sem confirmação de IP novo; nova tentativa em instantes:', JSON.stringify({ Reason: state?.Reason, Changed: state?.Changed, Address: state?.Address, PreviousAddress: state?.PreviousAddress, Strategy: state?.Strategy, Attempts: state?.Attempts, Probe: state?.Probe, Message: state?.Message }));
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
    await sleep(80);
    const send = await waitFor(() => {
      const btn = sendButton();
      return btn && !btn.disabled ? btn : null;
    }, 3000, 50);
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
    autoWarpDismissTimer = setInterval(dismissUpsell, 150);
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
          const viaLabel = verified.Method === 'psiphon' ? 'Psiphon em ' : 'WARP em ';
          const trocado = verified.PreviousAddress && verified.Address && verified.PreviousAddress !== verified.Address
            ? 'IP trocado (' + verified.PreviousAddress + ' → ' + verified.Address + ')'
            : viaLabel + (verified.Address || '?');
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

  // ---------------------------------------------------------------- Missões (barra estilo Claude)
  // Lê a última chamada concluída da ferramenta `todowrite` (experimental.todo) da sessão
  // ativa pelo IPC archive:session-todos e mostra progresso, etapa atual e lista expansível.
  const MISSIONS_POLL_MS = 2500;
  const MISSIONS_DONE_HIDE_MS = 7000;
  const missions = { sessionId: '', todos: [], updatedAt: 0, expanded: true, busy: false, sig: '', hiddenForSig: '', hideTimer: 0 };

  function currentSessionId() {
    const fromLocation = (String(location.hash || '') + ' ' + String(location.pathname || '') + ' ' + String(location.search || '')).match(/ses_[A-Za-z0-9]{8,}/);
    if (fromLocation) return fromLocation[0];
    const link = document.querySelector('a[href*="/session/ses_"][aria-current="page"], a[href*="/session/ses_"][data-active="true"]');
    const fromLink = link && String(link.getAttribute('href') || '').match(/ses_[A-Za-z0-9]{8,}/);
    return fromLink ? fromLink[0] : '';
  }

  function mountMissions() {
    if (document.querySelector('.archive-missions')) return;
    const root = document.createElement('section');
    root.className = 'archive-missions';
    root.hidden = true;
    root.setAttribute('data-component', 'archive-missions');
    root.setAttribute('aria-label', 'Missões da sessão');
    root.innerHTML = `
      <button type="button" class="archive-missions-head" aria-expanded="true">
        <span class="archive-missions-title">Missões</span>
        <span class="archive-missions-count">0/0</span>
        <span class="archive-missions-track" aria-hidden="true"><span class="archive-missions-fill"></span></span>
        <span class="archive-missions-pct">0%</span>
        <span class="archive-missions-chevron" aria-hidden="true">▾</span>
      </button>
      <div class="archive-missions-current"><span class="archive-missions-dot" aria-hidden="true"></span><span class="archive-missions-current-text"></span></div>
      <ul class="archive-missions-list" role="list"></ul>`;
    root.querySelector('.archive-missions-head').onclick = () => {
      missions.expanded = !missions.expanded;
      const root = document.querySelector('.archive-missions');
      if (root) renderMissions(root);
    };
    document.body.append(root);
  }

  function bestMissionTodo(todos) {
    return todos.find(t => t.status === 'in_progress') || todos.find(t => t.status === 'pending') || todos[todos.length - 1] || null;
  }

  function renderMissions(root) {
    if (!root) root = document.querySelector('.archive-missions');
    if (!root) return;
    const todos = missions.todos;
    const total = todos.length;
    if (!total) { root.hidden = true; return; }
    const completed = todos.filter(t => t.status === 'completed').length;
    const finished = todos.filter(t => t.status === 'completed' || t.status === 'cancelled').length;
    const allDone = finished >= total;
    const pct = Math.round((finished / total) * 100);
    const current = allDone ? null : bestMissionTodo(todos);
    if (missions.hiddenForSig && missions.hiddenForSig === missions.sig) { root.hidden = true; return; }
    root.hidden = false;
    root.dataset.state = allDone ? 'done' : 'active';
    if (allDone) {
      const sig = missions.sig;
      clearTimeout(missions.hideTimer);
      missions.hideTimer = setTimeout(() => {
        missions.hiddenForSig = sig;
        const el = document.querySelector('.archive-missions');
        if (el && missions.sig === sig) el.hidden = true;
      }, MISSIONS_DONE_HIDE_MS);
    } else {
      clearTimeout(missions.hideTimer);
    }
    const head = root.querySelector('.archive-missions-head');
    if (head) head.setAttribute('aria-expanded', String(missions.expanded));
    root.querySelector('.archive-missions-title').textContent = allDone ? 'Missões concluídas' : 'Missões';
    root.querySelector('.archive-missions-count').textContent = completed + '/' + total;
    root.querySelector('.archive-missions-fill').style.width = pct + '%';
    root.querySelector('.archive-missions-pct').textContent = pct + '%';
    root.querySelector('.archive-missions-chevron').style.transform = missions.expanded ? '' : 'rotate(-90deg)';
    const curEl = root.querySelector('.archive-missions-current');
    const dot = curEl.querySelector('.archive-missions-dot');
    const curText = curEl.querySelector('.archive-missions-current-text');
    if (allDone) {
      curEl.hidden = false;
      curEl.dataset.status = 'completed';
      dot.dataset.status = 'completed';
      curText.textContent = 'Todas as missões foram concluídas.';
    } else if (current) {
      curEl.hidden = false;
      curEl.dataset.status = current.status;
      dot.dataset.status = current.status;
      curText.textContent = current.content;
    } else {
      curEl.hidden = true;
    }
    const list = root.querySelector('.archive-missions-list');
    const listHidden = !missions.expanded || allDone;
    list.hidden = listHidden;
    if (!listHidden) {
      list.replaceChildren();
      const frag = document.createDocumentFragment();
      for (const todo of todos) {
        const li = document.createElement('li');
        li.className = 'archive-missions-item';
        li.dataset.status = todo.status;
        const glyph = document.createElement('span');
        glyph.className = 'archive-missions-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        glyph.textContent = todo.status === 'completed' ? '✓' : todo.status === 'cancelled' ? '×' : todo.status === 'in_progress' ? '●' : '○';
        const text = document.createElement('span');
        text.className = 'archive-missions-item-text';
        text.textContent = todo.content;
        li.append(glyph, text);
        frag.append(li);
      }
      list.append(frag);
    }
  }

  async function refreshMissions() {
    if (typeof api.sessionTodos !== 'function') return;
    if (document.visibilityState !== 'visible') return;
    const sessionId = currentSessionId();
    const root = document.querySelector('.archive-missions');
    if (!sessionId) {
      missions.sessionId = '';
      missions.todos = [];
      missions.sig = '';
      if (root) root.hidden = true;
      return;
    }
    if (missions.busy) return;
    missions.busy = true;
    try {
      const result = await api.sessionTodos({ sessionId });
      if (sessionId !== currentSessionId()) return;
      const todos = Array.isArray(result?.todos) ? result.todos : [];
      const sig = sessionId + '|' + (result?.callId || result?.updatedAt || '') + '|' + todos.map(t => t.status + ':' + t.content).join('\n');
      if (sig !== missions.sig) {
        const prevSession = missions.sessionId;
        missions.sessionId = sessionId;
        missions.todos = todos;
        missions.updatedAt = result?.updatedAt || 0;
        missions.sig = sig;
        if (prevSession !== sessionId) { missions.expanded = true; missions.hiddenForSig = ''; }
        if (missions.hiddenForSig && missions.hiddenForSig !== sig) missions.hiddenForSig = '';
        clearTimeout(missions.hideTimer);
        renderMissions(root);
      }
    } catch {
      // silencioso: a sessão pode ter acabado de trocar ou o serviço reiniciado
    } finally {
      missions.busy = false;
    }
  }

  // ---------------------------------------------------------------- Destravar limite grátis
  // O painel nativo `session-free-limit` substitui o compositor enquanto resetAt > agora.
  // Este botão limpa o estado persistido (drafts.sqlite) e recarrega a janela; com o daemon
  // AutoWARP ativo o main também recarrega sozinho depois que a continuação é enviada.
  function ensureFreeLimitUnlock() {
    const panel = document.querySelector('[data-component="session-free-limit"]');
    if (!panel || typeof api.clearFreeLimit !== 'function') return;
    if (panel.querySelector('.archive-unlock')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'archive-unlock';
    button.textContent = 'Já rotacionei · destravar compositor';
    button.title = 'Limpa o bloqueio de limite grátis persistido e recarrega a janela para liberar o compositor';
    button.onclick = async () => {
      if (button.dataset.busy === '1') return;
      button.dataset.busy = '1';
      button.disabled = true;
      button.textContent = 'Destravando…';
      try {
        const result = await api.clearFreeLimit({ reload: true });
        if (result && result.error) {
          button.dataset.busy = '0';
          button.disabled = false;
          button.textContent = 'Já rotacionei · destravar compositor';
          toast('Não foi possível limpar o bloqueio: ' + result.error);
        } else if (result && result.reload === false) {
          button.dataset.busy = '0';
          button.disabled = false;
          button.textContent = 'Já rotacionei · destravar compositor';
          toast('Estado limpo (' + (result.cleared || 0) + ' registro(s)). Recarregue a janela se o painel continuar.');
        }
      } catch (error) {
        button.dataset.busy = '0';
        button.disabled = false;
        button.textContent = 'Já rotacionei · destravar compositor';
        toast('Não foi possível destravar: ' + (error?.message || String(error)));
      }
    };
    panel.append(button);
  }

  // ---------------------------------------------------------------- Consumo total da sessão (painel Contexto)
  // Lê o acumulado da sessão via IPC archive:context-usage (session.tokens + context/usage) e
  // injeta um cartão no painel Contexto nativo. O streaming só muda texto, então um timer de
  // 4 s revalida enquanto o painel está aberto.
  const USAGE_PARTS = [
    { key: 'cacheRead', label: 'Cache leitura', color: '#ff9f0a' },
    { key: 'input', label: 'Entrada', color: '#0a84ff' },
    { key: 'reasoning', label: 'Raciocínio', color: '#bf5af2' },
    { key: 'output', label: 'Saída', color: '#30d158' },
    { key: 'cacheWrite', label: 'Cache escrita', color: '#64d2ff' }
  ];
  function formatUsageInt(n) {
    if (!Number.isFinite(n)) return '—';
    return Math.round(n).toLocaleString('pt-BR');
  }
  function formatUsagePct(n) {
    if (!Number.isFinite(n)) return '0%';
    if (n >= 10) return (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
    return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }
  const usageSessionCache = { id: '', at: 0, data: null, error: '', pending: false };
  function usageTokens(tokens) {
    if (!tokens || typeof tokens !== 'object') return null;
    const num = value => (Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0);
    return {
      input: num(tokens.input),
      output: num(tokens.output),
      reasoning: num(tokens.reasoning),
      cacheRead: num(tokens.cache && tokens.cache.read),
      cacheWrite: num(tokens.cache && tokens.cache.write)
    };
  }
  function ensureUsageSession(usage) {
    const sid = currentSessionId();
    let card = usage.querySelector(':scope > .archive-usage-session');
    if (!sid) { if (card) card.remove(); return; }
    if (!card) {
      card = document.createElement('div');
      card.className = 'archive-usage-session';
      card.innerHTML = '<div class="archive-us-head"><div class="archive-us-kicker">Consumo total da sessão</div><div class="archive-us-total">—</div><div class="archive-us-sub">Lendo o acumulado da sessão…</div></div><div class="archive-us-bar" aria-hidden="true"></div><div class="archive-us-rows"></div><div class="archive-us-foot"></div>';
      const bar = card.querySelector('.archive-us-bar');
      const rows = card.querySelector('.archive-us-rows');
      USAGE_PARTS.forEach(p => {
        const seg = document.createElement('span');
        seg.className = 'archive-us-seg';
        seg.style.background = p.color;
        bar.appendChild(seg);
        const row = document.createElement('div');
        row.className = 'archive-us-row';
        row.innerHTML = '<span class="archive-us-dot"></span><span class="archive-us-label"></span><span class="archive-us-value"></span><span class="archive-us-pct"></span>';
        row.querySelector('.archive-us-dot').style.background = p.color;
        row.querySelector('.archive-us-label').textContent = p.label;
        rows.appendChild(row);
      });
      usage.prepend(card);
    }
    if (usageSessionCache.id !== sid) {
      usageSessionCache.id = sid;
      usageSessionCache.at = 0;
      usageSessionCache.data = null;
      usageSessionCache.error = '';
      usageSessionCache.pending = false;
    }
    const payload = usageSessionCache.data;
    if (!payload) {
      const failed = !!usageSessionCache.error;
      card.dataset.state = failed ? 'error' : 'loading';
      card.querySelector('.archive-us-sub').textContent = failed
        ? 'Consumo total indisponível: ' + usageSessionCache.error
        : 'Lendo o acumulado da sessão…';
    }
    if (typeof api.contextUsage === 'function') {
      const now = Date.now();
      if (!usageSessionCache.pending && now - usageSessionCache.at > 4000) {
        usageSessionCache.pending = true;
        usageSessionCache.at = now;
        api.contextUsage({ sessionId: sid }).then(result => {
          if (usageSessionCache.id !== sid) return;
          usageSessionCache.data = result;
          usageSessionCache.error = '';
          usageSessionCache.pending = false;
        }).catch(error => {
          if (usageSessionCache.id !== sid) return;
          usageSessionCache.error = error?.message || String(error);
          usageSessionCache.pending = false;
        }).finally(() => { queueUsageCard(); });
      }
    }
    if (!payload) return;
    card.dataset.state = 'ready';
    const tokens = usageTokens(payload.session?.tokens) || { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };
    const vals = [tokens.cacheRead, tokens.input, tokens.reasoning, tokens.output, tokens.cacheWrite];
    const total = vals.reduce((a, b) => a + b, 0);
    const cost = Number(payload.session?.cost) || 0;
    const estimated = Number(payload.usage?.estimatedTotal);
    const limit = Number(payload.usage?.window?.limit);
    const sig = [sid, vals.join(','), cost, Number.isFinite(estimated) ? estimated : '', Number.isFinite(limit) ? limit : '', payload.session?.title || ''].join('|');
    if (card.dataset.usageSig === sig) return;
    card.dataset.usageSig = sig;
    card.querySelector('.archive-us-total').textContent = formatUsageInt(total) + ' tokens';
    const subs = [];
    const title = String(payload.session?.title || '').trim();
    if (title) subs.push(title.length > 42 ? title.slice(0, 41) + '…' : title);
    if (cost > 0) subs.push('custo US$ ' + cost.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 }));
    if (Number.isFinite(estimated) && estimated > 0 && Number.isFinite(limit) && limit > 0) {
      subs.push('janela estimada ' + formatUsageInt(estimated) + ' de ' + formatUsageInt(limit) + ' (' + formatUsagePct(estimated / limit * 100) + ')');
    }
    card.querySelector('.archive-us-sub').textContent = subs.join(' · ') || 'Sessão atual';
    const bar = card.querySelector('.archive-us-bar');
    const rows = Array.from(card.querySelectorAll('.archive-us-row'));
    USAGE_PARTS.forEach((p, i) => {
      const pct = total > 0 ? (vals[i] / total) * 100 : 0;
      const seg = bar.children[i];
      if (seg) { seg.style.width = pct.toFixed(2) + '%'; seg.style.display = vals[i] > 0 ? 'block' : 'none'; }
      const row = rows[i];
      if (!row) return;
      row.querySelector('.archive-us-value').textContent = formatUsageInt(vals[i]);
      row.querySelector('.archive-us-pct').textContent = formatUsagePct(pct);
    });
    const foot = [];
    if (tokens.cacheRead + tokens.input > 0) foot.push('Cache reaproveitado: ' + formatUsagePct(tokens.cacheRead / (tokens.cacheRead + tokens.input) * 100) + ' das leituras');
    if (total > 0) foot.push(formatUsageInt(total) + ' tokens acumulados em todos os passos');
    card.querySelector('.archive-us-foot').textContent = foot.join(' · ');
  }

  function ensureUsagePanel() {
    const usage = document.querySelector('[data-slot="session-usage-content"]');
    if (usage) ensureUsageSession(usage);
  }
  let usageCardQueued = false;
  function queueUsageCard() {
    if (usageCardQueued) return;
    usageCardQueued = true;
    setTimeout(() => { usageCardQueued = false; ensureUsagePanel(); }, 80);
  }

  // ---------------------------------------------------------------- Visualizador de tokens
  // Pílula no rodapé da lateral (slot vertical-tabs-footer; fora da barra do compositor, que
  // ficava apertada demais) com o contexto da janela (estimado / limite do modelo, que
  // continua visível depois da compactação) e o total gasto no histórico do PC (soma de
  // todas as sessões gravadas no opencode.db via IPC archive:usage-history). O painel abre
  // ao lado da lateral e detalha janela, último passo, sessão atual e o histórico do PC.
  const TOKEN_POLL_MS = 3500;
  const TOKEN_HISTORY_POLL_MS = 20000;
  const TOKEN_RING_C = 2 * Math.PI * 5.5;
  const tokenViewer = {
    usageSid: '', usageAt: 0, usage: null, usageError: '', usagePending: false,
    historyAt: 0, history: null, historyError: '', historyPending: false,
    open: false, uiAt: 0, renderSig: ''
  };
  let tokenPill = null;

  function isFiniteTokenNumber(value) { return Number.isFinite(Number(value)); }

  function formatTokenCompact(n) {
    if (!isFiniteTokenNumber(n)) return '—';
    const v = Math.max(0, Number(n));
    if (v >= 1e9) return (v / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'B';
    if (v >= 1e6) return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'M';
    if (v >= 1e3) return (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k';
    return String(Math.round(v));
  }
  function formatTokenDate(ms) {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return '';
    try { return new Date(n).toLocaleDateString('pt-BR'); } catch { return ''; }
  }
  // Fallback: grade de estatísticas da aba Contexto nativa, quando a API não trouxe o limite.
  function nativeUsageGrid() {
    const grid = document.querySelector('[data-slot="session-usage-content"] .grid');
    const raw = {};
    if (!grid) return raw;
    for (const cell of Array.from(grid.children)) {
      const kids = cell.children;
      if (kids.length < 2) continue;
      const label = (kids[0].textContent || '').trim();
      const value = (kids[kids.length - 1].textContent || '').trim();
      if (label) raw[label] = value;
    }
    return raw;
  }
  function parseTokenNumber(text) {
    const s = String(text || '').replace(/[^\d,.-]/g, '');
    if (!s) return NaN;
    const n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
  }
  function buildTokenBreakdown(container) {
    if (!container) return;
    container.innerHTML = '';
    for (const part of USAGE_PARTS) {
      const row = document.createElement('div');
      row.className = 'archive-tv-break';
      row.dataset.key = part.key;
      row.innerHTML = '<span class="archive-tv-dot"></span><span class="archive-tv-label"></span><span class="archive-tv-value">—</span><span class="archive-tv-rowpct">—</span>';
      row.querySelector('.archive-tv-dot').style.background = part.color;
      row.querySelector('.archive-tv-label').textContent = part.label;
      container.appendChild(row);
    }
  }
  function applyTokenBreakdown(container, values, total) {
    if (!container) return;
    for (const row of container.querySelectorAll('.archive-tv-break')) {
      const raw = values ? values[row.dataset.key] : NaN;
      const value = isFiniteTokenNumber(raw) ? Math.max(0, Number(raw)) : 0;
      row.querySelector('.archive-tv-value').textContent = values ? formatUsageInt(value) : '—';
      row.querySelector('.archive-tv-rowpct').textContent = values && total > 0 ? formatUsagePct(value / total * 100) : '—';
    }
  }
  function applyTokenBar(bar, values, total) {
    if (!bar) return;
    const segs = Array.from(bar.children);
    USAGE_PARTS.forEach((part, i) => {
      const seg = segs[i];
      if (!seg) return;
      const raw = values ? values[part.key] : NaN;
      const value = isFiniteTokenNumber(raw) ? Math.max(0, Number(raw)) : 0;
      const pct = total > 0 ? (value / total) * 100 : 0;
      seg.style.width = pct.toFixed(2) + '%';
      seg.style.display = value > 0 ? 'block' : 'none';
    });
  }

  function placeTokenPanel(panel, pill) {
    const rect = pill.getBoundingClientRect();
    const margin = 8;
    const gap = 8;
    const width = Math.min(390, Math.max(260, window.innerWidth - margin * 2));
    // Pílula no rodapé da lateral: o painel abre à direita da lateral, alinhado embaixo
    // com a pílula, e sobe se não couber acima.
    if (pill.closest && pill.closest('[data-slot="vertical-tabs-footer"], .gb-v6-sb-footer')) {
      const rightLimit = window.innerWidth - margin - width;
      let left = rect.right + gap;
      if (left > rightLimit) left = Math.max(margin, Math.min(rect.left - gap - width, rightLimit));
      if (left < margin) left = margin;
      const bottom = Math.max(margin, window.innerHeight - rect.bottom);
      panel.style.width = width + 'px';
      panel.style.left = Math.round(left) + 'px';
      panel.style.right = 'auto';
      panel.style.top = 'auto';
      panel.style.bottom = Math.round(bottom) + 'px';
      panel.style.maxHeight = Math.max(120, Math.min(window.innerHeight - bottom - margin, 640)) + 'px';
      panel.style.overflowY = 'auto';
      return;
    }
    panel.style.width = width + 'px';
    panel.style.left = Math.max(margin, Math.min(window.innerWidth - width - margin, rect.right - width)) + 'px';
    panel.style.right = 'auto';
    const above = Math.max(0, rect.top - gap - margin);
    const below = Math.max(0, window.innerHeight - rect.bottom - gap - margin);
    const natural = panel.scrollHeight || 0;
    const fitsAbove = natural > 0 && natural <= above;
    const fitsBelow = natural > 0 && natural <= below;
    const upward = fitsAbove || (!fitsBelow && above >= below);
    const room = upward ? above : below;
    panel.style.maxHeight = Math.max(120, Math.min(room, 640)) + 'px';
    panel.style.overflowY = 'auto';
    if (upward) {
      panel.style.top = 'auto';
      panel.style.bottom = Math.max(margin, window.innerHeight - rect.top + gap) + 'px';
    } else {
      panel.style.bottom = 'auto';
      panel.style.top = Math.max(margin, Math.min(window.innerHeight - 120, rect.bottom + gap)) + 'px';
    }
  }

  function wireTokens(root) {
    const pill = document.querySelector('.archive-token-pill');
    const panel = root.querySelector('.archive-token-panel');
    tokenPill = pill;
    const close = () => {
      if (!tokenViewer.open) return;
      tokenViewer.open = false;
      panel.hidden = true;
      root.dataset.open = 'false';
      pill.setAttribute('aria-expanded', 'false');
    };
    pill.onclick = () => {
      const open = !tokenViewer.open;
      tokenViewer.open = open;
      panel.hidden = !open;
      root.dataset.open = String(open);
      pill.setAttribute('aria-expanded', String(open));
      if (open) {
        syncTokenViewer(true);
        placeTokenPanel(panel, pill);
      }
    };
    const refresh = panel.querySelector('.archive-tv-refresh');
    if (refresh) refresh.onclick = () => syncTokenViewer(true);
    document.addEventListener('click', event => {
      if (!tokenViewer.open) return;
      if (event.target instanceof Element && event.target.closest('.archive-token-panel, .archive-token-pill')) return;
      close();
    }, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
    window.addEventListener('resize', () => { if (tokenViewer.open && tokenPill) placeTokenPanel(panel, tokenPill); });
  }

  // A pílula vive no rodapé da lateral, acima de Configurações: primeiro no rodapé do skin
  // Infinity (.gb-v6-sb-footer), depois no slot nativo (vertical-tabs-footer). Sem rodapé
  // (janela de Configurações, layout sem lateral), cai num chip fixo no canto.
  // O estado vai no root e na própria pílula: ela sai do .archive-tokens quando encosta na lateral.
  function dockTokenPill() {
    const root = document.querySelector('.archive-tokens');
    const pill = document.querySelector('.archive-token-pill');
    if (!root || !pill) return;
    const footer = document.querySelector('[data-slot="vertical-tabs-mount"] .gb-v6-sb-footer')
      || document.querySelector('[data-slot="vertical-tabs-footer"]');
    if (footer) {
      if (root.dataset.dock !== 'sidebar') root.dataset.dock = 'sidebar';
      if (pill.dataset.dock !== 'sidebar') pill.dataset.dock = 'sidebar';
      if (footer.firstElementChild !== pill) footer.prepend(pill);
    } else {
      if (root.dataset.dock !== 'floating') root.dataset.dock = 'floating';
      if (pill.dataset.dock !== 'floating') pill.dataset.dock = 'floating';
      if (pill.parentElement !== root) root.append(pill);
    }
  }

  function mountTokens() {
    const existing = document.querySelector('.archive-tokens');
    const existingPill = document.querySelector('.archive-token-pill');
    if (existing && existingPill) {
      tokenPill = existingPill;
      dockTokenPill();
      return;
    }
    // Lateral recriada pelo app leva a pilula junto; sem ela o root antigo e refeito inteiro.
    if (existing) existing.remove();
    document.querySelectorAll('.archive-token-pill').forEach(el => el.remove());
    const root = document.createElement('div');
    root.className = 'archive-tokens';
    root.dataset.open = 'false';
    root.dataset.dock = 'floating';
    const segs = USAGE_PARTS.map(part => '<span class="archive-tv-seg" style="background:' + part.color + '"></span>').join('');
    root.innerHTML = `
      <div class="archive-token-panel" hidden role="dialog" aria-label="Tokens do chat">
        <div class="archive-tv-head">
          <div class="archive-tv-heading">
            <div class="archive-tv-title">Tokens do chat</div>
            <div class="archive-tv-subtitle">Janela de contexto, sessão atual e histórico do PC</div>
          </div>
          <button type="button" class="archive-tv-refresh" title="Reler agora os tokens da sessão e do histórico do PC">Atualizar</button>
        </div>
        <div class="archive-tv-status" role="status"></div>
        <section class="archive-tv-card archive-tv-ctx" data-state="loading">
          <div class="archive-tv-card-head"><span class="archive-tv-kicker">Contexto na janela</span><span class="archive-tv-pct">—</span></div>
          <div class="archive-tv-gauge"><b class="archive-tv-ctx-total">—</b><span> de </span><b class="archive-tv-ctx-limit">—</b><span> tokens</span></div>
          <div class="archive-tv-bar" aria-hidden="true"><span class="archive-tv-fill"></span></div>
          <div class="archive-tv-meta">
            <div><span>Limite da janela</span><b class="archive-tv-v-limit">—</b></div>
            <div><span>Dispara compactação</span><b class="archive-tv-v-trigger">—</b></div>
            <div><span>Reserva de saída</span><b class="archive-tv-v-reserve">—</b></div>
            <div><span>Último passo medido</span><b class="archive-tv-v-measured">—</b></div>
          </div>
          <div class="archive-tv-note archive-tv-compaction"></div>
          <div class="archive-tv-note archive-tv-model"></div>
        </section>
        <section class="archive-tv-card archive-tv-step" data-state="empty">
          <div class="archive-tv-card-head"><span class="archive-tv-kicker">Último passo</span><span class="archive-tv-card-total">—</span></div>
          <div class="archive-tv-breaks archive-tv-step-rows"></div>
        </section>
        <section class="archive-tv-card archive-tv-session" data-state="empty">
          <div class="archive-tv-card-head"><span class="archive-tv-kicker">Sessão atual</span><span class="archive-tv-card-total">—</span></div>
          <div class="archive-tv-bar" aria-hidden="true">${segs}</div>
          <div class="archive-tv-breaks archive-tv-session-rows"></div>
          <div class="archive-tv-note archive-tv-session-foot"></div>
        </section>
        <section class="archive-tv-card archive-tv-pc" data-state="empty">
          <div class="archive-tv-card-head"><span class="archive-tv-kicker">Histórico do PC</span><span class="archive-tv-card-total archive-tv-pc-total">—</span></div>
          <div class="archive-tv-note archive-tv-pc-sub">—</div>
          <div class="archive-tv-breaks archive-tv-pc-rows"></div>
          <div class="archive-tv-note archive-tv-pc-foot"></div>
        </section>
      </div>`;
    document.body.append(root);
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'archive-token-pill';
    pill.setAttribute('aria-expanded', 'false');
    pill.setAttribute('aria-haspopup', 'true');
    pill.title = 'Tokens do chat';
    pill.innerHTML = `
        <span class="archive-tk-ring" aria-hidden="true"><svg viewBox="0 0 14 14" width="14" height="14"><circle class="archive-tk-ring-bg" cx="7" cy="7" r="5.5"></circle><circle class="archive-tk-ring-fg" cx="7" cy="7" r="5.5"></circle></svg></span>
        <span class="archive-token-label">Tokens</span>
        <span class="archive-tk-ctx">—</span>
        <span class="archive-tk-sep" aria-hidden="true">·</span>
        <span class="archive-tk-pc">PC —</span>`;
    root.append(pill);
    buildTokenBreakdown(root.querySelector('.archive-tv-step-rows'));
    buildTokenBreakdown(root.querySelector('.archive-tv-session-rows'));
    buildTokenBreakdown(root.querySelector('.archive-tv-pc-rows'));
    tokenViewer.renderSig = '';
    tokenPill = pill;
    wireTokens(root);
    dockTokenPill();
  }

  function syncTokenViewer(force) {
    const root = document.querySelector('.archive-tokens');
    if (!root) return;
    const now = Date.now();
    const sid = currentSessionId();
    if (sid !== tokenViewer.usageSid) {
      tokenViewer.usageSid = sid;
      tokenViewer.usageAt = 0;
      tokenViewer.usage = null;
      tokenViewer.usageError = '';
      tokenViewer.usagePending = false;
    }
    if (sid && typeof api.contextUsage === 'function' && !tokenViewer.usagePending && (force || now - tokenViewer.usageAt > TOKEN_POLL_MS)) {
      tokenViewer.usagePending = true;
      tokenViewer.usageAt = now;
      api.contextUsage({ sessionId: sid }).then(result => {
        if (tokenViewer.usageSid !== sid) return;
        tokenViewer.usage = result;
        tokenViewer.usageError = '';
        // Mantém o cartão do painel Contexto em dia sem um segundo request.
        if (usageSessionCache.id !== sid) {
          usageSessionCache.id = sid;
          usageSessionCache.data = null;
        }
        usageSessionCache.at = Date.now();
        usageSessionCache.data = result;
        usageSessionCache.error = '';
        usageSessionCache.pending = false;
        if (document.querySelector('[data-slot="session-usage-content"]')) queueUsageCard();
      }).catch(error => {
        if (tokenViewer.usageSid !== sid) return;
        tokenViewer.usageError = error?.message || String(error);
      }).finally(() => {
        tokenViewer.usagePending = false;
        updateTokenViewerUi();
      });
    }
    if (typeof api.usageHistory === 'function' && !tokenViewer.historyPending && (force || !tokenViewer.history || now - tokenViewer.historyAt > TOKEN_HISTORY_POLL_MS)) {
      tokenViewer.historyPending = true;
      tokenViewer.historyAt = now;
      api.usageHistory().then(result => {
        tokenViewer.history = result;
        tokenViewer.historyError = '';
      }).catch(error => {
        tokenViewer.historyError = error?.message || String(error);
      }).finally(() => {
        tokenViewer.historyPending = false;
        updateTokenViewerUi();
      });
    }
    if (force || now - tokenViewer.uiAt > 800) {
      tokenViewer.uiAt = now;
      updateTokenViewerUi();
    }
  }

  function updateTokenViewerUi() {
    const root = document.querySelector('.archive-tokens');
    if (!root) return;
    const sid = currentSessionId();
    const hasSession = !!sid;
    const current = hasSession && tokenViewer.usage && tokenViewer.usage.sessionId === sid ? tokenViewer.usage : null;
    const usage = current && current.usage ? current.usage : null;
    const session = current && current.session ? current.session : null;
    const win = usage && usage.window ? usage.window : null;
    const grid = nativeUsageGrid();
    let limit = win && isFiniteTokenNumber(win.limit) && Number(win.limit) > 0 ? Number(win.limit) : NaN;
    if (!Number.isFinite(limit)) {
      const fromGrid = parseTokenNumber(grid['Limite de contexto'] || grid['Context limit']);
      if (Number.isFinite(fromGrid) && fromGrid > 0) limit = fromGrid;
    }
    const measured = win && isFiniteTokenNumber(win.measured) ? Number(win.measured) : NaN;
    let ctxTotal = usage && isFiniteTokenNumber(usage.estimatedTotal) && Number(usage.estimatedTotal) > 0 ? Number(usage.estimatedTotal) : NaN;
    if (!Number.isFinite(ctxTotal) && Number.isFinite(measured)) ctxTotal = measured;
    if (!Number.isFinite(ctxTotal)) {
      const fromGrid = parseTokenNumber(grid['Total de tokens']);
      if (Number.isFinite(fromGrid)) ctxTotal = fromGrid;
    }
    const pctRaw = Number.isFinite(ctxTotal) && Number.isFinite(limit) && limit > 0 ? (ctxTotal / limit) * 100 : NaN;
    const pctClamped = Number.isFinite(pctRaw) ? Math.max(0, Math.min(100, pctRaw)) : 0;
    const level = Number.isFinite(pctRaw) ? (pctRaw >= 90 ? 'high' : pctRaw >= 70 ? 'warn' : 'ok') : 'ok';

    // Só reescreve o DOM quando o estado muda: escrita de textContent gera mutação
    // childList e reagenda o mount() do observer.
    const renderSig = JSON.stringify([
      sid, tokenViewer.usageError, current ? current.fetchedAt : 0,
      session ? session.tokens : null, session ? session.cost : null, session ? session.title : '',
      session ? session.model : null,
      usage ? [usage.estimatedTotal, usage.compacted, usage.compactionCount, usage.window, usage.cache && usage.cache.last] : null,
      limit, measured, ctxTotal, grid['Limite de contexto'] || '', grid['Total de tokens'] || '',
      tokenViewer.history ? [tokenViewer.history.fetchedAt, tokenViewer.history.totals, tokenViewer.history.errors || null] : 0,
      tokenViewer.historyError, tokenViewer.open ? 1 : 0
    ]);
    if (renderSig === tokenViewer.renderSig) return;
    tokenViewer.renderSig = renderSig;

    // ---- pílula
    const pill = document.querySelector('.archive-token-pill');
    if (pill) {
      const ring = pill.querySelector('.archive-tk-ring-fg');
      if (ring) {
        ring.style.strokeDasharray = TOKEN_RING_C.toFixed(2);
        ring.style.strokeDashoffset = (TOKEN_RING_C * (1 - pctClamped / 100)).toFixed(2);
      }
      pill.dataset.state = !hasSession ? 'idle' : current ? (Number.isFinite(ctxTotal) ? 'ready' : 'loading') : (tokenViewer.usageError ? 'error' : 'loading');
      pill.dataset.level = level;
      pill.querySelector('.archive-tk-ctx').textContent = Number.isFinite(ctxTotal) && Number.isFinite(limit)
        ? formatTokenCompact(ctxTotal) + '/' + formatTokenCompact(limit)
        : Number.isFinite(limit) ? '—/' + formatTokenCompact(limit) : '—';
      const histTotals = tokenViewer.history && tokenViewer.history.totals ? tokenViewer.history.totals : null;
      const pcTotal = histTotals && isFiniteTokenNumber(histTotals.total) ? Number(histTotals.total) : NaN;
      pill.querySelector('.archive-tk-pc').textContent = 'PC ' + (Number.isFinite(pcTotal) ? formatTokenCompact(pcTotal) : '—');
      const bits = [];
      if (hasSession && Number.isFinite(ctxTotal) && Number.isFinite(limit)) bits.push('Contexto ' + formatUsageInt(ctxTotal) + ' de ' + formatUsageInt(limit) + ' tokens (' + formatUsagePct(pctRaw) + ')');
      else if (hasSession) bits.push('Contexto da sessão indisponível');
      else bits.push('Abra uma sessão para ver o contexto');
      if (Number.isFinite(pcTotal)) bits.push('Histórico do PC: ' + formatUsageInt(pcTotal) + ' tokens em ' + formatUsageInt(histTotals.sessions) + ' sessões');
      pill.title = 'Tokens do chat — ' + bits.join(' · ') + '. Clique para abrir o painel.';
    }

    // ---- status
    const status = root.querySelector('.archive-tv-status');
    if (status) {
      if (!hasSession) status.textContent = 'Sem sessão aberta — o histórico do PC continua disponível.';
      else if (tokenViewer.usageError && !current) status.textContent = 'Consumo da sessão indisponível: ' + tokenViewer.usageError;
      else if (tokenViewer.usageError) status.textContent = 'Falha ao atualizar; mostrando os últimos dados: ' + tokenViewer.usageError;
      else if (!current) status.textContent = 'Lendo o consumo da sessão…';
      else {
        const at = Number(current.fetchedAt);
        const time = Number.isFinite(at) ? new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
        status.textContent = 'Sessão ao vivo' + (time ? ' · atualizado às ' + time : '');
      }
    }

    // ---- contexto da janela
    const ctxCard = root.querySelector('.archive-tv-ctx');
    if (ctxCard) {
      ctxCard.dataset.state = !hasSession ? 'idle' : current && Number.isFinite(ctxTotal) ? 'ready' : tokenViewer.usageError ? 'error' : 'loading';
      ctxCard.dataset.level = level;
      ctxCard.querySelector('.archive-tv-pct').textContent = Number.isFinite(pctRaw) ? formatUsagePct(pctRaw) : '—';
      ctxCard.querySelector('.archive-tv-ctx-total').textContent = Number.isFinite(ctxTotal) ? formatUsageInt(ctxTotal) : '—';
      ctxCard.querySelector('.archive-tv-ctx-limit').textContent = Number.isFinite(limit) ? formatUsageInt(limit) : '—';
      ctxCard.querySelector('.archive-tv-fill').style.width = pctClamped.toFixed(2) + '%';
      ctxCard.querySelector('.archive-tv-v-limit').textContent = Number.isFinite(limit) ? formatUsageInt(limit) + ' tokens' : '—';
      ctxCard.querySelector('.archive-tv-v-trigger').textContent = win && isFiniteTokenNumber(win.compactionTrigger) ? formatUsageInt(Number(win.compactionTrigger)) + ' tokens' : '—';
      ctxCard.querySelector('.archive-tv-v-reserve').textContent = win && isFiniteTokenNumber(win.reserve) ? formatUsageInt(Number(win.reserve)) + ' tokens' : '—';
      ctxCard.querySelector('.archive-tv-v-measured').textContent = Number.isFinite(measured) ? formatUsageInt(measured) + ' tokens' : '—';
      const compaction = ctxCard.querySelector('.archive-tv-compaction');
      if (!hasSession) compaction.textContent = 'Sem sessão aberta.';
      else if (usage && usage.compacted) {
        const count = Number(usage.compactionCount) || 0;
        compaction.textContent = 'Contexto compactado' + (count > 0 ? ' ' + count + '×' : '') + ' — ' + (Number.isFinite(limit) ? 'a janela continua limitada a ' + formatUsageInt(limit) + ' tokens.' : 'limite da janela indisponível.');
      } else if (usage) compaction.textContent = 'Sem compactação nesta sessão.';
      else compaction.textContent = '';
      let model = (win && win.model) || (session && session.model) || null;
      if (typeof model === 'string') { try { model = JSON.parse(model); } catch { model = null; } }
      const modelId = model && typeof model === 'object' ? String(model.id || '') : '';
      const variant = model && typeof model === 'object' ? String(model.variant || '') : '';
      const provider = model && typeof model === 'object' ? String(model.providerID || '') : '';
      ctxCard.querySelector('.archive-tv-model').textContent = modelId
        ? 'Modelo ' + modelId + (variant ? ' · variante ' + variant : '') + (provider ? ' · ' + provider : '')
        : '';
    }

    // ---- último passo
    const stepCard = root.querySelector('.archive-tv-step');
    if (stepCard) {
      const cacheLast = usage && usage.cache && usage.cache.last ? usage.cache.last : null;
      const stepValues = cacheLast ? {
        cacheRead: Number(cacheLast.cacheRead) || 0,
        input: Number(cacheLast.input) || 0,
        reasoning: win && isFiniteTokenNumber(win.lastReasoning) ? Math.max(0, Number(win.lastReasoning)) : 0,
        output: win && isFiniteTokenNumber(win.lastOutput) ? Math.max(0, Number(win.lastOutput)) : 0,
        cacheWrite: Number(cacheLast.cacheWrite) || 0
      } : null;
      if (stepValues) {
        const stepTotal = stepValues.cacheRead + stepValues.input + stepValues.reasoning + stepValues.output + stepValues.cacheWrite;
        stepCard.dataset.state = 'ready';
        stepCard.querySelector('.archive-tv-card-total').textContent = formatUsageInt(stepTotal) + ' tokens';
        applyTokenBreakdown(stepCard.querySelector('.archive-tv-step-rows'), stepValues, stepTotal);
      } else {
        stepCard.dataset.state = 'empty';
        stepCard.querySelector('.archive-tv-card-total').textContent = '—';
        applyTokenBreakdown(stepCard.querySelector('.archive-tv-step-rows'), null, 0);
      }
    }

    // ---- sessão atual
    const sessCard = root.querySelector('.archive-tv-session');
    if (sessCard) {
      const tokens = session ? usageTokens(session.tokens) : null;
      if (tokens) {
        const vals = { cacheRead: tokens.cacheRead, input: tokens.input, reasoning: tokens.reasoning, output: tokens.output, cacheWrite: tokens.cacheWrite };
        const total = vals.cacheRead + vals.input + vals.reasoning + vals.output + vals.cacheWrite;
        sessCard.dataset.state = 'ready';
        sessCard.querySelector('.archive-tv-card-total').textContent = formatUsageInt(total) + ' tokens';
        applyTokenBar(sessCard.querySelector('.archive-tv-bar'), vals, total);
        applyTokenBreakdown(sessCard.querySelector('.archive-tv-session-rows'), vals, total);
        const foot = [];
        if (tokens.cacheRead + tokens.input > 0) foot.push('Cache reaproveitado: ' + formatUsagePct(tokens.cacheRead / (tokens.cacheRead + tokens.input) * 100) + ' das leituras');
        const cost = Number(session.cost) || 0;
        if (cost > 0) foot.push('Custo US$ ' + cost.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 }));
        const title = String(session.title || '').trim();
        if (title) foot.push(title.length > 48 ? title.slice(0, 47) + '…' : title);
        sessCard.querySelector('.archive-tv-session-foot').textContent = foot.join(' · ');
      } else {
        sessCard.dataset.state = hasSession ? 'loading' : 'empty';
        sessCard.querySelector('.archive-tv-card-total').textContent = '—';
        applyTokenBar(sessCard.querySelector('.archive-tv-bar'), null, 0);
        applyTokenBreakdown(sessCard.querySelector('.archive-tv-session-rows'), null, 0);
        sessCard.querySelector('.archive-tv-session-foot').textContent = hasSession
          ? (tokenViewer.usageError ? 'Consumo da sessão indisponível.' : 'Lendo o acumulado da sessão…')
          : 'Sem sessão aberta.';
      }
    }

    // ---- histórico do PC (todas as sessões gravadas no banco do motor)
    const pcCard = root.querySelector('.archive-tv-pc');
    if (pcCard) {
      const histData = tokenViewer.history;
      const pcTotals = histData && histData.totals ? histData.totals : null;
      if (pcTotals) {
        const vals = {
          cacheRead: Number(pcTotals.cacheRead) || 0,
          input: Number(pcTotals.input) || 0,
          reasoning: Number(pcTotals.reasoning) || 0,
          output: Number(pcTotals.output) || 0,
          cacheWrite: Number(pcTotals.cacheWrite) || 0
        };
        const total = Number(pcTotals.total) || (vals.cacheRead + vals.input + vals.reasoning + vals.output + vals.cacheWrite);
        pcCard.dataset.state = 'ready';
        pcCard.querySelector('.archive-tv-pc-total').textContent = formatUsageInt(total) + ' tokens';
        const sub = [];
        const sessionsCount = Number(pcTotals.sessions) || 0;
        sub.push(formatUsageInt(sessionsCount) + (sessionsCount === 1 ? ' sessão' : ' sessões') + ' neste PC');
        const first = formatTokenDate(pcTotals.firstAt);
        const last = formatTokenDate(pcTotals.lastAt);
        if (first) sub.push('desde ' + first);
        if (last && last !== first) sub.push('última atividade ' + last);
        pcCard.querySelector('.archive-tv-pc-sub').textContent = sub.join(' · ');
        applyTokenBreakdown(pcCard.querySelector('.archive-tv-pc-rows'), vals, total);
        const foot = [];
        const cost = Number(pcTotals.cost) || 0;
        if (cost > 0) foot.push('Custo total US$ ' + cost.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 }));
        const dbs = Array.isArray(histData.databases) ? histData.databases.length : 0;
        if (dbs > 1) foot.push(dbs + ' bancos somados');
        const errs = Array.isArray(histData.errors) && histData.errors.length ? histData.errors : [];
        if (errs.length) foot.push('Aviso: ' + errs[0]);
        pcCard.querySelector('.archive-tv-pc-foot').textContent = foot.join(' · ');
      } else {
        pcCard.dataset.state = tokenViewer.historyError ? 'error' : 'loading';
        pcCard.querySelector('.archive-tv-pc-total').textContent = '—';
        pcCard.querySelector('.archive-tv-pc-sub').textContent = tokenViewer.historyError
          ? 'Histórico do PC indisponível: ' + tokenViewer.historyError
          : 'Somando as sessões gravadas no PC…';
        applyTokenBreakdown(pcCard.querySelector('.archive-tv-pc-rows'), null, 0);
        pcCard.querySelector('.archive-tv-pc-foot').textContent = '';
      }
    }

    if (tokenViewer.open && tokenPill) {
      const panel = root.querySelector('.archive-token-panel');
      if (panel) placeTokenPanel(panel, tokenPill);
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
  // A barra do compositor fica sempre em uma unica linha (flex-wrap: nowrap no CSS): os
  // grupos (rede e acoes) encolhem com min-width:0 e o rotulo longo corta com reticencias,
  // sem quebrar para outra linha nem empurrar botao para fora da barra.
  const toolbarObservers = new WeakMap();
  function updateToolbarDensity(bar) {
    if (bar.dataset.density !== 'wide') bar.dataset.density = 'wide';
    if (bar.dataset.wrap) delete bar.dataset.wrap;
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
        } else if (progress?.phase === 'auto-available') {
          live.textContent = 'Nova versão v' + (progress.latestVersion || '') + ' disponível: baixando em segundo plano; use o botão Atualizar na barra do compositor ou "Baixar e instalar" acima.';
        } else if (progress?.phase === 'auto-waiting') {
          live.textContent = 'Atualização v' + (progress.latestVersion || '') + ' baixada e conferida; será instalada automaticamente quando o app ficar ocioso (ou clique em Atualizar na barra).';
        } else if (progress?.phase === 'auto-found') {
          live.textContent = 'Baixando a atualização v' + (progress.latestVersion || '') + ' automaticamente…';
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
        // O ipcRenderer embrulha o erro do main em "Error invoking remote method ..."; mostra
        // so a mensagem real (que agora traz a causa da falha de rede).
        const raw = error?.message || String(error);
        const clean = raw.replace(/^Error invoking remote method '[^']+':\s*(?:[A-Za-z]*Error:\s*)?/, '');
        status.textContent = 'Falha ao verificar: ' + clean;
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
  // ---------------------------------------------------------------- Arsenal + Defender
  // Painel das Preferencias: lista as ferramentas de RE do Arsenal (runtime/arsenal) com
  // progresso da instalacao disparada pelo botao e o botao de exclusao do Windows Defender.
  const arsenalUi = {
    status: null,
    installing: false,
    progress: null,
    message: '',
    error: '',
    defender: null,
    defenderBusy: false,
    defenderMessage: '',
    defenderCheckedAt: 0,
    subscribed: false
  };

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n >= 1073741824) return (n / 1073741824).toFixed(2).replace('.', ',') + ' GB';
    return (n / 1048576).toFixed(0) + ' MB';
  }

  function arsenalItemName(id) {
    const item = (arsenalUi.status?.items || []).find(entry => entry.id === id);
    return item ? item.name : id;
  }

  function arsenalProgressText(payload) {
    if (!payload || typeof payload !== 'object') return '';
    const name = payload.name || arsenalItemName(payload.id || '');
    if (payload.phase === 'download') {
      const pct = Number.isFinite(payload.percent) ? payload.percent : 0;
      const received = payload.received ? ' — ' + formatBytes(payload.received) + ' de ' + formatBytes(payload.total) : '';
      return 'Baixando ' + name + ': ' + pct + '%' + received;
    }
    if (payload.phase === 'start') return 'Preparando ' + name + (payload.version ? ' ' + payload.version : '') + '…';
    if (payload.phase === 'extract') return 'Extraindo ' + name + '…';
    if (payload.phase === 'installed') return 'Instalado: ' + name;
    if (payload.phase === 'skip') return name + ' já estava instalado.';
    if (payload.phase === 'error') return 'Falha em ' + name + ': ' + (payload.error || 'erro desconhecido');
    if (payload.phase === 'done') {
      const st = payload.status || {};
      const errors = Array.isArray(payload.errors) ? payload.errors : [];
      if (payload.cancelled) return 'Instalação cancelada. ' + (st.installed || 0) + '/' + (st.total || 0) + ' ferramentas instaladas.';
      if (errors.length) return (st.installed || 0) + '/' + (st.total || 0) + ' instaladas; ' + errors.length + ' com falha (' + errors.map(e => (e.id || '?') + ': ' + (e.error || 'erro')).join('; ').slice(0, 240) + ').';
      return 'Arsenal completo: ' + (st.installed || 0) + '/' + (st.total || 0) + ' ferramentas instaladas.';
    }
    return '';
  }

  function ensureArsenalSubscription() {
    if (arsenalUi.subscribed || typeof api.onArsenalProgress !== 'function') return;
    arsenalUi.subscribed = true;
    api.onArsenalProgress(payload => {
      if (!payload || typeof payload !== 'object') return;
      arsenalUi.progress = payload;
      const text = arsenalProgressText(payload);
      if (text) arsenalUi.message = text;
      if (payload.phase === 'start' || payload.phase === 'extract') arsenalUi.installing = true;
      if (payload.phase === 'error') arsenalUi.error = payload.error || '';
      if (payload.phase === 'done') {
        arsenalUi.installing = false;
        arsenalUi.progress = null;
        arsenalUi.error = '';
        if (payload.status) arsenalUi.status = payload.status;
        const errors = Array.isArray(payload.errors) ? payload.errors : [];
        if (payload.cancelled) toast('Instalação do Arsenal cancelada.', 6000);
        else if (errors.length) toast('Arsenal: ' + errors.length + ' ferramenta(s) falharam. Veja em Preferências › Archive Code.', 9000);
        else toast('Arsenal completo: ' + (payload.status?.installed ?? 0) + '/' + (payload.status?.total ?? 0) + ' ferramentas prontas.', 6000);
        refreshArsenalStatus();
        return;
      }
      renderArsenalUi();
    });
  }

  async function refreshArsenalStatus() {
    if (typeof api.arsenalStatus !== 'function') return;
    try {
      const status = await api.arsenalStatus();
      arsenalUi.status = status;
      arsenalUi.installing = !!status?.busy;
      if (status?.busy && status.progress) {
        arsenalUi.progress = status.progress;
        const text = arsenalProgressText(status.progress);
        if (text) arsenalUi.message = text;
      }
      if (status?.error) arsenalUi.error = status.error;
      else if (!status?.busy) arsenalUi.error = '';
    } catch (error) {
      arsenalUi.error = error?.message || String(error);
    }
    renderArsenalUi();
  }

  function renderArsenalUi() {
    const roots = document.querySelectorAll('.archive-arsenal');
    if (!roots.length) return;
    const st = arsenalUi.status;
    const busy = arsenalUi.installing || !!st?.busy;
    let summaryText = '';
    if (arsenalUi.error && (!st || !st.total)) summaryText = 'Arsenal indisponível: ' + arsenalUi.error;
    else if (busy) summaryText = arsenalUi.message || 'Instalando o Arsenal…';
    else if (st && st.total) {
      summaryText = st.installed >= st.total
        ? 'Arsenal completo: ' + st.installed + '/' + st.total + ' ferramentas (' + formatBytes(st.bytesInstalled) + '). Comandos no PATH em runtime\\arsenal\\bin.'
        : 'Arsenal: ' + st.installed + '/' + st.total + ' instaladas (' + formatBytes(st.bytesInstalled) + ' de ' + formatBytes(st.bytesTotal) + '). ' + (st.total - st.installed) + ' pendente(s).';
      if (arsenalUi.error) summaryText += ' Último erro: ' + arsenalUi.error;
    } else if (!st) summaryText = 'Carregando…';
    let percent = 0;
    if (busy) {
      if (arsenalUi.progress?.phase === 'download' && Number.isFinite(arsenalUi.progress.percent)) percent = arsenalUi.progress.percent;
      else if (st?.bytesTotal) percent = Math.floor((st.bytesInstalled || 0) * 100 / st.bytesTotal);
    }
    roots.forEach(root => {
      const summary = root.querySelector('.archive-arsenal-summary');
      const progress = root.querySelector('.archive-arsenal-progress');
      const list = root.querySelector('.archive-arsenal-list');
      const installBtn = root.querySelector('.archive-arsenal-install');
      const cancelBtn = root.querySelector('.archive-arsenal-cancel');
      const openBtn = root.querySelector('.archive-arsenal-open');
      if (summary) summary.textContent = summaryText;
      if (progress) { progress.hidden = !busy; progress.value = Math.max(0, Math.min(100, percent)); }
      if (installBtn) { installBtn.hidden = busy || !st || st.total === 0 || st.installed >= st.total; installBtn.disabled = busy; }
      if (cancelBtn) cancelBtn.hidden = !busy;
      if (openBtn) openBtn.disabled = !st?.root;
      if (list) {
        const sig = st ? st.items.map(it => it.id + ':' + (it.installed ? '1' : '0') + ':' + it.version).join('|') : '';
        if (list.dataset.sig !== sig) {
          list.dataset.sig = sig;
          list.innerHTML = '';
          const items = st?.items || [];
          for (const item of items) {
            const li = document.createElement('li');
            li.className = 'archive-arsenal-item';
            li.dataset.installed = item.installed ? 'true' : 'false';
            const name = document.createElement('span');
            name.className = 'archive-arsenal-name';
            name.textContent = item.name;
            name.title = (item.why || '') + (item.installed ? ' — duplo clique abre a pasta' : '');
            const meta = document.createElement('span');
            meta.className = 'archive-arsenal-meta';
            meta.textContent = item.version + ' · ' + formatBytes(item.bytes);
            const state = document.createElement('span');
            state.className = 'archive-arsenal-state';
            state.textContent = item.installed ? 'pronto' : 'pendente';
            li.append(name, meta, state);
            if (item.installed) {
              li.addEventListener('dblclick', () => {
                api.arsenalOpen({ id: item.id }).then(r => {
                  if (r && r.opened === false) toast('Não foi possível abrir a pasta: ' + (r.error || 'erro desconhecido'));
                }).catch(error => toast('Não foi possível abrir a pasta: ' + (error?.message || String(error))));
              });
            }
            list.append(li);
          }
        }
      }
    });
  }

  function wireArsenalSection(section) {
    ensureArsenalSubscription();
    const root = section.querySelector('.archive-arsenal');
    if (!root) return;
    const installBtn = root.querySelector('.archive-arsenal-install');
    const cancelBtn = root.querySelector('.archive-arsenal-cancel');
    const openBtn = root.querySelector('.archive-arsenal-open');
    if (installBtn) installBtn.onclick = async () => {
      installBtn.disabled = true;
      try {
        const result = await api.arsenalInstall({});
        if (result?.started) {
          arsenalUi.installing = true;
          arsenalUi.message = 'Iniciando o Arsenal…';
          renderArsenalUi();
          return;
        }
        if (result?.error) toast(result.error);
        await refreshArsenalStatus();
      } catch (error) {
        toast('Não foi possível iniciar o Arsenal: ' + (error?.message || String(error)));
        installBtn.disabled = false;
      }
    };
    if (cancelBtn) cancelBtn.onclick = async () => {
      try { await api.arsenalCancel(); } catch (error) { toast('Não foi possível cancelar: ' + (error?.message || String(error))); }
    };
    if (openBtn) openBtn.onclick = async () => {
      try {
        const result = await api.arsenalOpen({});
        if (result && result.opened === false) toast('Não foi possível abrir a pasta: ' + (result.error || 'erro desconhecido'));
      } catch (error) { toast('Não foi possível abrir a pasta: ' + (error?.message || String(error))); }
    };
    renderArsenalUi();
    refreshArsenalStatus();
    refreshDefenderStatus();
  }

  function defenderDate(value) {
    const time = Date.parse(value || '');
    if (!Number.isFinite(time)) return '';
    try { return new Date(time).toLocaleString('pt-BR'); } catch { return ''; }
  }

  function defenderStatusText(def) {
    if (!def) return 'Verificando…';
    if (def.readable && def.admin) {
      if (def.applied) return 'Exclusões ativas no Windows Defender (' + (def.exclusions?.length || 0) + ' caminho(s) configurado(s)).';
      const missing = Array.isArray(def.missing) ? def.missing.length : 0;
      return 'Exclusões ausentes: ' + missing + ' de ' + (def.targets?.length || 0) + ' pastas. Clique em Excluir do Defender para aplicar (pede UAC).';
    }
    if (def.applied) {
      const when = defenderDate(def.markerAt || def.checkedAt);
      return 'Exclusões aplicadas' + (when ? ' em ' + when : '') + '. O Windows só mostra a lista completa para administrador; clique em Excluir do Defender para conferir ao vivo (pede UAC).';
    }
    if (def.error) return def.error;
    return 'Status desconhecido. Clique em Excluir do Defender para aplicar (pede UAC).';
  }

  function renderDefenderUi() {
    const roots = document.querySelectorAll('.archive-defender');
    if (!roots.length) return;
    const def = arsenalUi.defender;
    const text = arsenalUi.defenderMessage || defenderStatusText(def);
    const targets = Array.isArray(def?.targets) ? def.targets : [];
    const missing = new Set((Array.isArray(def?.missing) ? def.missing : []).map(p => String(p).toLowerCase()));
    roots.forEach(root => {
      const state = root.querySelector('.archive-defender-state');
      const list = root.querySelector('.archive-defender-list');
      const addBtn = root.querySelector('.archive-defender-exclude');
      const removeBtn = root.querySelector('.archive-defender-remove');
      if (state) state.textContent = text;
      if (addBtn) {
        addBtn.disabled = arsenalUi.defenderBusy || (def?.readable === true && def?.applied === true);
        addBtn.textContent = arsenalUi.defenderBusy ? 'Aguardando UAC…' : (def?.applied && def?.readable !== true ? 'Reaplicar / conferir' : 'Excluir do Defender');
      }
      if (removeBtn) {
        const hasSome = def?.applied === true || (Array.isArray(def?.exclusions) && def.exclusions.length > 0) || (def?.readable === true && missing.size < targets.length);
        removeBtn.hidden = !hasSome;
        removeBtn.disabled = arsenalUi.defenderBusy;
      }
      if (list) {
        const sig = targets.join('|') + '::' + Array.from(missing).join('|') + '::' + (def?.readable ? 'live' : (def?.applied ? 'recorded' : 'unknown'));
        if (list.dataset.sig !== sig) {
          list.dataset.sig = sig;
          list.innerHTML = '';
          for (const target of targets) {
            const li = document.createElement('li');
            li.className = 'archive-defender-path';
            const absent = missing.has(String(target).toLowerCase());
            li.dataset.state = def?.readable ? (absent ? 'missing' : 'ok') : (def?.applied ? 'recorded' : 'unknown');
            const mark = document.createElement('span');
            mark.className = 'archive-defender-mark';
            mark.textContent = def?.readable ? (absent ? 'falta' : 'ativo') : (def?.applied ? 'aplicado' : '—');
            const pathText = document.createElement('span');
            pathText.className = 'archive-defender-path-text';
            pathText.textContent = target;
            li.append(mark, pathText);
            list.append(li);
          }
        }
      }
    });
  }

  async function refreshDefenderStatus() {
    if (typeof api.defenderStatus !== 'function') return;
    arsenalUi.defenderCheckedAt = Date.now();
    try {
      arsenalUi.defender = await api.defenderStatus();
    } catch (error) {
      arsenalUi.defender = { ok: false, applied: false, source: 'unknown', error: error?.message || String(error), targets: [], missing: [], exclusions: [] };
    }
    renderDefenderUi();
  }

  async function runDefenderAction(remove) {
    if (arsenalUi.defenderBusy) return;
    if (typeof api.defenderExclude !== 'function') { toast('Exclusão do Defender indisponível neste build.'); return; }
    arsenalUi.defenderBusy = true;
    arsenalUi.defenderMessage = remove ? 'Aguardando confirmação do UAC para remover as exclusões…' : 'Aguardando confirmação do UAC para excluir as pastas no Windows Defender…';
    renderDefenderUi();
    try {
      const result = await api.defenderExclude({ remove });
      if (result?.ok) {
        arsenalUi.defender = {
          ok: true,
          admin: result.admin === true,
          applied: remove ? false : true,
          source: result.readable ? 'live' : 'marker',
          readable: result.readable === true,
          targets: result.targets || [],
          missing: result.missing || [],
          exclusions: result.exclusions || [],
          markerAt: new Date().toISOString(),
          checkedAt: new Date().toISOString(),
          error: ''
        };
        toast(remove ? 'Exclusões do Defender removidas.' : 'Exclusões do Defender aplicadas: ' + (result.exclusions?.length || 0) + ' caminho(s) configurado(s).', 8000);
      } else {
        toast((remove ? 'Não foi possível remover as exclusões: ' : 'Não foi possível excluir no Defender: ') + (result?.error || 'falha desconhecida'), 10000);
        if (!result?.timeout) await refreshDefenderStatus();
      }
    } catch (error) {
      toast('Falha no Defender: ' + (error?.message || String(error)), 10000);
    } finally {
      arsenalUi.defenderBusy = false;
      arsenalUi.defenderMessage = '';
      renderDefenderUi();
    }
  }

  function wireDefenderSection(section) {
    const roots = section.querySelectorAll('.archive-defender');
    if (!roots.length) return;
    roots.forEach(root => {
      const addBtn = root.querySelector('.archive-defender-exclude');
      const removeBtn = root.querySelector('.archive-defender-remove');
      if (addBtn) addBtn.onclick = () => runDefenderAction(false);
      if (removeBtn) removeBtn.onclick = () => runDefenderAction(true);
    });
    renderDefenderUi();
  }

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
          <div data-slot="settings-row-description">A cada abertura procura versão nova no GitHub e baixa em segundo plano; quando o app fica ocioso (sem sessão gerando e sem uso de teclado/mouse por 1 minuto), instala em silêncio e reabre sozinho. O botão Atualizar na barra instala na hora. Desligado, só atualiza pelo botão acima.</div>
        </div>
        <div data-slot="settings-row-control">
          <label data-component="switch" class="archive-switch">
            <input type="checkbox" data-slot="switch-input" class="archive-autoupdate">
            <span data-slot="switch-control"><span data-slot="switch-thumb"></span></span>
            <span data-slot="switch-label" class="archive-visually-hidden">Atualizar automaticamente ao abrir</span>
          </label>
        </div>
      </div>
      <div data-component="settings-row" data-align="start">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Arsenal de engenharia reversa</div>
          <div data-slot="settings-row-description">Ghidra (com JDK 25), x64dbg + ScyllaHide, dnSpy, ILSpy, jadx, apktool, Detect It Easy, PE-bear, UPX, Il2CppDumper e 7-Zip baixados dos endereços oficiais de cada projeto, com SHA-256 conferido antes de extrair, em runtime\\arsenal. Os comandos ficam no PATH (runtime\\arsenal\\bin). O instalador já baixa tudo por padrão; aqui você instala o que faltar ou repara.</div>
          <div class="archive-arsenal">
            <p class="archive-arsenal-summary" role="status" aria-live="polite">Carregando…</p>
            <progress class="archive-arsenal-progress" max="100" value="0" hidden></progress>
            <div class="archive-settings-actions">
              <button type="button" class="archive-arsenal-install">Instalar Arsenal</button>
              <button type="button" class="archive-arsenal-cancel" hidden>Cancelar</button>
              <button type="button" class="archive-arsenal-open">Abrir pasta</button>
            </div>
            <ul class="archive-arsenal-list" aria-label="Ferramentas do Arsenal"></ul>
          </div>
        </div>
      </div>
      <div data-component="settings-row" data-align="start">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Exclusões do Windows Defender</div>
          <div data-slot="settings-row-description">Ferramentas de engenharia reversa (x64dbg, dnSpy, UPX) às vezes são marcadas pelo Defender como falso positivo. Este botão adiciona às exclusões somente as pastas do Archive Code: instalação, perfil do app, configuração e pasta temporária do opencode. Pede confirmação de administrador (UAC) e mostra o que está fazendo no console; dá para remover no mesmo lugar.</div>
          <div class="archive-defender">
            <p class="archive-defender-state" role="status" aria-live="polite">Verificando…</p>
            <div class="archive-settings-actions">
              <button type="button" class="archive-defender-exclude">Excluir do Defender</button>
              <button type="button" class="archive-defender-remove" hidden>Remover exclusões</button>
            </div>
            <ul class="archive-defender-list" aria-label="Pastas do Archive Code nas exclusões"></ul>
          </div>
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

  // Ponte do som do clique para o painel "Aparência e desempenho" (archive-infinity.js):
  // o botao fica la; a escolha, o persistido e o label vivem aqui.
  let clickSoundBusy = false;
  function clickSoundLabel() {
    const hasClickSound = !!(settings && settings.clickSound);
    return hasClickSound ? (settings.clickSoundName || 'Som personalizado') : 'Padrão do Archive';
  }
  async function chooseClickSound() {
    if (clickSoundBusy) return false;
    if (typeof api.soundChoose !== 'function') { toast('Escolha de som indisponível neste build.'); return false; }
    clickSoundBusy = true;
    try {
      const result = await api.soundChoose();
      if (!result || result.canceled) return false;
      clickSoundToken++;
      clickSoundBooted = true;
      if (result.settings) apply(result.settings);
      pushClickSound({ src: result.dataUrl || '', name: result.name || '' });
      refreshArchiveSettings();
      toast(result.name ? 'Som do clique: ' + result.name : 'Som do clique definido.');
      return true;
    } catch (error) {
      toast('Não foi possível usar esse som: ' + (error?.message || String(error)));
      return false;
    } finally { clickSoundBusy = false; }
  }
  async function clearClickSound() {
    if (clickSoundBusy) return false;
    if (typeof api.soundClear !== 'function') { toast('Remoção de som indisponível neste build.'); return false; }
    clickSoundBusy = true;
    try {
      const result = await api.soundClear();
      clickSoundToken++;
      clickSoundBooted = true;
      if (result?.settings) apply(result.settings);
      pushClickSound({ src: '', name: '' });
      refreshArchiveSettings();
      toast('Som do clique voltou ao padrão.');
      return true;
    } catch (error) {
      toast('Não foi possível restaurar o som: ' + (error?.message || String(error)));
      return false;
    } finally { clickSoundBusy = false; }
  }
  window.ArchiveSound = {
    choose: chooseClickSound,
    clear: clearClickSound,
    label: clickSoundLabel,
    refresh: refreshArchiveSettings
  };

  function refreshArchiveSettings() {
    document.querySelectorAll('[data-archive-settings]').forEach(section => {
      const theme = section.querySelector('.archive-theme');
      if (theme && document.activeElement !== theme) {
        theme.value = ARCHIVE_THEMES.some(([id]) => id === settings?.background) ? settings.background : 'tropa';
      }
      const auto = section.querySelector('.archive-autoupdate');
      if (auto) { auto.checked = settings?.autoUpdate !== false; syncArchiveSwitch(auto); }
    });
    window.ArchiveInfinity?.syncPerformance?.();
  }

  function wireArchiveSettings(section) {
    wireUpdateSection(section);

    // O seletor de paleta antigo (5 cores) saiu da tela: quem manda no tema agora sao os
    // 8 temas do Infinity em Aparência e desempenho. O select pode nao existir mais.
    const theme = section.querySelector('.archive-theme');
    if (theme) {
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
    }

    const auto = section.querySelector('.archive-autoupdate');
    if (auto) auto.addEventListener('change', () => syncArchiveSwitch(auto));

    wireDefenderSection(section);
    wireArsenalSection(section);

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
  const extSkills = {
    status: 'idle', list: [], error: '', query: '', limit: EXT_SKILLS_PAGE, sig: '',
    smartQuery: '', smartIds: [], smartScores: {}, smartApplied: false, smartBusy: false, smartError: '', smartTimer: 0
  };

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
    let base = extSkills.list;
    if (extSkills.smartApplied) {
      const byId = new Map(extSkills.list.map(skill => [skill.id, skill]));
      base = extSkills.smartIds.map(id => byId.get(id)).filter(Boolean);
    }
    if (!query) return base;
    return base.filter(skill => ((skill.name || '') + ' ' + (skill.id || '') + ' ' + (skill.description || '')).toLowerCase().includes(query));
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
      if ((block.dataset.rsExtSig || '') !== sig) {
        block.dataset.rsExtSig = sig;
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
    const smartActive = extSkills.smartApplied && !extSkills.smartError && !extSkills.smartBusy;
    let countText = filtered.length === extSkills.list.length
      ? extSkills.list.length + ' habilidades'
      : filtered.length + ' de ' + extSkills.list.length;
    if (extSkills.smartBusy) countText = 'Skills inteligente: analisando a tarefa…';
    else if (extSkills.smartError) countText = 'Skills inteligente falhou: ' + extSkills.smartError;
    else if (smartActive) countText = 'Skills inteligente: ' + filtered.length + ' sugest' + (filtered.length === 1 ? 'ão' : 'ões') + ' para “' + extSkills.smartQuery.slice(0, 56) + '”';
    if (countEl.textContent !== countText) countEl.textContent = countText;
    const moreHidden = filtered.length <= shown.length;
    if (moreEl.hidden !== moreHidden) moreEl.hidden = moreHidden;
    if (!moreHidden) {
      const moreText = 'Mostrar mais (' + (filtered.length - shown.length) + ')';
      if (moreEl.textContent !== moreText) moreEl.textContent = moreText;
    }
    const sig = [extSkills.query.trim().toLowerCase(), extSkills.limit, extSkills.list.length, filtered.length,
      extSkills.smartApplied ? '1' : '0', extSkills.smartIds.join(','), extSkills.smartBusy ? '1' : '0', extSkills.smartError].join('|');
    if ((block.dataset.rsExtSig || '') === sig) return;
    block.dataset.rsExtSig = sig;
    listEl.replaceChildren();
    if (!shown.length) {
      const empty = document.createElement('div');
      empty.className = 'archive-ext-empty';
      empty.textContent = smartActive
        ? 'Nenhuma habilidade sugerida pela Skills inteligente para "' + extSkills.smartQuery + '".'
        : extSkills.list.length ? 'Nenhuma habilidade encontrada para "' + extSkills.query.trim() + '".' : 'Nenhuma habilidade instalada.';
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
      if (smartActive) {
        const score = extSkills.smartScores[skill.id] || 0;
        const badge = document.createElement('span');
        badge.className = 'archive-ext-score';
        badge.textContent = 'match ' + score;
        badge.title = 'Pontuação da Skills inteligente para a tarefa descrita';
        trailing.append(badge);
      }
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

    const smartInput = block.querySelector('.archive-ext-smart-input');
    const smartBtn = block.querySelector('.archive-ext-smart-btn');
    const smartClear = block.querySelector('.archive-ext-smart-clear');
    const renderAllSmart = () => document.querySelectorAll('.archive-ext-skills').forEach(renderExtSkills);
    const clearSmart = () => {
      clearTimeout(extSkills.smartTimer);
      extSkills.smartQuery = '';
      extSkills.smartIds = [];
      extSkills.smartScores = {};
      extSkills.smartApplied = false;
      extSkills.smartBusy = false;
      extSkills.smartError = '';
      extSkills.limit = EXT_SKILLS_PAGE;
      extSkills.sig = '';
      if (smartInput) smartInput.value = '';
      if (smartClear) smartClear.hidden = true;
      renderAllSmart();
    };
    const runSmart = async () => {
      const query = String(smartInput?.value || '').trim();
      if (!query) { clearSmart(); return; }
      if (typeof api.skillsSuggest !== 'function') {
        extSkills.smartError = 'indisponível neste build';
        extSkills.sig = '';
        renderAllSmart();
        return;
      }
      extSkills.smartQuery = query;
      extSkills.smartApplied = false;
      extSkills.smartBusy = true;
      extSkills.smartError = '';
      extSkills.sig = '';
      renderAllSmart();
      try {
        const result = await api.skillsSuggest({ query, limit: 16 });
        if (String(smartInput?.value || '').trim() !== query) return;
        const items = Array.isArray(result?.items) ? result.items : [];
        extSkills.smartIds = items.map(item => item.id);
        extSkills.smartScores = Object.fromEntries(items.map(item => [item.id, item.score]));
        extSkills.smartApplied = true;
        if (smartClear) smartClear.hidden = false;
      } catch (error) {
        extSkills.smartError = error?.message || String(error);
        extSkills.smartIds = [];
        extSkills.smartScores = {};
        extSkills.smartApplied = false;
      } finally {
        if (extSkills.smartQuery === query) extSkills.smartBusy = false;
        extSkills.limit = EXT_SKILLS_PAGE;
        extSkills.sig = '';
        renderAllSmart();
      }
    };
    if (smartBtn) smartBtn.addEventListener('click', runSmart);
    if (smartClear) smartClear.addEventListener('click', clearSmart);
    if (smartInput) {
      smartInput.addEventListener('input', () => {
        clearTimeout(extSkills.smartTimer);
        const value = smartInput.value.trim();
        if (!value) { clearSmart(); return; }
        extSkills.smartTimer = setTimeout(runSmart, 420);
      });
      smartInput.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        clearTimeout(extSkills.smartTimer);
        runSmart();
      });
    }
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
      <div class="archive-ext-smart">
        <span class="archive-ext-smart-badge">Skills inteligente</span>
        <input type="search" class="archive-ext-smart-input" placeholder="Descreva a tarefa e receba as habilidades certas…" aria-label="Descrever tarefa para Skills inteligente" autocomplete="off" spellcheck="false">
        <button type="button" class="archive-ext-smart-btn">Sugerir</button>
        <button type="button" class="archive-ext-smart-clear" hidden>Limpar</button>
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
  // baixa em segundo plano e instala sozinho quando o app fica ocioso. O botao Atualizar vX
  // na barra do compositor instala na hora; o instalador silencioso reabre o app atualizado.
  let startupUpdateChecked = false;
  let updatePillState = { visible: false, busy: false, version: '', label: 'Atualizar', title: 'Baixar e instalar atualização automaticamente e reabrir o app' };
  let updateInstallBusy = false;

  function syncUpdatePills() {
    document.querySelectorAll('.archive-update-pill').forEach(button => {
      button.hidden = !updatePillState.visible;
      button.disabled = updatePillState.busy;
      button.dataset.busy = updatePillState.busy ? '1' : '0';
      button.textContent = updatePillState.label;
      button.title = updatePillState.title;
    });
    refreshToolbarDensity();
  }

  function setUpdatePill(patch) {
    updatePillState = { ...updatePillState, ...patch };
    syncUpdatePills();
  }

  function resetUpdatePillLabel() {
    const version = updatePillState.version;
    setUpdatePill({
      busy: false,
      label: version ? 'Atualizar v' + version : 'Atualizar',
      title: 'Baixar e instalar atualização automaticamente e reabrir o app'
    });
  }

  async function installUpdateFromPill() {
    if (updateInstallBusy) return;
    if (typeof api.updateAutoInstall !== 'function') {
      toast('Atualização automática indisponível neste build.', 10000);
      return;
    }
    updateInstallBusy = true;
    setUpdatePill({ visible: true, busy: true, label: 'Atualizando…', title: 'Baixando e instalando a atualização' });
    try {
      await api.updateAutoInstall();
      setUpdatePill({ visible: true, busy: true, label: 'Instalando…', title: 'O app vai fechar e reabrir atualizado' });
    } catch (error) {
      const showToast = updateInstallBusy;
      updateInstallBusy = false;
      if (updatePillState.visible) resetUpdatePillLabel();
      if (showToast) toast('Falha na atualização: ' + (error?.message || String(error)), 12000);
    }
  }

  function applyUpdateProgress(progress) {
    const phase = progress?.phase;
    if (!phase) return;
    if (phase === 'auto-available') {
      const version = progress.latestVersion || '';
      updatePillState.version = version;
      updateInstallBusy = false;
      setUpdatePill({
        visible: true,
        busy: false,
        label: version ? 'Atualizar v' + version : 'Atualizar',
        title: 'Baixar e instalar a atualização' + (version ? ' v' + version : '') + ' automaticamente e reabrir o app'
      });
      return;
    }
    if (phase === 'auto-waiting') {
      const version = progress.latestVersion || updatePillState.version || '';
      updatePillState.version = version;
      updateInstallBusy = false;
      setUpdatePill({
        visible: true,
        busy: false,
        label: version ? 'Atualizar v' + version : 'Atualizar',
        title: 'Instalar agora a atualização' + (version ? ' v' + version : '') + ' e reabrir o app; ela também é instalada sozinha quando o app fica ocioso'
      });
      return;
    }
    if (phase === 'auto-found') {
      if (progress.latestVersion) updatePillState.version = progress.latestVersion;
      if (updatePillState.visible && (updateInstallBusy || progress.auto)) setUpdatePill({ busy: true, label: 'Atualizando…', title: 'Baixando e instalando a atualização' });
      return;
    }
    if (phase === 'download') {
      if (!updatePillState.visible || !(progress.total > 0) || !(updateInstallBusy || progress.auto)) return;
      const pct = Math.max(0, Math.min(100, Math.round(progress.received / progress.total * 100)));
      setUpdatePill({ busy: true, label: 'Atualizando ' + pct + '%', title: 'Baixando a atualização' });
      return;
    }
    if (phase === 'done') {
      if (updatePillState.visible && (updateInstallBusy || progress.auto)) setUpdatePill({ busy: true, label: 'Conferindo…', title: 'SHA-256 conferido; preparando a instalação' });
      return;
    }
    if (phase === 'installing') {
      if (updateInstallBusy || progress.auto) {
        setUpdatePill({ visible: true, busy: true, label: 'Instalando…', title: 'O app vai fechar e reabrir atualizado' });
        toast('Instalando a atualização v' + (progress.version || '') + '. O app vai fechar e reabrir sozinho.', 8000);
      }
      return;
    }
    if (phase === 'auto-none') {
      if (!updatePillState.busy) setUpdatePill({ visible: false });
      return;
    }
    if (phase === 'auto-error') {
      const wasBusy = updateInstallBusy;
      updateInstallBusy = false;
      if (updatePillState.visible) resetUpdatePillLabel();
      if (wasBusy) toast('Falha na atualização: ' + (progress.message || 'erro desconhecido'), 12000);
    }
  }

  function checkUpdateOnStartup() {
    if (startupUpdateChecked) return;
    startupUpdateChecked = true;
    if (api.onUpdateProgress) {
      api.onUpdateProgress(progress => applyUpdateProgress(progress));
    }
    if (typeof api.updateStatus === 'function') {
      api.updateStatus().then(status => {
        if (status?.auto) applyUpdateProgress(status.auto);
      }).catch(() => {});
    }
  }

  function wire(bar) {
    // Rotacionar, auto-rotação e internet normal ficam na barrinha do compositor. O botão Rede também.
    bar.querySelectorAll('.archive-rotate').forEach(b => { b.onclick = rotateWarp; });
    bar.querySelectorAll('.archive-system').forEach(b => { b.onclick = useSystem; });
    bar.querySelectorAll('.archive-autowarp').forEach(b => { b.onclick = toggleAutoWarp; });
    bar.querySelectorAll('.archive-jailbreak').forEach(b => { b.onclick = e => createJailbreak(e.currentTarget); });
    bar.querySelectorAll('.archive-improve').forEach(b => { b.onclick = e => improve(bar, e.currentTarget); });
    bar.querySelectorAll('.archive-jailbreak-lib').forEach(b => { b.onclick = () => openJailbreakModal(); });
    bar.querySelectorAll('.archive-update-pill').forEach(b => { b.onclick = () => installUpdateFromPill(); });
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
    mountTokens();
    mountMissions();
    ensureFreeLimitUnlock();
    ensureUsagePanel();
    syncTokenViewer(false);
    refreshToolbarDensity();
    for (const composer of document.querySelectorAll('[data-component="composer"]')) {
      if (composer.querySelector('.archive-tools')) continue;
      const bar = document.createElement('div');
      bar.className = 'archive-tools';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', 'Archive Code');
      bar.innerHTML = `
        <div class="archive-tools-group archive-tools-group-net">
          <button type="button" class="archive-rotate" title="Rotacionar o IP pelo método escolhido no botão Rede (na barra)">Rotacionar IP</button>
          <button type="button" class="archive-autowarp" aria-pressed="false" title="Auto-rotação: ao aparecer a mensagem de limite grátis no chat, troca o IP pelo método escolhido e envia a continuação">Auto-rotação</button>
          <button type="button" class="archive-system" title="Voltar à conexão normal do computador (sem WARP/VPN)">Internet normal</button>
        </div>
        <div class="archive-tools-group archive-tools-group-actions">
          <button type="button" class="archive-update-pill" hidden title="Baixar e instalar atualização automaticamente e reabrir o app">Atualizar</button>
          <button type="button" class="archive-jailbreak" title="Cria uma conversa nova com a skill jailbreak-creator-v12: entrevista curta com persona, apelido e nível de agressividade personalizados">Criar Jailbreak</button>
          <button type="button" class="archive-improve" title="Reescreve o prompt do compositor: usa o modelo conectado e cai para organização local se a IA falhar">✦ Melhorar</button>
          <button type="button" class="archive-jailbreak-lib" data-active="false" title="Biblioteca de jailbreaks do projeto e colar texto">Jailbreak</button>
        </div>
`;
      composer.prepend(bar);
      if (netPill) { netPill.hidden = false; (bar.querySelector('.archive-tools-group-net') || bar).append(netPill); }
      observeToolbar(bar);
      wire(bar);
      applyAutoWarpButtons();
      syncUpdatePills();
      if (settings) apply(settings);
    }
    syncUpdatePills();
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
  let mountTimer = 0;
  // Pausa o observer durante o mount: escritas do proprio mount nao reagendam o loop.
  let mountObserver = null;
  const mountNow = () => {
    if (mountTimer) { clearTimeout(mountTimer); mountTimer = 0; }
    if (!scheduled) return;
    scheduled = false;
    if (mountObserver) mountObserver.disconnect();
    try { mount(); } finally { if (mountObserver) mountObserver.observe(document.body, { childList: true, subtree: true }); }
    scheduleAutoWarpCheck();
  };
  // Digitacao no editor (contenteditable) e streaming de resposta mudam o childList a cada
  // tecla/token; nada disso cria ou remove composer, lateral ou painel. O observer ignora
  // mutacoes dentro do editor/chat e roda o mount com debounce curto depois de um surto
  // de mudancas estruturais (rota nova, painel aberto), em vez de a cada quadro.
  const MOUNT_IGNORED = '[data-component="composer"], [data-component="composer-editor"], [contenteditable="true"], textarea, input, [data-timeline-key], [data-component="message"], [data-slot="session-messages"]';
  const mountRelevant = record => {
    const el = record.target instanceof Element ? record.target : record.target?.parentElement;
    return !el || !el.closest(MOUNT_IGNORED);
  };
  mountObserver = new MutationObserver(records => {
    if (scheduled || !records.some(mountRelevant)) return;
    scheduled = true;
    // Timer cobre tambem janela oculta/minimizada, onde o rAF fica pausado.
    mountTimer = setTimeout(mountNow, 140);
    scheduleAutoWarpCheck(160);
  });
  // childList apenas: o streaming de texto mexe em characterData a cada token e nao muda
  // nenhum componente que o mount precise recriar (custo alto por token).
  mountObserver.observe(document.body, { childList: true, subtree: true });

  mount();
  api.get().then(value => { apply(value); checkUpdateOnStartup(); }).catch(error => toast(error.message || String(error)));
  api.autoWarpGet?.().then(value => { applyAutoWarp(!!value?.enabled, value); if (autoWarpEnabled) scheduleAutoWarpCheck(800); }).catch(() => {});
  waitForMotion();
  setInterval(() => { if (document.visibilityState === 'visible') warpStatus(); }, 15000);
  setInterval(() => { if (document.visibilityState === 'visible') checkAutoWarp(); }, 1000);
  setInterval(refreshMissions, MISSIONS_POLL_MS);
  setInterval(() => { if (document.visibilityState === 'visible' && document.querySelector('[data-slot="session-usage-content"]')) ensureUsagePanel(); }, 4000);
  setInterval(() => { if (document.visibilityState === 'visible') syncTokenViewer(false); }, TOKEN_POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refreshMissions(); syncTokenViewer(false); } });
  refreshMissions();
  syncTokenViewer(false);

  window.addEventListener('error', event => { console.error('[Archive] erro na página:', event.message); });
})();
