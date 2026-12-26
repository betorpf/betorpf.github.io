// Desenho do card no canvas: porta dos modelos do app CardLeitura
// (lib/features/cards). Medidas em pixels lógicos de um card 360 × 450;
// o PNG sai a 3x (1080 × 1350).
(() => {
  'use strict';

  const W = 360, H = 450, SIDE = 29, INNER = W - SIDE * 2;
  const SANS = 'Inter, system-ui, sans-serif';
  const DISPLAY = '"Space Grotesk", system-ui, sans-serif';

  // Cores ------------------------------------------------------------------
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
  const alpha = (color, a) => `rgba(${rgb(color).join(',')},${a})`;
  const luminance = color => {
    const [r, g, b] = rgb(color).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const softInk = (ink, bg, from) => {
    for (let a = from; a < 1; a += 0.05) {
      if (contrast(mix(bg, ink, a), bg) >= 4.5) return alpha(ink, a);
    }
    return ink;
  };

  // Paletas ----------------------------------------------------------------
  const light = '#F7F4EE', amber = '#F2A93B';
  const dark = (label, background, accent = amber) => ({ label, background, text: light, accent, trackInk: '#FFFFFF', trackAlpha: 0.22 });
  const pale = (label, background, text, accent) => ({ label, background, text, accent, trackInk: text, trackAlpha: 0.16 });
  const palettes = {
    indigo: dark('Índigo', '#1E2A5A'),
    vinho: dark('Vinho', '#7A2E2E'),
    petroleo: dark('Petróleo', '#1F4E5F'),
    grafite: dark('Grafite', '#2B2B2B'),
    ameixa: dark('Ameixa', '#55295F'),
    floresta: dark('Floresta', '#2C5530', '#F5B94F'),
    terracota: dark('Terracota', '#9C3D22', '#FFD98A'),
    mostarda: pale('Mostarda', '#E3A72C', '#2E1D05', '#6E1F1F'),
    areia: pale('Areia', '#EADBBF', '#33261A', '#9C3B22'),
    rosa_cha: pale('Rosa-chá', '#F0C4BD', '#471A24', '#94264A'),
    ceu: pale('Céu', '#B9D6EA', '#142F4C', '#8E3A12'),
    menta: pale('Menta', '#BFE0CB', '#173A2B', '#8A3A1C'),
  };

  function customPalette(background) {
    const text = [light, '#17171A', '#FFFFFF', '#000000'].find(c => contrast(c, background) >= 4.5);
    const isDark = luminance(text) > luminance(background);
    let accent = amber;
    for (let i = 0; i < 40 && contrast(accent, background) < 4.5; i++) {
      accent = isDark ? mix(accent, '#FFFFFF', 0.12) : mix('#000000', accent, 0.92);
    }
    if (contrast(accent, background) < 4.5) accent = text;
    return { label: 'Sua cor', background, text, accent, trackInk: isDark ? '#FFFFFF' : text, trackAlpha: isDark ? 0.22 : 0.16 };
  }

  const isLight = p => luminance(p.background) > luminance(p.text);
  const paperOf = p => isLight(p) ? p.background : p.text;
  const inkOf = p => isLight(p) ? p.text : p.background;

  // QR fixo para https://cardleitura.betorpf.com.br (29 × 29 módulos), o mesmo do app.
  const QR = ['11111110101100011100001111111','10000010010001101010101000001','10111010111000111111001011101','10111010010000100110001011101','10111010001001110010001011101','10000010110110010110001000001','11111110101010101010101111111','00000000011000111011000000000','10100011011111101001100100101','01010101100101100011101100011','01010010101010011011100111101','01000001100011010001100101000','00100010011101010000101100001','01001000010100011011001100011','11101111101011111111001100001','00111100101000110000010000000','10000011111001111001101000001','01110101000011111001101100111','11100110000010011001110011001','00011001010111011001010000000','11001010001001001011111111010','00000000111100010101100011101','11111110110101110000101010001','10000010011000101001100010001','10111010001011101001111111011','10111010000101111001010011101','10111010110010110010100010011','10000010010100011011110111000','11111110111000001000111111001'];

  // Texto ------------------------------------------------------------------
  let ctx;
  const font = s => { ctx.font = `${s.italic ? 'italic ' : ''}${s.weight || 400} ${s.size}px ${s.family || SANS}`; };
  // Linha de base dentro de uma caixa de altura lineHeight.
  const baseline = (top, lineHeight, size) => top + lineHeight / 2 + size * 0.355;

  function breakLines(text, maxWidth) {
    const lines = [];
    let line = '';
    for (let word of text.split(/\s+/).filter(Boolean)) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width <= maxWidth) { line = test; continue; }
      if (line) lines.push(line);
      // Palavra maior que a caixa: parte no meio.
      while (ctx.measureText(word).width > maxWidth && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && ctx.measureText(word.slice(0, n)).width > maxWidth) n--;
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = word;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Reduz a fonte até o mínimo para caber em maxLines; depois, reticências.
  function fit(text, width, style) {
    const { maxLines = 1, min = style.size, lh = 1.2 } = style;
    let size = style.size, lines;
    for (;;) {
      font({ ...style, size });
      lines = breakLines(text, width);
      const wordsFit = text.split(/\s+/).every(w => ctx.measureText(w).width <= width);
      if ((lines.length <= maxLines && wordsFit) || size <= min) break;
      size = Math.max(min, size - 0.5);
    }
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      let last = lines[maxLines - 1];
      while (last && ctx.measureText(last + '…').width > width) last = last.slice(0, -1);
      lines[maxLines - 1] = last.trimEnd() + '…';
    }
    return { lines, style: { ...style, size }, lineHeight: size * lh, height: lines.length * size * lh };
  }

  function draw(block, x, top, color) {
    if (!block) return;
    font(block.style);
    ctx.fillStyle = color;
    block.lines.forEach((line, i) => ctx.fillText(line, x, baseline(top + i * block.lineHeight, block.lineHeight, block.style.size)));
  }

  // Letra a letra, porque o Safari não tem ctx.letterSpacing.
  function spaced(text, x, y, spacing) {
    for (const ch of text) {
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + spacing;
    }
  }

  // Percentual em Space Grotesk: cada par com "1" ganha respiro.
  function percentRuns(text, style, tracking = 0) {
    font(style);
    let x = 0;
    const runs = [...text].map((ch, i) => {
      const run = { ch, x };
      const gap = i + 1 === text.length ? 0 : text[i + 1] === '1' ? style.size * 0.06 : ch === '1' ? style.size * 0.03 : tracking;
      x += ctx.measureText(ch).width + gap;
      return run;
    });
    return { runs, width: x, style };
  }
  function drawRuns(p, x, y, color) {
    font(p.style);
    ctx.fillStyle = color;
    p.runs.forEach(r => ctx.fillText(r.ch, x + r.x, y));
  }
  const percentStyle = size => ({ size, weight: 700, family: DISPLAY });

  // Formas -----------------------------------------------------------------
  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fillRound(x, y, w, h, r, color) {
    roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // A sombra do canvas ignora a escala: os valores vão já em pixels do PNG.
  function shadow(blur, offsetY) {
    ctx.shadowColor = 'rgba(0,0,0,.3)';
    ctx.shadowBlur = blur * 3;
    ctx.shadowOffsetY = offsetY * 3;
  }
  const noShadow = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };

  function progressBar(x, y, w, h, percent, track, fill) {
    fillRound(x, y, w, h, h / 2, track);
    if (percent > 0) fillRound(x, y, Math.max(h, w * percent / 100), h, h / 2, fill);
  }

  // QR: direto no fundo (bare) ou sobre uma placa clara.
  function qrSpec(bare, foreground) {
    return bare ? { size: 58, pad: 0, ink: foreground } : { size: 70, pad: 6, ink: '#111111', plate: light };
  }
  const qrOnPalette = p => qrSpec(isLight(p) && contrast(p.text, p.background) >= 7, p.text);
  const qrOnPaper = (ink, paper) => qrSpec(luminance(paper) >= 0.4, ink);
  function drawQr(q, x, y) {
    if (q.plate) fillRound(x, y, q.size, q.size, 4, q.plate);
    const m = (q.size - q.pad * 2) / 29;
    ctx.beginPath();
    QR.forEach((row, r) => [...row].forEach((v, c) => { if (v === '1') ctx.rect(x + q.pad + c * m, y + q.pad + r * m, m, m); }));
    ctx.fillStyle = q.ink;
    ctx.fill();
  }

  // Marca do app, sempre, com o texto pessoal em cima quando há um.
  function signature(spec, width, color, bg) {
    const brand = fit('Feito com CardLeitura', width, { size: 12 });
    const personal = spec.signature ? fit(spec.signature, width, { size: 13.2, min: 8, weight: 600 }) : null;
    const height = brand.height + (personal ? personal.height + 2 : 0);
    return {
      height,
      draw(x, top) {
        if (personal) draw(personal, x, top, softInk(color, bg, 0.9));
        draw(brand, x, top + height - brand.height, softInk(color, bg, 0.6));
      },
    };
  }

  function statusLabel(spec, x, top, color) {
    font({ size: 13.2, weight: 700 });
    ctx.fillStyle = color;
    spaced(spec.finished ? 'LEITURA CONCLUÍDA' : 'LENDO AGORA', x, baseline(top, 15.84, 13.2), 2.64);
  }

  function cover(spec, x, y, width, radius, titleOnTop) {
    const height = width * 1.5, p = spec.palette;
    const block = mix(p.background, p.text, 0.18);
    shadow(9.6, 3.6);
    fillRound(x, y, width, height, radius, block);
    noShadow();
    ctx.save();
    roundRect(x, y, width, height, radius);
    ctx.clip();
    if (spec.cover) {
      const iw = spec.cover.naturalWidth, ih = spec.cover.naturalHeight;
      const s = Math.max(width / iw, height / ih), sw = width / s, sh = height / s;
      ctx.drawImage(spec.cover, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, width, height);
    } else {
      const px = width * 0.09, py = width * 0.11;
      const title = fit(spec.title, width - px * 2, { size: width * 0.145, min: width * (titleOnTop ? 0.085 : 0.1), maxLines: 5, weight: 600, family: DISPLAY });
      draw(title, x + px, titleOnTop ? y + py : y + height - py - title.height, p.text);
    }
    ctx.restore();
  }

  // Modelos ----------------------------------------------------------------
  function editorial(spec) {
    const p = spec.palette, bg = p.background;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const coverW = 93.6, coverH = coverW * 1.5, gutter = 16.8, textW = INNER - coverW - gutter;
    const title = fit(spec.title, textW, { size: 27.6, min: 16, maxLines: 3, lh: 1.1, weight: 700, family: DISPLAY });
    const author = spec.author ? fit(spec.author, textW, { size: 15.6, min: 13, maxLines: 2 }) : null;
    const textH = title.height + (author ? 4.8 + author.height : 0);
    const bookH = Math.max(coverH, textH);
    const phrase = spec.phrase ? fit(spec.phrase, INNER, { size: 15.6, min: 12.5, maxLines: 3, lh: 1.3, italic: true }) : null;
    const rowH = 40.8 * 1.1, progressH = rowH + 6 + 10.8;
    const qr = qrOnPalette(p);
    const sign = signature(spec, INNER - 16 - qr.size, p.text, bg);
    const footH = Math.max(qr.size, sign.height);

    const items = [
      [15.84, y => statusLabel(spec, SIDE, y, p.text)],
      [bookH, y => {
        cover(spec, SIDE, y + bookH - coverH, coverW, 6, false);
        const top = y + bookH - textH, x = SIDE + coverW + gutter;
        draw(title, x, top, p.text);
        draw(author, x, top + title.height + 4.8, softInk(p.text, bg, 0.8));
      }],
      phrase && [phrase.height, y => draw(phrase, SIDE, y, softInk(p.text, bg, 0.9))],
      [progressH, y => {
        const percent = percentRuns(spec.percent + '%', percentStyle(40.8));
        const base = baseline(y, rowH, 40.8);
        drawRuns(percent, W - SIDE - percent.width, base, p.text);
        if (spec.progressText) {
          const info = fit(spec.progressText, INNER - percent.width - 12, { size: 15.6, min: 11 });
          font(info.style);
          ctx.fillStyle = softInk(p.text, bg, 0.85);
          ctx.fillText(info.lines[0], SIDE, base);
        }
        progressBar(SIDE, y + rowH + 6, INNER, 10.8, spec.percent, alpha(p.trackInk, p.trackAlpha), p.accent);
      }],
      [footH, y => {
        sign.draw(SIDE, y + footH - sign.height);
        drawQr(qr, W - SIDE - qr.size, y + footH - qr.size);
      }],
    ].filter(Boolean);

    // Sobra de altura dividida por igual entre os blocos.
    const gap = Math.max(0, (H - SIDE * 2 - items.reduce((sum, [h]) => sum + h, 0)) / (items.length - 1));
    items.reduce((y, [h, paint]) => { paint(y); return y + h + gap; }, SIDE);
  }

  function capa(spec) {
    const p = spec.palette, bg = p.background;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const qr = qrOnPalette(p);
    const textW = INNER - 16 - qr.size;
    const title = fit(spec.title, textW, { size: 24, min: 14.5, maxLines: 3, lh: 1.12, weight: 700, family: DISPLAY });
    const author = spec.author ? fit(spec.author, textW, { size: 14.4, min: 10 }) : null;
    const phrase = spec.phrase ? fit(spec.phrase, textW, { size: 13.2, min: 11, maxLines: 4, lh: 1.25, italic: true }) : null;
    const sign = signature(spec, textW, p.text, bg);
    const textH = title.height + (author ? 2 + author.height : 0) + (phrase ? 5 + phrase.height : 0) + 8 + sign.height;
    const footH = Math.max(textH, qr.size);

    statusLabel(spec, SIDE, SIDE, p.text);
    const areaTop = SIDE + 15.84 + 12;
    const areaH = H - SIDE - footH - 16 - areaTop;
    const coverW = Math.min(areaH / 1.5, W - SIDE * 4), coverH = coverW * 1.5;
    const coverTop = areaTop + (areaH - coverH) / 2;
    cover(spec, (W - coverW) / 2, coverTop, coverW, 7, true);

    // Cinta de papel com as cores invertidas, de borda a borda.
    const band = 50, bar = 8;
    const fio = isLight(p) || contrast(p.accent, p.text) < 1.5 ? 3 : 0;
    const top = coverTop + Math.min(coverH * 0.66, coverH * 0.86 - band - fio - bar);
    shadow(8, 2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, top, W, band + fio + bar);
    noShadow();
    ctx.fillStyle = p.text;
    ctx.fillRect(0, top, W, band);
    const percent = percentRuns(spec.percent + '%', percentStyle(band * 0.74));
    drawRuns(percent, SIDE, baseline(top, band, band * 0.74), bg);
    if (spec.progressText) {
      const info = fit(spec.progressText, INNER - percent.width - 14, { size: 15, min: 11, weight: 600 });
      font(info.style);
      ctx.fillStyle = bg;
      ctx.textAlign = 'right';
      ctx.fillText(info.lines[0], W - SIDE, baseline(top, band, info.style.size));
      ctx.textAlign = 'left';
    }
    const barTop = top + band + fio;
    ctx.fillStyle = mix(bg, p.trackInk, p.trackAlpha);
    ctx.fillRect(0, barTop, W, bar);
    ctx.fillStyle = p.accent;
    ctx.fillRect(0, barTop, W * spec.percent / 100, bar);

    let y = H - SIDE - textH;
    draw(title, SIDE, y, p.text); y += title.height;
    if (author) { draw(author, SIDE, y + 2, softInk(p.text, bg, 0.8)); y += 2 + author.height; }
    if (phrase) { draw(phrase, SIDE, y + 5, softInk(p.text, bg, 0.9)); y += 5 + phrase.height; }
    sign.draw(SIDE, y + 8);
    drawQr(qr, W - SIDE - qr.size, H - SIDE - qr.size);
  }

  function minimalista(spec) {
    const p = spec.palette, paper = paperOf(p), ink = inkOf(p);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);

    // Fita de marcador com o recorte em V.
    const rx = W - SIDE - 22;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 22, 0);
    ctx.lineTo(rx + 22, 50);
    ctx.lineTo(rx + 11, 50 - 22 * 0.42);
    ctx.lineTo(rx, 50);
    ctx.closePath();
    ctx.fillStyle = isLight(p) ? p.accent : amber;
    ctx.fill();

    statusLabel(spec, SIDE, SIDE, ink);
    let y = SIDE + 15.84 + 18;
    const title = fit(spec.title, INNER, { size: 26, min: 17, maxLines: 3, lh: 1.12, weight: 700, family: DISPLAY });
    draw(title, SIDE, y, ink); y += title.height;
    if (spec.author) {
      const author = fit(spec.author, INNER, { size: 15.6, min: 13 });
      draw(author, SIDE, y + 4, softInk(ink, paper, 0.75)); y += 4 + author.height;
    }
    if (spec.phrase) {
      const phrase = fit(spec.phrase, INNER, { size: 14.4, min: 12.5, maxLines: 3, lh: 1.35, italic: true });
      draw(phrase, SIDE, y + 10, softInk(ink, paper, 0.85)); y += 10 + phrase.height;
    }

    const qr = qrOnPaper(ink, paper);
    const rowTop = H - SIDE - qr.size;
    const barTop = rowTop - 14 - 8;

    // Percentual gigante no espaço que sobrar.
    const digits = String(spec.percent);
    const big = percentStyle(168);
    const main = percentRuns(digits, big, -8);
    const sign = { size: 76, weight: 500, family: DISPLAY };
    font(sign);
    const total = main.width + 2 + ctx.measureText('%').width;
    const bottom = barTop - 16, avail = bottom - (y + 16), blockH = 168 * 0.72;
    const scale = Math.max(0, Math.min(1, INNER / total, avail / blockH));
    ctx.save();
    ctx.translate(SIDE, bottom);
    ctx.scale(scale, scale);
    const base = baseline(-blockH, blockH, 168);
    drawRuns(main, 0, base, ink);
    font(sign);
    ctx.fillText('%', main.width + 2, base);
    ctx.restore();

    progressBar(SIDE, barTop, INNER, 8, spec.percent, alpha(ink, 0.14), ink);
    const textW = INNER - 16 - qr.size;
    if (spec.progressText) draw(fit(spec.progressText, textW, { size: 15.6, min: 11, weight: 500 }), SIDE, rowTop, ink);
    const brand = signature(spec, textW, ink, paper);
    brand.draw(SIDE, rowTop + 58 - brand.height);
    drawQr(qr, W - SIDE - qr.size, rowTop);
  }

  function diario(spec) {
    const p = spec.palette, ink = inkOf(p);
    const cream = '#FBF7EC';
    const paper = isLight(p) ? p.background : contrast(p.background, cream) >= 4.5 ? cream : '#FFFFFF';
    const muted = softInk(ink, paper, 0.72);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);

    // Lombada do caderno, com a costura.
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, 18, H);
    ctx.strokeStyle = alpha(paper, 0.75);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    const stitches = Math.floor(H / 20), start = (H - (stitches * 20 - 10)) / 2;
    for (let i = 0; i < stitches; i++) {
      ctx.beginPath();
      ctx.moveTo(9, start + i * 20);
      ctx.lineTo(9, start + i * 20 + 10);
      ctx.stroke();
    }

    const left = 42, width = W - left - SIDE;
    font({ size: 13.2, weight: 700 });
    ctx.fillStyle = muted;
    spaced('DIÁRIO · ' + spec.date, left, baseline(SIDE, 15.84, 13.2), 2);
    let y = SIDE + 15.84 + 14;
    const title = fit(spec.title, width, { size: 26, min: 16, maxLines: 3, lh: 1.12, weight: 700, family: DISPLAY });
    draw(title, left, y, ink); y += title.height;
    if (spec.author) {
      const author = fit(spec.author, width, { size: 15, min: 12 });
      draw(author, left, y + 4, muted); y += 4 + author.height;
    }

    const qr = qrOnPaper(ink, paper);
    const sign = signature(spec, width - 16 - qr.size, ink, paper);
    const footTop = H - SIDE - Math.max(qr.size, sign.height);
    const ruleTop = footTop - 14 - 5;
    const progressTop = ruleTop - 6 - 42;

    // Pautas, com a frase escrita sobre elas.
    const noteTop = y + 12, noteH = progressTop - 12 - noteTop, pitch = 25;
    const rows = Math.max(1, Math.floor(noteH / pitch));
    const note = spec.phrase ? fit(spec.phrase, width, { size: 17, min: 11.5, maxLines: rows, italic: true }) : null;
    const size = note ? note.style.size : 17;
    const first = pitch / 2 + size * 0.364;
    ctx.fillStyle = alpha(ink, 0.18);
    for (let line = first + 4.5; line <= noteH; line += pitch) ctx.fillRect(left, noteTop + line, width, 1);
    if (note) {
      font(note.style);
      ctx.fillStyle = ink;
      note.lines.forEach((text, i) => ctx.fillText(text, left, noteTop + i * pitch + first));
    }

    const percent = percentRuns(spec.percent + '%', percentStyle(42));
    drawRuns(percent, W - SIDE - percent.width, baseline(progressTop, 42, 42), ink);
    const infoW = width - 8 - percent.width;
    const kind = fit(spec.finished ? spec.kind + ' · Concluída' : spec.kind, infoW, { size: 13, min: 9, lh: 1.25, weight: 700 });
    const info = spec.progressText ? fit(spec.progressText, infoW, { size: 15, min: 11, lh: 1.25, weight: 500 }) : null;
    const infoTop = progressTop + 42 - 4 - kind.height - (info ? info.height : 0);
    draw(kind, left, infoTop, muted);
    draw(info, left, infoTop + kind.height, ink);

    ctx.fillStyle = alpha(ink, 0.2);
    ctx.fillRect(left, ruleTop + 1.8, width, 1.4);
    if (spec.percent > 0) fillRound(left, ruleTop, width * spec.percent / 100, 5, 2.5, ink);

    sign.draw(left, H - SIDE - sign.height);
    drawQr(qr, W - SIDE - qr.size, H - SIDE - qr.size);
  }

  // Os valores são os mesmos da versão anterior, para abrir leituras já salvas.
  const models = { editorial, cover: capa, minimal: minimalista, journal: diario };

  function render(canvas, spec) {
    ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    noShadow();
    (models[spec.model] || editorial)(spec);
  }

  window.CardLeitura = { palettes, customPalette, render };
})();
