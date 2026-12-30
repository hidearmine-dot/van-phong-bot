// Biến mục đọc từ `orca agent read` thành mục cho trang (hàm thuần, không ghi gì ra đĩa).
// Mục: me (sếp) | bot | steps (gộp bước công cụ) | mail (thư giữa các agent) | event (xin phép, hỏi...) | error
import crypto from 'node:crypto';
import { plainTool } from './session-log.mjs';

const HEAD = /^──── From: (.+?)(?: \(([^()\n]*)\))?(?: \[\w+\])? \((\w+)\) ────$/;
const RULE = /^─{20,}$/;
// Khối Orca tự nối sau thư hoặc sau tin; chỉ bỏ khi đúng nguyên các câu mở đầu này và nằm trọn một dòng [...]
const TAIL = /^\[(?:Orca: |Agent mail\. |To give this worker more work: |This worker was started for |This answers your request, |Reply: orca |Payload: \{).*\]$/;
const BRIEF = /^You are working inside Orca, a multi-agent IDE\. You are a dispatched worker\./;
const DUE = /^\[Orca: .*the time you were asked to act at\..*\]$/;
const ANSWER = /^Trả lời việc #(\d+) "(.*?)": ([\s\S]+)$/;
const OWNER_QA = /The question:\n<<<\n([\s\S]*?)\n>>>\nThe answer:\n<<<\n([\s\S]*?)\n>>>/g;

const clean = s => s.replace(/\r\n/g, '\n').trim();

function senderOf(name, handle, payload, nameOf) {
  const known = payload.match(/"(?:botRequest|botAnswer)":\{"from":"((?:[^"\\]|\\.)*)"/)?.[1];
  if (known) { try { return JSON.parse(`"${known}"`); } catch { /* dùng tên khác */ } }
  if (handle === 'orca:items') return 'Bảng việc';
  if (/^(structworker|dispatch:)/i.test(handle)) return 'Worker';
  return nameOf(handle.replace('orca_session_id:', '')) ?? (/^orca_session_id:/i.test(handle) ? 'Một agent khác' : name);
}

/** Tách một tin vai "user" thành thư, câu trả lời trên bảng việc và lời thật của sếp. */
export function splitUser(raw, nameOf = () => null, pull = () => null) {
  if (BRIEF.test(raw.trimStart())) { // lời giao việc cho worker: bỏ phần dặn dò của Orca, chỉ để lại việc
    const task = clean(raw).split(/^=== TASK ===$/m).slice(1).join('\n').trim();
    return [{ k: 'mail', from: 'Chat mẹ', subject: 'Giao việc' + (task ? ': ' + task.split('\n')[0].slice(0, 160) : ''), text: task }];
  }
  const lines = clean(raw).split('\n');
  const out = [];
  let i = 0;
  let own = [];
  const flush = () => { const e = ownerEntry(own.join('\n'), pull); if (e) out.push(e); own = []; };
  while (i < lines.length) {
    const head = lines[i].match(HEAD);
    const subject = head && lines[i + 1]?.match(/^Subject: (.*)$/);
    const end = subject ? lines.findIndex((l, j) => j > i && RULE.test(l)) : -1;
    if (end < 0) { own.push(lines[i++]); continue; }
    flush();
    const inner = lines.slice(i + 2, end);
    const payload = inner.filter(l => l.startsWith('[Payload: {')).join('');
    const body = inner.filter(l => !TAIL.test(l)).join('\n').trim();
    const qa = head[2] === 'orca:items' && payload.includes('"ownerSourced":true') ? [...body.matchAll(OWNER_QA)] : [];
    if (qa.length) for (const [, q, a] of qa) out.push({ k: 'me', text: a.trim(), q: q.trim() });
    else out.push({ k: 'mail', from: senderOf(head[1], head[2] ?? head[1], payload, nameOf), subject: subject[1].trim(), text: body });
    i = end + 1;
    while (i < lines.length && (!lines[i].trim() || TAIL.test(lines[i]))) i++;
  }
  flush();
  return out;
}

