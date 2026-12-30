'use strict';
/* Tiến trình của bot trong dòng chat: bước đang chạy, đồng hồ, các bước vừa xong; xong lượt thì gập lại một dòng.
   Chỉ có câu mô tả hoặc tên công cụ, giờ và xong hay lỗi. Cầu nối không gửi lệnh hay kết quả ra trang. */
window.WorkSteps = (() => {
  const {el}=window.Hud,SHOW=4,opened=new Set();
  const clock=ms=>{const s=Math.max(0,Math.round(ms/1000)),m=Math.floor(s/60);return s<60?s+' giây':m<60?m+' phút'+(s%60&&m<10?' '+s%60+' giây':''):Math.floor(m/60)+' giờ'+(m%60?' '+m%60+' phút':'');};
  const tick=(at,cls)=>{const n=el('time',cls);n.dataset.tick=at;return n;};
  function row(s){
    const took=s.run?(s.at?tick(s.at):null):s.at&&s.end&&s.end-s.at>=1000?el('time',null,clock(s.end-s.at)):null;
    return el('li',s.run?'run':s.bad?'bad':'ok',el('span',null,s.t),s.bad?el('em',null,'lỗi'):null,took);
  }
  /** Khối gập được, nhớ đang mở hay đóng khi dựng lại. Ruột chỉ dựng lúc mở. */
  function fold(id,title,inside){
    const d=el('details','did',el('summary',null,title)),fill=()=>{if(d.open&&d.childElementCount<2)d.append(...inside());};
    if(id&&opened.has(id)){d.open=true;fill();}
    d.addEventListener('toggle',()=>{if(id)d.open?opened.add(id):opened.delete(id);fill();});return d;
  }
  const idOf=e=>e.list?.[0]?.at??null;
  const total=(n,bad,ms)=>'⚒ đã làm '+n+' bước'+(ms>=1000?' · '+clock(ms):'')+(bad?' · '+bad+' bước lỗi':'');
  /** items: bước và câu nói xen giữa của một lượt đã xong. */
  function done(items,ms){
    const steps=items.filter(e=>e.k==='steps'),n=steps.reduce((t,e)=>t+e.n,0),bad=steps.reduce((t,e)=>t+e.bad,0);
    return fold(idOf(steps[0]),total(n,bad,ms),()=>items.map(e=>e.k==='steps'?el('ul','todo',...(e.list??[]).map(row)):el('div','rich aside',...window.RichText.render(e.text,e.refs))));
  }
  /** Nhóm bước đang làm: vài bước cuối luôn thấy, bước trước đó gập lại. */
  function live(e){
    const list=e.list??[],cut=Math.max(0,list.length-SHOW-1),old=list.slice(0,cut);
    return el('div','doing',old.length>0?fold('+'+idOf(e),old.length+' bước trước đó',()=>[el('ul','todo',...old.map(row))]):null,el('ul','todo',...list.slice(cut).map(row)));
  }
  const small=e=>e.k==='bot'&&!e.files&&!e.cut&&!e.refs?.length&&e.text.length<=280&&!/\?\s*$/.test(e.text);   // câu dài, có tệp hay là câu hỏi thì không gập
  /** Đoạn chat -> các mẩu để vẽ. working: lượt cuối còn đang chạy. */
  function group(entries,working){
    const out=[],solid=e=>!['steps','bot'].includes(e.k);let i=0;
    while(i<entries.length){
      if(solid(entries[i])){out.push({e:entries[i]});i++;continue;}
      let j=i;while(j<entries.length&&!solid(entries[j]))j++;
      const turn=entries.slice(i,j),running=working&&j===entries.length,last=running?-1:turn.findLastIndex(e=>e.k==='bot');
      let pack=[];const before=entries[i-1]?.at;
      const flush=next=>{
        if(!pack.length)return;const steps=pack.filter(e=>e.k==='steps');
        if(!steps.length)pack.forEach(e=>out.push({e}));
        else{while(pack[0].k==='bot')out.push({e:pack.shift()});const from=pack[0]===turn[0]&&before||steps[0].list?.[0]?.at,to=next?.at??steps.at(-1).list?.findLast(s=>s.end)?.end;out.push({did:pack,ms:from&&to?to-from:0});}
        pack=[];
      };
      turn.forEach((e,k)=>{
        if(running){if(e.k==='steps'&&k===turn.length-1)out.push({live:e});else if(e.k==='steps'){pack=[e];flush(turn[k+1]);}else out.push({e});}
        else if(e.k==='steps'||k!==last&&small(e))pack.push(e);else{flush(e);out.push({e});}
      });
      flush();i=j;
    }
    return out;
  }
  return {group,done,live,clock,tick,idOf};
})();
