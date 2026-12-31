'use strict';
/* Khung treo chung, cuộn giấy tìm kiếm, bảng tạm dừng, bản đồ lớn. */
(() => {
  const H=window.Hud,T=window.Coordination,G=window.GameScene,L=window.Lighting,S=window.OfficeSimulator,M=window.OfficeLayout,{$,el,btn}=H,curtain=$('curtain'),D=window.Device;
  let current=null,cleanup=null;
  H.sheet=(name,node,done)=>{H.closeSheet();window.Dialogue.close();current=name;cleanup=done;node.append(btn('bye',()=>H.closeSheet(),'✕'));curtain.replaceChildren(node);curtain.hidden=false;document.body.classList.add('sheeted');};
  H.closeSheet=()=>{if(!current)return false;current=null;curtain.hidden=true;curtain.replaceChildren();document.body.classList.remove('sheeted');G.ui.match=null;const f=cleanup;cleanup=null;f?.();return true;};
  Object.defineProperty(H,'sheetName',{get:()=>current});
  curtain.addEventListener('pointerdown',e=>{if(e.target===curtain)H.closeSheet();});
  H.search=()=>{
    const input=el('input'),list=el('ul','choices');input.placeholder='Tìm bot, chat, việc…';input.setAttribute('aria-label','Tìm');let hits=[],on=0;
    const go=h=>{H.closeSheet();h.room?H.goto({x:h.room.door,y:h.room.north?h.room.doorY-34:h.room.y+h.room.wall+24}):H.openBot(h.b.slug,h.c?{chat:h.c.id}:{});};
    const find=()=>{
      const n=T.norm(input.value),words=n.split(/\s+/).filter(Boolean),ok=s=>{const v=T.norm(s);return words.every(w=>v.includes(w));};hits=[];on=0;
      if(!n)hits=H.order.slice(0,8).map(b=>({b,t:b.name,e:H.label(b)}));
      else{
        for(const b of T.bots)if(ok(b.name+' '+(b.fullName??'')))hits.push({b,t:b.name,e:H.label(b)});
        for(const r of M.rooms)if(ok(r.name))hits.push({room:r,t:r.name,e:'đi tới'});
        for(const b of T.bots)for(const c of b.chats)if(ok(c.title))hits.push({b,c,t:c.title,e:b.name});
        for(const b of T.bots)for(const c of b.kids)if(ok(c.title+' '+(c.task??'')))hits.push({b,c,t:c.title,e:(c.cat?'đã cất · ':'')+'việc con · '+b.name});
        for(const b of T.bots)for(const c of b.closed)if(ok(c.title))hits.push({b,c,t:c.title,e:'đã cất · '+b.name});
        for(const b of T.bots)if(b.task&&ok(b.task))hits.push({b,t:b.task,e:b.name});
      }
      G.ui.match=n?new Set(hits.filter(h=>h.b).map(h=>h.b.slug)):null;hits=hits.slice(0,8);
      list.replaceChildren(...hits.map((h,i)=>el('li',null,btn(i?'':'on',()=>go(h),el('span',null,h.t),el('em',null,h.e)))),...(hits.length?[]:[el('li','hint','Không thấy ai hay chat nào khớp.')]));
    };
    input.oninput=find;input.onkeydown=e=>{if(e.key==='Escape')return;e.stopPropagation();if(e.isComposing)return;if(e.key==='Enter'&&hits[on])go(hits[on]);if(/Arrow(Down|Up)/.test(e.key)&&hits.length){e.preventDefault();on=(on+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;list.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',i===on));}};
    H.sheet('search',el('div','sheet scroll',input,list));find();input.focus();
  };
  H.pause=()=>{
    const list=el('ul','choices'),names={auto:'theo giờ máy',day:'ban ngày',night:'ban đêm'},row=(t,run)=>el('li',null,btn('',run,el('span',null,t)));
    const draw=()=>list.replaceChildren(row('Quay lại công ty',H.closeSheet),row('Nhận hàng',()=>window.Receiving.open()),row('Họp quyết: hỏi 3 bot một chuyện',()=>window.Council.open()),row('Tổng kết tuần và hộp thư',()=>window.Friday.open()),row('Sổ gu của sếp',()=>window.Receiving.book()),row('Nhu cầu nhân viên: bật, tắt',()=>window.Needs.settings()),row('Tủ sách nghề',()=>window.SkillShelf.open()),row('Tủ đồ Giám đốc',()=>window.Suits.open()),...(D.phone?[row('Bản đồ',()=>H.bigMap()),...(D.remote&&!D.standalone?[row('Cài như ứng dụng',()=>H.whisper('Bấm nút Chia sẻ của Safari, chọn "Thêm vào MH chính". Mở biểu tượng sư tử rồi ghép thêm một lần.',12000))]:[])]:[row('Giao việc (G)',()=>window.TaskPaper.open()),row('Bảng việc (B)',()=>window.TaskBoard.open()),...(T.live&&!D.remote?[row('Dùng trên điện thoại',()=>window.PhoneSetup.open())]:[])]),row('Ánh sáng: '+names[L.mode],()=>{const m=['auto','day','night'];L.mode=m[(m.indexOf(L.mode)+1)%3];H.tick();draw();}),
      ...(T.live?[]:[row('Giao việc thử giữa hai bot',()=>{const ok=window.SampleOrca.handoff();H.closeSheet();H.whisper(ok?'Hai bot đang vào phòng họp bàn giao.':'Chưa có hai bot nào rảnh để bàn giao.');window.OrcaLink.poll();})]));
    draw();const K=(k,t)=>[el('span','key',k),el('span',null,t)];
    H.sheet('pause',el('div','sheet scroll pause',(()=>{const i=el('img','lion');i.src=window.Suits.face();i.alt='';return i;})(),el('h2',null,D.phone?'Thêm':'Tạm dừng'),list,el('div','keys',...K('W A S D','Đi lại'),...K('Shift','Chạy'),...K('E','Nói chuyện'),...K('1 … 9','Gặp ngay từng bot'),...K('Alt + 1 … 9','Đổi bot khi đang gõ'),...K('G','Giao việc'),...K('B','Bảng việc'),...K('M','Bản đồ'),...K('H','Họp sáng'),...K('V','Phòng sản phẩm'),...K('R','Nhận hàng'),...K('/','Tìm'),...K('Alt','Hiện tên mọi người'),...K('Chuột','Bấm sàn để đi, kéo để ngắm')),
      el('p','truth',T.live?'Trạng thái lấy trực tiếp từ Orca.':'Trạng thái đang diễn mẫu. Không có gì được gửi cho bot thật.')));
  };
  let big=null;
  H.bigMap=()=>{
    const cv=el('canvas'),w=Math.min(innerWidth*(D.phone?.9:.86),(innerHeight*(D.phone?.7:.82))*(M.width-M.left)/(M.height-M.top))|0,h=w*(M.height-M.top)/(M.width-M.left)|0;cv.style.width=w+'px';cv.style.height=h+'px';
    H.sheet('map',el('div','sheet chart',cv),()=>{big=null;});big={cv,w,h};cv.onclick=e=>{const c=cv;H.mapClick(c,e);H.closeSheet();};H.drawBig();
  };
  H.drawBig=()=>{if(big)H.map(big.cv,big.w,big.h,true);};
})();
