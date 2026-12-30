// Hỏi riêng từng bot ở một chat mới, rồi đọc câu trả lời. Dùng chung cho Họp quyết và Hộp thư thứ sáu.
// Ghế: { botId, ma, chatId, luc, tt: gui | cho | loi, loi }. Gửi qua đúng một cửa: held.send. Chữ bot viết chỉ nằm trong bộ nhớ.
export function createAsking({ held, chats }) {
  const known = new Map(); // chatId -> câu trả lời đã chốt
  const going = new Set();

  /** Gửi các ghế đang ở trạng thái gui. save(botId, sửa ghế): ghi vào sổ ngay khi có kết quả. */
  function send(seats, textOf, save) {
    return Promise.all(seats.filter(s => s.tt === 'gui' && !going.has(s.ma)).map(async s => {
      going.add(s.ma);
      let r;
      try { r = await held.send({ botId: s.botId, chatId: 'new', text: textOf(s), requestId: s.ma }); } catch (e) { r = { ok: false, error: 'Cầu nối lỗi: ' + e.message }; }
      save(s.ma, seat => {
        if (r.ok && r.chatId) Object.assign(seat, { tt: 'cho', chatId: r.chatId, luc: Date.now(), loi: null });
        else Object.assign(seat, { tt: 'loi', loi: r.ok ? 'Orca không mở dạng chat, phải xem trong Orca' : r.error || 'Chưa gửi được', daGui: !!r.ok });
      });
      going.delete(s.ma);
    }));
  }
  /** Câu trả lời của một ghế: { kieu: gui | loi | nghi | cham | mat | ...answerOf }. */
  async function look(s, { answer, slow }) {
    if (s.tt === 'gui') return { kieu: 'gui' };
    if (s.tt === 'loi') return { kieu: 'loi', loi: s.loi, lai: !s.daGui };
    if (known.has(s.chatId)) return known.get(s.chatId);
    const now = Date.now(), late = now - s.luc > slow, r = await chats.read({ botId: s.botId, chatId: s.chatId, limit: 60 }).catch(() => ({ ok: false }));
    if (!r.ok) return { kieu: late ? 'mat' : 'nghi' };
    const a = answer({ ...r, entries: r.entries ?? [] }, { since: s.luc, now });
    if (a && ['y', 'tho'].includes(a.kieu) && r.state !== 'working') { known.set(s.chatId, a); if (known.size > 60) known.delete(known.keys().next().value); }
    return a ?? { kieu: late ? 'cham' : 'nghi' };
  }
  return { send, look, inFlight: ma => going.has(ma) };
}
/** Lần chạy trước tắt giữa lúc gửi: không tự gửi lại, chờ sếp bấm. Mã cũ giữ nguyên nên bấm lại không thành hai tin. */
export const stopped = seats => { let n = 0; for (const s of seats) if (s.tt === 'gui') { Object.assign(s, { tt: 'loi', loi: 'Game tắt giữa lúc gửi, chưa rõ đã tới chưa' }); n++; } return n; };
