(() => {
  'use strict';

  const { palettes, customPalette, render } = window.CardLeitura;
  const $ = id => document.getElementById(id);
  const canvas = $('canvas');

  // Chaves mantidas da versão anterior, para não perder as leituras já salvas.
  const STORE = 'viagemCardV8';
  const LIB = 'viagemCardLibraryV8';

  const FIELDS = ['book', 'author', 'kind', 'mode', 'current', 'total', 'percent', 'note', 'signature', 'custom'];
  const DEFAULTS = { book: '', author: '', kind: 'Livro', mode: 'pages', current: '120', total: '300', percent: '40', note: '', signature: '', custom: '#3B5BDB' };

  let cover = null;
  let coverData = null;

  const picked = name => document.querySelector(`input[name="${name}"]:checked`).value;
  const pick = (name, value, fallback) => {
    const radios = [...document.querySelectorAll(`input[name="${name}"]`)];
    (radios.find(r => r.value === value) || radios.find(r => r.value === fallback)).checked = true;
  };

  // Progresso: as mesmas regras do app (100% só quando chega ao fim).
  function progress() {
    const mode = $('mode').value;
    const num = id => Math.max(0, Math.floor(Number($(id).value) || 0));
    if (mode === 'percent') {
      const value = num('percent');
      return { percent: Math.min(100, value), text: '', error: value > 100 ? 'O percentual vai de 0 a 100.' : '' };
    }
    const current = num('current'), total = num('total');
    const word = mode === 'kindle' ? 'posição' : 'página';
    if (!total) return { percent: 0, text: '', error: 'Informe o total.' };
    const percent = current >= total ? 100 : Math.min(99, Math.round(current * 100 / total));
    const a = current.toLocaleString('pt-BR'), b = total.toLocaleString('pt-BR');
    return {
      percent,
      text: mode === 'kindle' ? `Posição ${a} de ${b}` : `${a} de ${b} páginas`,
      error: current > total ? `A ${word} atual não pode passar do total.` : '',
    };
  }

  function update() {
    const { percent, text, error } = progress();
    const style = picked('style');
    const title = $('book').value.trim() || 'Título do livro';
    render(canvas, {
      title,
      author: $('author').value.trim(),
      kind: $('kind').value,
      phrase: $('note').value.trim(),
      signature: $('signature').value.trim(),
      percent,
      progressText: text,
      finished: percent === 100,
      date: new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace(/ de /, ' ').replace('.', '').toUpperCase(),
      cover,
      model: picked('model'),
      palette: style === 'custom' ? customPalette($('custom').value.toUpperCase()) : palettes[style],
    });
    canvas.setAttribute('aria-label', `Prévia do card: ${title}, ${percent}% lido.`);
    $('progressError').textContent = error;
    $('download').disabled = $('save').disabled = Boolean(error);
    $('pages').hidden = $('mode').value === 'percent';
    $('pfield').hidden = $('mode').value !== 'percent';
    $('noteCount').textContent = $('note').value.length;
    $('coverRemove').hidden = !coverData;
    $('coverLabel').textContent = coverData ? 'Trocar capa' : 'Escolher imagem';
  }

  const snapshot = () => {
    const data = Object.fromEntries(FIELDS.map(k => [k, $(k).value]));
    return { ...data, style: picked('style'), model: picked('model'), coverData };
  };

  function setCover(data) {
    coverData = data || null;
    cover = null;
    if (!coverData) return update();
    const image = new Image();
    image.onload = () => { cover = image; update(); };
    image.src = coverData;
    update();
  }

  function apply(data) {
    FIELDS.forEach(k => { $(k).value = data[k] ?? DEFAULTS[k]; });
    // Paletas antigas que não existem no app caem na Índigo.
    pick('style', data.style, 'indigo');
    pick('model', data.model, 'editorial');
    setCover(data.coverData);
  }

  function persist() {
    try {
      localStorage.setItem(STORE, JSON.stringify(snapshot()));
      $('saveStatus').textContent = 'Salvo automaticamente neste navegador.';
    } catch (e) {
      $('saveStatus').textContent = 'Não foi possível salvar (armazenamento cheio).';
    }
  }

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showLibrary() {
    const host = $('library');
    const list = read(LIB, []);
    host.replaceChildren();
    if (!list.length) {
      host.append(el('li', 'empty', 'Nenhuma leitura salva ainda.'));
      return;
    }
    list.slice().reverse().forEach(item => {
      const row = el('li', 'reading');
      const thumb = el(item.data.coverData ? 'img' : 'span', 'thumb');
      if (item.data.coverData) { thumb.src = item.data.coverData; thumb.alt = ''; }
      else thumb.setAttribute('aria-hidden', 'true');
      const info = el('div', 'info');
      const bar = el('div', 'bar');
      const fill = el('i');
      fill.style.width = Math.min(100, Math.max(0, Number(item.progress) || 0)) + '%';
      bar.append(fill);
      info.append(el('strong', '', item.book), el('span', '', item.progress + '% lido'), bar);
      const open = el('button', 'btn small', 'Abrir');
      open.type = 'button';
      open.setAttribute('aria-label', 'Abrir ' + item.book);
      open.onclick = () => { apply(item.data); persist(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      const remove = el('button', 'btn small ghost', 'Excluir');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Excluir ' + item.book);
      remove.onclick = () => {
        if (!confirm(`Excluir "${item.book}"?`)) return;
        localStorage.setItem(LIB, JSON.stringify(read(LIB, []).filter(x => x.id !== item.id)));
        showLibrary();
      };
      row.append(thumb, info, open, remove);
      host.append(row);
    });
  }

  // Paletas ----------------------------------------------------------------
  Object.entries(palettes).forEach(([id, p]) => {
    const label = el('label', 'swatch');
    label.title = p.label;
    const input = el('input');
    input.type = 'radio';
    input.name = 'style';
    input.value = id;
    input.checked = id === 'indigo';
    input.setAttribute('aria-label', p.label);
    const dot = el('span');
    dot.style.background = p.background;
    label.append(input, dot);
    $('customSwatch').before(label);
  });

  // Abas -------------------------------------------------------------------
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function selectTab(tab) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = e => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    };
  });

  // Eventos ----------------------------------------------------------------
  $('editor').addEventListener('submit', e => e.preventDefault());
  $('editor').addEventListener('input', e => {
    if (e.target.id === 'cover') return;
    if (e.target.id === 'custom') pick('style', 'custom');
    update();
    persist();
  });

  $('cover').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => { coverData = reader.result; cover = image; update(); persist(); };
      image.onerror = () => { $('status').textContent = 'Não foi possível abrir essa imagem.'; };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });
  $('coverRemove').onclick = () => { setCover(null); persist(); };

  $('download').onclick = () => {
    update();
    canvas.toBlob(blob => {
      if (!blob) { $('status').textContent = 'Não foi possível exportar a imagem.'; return; }
      const slug = $('book').value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const link = document.createElement('a');
      link.download = `cardleitura${slug ? '-' + slug : ''}.png`;
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      $('status').textContent = 'Card baixado.';
    }, 'image/png');
  };

  $('save').onclick = () => {
    const book = $('book').value.trim();
    if (!book) {
      selectTab($('tabBook'));
      $('book').focus();
      $('status').textContent = 'Informe o título do livro para salvar.';
      return;
    }
    const list = read(LIB, []);
    list.push({ id: Date.now(), book, progress: progress().percent, data: snapshot() });
    try {
      localStorage.setItem(LIB, JSON.stringify(list));
      showLibrary();
      $('status').textContent = 'Leitura salva.';
    } catch (e) {
      $('status').textContent = 'Armazenamento cheio; não foi possível salvar.';
    }
  };

  $('clear').onclick = () => {
    if (!confirm('Limpar os campos atuais?')) return;
    const data = snapshot();
    apply({ ...data, book: '', author: '', note: '', current: '0', total: '1', percent: '0', coverData: null });
    persist();
  };

  const saved = read(STORE, null);
  if (saved) apply(saved); else update();
  showLibrary();

  // Redesenha quando as fontes chegam, para o canvas não ficar na fonte reserva.
  Promise.all(['400 16px Inter', 'italic 400 16px Inter', '500 16px Inter', '600 16px Inter', '700 16px Inter', '500 16px "Space Grotesk"', '600 16px "Space Grotesk"', '700 16px "Space Grotesk"']
    .map(f => document.fonts.load(f)))
    .finally(update);
})();