function ownerEntry(raw, pull) {
  let text = clean(raw);
  if (!text) return null;
  const cut = text.lastIndexOf('\n');
  const last = text.slice(cut + 1);
  if (cut > 0 && DUE.test(last)) return { k: 'mail', from: 'Lịch hẹn', subject: text.split('\n')[0].slice(0, 120), text: text.slice(0, cut).trim() };
  if (cut > 0 && TAIL.test(last)) text = text.slice(0, cut).trim();
  const kept = pull(text); // tệp gửi từ game: bỏ đường dẫn, để lại mã trong sổ
  if (kept) text = kept.text;
  const e = { k: 'me', text };
  if (kept?.media.length) e.media = kept.media;
  if (kept?.lost) e.files = kept.lost;
  const images = text.match(/(?:\n|^)\[image\](?=\n|$)/g)?.length ?? 0;
  if (images) {
    e.files = (e.files ?? 0) + images;
    e.text = text.replace(/(?:\n|^)\[image\](?=\n|$)/g, '').replace(/\[Image #\d+\][ \t]*/g, '').trim();
  }
  if (/(?:^|\s)@(?:"[A-Za-z]:\\[^"\n]+"|[A-Za-z]:\\\S+)/.test(text)) e.files = (e.files ?? 0) + 1;
  const reply = e.text.match(ANSWER);
  if (reply) Object.assign(e, { q: `Việc #${reply[1]}: ${reply[2]}`, item: Number(reply[1]), text: reply[3].trim() });
  return e;
}

// Orca chỉ trả dấu [image] thay cho ảnh bot gửi, không cho biết ảnh nằm đâu
function said(raw, refsOf) {
  const text = clean(raw), files = text.match(/^\[image\]$/gm)?.length ?? 0;
  const refs = refsOf?.(text) ?? [], more = refs.length ? { refs } : {};
  return files ? { text: text.replace(/^\[image\]$\n?/gm, '').trim(), files, ...more } : { text, ...more };
}

export function mapEntries(raw, nameOf, pull, refsOf) {
  const out = [];
  const step = tool => {
    let s = out.at(-1);
    if (s?.k !== 'steps') out.push(s = { k: 'steps', n: 0, bad: 0, list: [] });
    s.n++;
    if (tool.state === 'failed') s.bad++;
    // chỉ câu mô tả hoặc tên công cụ bằng lời thường, giờ, trạng thái
    s.list.push({ t: tool.say || (tool.name ? plainTool(tool.name) : 'Việc nền'), ...(tool.at ? { at: tool.at } : {}), ...(tool.end ? { end: tool.end } : {}), ...(tool.state === 'failed' ? { bad: true } : tool.state === 'running' ? { run: true } : {}) });
  };
  for (const e of raw) {
    const text = typeof e.text === 'string' ? e.text : '';
    if (e.kind === 'tool') step(e);
    else if (e.kind === 'message') {
      const when = e.at ? { at: e.at } : {};
      if (e.role === 'user') {
        const parts = splitUser(text, nameOf, pull);
        if (e.shots?.length) { // ảnh sếp dán trong Orca: hiện ảnh thay cho dòng "có tệp"
          let own = parts.findLast(m => m.k === 'me');
          if (!own) parts.push(own = { k: 'me', text: '' });
          own.shots = e.shots; own.files = Math.max(0, (own.files ?? 0) - e.shots.length); if (!own.files) delete own.files;
        }
        for (const m of parts) out.push({ ...m, ...when, ...(e.shortened ? { cut: true } : {}) });
      }
      else if (e.role === 'assistant') { if (text.trim() && text.trim() !== 'NO_REPLY') out.push({ k: 'bot', ...said(text, refsOf), ...when, ...(e.shortened ? { cut: true } : {}) }); }
      else step({ state: 'completed' });
      for (const t of e.tools ?? []) step(t);
    } else if (e.kind === 'error') out.push({ k: 'error', text: clean(text) });
    else out.push({ k: 'event', kind: String(e.kind), pending: !!e.pending, text: clean(text) });
  }
  return out;
}

export function mapTranscript(result, nameOf, pull, refsOf) {
  const entries = mapEntries(result.entries ?? [], nameOf, pull, refsOf);
  const body = { state: result.state ?? null, more: !!result.limited, entries, ...(result.log ? { log: result.log, turn: result.turn ?? null, agent: result.agent ?? null } : {}) };
  return { rev: crypto.createHash('sha1').update(JSON.stringify(body)).digest('base64url').slice(0, 16), ...body };
}
