'use strict';
/* Chữ của bot (Markdown) -> DOM. Tin có thể chứa mã lạ lấy từ web nên:
   chỉ tạo phần tử bằng createElement + chữ, không bao giờ đọc HTML; liên kết chỉ http/https; ảnh không tải, chỉ báo có tệp. */
window.RichText = (() => {
  const DEEP=8,el=(tag,cls,...kids)=>{const n=document.createElement(tag);if(cls)n.className=cls;n.append(...kids);return n;};
  let files=new Map(),used=new Set();                // tệp cầu nối nhận ra trong tin này: đoạn chữ -> tệp
  const fileButton=(ref,label,card=false)=>{if(!card)used.add(ref.id);const b=el('button','inlink',label);b.type='button';b.title=ref.name;b.onclick=()=>window.DocView.open(ref);return b;};
  const chip=t=>el('span','file',t);
  function safeUrl(s){try{const u=new URL(s);return (u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password?u:null;}catch{return null;}}
  function link(url,kids,text){
    const u=safeUrl(url);if(!u)return null;const a=el('a',null,...kids);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.title=u.href;
    const shown=text.trim().match(/^(?:https?:\/\/)?([\w-]+(?:\.[\w-]+)+)/i)?.[1].toLowerCase();   // chữ giả làm địa chỉ khác thì lộ địa chỉ thật
    return shown&&shown.replace(/^www\./,'')!==u.hostname.replace(/^www\./,'')&&/^(?:https?:|www\.)|^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(text.trim())?[a,' ('+u.hostname+')']:[a];
  }
  const word=c=>!!c&&/[\p{L}\p{N}_]/u.test(c);
  function inline(s,deep=0){
    const out=[],none={};let buf='',i=0;
    const flush=()=>{if(buf){out.push(buf);buf='';}},put=(...n)=>{flush();out.push(...n);};
    while(i<s.length){
      const c=s[i];
      if(c==='\\'&&/[\\`*_{}[\]()#+\-.!|~<>]/.test(s[i+1]??'')){buf+=s[i+1];i+=2;continue;}
      if(c==='`'){
        let n=1;while(s[i+n]==='`')n++;const mark='`'.repeat(n),end=none[mark]?-1:s.indexOf(mark,i+n);
        if(end<0){none[mark]=true;buf+=mark;i+=n;continue;}
        const code=s.slice(i+n,end).trim(),ref=files.get(code);put(ref?.id?fileButton(ref,ref.name,true):el('code',null,code||mark));i=end+n;continue;
      }
      if(c==='['||c==='!'&&s[i+1]==='['){
        const from=c==='!'?i+1:i,part=s.slice(from,from+2600);let open=0,close=-1;
        for(let k=0;k<part.length&&k<600;k++){if(part[k]==='\\'){k++;continue;}if(part[k]==='[')open++;else if(part[k]===']'&&--open===0){close=k;break;}}
        const m=close>0&&part[close+1]==='('?/^\(\s*(<[^>\n]*>|(?:[^\s()]|\([^\s()]*\))*)(?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\s*\)/.exec(part.slice(close+1)):null;
        if(m){
          const label=part.slice(1,close),url=m[1].replace(/^<|>$/g,'');i=from+close+1+m[0].length;
          const ref=files.get(url);if(ref&&!ref.missing&&(c==='['||ref.kind!=='image')){put(fileButton(ref,label||ref.name));continue;}
          if(ref&&c==='!')continue;                  // ảnh hiện ở cuối tin
          if(c==='!'){put(chip('Có ảnh'+(label?' "'+label.slice(0,60)+'"':'')+', mở trong Orca'));continue;}
          const kids=deep<DEEP?inline(label,deep+1):[label],a=link(url,kids,label);
          if(a)put(...a);else if(/^item:\d+$/.test(url))put(...kids);else put(...(kids.length?kids:[label]),/^(?:[a-z]:[\\/]|\/|\.|file:)/i.test(url)||!/:/.test(url)?chip('tệp trên máy, mở trong Orca'):chip('liên kết bị chặn'));
          continue;
        }
      }
      if(files.size&&s[i+1]===':'&&/[\\/]/.test(s[i+2]??'')&&!word(s[i-1])){      // đường dẫn dài: chỉ hiện tên tệp
        const ref=[...files.values()].filter(r=>r.id&&s.startsWith(r.src,i)).sort((a,b)=>b.src.length-a.src.length)[0];if(ref){put(fileButton(ref,ref.name,true));i+=ref.src.length;continue;}
      }
      if(c==='h'&&/^https?:\/\//.test(s.slice(i,i+8))&&!word(s[i-1])){
        let u=/^[^\s<>"'`|]+/.exec(s.slice(i,i+2600))[0];
        for(;;){const last=u.at(-1);if(/[.,;:!?*_~\]]/.test(last)||last===')'&&!u.includes('('))u=u.slice(0,-1);else break;}
        const a=link(u,[u.length>70?u.slice(0,67)+'…':u],u);if(a){put(...a);i+=u.length;continue;}
      }
      if(c==='<'){const br=/^<br\s*\/?>/i.exec(s.slice(i,i+8));if(br){put(el('br'));i+=br[0].length;continue;}}
      if((c==='*'||c==='_'||c==='~')&&deep<DEEP){
        const two=s[i+1]===c,mark=two?c+c:c,at=i+mark.length;
        if((two||c!=='~')&&s[at]&&!/\s/.test(s[at])&&!(c==='_'&&word(s[i-1]))&&!none[mark]){
          let end=at;do{end=s.indexOf(mark,end+1);}while(end>0&&(/\s/.test(s[end-1])||s[end-1]==='\\'||(!two&&(s[end+1]===c||s[end-1]===c))||(c==='_'&&word(s[end+mark.length]))));
          if(end<0)none[mark]=true;
          else{if(two&&s[end+2]===c)end++;put(el(two?(c==='~'?'del':'strong'):'em',null,...inline(s.slice(at,end),deep+1)));i=end+mark.length;continue;}
        }
        buf+=mark;i=at;continue;
      }
      buf+=c;i++;
    }
    flush();return out;
  }
  const cells=l=>{const out=[];let v='',code=false;l=l.trim().replace(/^\|/,'');for(let i=0;i<l.length;i++){if(l[i]==='\\'&&l[i+1]==='|'){v+='|';i++;}else if(l[i]==='`'){code=!code;v+='`';}else if(l[i]==='|'&&!code){out.push(v.trim());v='';}else v+=l[i];}if(v.trim())out.push(v.trim());return out;};
  const ruler=l=>{if(!l||!l.includes('-')||!l.includes('|')||!/^[\s|:-]+$/.test(l))return null;const c=cells(l);return c.length&&c.every(x=>/^:?-+:?$/.test(x))?c:null;};
  const ITEM=/^(\s*)([-*+•]|\d{1,4}[.)])\s+(.*)$/,FENCE=/^\s*(`{3,}|~{3,})/,HR=/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/,HEAD=/^\s{0,3}(#{1,6})\s+(.*)$/;
  const wide=l=>l.length-l.trimStart().length;
  function blocks(lines,deep=0){
    const out=[];let i=0;
    if(deep>DEEP)return [el('p',null,lines.join('\n'))];
    while(i<lines.length){
      const l=lines[i];let m;
      if(!l.trim()){i++;continue;}
      if((m=FENCE.exec(l))){
        const mark=m[1],body=[];i++;while(i<lines.length&&!(lines[i].trim().startsWith(mark)&&!lines[i].trim().slice(mark.length).trim()))body.push(lines[i++]);i++;
        out.push(el('pre',null,el('code',null,body.join('\n'))));continue;
      }
      if((m=HEAD.exec(l))){out.push(el(m[1].length<3?'h3':'h4',null,...inline(m[2].replace(/\s+#+\s*$/,''))));i++;continue;}
      if(/^::orca-visual\{.*\}\s*$/.test(l)){const ref=files.get(l.trim());out.push(ref?ref.missing?window.DocView.card(ref):window.LivePage.box(ref):chip('Trang bot làm, mở trong Orca'));if(ref)used.add(ref.id);i++;continue;}
      if(HR.test(l)){out.push(el('hr'));i++;continue;}
      const cols=l.includes('|')&&ruler(lines[i+1]);
      if(cols){
        const side=cols.map(c=>/^:-+:$/.test(c)?'mid':/-:$/.test(c)?'end':''),row=(line,tag)=>{const c=cells(line);return el('tr',null,...cols.map((_,k)=>el(tag,side[k],...inline(c[k]??''))));};
        const head=el('thead',null,row(l,'th')),body=el('tbody');i+=2;while(i<lines.length&&lines[i].trim()&&lines[i].includes('|'))body.append(row(lines[i++],'td'));
        const t=el('div','table',el('table',null,head,body));t.tabIndex=-1;out.push(t);continue;
      }
      if(/^\s*>/.test(l)){const body=[];while(i<lines.length&&/^\s*>/.test(lines[i]))body.push(lines[i++].replace(/^\s*> ?/,''));out.push(el('blockquote',null,...blocks(body,deep+1)));continue;}
      if((m=ITEM.exec(l))){
        const base=m[1].length,num=/\d/.test(m[2]),list=el(num?'ol':'ul');if(num)list.start=parseInt(m[2],10);
        while(i<lines.length&&(m=ITEM.exec(lines[i]))&&m[1].length<=base+1&&/\d/.test(m[2])===num){
          const body=[m[3]],pad=lines[i].length-m[3].length;i++;
          while(i<lines.length){
            const n=lines[i];
            if(!n.trim()){const k=lines[i+1];if(k?.trim()&&wide(k)>base+1){body.push('');i++;continue;}break;}
            if(wide(n)>base+1||!(ITEM.test(n)||FENCE.test(n)||HEAD.test(n)||HR.test(n)||/^\s*>/.test(n)||ruler(lines[i+1]))){body.push(n.slice(Math.min(wide(n),pad)));i++;}else break;
          }
          const box=/^\[([ xX])\]\s+/.exec(body[0]);if(box)body[0]=(box[1]===' '?'☐ ':'☑ ')+body[0].slice(box[0].length);
          const kids=blocks(body,deep+1);list.append(el('li',null,...(kids[0]?.tagName==='P'?[...kids[0].childNodes,...kids.slice(1)]:kids)));
          let k=i;while(k<lines.length&&!lines[k].trim())k++;if(k>i&&ITEM.test(lines[k]??'')&&wide(lines[k])<=base+1)i=k;
        }
        out.push(list);continue;
      }
      const para=[];
      do para.push(lines[i++]);while(i<lines.length&&lines[i].trim()&&!(FENCE.test(lines[i])||HEAD.test(lines[i])||HR.test(lines[i])||ITEM.test(lines[i])||/^\s*>/.test(lines[i])||(lines[i].includes('|')&&ruler(lines[i+1]))));
      out.push(el('p',null,...para.flatMap((p,k)=>k?[el('br'),...inline(p.trim())]:inline(p.trim()))));
    }
    return out;
  }
  function render(text,refs){
    files=new Map((refs??[]).map(r=>[r.src,{...r,from:'file'}]));used=new Set();
    const out=blocks(String(text??'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n')),rest=[...new Map([...files.values()].filter(r=>r.id&&!used.has(r.id)).map(r=>[r.id,r])).values()],pics=rest.filter(r=>r.kind==='image');
    if(pics.length)out.push(window.MediaView.tiles(pics));out.push(...rest.filter(r=>r.kind!=='image').map(r=>window.DocView.card(r)));files=new Map();return out;
  }
  return {render,inline,safeUrl};
})();
