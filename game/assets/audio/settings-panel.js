'use strict';
/* Bảng cài đặt âm thanh chất gỗ/giấy. SoundPanel.create() -> {node, destroy}; SoundPanel.speaker() -> nút loa. */
window.SoundPanel = (() => {
  const S = window.Sound;
  // CSS để ở file riêng: game đặt CSP style-src 'self' file: nên thẻ <style> chèn lúc chạy bị chặn
  const href = document.currentScript.src.replace(/\.js(\?.*)?$/, '.css');
  function style() {
    if (document.getElementById('snd-style')) return;
    document.head.append(Object.assign(document.createElement('link'), { id: 'snd-style', rel: 'stylesheet', href }));
  }
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? n[k] = v : n.setAttribute(k, v);
    n.append(...kids); return n;
  };
  const button = (text, run, attrs = {}) => el('button', { type: 'button', ...attrs, onclick: run }, text);

  function create() {
    S.init(); style();
    const sync = [], previews = [];
    const listen = (text, what, label) => { const b = button(text, () => S.preview(what), { 'aria-label': 'Nghe thử ' + label }); previews.push(b); return b; };

    const mute = button('', () => S.toggleMute(), { class: 'mute' });
    sync.push(c => { const off = c.muted || c.mode === 'silent'; mute.textContent = off ? '🔇 Đang tắt tiếng, bấm để mở (N)' : '🔊 Tắt tiếng ngay (N)'; mute.classList.toggle('off', off); });

    const modes = el('div', { class: 'modes', role: 'group', 'aria-label': 'Chọn nhanh' });
    for (const [mode, text] of [['full', 'Đầy đủ'], ['alerts', 'Chỉ báo hiệu'], ['silent', 'Im lặng']]) {
      const b = button(text, () => S.settings.set({ mode, muted: false }));
      sync.push(c => b.setAttribute('aria-pressed', String(!c.muted && c.mode === mode))); modes.append(b);
    }
    const sliders = [['music', 'Nhạc'], ['sfx', 'Hiệu ứng'], ['ambient', 'Không gian']].map(([key, name]) => {
      const out = el('output'), input = el('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Âm lượng ' + name,
        oninput: () => S.settings.set({ [key]: input.value / 100 }) });
      sync.push(c => { const v = Math.round(c[key] * 100); if (+input.value !== v) input.value = v; out.textContent = v + '%'; });
      return el('div', { class: 'row' }, el('span', {}, name), input, out, listen('▶', key, name));
    });
    const check = (text, read, write) => {
      const box = el('input', { type: 'checkbox', onchange: () => S.settings.set(write(box.checked)) });
      sync.push(c => { box.checked = read(c); });
      return el('label', {}, box, text);
    };
    const alerts = [['ask', 'bao-can-sep', 'Bot cần sếp'], ['reply', 'bao-tra-loi', 'Bot vừa trả lời'], ['error', 'bao-loi', 'Bot gặp lỗi']].map(([kind, sound, text]) =>
      el('div', { class: 'line' }, check(text, c => c.alerts[kind], on => ({ alerts: { [kind]: on } })), listen('▶ Nghe thử', sound, text)));
    const time = key => {
      const i = el('input', { type: 'time', 'aria-label': key === 'from' ? 'Yên lặng từ' : 'Yên lặng đến', onchange: () => S.settings.set({ quiet: { [key]: i.value } }) });
      sync.push(c => { if (document.activeElement !== i) i.value = c.quiet[key]; });
      return i;
    };
    const note = el('p', { class: 'note', role: 'status' });

    const node = el('div', { class: 'snd sheet' }, el('div', { class: 'page' },
      el('h2', {}, 'Âm thanh'), mute, modes,
      el('h3', {}, 'Âm lượng'), ...sliders,
      el('h3', {}, 'Báo hiệu'), ...alerts,
      el('h3', {}, 'Khi nào im'),
      check('Rời tab thì tắt nhạc, vẫn báo hiệu', c => c.hiddenMusicOff, on => ({ hiddenMusicOff: on })),
      check('Giờ yên lặng', c => c.quiet.on, on => ({ quiet: { on } })),
      el('div', { class: 'line' }, el('span', {}, 'Từ ', time('from')), el('span', {}, 'đến ', time('to'))),
      note));

    const render = () => {
      const c = S.settings.get(), st = S.state;
      for (const f of sync) f(c);
      for (const b of previews) b.disabled = c.muted;
      note.textContent = c.muted ? 'Đang tắt tiếng nên chưa nghe thử được.' : st.quiet ? 'Đang trong giờ yên lặng: không có tiếng nào.'
        : !st.unlocked ? 'Trình duyệt cần một lần chạm trước khi phát tiếng.' : c.mode === 'alerts' ? 'Chỉ nghe ba báo hiệu; nhạc và hiệu ứng đang nghỉ.' : 'Lựa chọn được nhớ trên máy này.';
    };
    const off = S.on('change', render); render();
    return { node, destroy: off };
  }

  // dựng SVG bằng DOM (trang có thể cấm innerHTML)
  function icon(shapes) {
    const make = (tag, attrs) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
    const svg = make('svg', { viewBox: '0 0 32 32' });
    svg.append(...shapes.map(([tag, attrs]) => make(tag, attrs)));
    return svg;
  }
  function speaker() {
    S.init(); style();
    const cone = ['path', { d: 'M5 12h6l8-7v22l-8-7H5z', fill: '#fffaf0' }];
    const icons = { on: icon([cone, ['path', { d: 'M23 11q4 5 0 10M27 7q7 9 0 18' }]]), off: icon([cone, ['path', { d: 'M22 12l8 8M30 12l-8 8', stroke: '#d9432f' }]]) };
    const b = button('', () => S.toggleMute(), { class: 'snd-speaker' });
    let shown = null;
    const render = () => {
      const c = S.settings.get(), off = c.muted || c.mode === 'silent';
      // Chỉ đổi khi trạng thái đổi: chạm xuống làm mở khoá âm và phát 'change' giữa lúc đang bấm,
      // thay ruột nút lúc đó thì trình duyệt không phát click nữa.
      if (off === shown) return;
      shown = off; b.replaceChildren(off ? icons.off : icons.on);
      b.title = off ? 'Mở tiếng (phím N)' : 'Tắt tiếng (phím N)';
      b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(off));
    };
    S.on('change', render); render();
    return b;
  }
  return { create, speaker, icon };
})();
