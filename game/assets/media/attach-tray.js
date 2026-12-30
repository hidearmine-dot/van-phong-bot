'use strict';
/* Chỗ đính kèm trong ô nhắn: nút kẹp giấy, dán, kéo thả, dải ảnh nhỏ trước khi gửi. */
window.AttachTray = ({chatId,focus,changed}) => {
  const {el,btn,whisper}=window.Hud,A=window.Attachments,W=window.MediaView,F=window.VideoFrames,book=document.getElementById('talk'),nodes=new Map();
  const pick=el('input'),row=el('div','tray'),note=el('small','deaf'),root=el('div','attach',row,note);
  pick.type='file';pick.multiple=true;pick.accept='image/*,video/*,.pdf,.txt,.md,.csv,.xlsx,.docx';pick.hidden=true;root.append(pick);
  const clip=btn('clip',()=>pick.click(),window.SvgIcon('<svg viewBox="0 0 32 32"><path d="M22 9.5 11.8 19.7a3.4 3.4 0 0 0 4.8 4.8L27 14a6.2 6.2 0 0 0-8.8-8.8L7.4 16a9 9 0 0 0 12.8 12.8l7-7"/></svg>'));
  clip.title='Gửi ảnh, video, tài liệu (hoặc dán Ctrl+V, kéo thả vào sổ)';clip.setAttribute('aria-label','Gửi ảnh, video, tài liệu');clip.hidden=!window.OrcaLink.live;
  function add(files){
    const id=chatId();if(!id||!files.length)return;
    if(!window.OrcaLink.live){whisper('Bản mẫu không gửi được tệp.');return;}
    const no=A.add(id,files);if(no)whisper(no,8000);focus();
  }
  pick.onchange=()=>{add([...pick.files]);pick.value='';};
  document.addEventListener('paste',e=>{        // chép ô Excel có cả chữ lẫn ảnh: lấy chữ
    const d=e.clipboardData;if(!chatId()||W.showing||window.Hud.sheetName||!d?.files.length||d.getData('text/plain'))return;e.preventDefault();add([...d.files]);
  });
  const files=e=>[...e.dataTransfer?.types??[]].includes('Files'),over=on=>book.classList.toggle('dropping',on);let gone=0;
  addEventListener('dragover',e=>{if(!files(e))return;e.preventDefault();const on=!!chatId()&&book.contains(e.target);e.dataTransfer.dropEffect=on?'copy':'none';over(on);clearTimeout(gone);gone=setTimeout(over,250,false);});
  addEventListener('drop',e=>{if(!files(e))return;e.preventDefault();clearTimeout(gone);over(false);if(chatId()&&book.contains(e.target))add([...e.dataTransfer.files]);else whisper('Mở sổ chat của một bot rồi thả tệp vào đó.');});
  function tile(a){
    const pic=el('div','pic'),bar=el('i'),time=el('small'),again=btn('again',()=>A.retry(a),'↻ Tải lại'),x=btn('x',()=>{A.remove(chatId(),a);focus();},'✕'),n=el('div','att',pic,time,el('div','bar',bar),again,x);
    x.setAttribute('aria-label','Bỏ '+A.named(a));n.title=a.name||'';let drawn;
    n.sync=()=>{
      const key=a.thumb?1:a.state==='done'?2:0;if(drawn!==key){drawn=key;pic.replaceChildren(W.small(a));}
      n.className='att '+a.state;bar.style.width=Math.round((a.pct||0)*100)+'%';time.textContent=a.dur?F.clock(a.dur):'';again.hidden=a.state!=='error'||!a.file;
    };return n;
  }
  function update(){
    const list=chatId()?A.list(chatId()):[],keep=new Set(list);
    for(const [a,n] of nodes)if(!keep.has(a)){n.remove();nodes.delete(a);}
    for(const a of list){if(!nodes.has(a)){nodes.set(a,tile(a));row.append(nodes.get(a));}nodes.get(a).sync();}
    const bad=list.find(a=>a.state==='error'),blind=list.find(a=>a.kind==='video'&&a.frames===0),film=list.some(a=>a.kind==='video');
    note.textContent=bad?A.named(bad)+': '+bad.error:blind?W.heard(blind):film?'Bot xem khung hình trích từ video, không nghe được tiếng.':'';note.classList.toggle('err',!!bad);
    root.hidden=!list.length;
  }
  A.onChange(()=>{update();changed();});
  return {root,clip,update};
};
