'use strict';
/* Tài liệu trong chat: thẻ có tên, bấm là mở. Mockup của bot chạy trong khung cách ly (sandbox, nguồn riêng),
   không gọi được cầu nối. Chữ và bảng tự dựng bằng DOM. Word, Excel thì tải về. */
window.DocView = (() => {
  const {el,btn,whisper}=window.Hud,link=window.OrcaLink,phone=window.Device.phone;
  const MARK={page:'TRANG',pdf:'PDF',text:'CHỮ',table:'BẢNG',video:'PHIM',image:'ẢNH'},own=m=>m.from==='file',id=m=>m.sid??m.id;
  const ext=m=>(m.ext??/\.(\w+)$/.exec(m.name??'')?.[1]??'').toLowerCase(),kind=m=>m.kind!=='file'?m.kind:ext(m)==='pdf'?'pdf':ext(m)==='csv'?'table':/^(txt|md)$/.test(ext(m))?'text':'file';
  const size=n=>!n?'':n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';
  const badge=m=>el('i','kind '+kind(m),MARK[kind(m)]==='CHỮ'||!MARK[kind(m)]?ext(m).toUpperCase():MARK[kind(m)]);
  const url=(m,dl)=>own(m)?link.fileUrl(id(m),dl):link.mediaUrl(id(m),false,dl);
  function save(m){const a=el('a');a.href=url(m,true);a.download=m.name||'';document.body.append(a);a.click();a.remove();whisper('Đang tải '+(m.name||'tệp')+' về máy này.');}
  function card(m){
    if(m.missing)return el('p','doc gone','Trang "'+m.name+'" không còn trên máy tính.');
    const k=kind(m),live=!m.state||m.state==='done',c=btn('doc '+k,()=>{if(live)open(m);},badge(m),el('span',null,m.name||'Tệp'),el('small',null,[size(m.size),k==='file'||k==='pdf'&&phone?'tải về':'mở xem'].filter(Boolean).join(' · ')));c.title=m.name||'';return c;
  }
  function cells(text){                       // CSV: dấu phẩy, chấm phẩy hoặc tab; ô có ngoặc kép
    const first=text.split('\n',1)[0],cut=[',',';','\t'].map(c=>[c,first.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0],rows=[[]];let v='',q=false;
    for(let i=0;i<text.length&&rows.length<=501;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){v+='"';i++;}else q=false;}else v+=c;}else if(c==='"'&&!v)q=true;else if(c===cut){rows.at(-1).push(v);v='';}else if(c==='\n'){rows.at(-1).push(v.replace(/\r$/,''));v='';rows.push([]);}else v+=c;}
    if(v||rows.at(-1).length)rows.at(-1).push(v);return rows.filter(r=>r.length>1||r[0]);
  }
  function sheet(m,r){
    if(kind(m)==='table'){
      const rows=cells(r.text),row=(c,tag)=>el('tr',null,...c.slice(0,60).map(x=>el(tag,null,x)));if(!rows.length)return el('p','hint','Bảng trống.');
      return el('div','rich',el('div','table',el('table',null,el('thead',null,row(rows[0],'th')),el('tbody',null,...rows.slice(1,501).map(c=>row(c,'td'))))),rows.length>501||r.cut?el('p','hint','Chỉ hiện 500 dòng đầu. Tải về để xem đủ.'):'');
    }
    const n=ext(m)==='md'?el('div','rich',...window.RichText.render(r.text)):el('pre','plain',r.text);if(r.cut)n.append(el('p','hint','Tệp dài, chỉ hiện phần đầu. Tải về để xem đủ.'));return n;
  }
  async function open(m){
    const k=kind(m);if(k==='image'||k==='video'){window.MediaView.open([m],0);return;}
    if(k==='file'||k==='pdf'&&phone){save(m);return;}
    if(k==='pdf'){window.open(url(m),'_blank','noopener');return;}
    const down=btn('take',()=>save(m),'Tải về'),stage=el('div','stage paper-stage');
    if(k==='page'){
      const f=el('iframe');f.setAttribute('sandbox','allow-scripts');f.referrerPolicy='no-referrer';f.title=m.name;f.src=link.pageUrl(id(m));stage.append(f);
      window.MediaView.frame(stage,[el('b',null,m.name),el('span',null,'Trang do bot làm, chạy trong khung cách ly'),down]);return;
    }
    const page=el('div','page',el('p','hint','Đang mở…'));stage.append(page);window.MediaView.frame(stage,[el('b',null,m.name),down]);
    const r=await link.text(id(m));if(!page.isConnected)return;page.replaceChildren(r.ok?sheet(m,r):el('p','fault',r.error));
  }
  return {card,open,badge,size,kind};
})();
