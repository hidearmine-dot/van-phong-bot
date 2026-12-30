'use strict';
/* Ảnh và video đính kèm: nháp giữ theo từng chat, đổi sang loại bot xem được, tải lên có tiến độ.
   Trạng thái một tệp: prep (đang chuẩn bị) -> up (đang tải) -> done | error. */
window.Attachments = (() => {
  const link=window.OrcaLink,F=window.VideoFrames,MB=1048576,MAX={image:25*MB,video:500*MB,file:50*MB},PER=10,GOOD=/^image\/(png|jpeg|webp|gif)$/;
  const drafts=new Map(),listeners=new Set(),emit=()=>listeners.forEach(f=>f());let serial=0,line=Promise.resolve();
  const list=id=>drafts.get(id)??[],named=a=>a.name||(a.kind==='video'?'Video':a.kind==='file'?'Tệp':'Ảnh');
  const pack=a=>a.state==='done'?{sid:a.sid,name:a.name,kind:a.kind,w:a.w,h:a.h,dur:a.dur,frames:a.frames,ext:a.ext,size:a.size}:{lost:true,name:a.name,kind:a.kind,ext:a.ext};
  const unpack=x=>({...x,id:++serial,pct:1,state:x.lost?'error':'done',error:x.lost?'Chưa kịp tải lên':''});
  const put=(id,l)=>{l.length?drafts.set(id,l):drafts.delete(id);keep();emit();};
  function keep(){try{localStorage.setItem('van-phong-tep',JSON.stringify([...drafts].map(([id,l])=>[id,l.filter(a=>a.state==='done').map(pack)]).filter(([,l])=>l.length)));}catch{}}
  if(link.live)try{for(const [id,l] of JSON.parse(localStorage.getItem('van-phong-tep'))??[])drafts.set(id,l.map(unpack));}catch{}

  function kindOf(f){
    const ext=/\.(\w+)$/.exec(f.name)?.[1].toLowerCase();if(f.type==='image/svg+xml'||ext==='svg')return null;
    if(f.type.startsWith('image/')||/^(png|jpe?g|webp|gif|hei[cf]|avif|bmp)$/.test(ext))return 'image';
    return f.type.startsWith('video/')||/^(mp4|m4v|mov|webm)$/.test(ext)?'video':/^(pdf|txt|md|csv|xlsx|docx)$/.test(ext)?'file':null;
  }
  /** Thêm tệp vào nháp của một chat. Trả câu báo cho sếp nếu có tệp không nhận. */
  function add(chatId,files){
    const no=[],now=[...list(chatId)];
    for(const f of files){
      const kind=kindOf(f),name=/^image\.\w+$/.test(f.name)?'':f.name;
      if(!kind){no.push('"'+f.name+'" chưa gửi được. '+(/\.(xls|doc)$/i.test(f.name)?'Sếp lưu lại dạng .xlsx hoặc .docx giúp.':'Chỉ nhận ảnh, video, PDF, Word, Excel, txt, md, csv.'));continue;}
      if(!f.size){no.push('"'+f.name+'" trống.');continue;}
      if(kind!=='image'&&f.size>MAX[kind]){no.push('"'+f.name+'" nặng '+Math.round(f.size/MB)+' MB, tối đa '+MAX[kind]/MB+' MB.'+(kind==='video'?' Sếp cắt ngắn giúp.':''));continue;}
      if(now.length>=PER){no.push('Mỗi tin tối đa '+PER+' tệp.');break;}
      const a={id:++serial,chatId,name,kind,file:f,...(kind==='file'?{ext:/\.(\w+)$/.exec(f.name)[1].toLowerCase(),size:f.size}:{})};now.push(a);begin(a);
    }
    put(chatId,now);return no.join(' ');
  }
  const set=(a,o)=>{Object.assign(a,o);if(!a.gone)emit();};
  function begin(a){Object.assign(a,{state:'prep',pct:0,error:'',stop:new AbortController()});a.job=work(a).then(()=>{keep();},e=>set(a,{state:'error',error:e.say??'Chưa tải lên được'}));}
  const stopHere=a=>{if(a.gone)throw new Error('đã bỏ');},say=text=>Object.assign(new Error(text),{say:text});
  const turn=f=>{const p=line.then(f);line=p.catch(()=>{});return p;};              // giải mã từng tệp một cho nhẹ máy

  async function turned(f){                 // ảnh JPEG chụp nghiêng: ghi thẳng hướng vào điểm ảnh, vì bot có thể không đọc dấu xoay
    if(f.type!=='image/jpeg')return false;const v=new DataView(await f.slice(0,65536).arrayBuffer());let at=2;
    while(at+12<v.byteLength&&v.getUint8(at)===0xff){
      if(v.getUint8(at+1)===0xe1&&v.getUint32(at+4)===0x45786966){
        const base=at+10,le=v.getUint16(base)===0x4949,ifd=base+v.getUint32(base+4,le);if(ifd+2>v.byteLength)return false;
        for(let i=0,n=v.getUint16(ifd,le);i<n&&ifd+14+i*12<=v.byteLength;i++)if(v.getUint16(ifd+2+i*12,le)===0x112)return v.getUint16(ifd+10+i*12,le)>1;
        return false;
      }
      at+=2+v.getUint16(at+2);
    }
    return false;
  }
  async function image(a){
    const f=a.file,heic=/hei[cf]/i.test(f.type+f.name.slice(-5));let pic;
    try{pic=await createImageBitmap(f);}catch{throw say(heic?'Máy này không đổi được ảnh HEIC sang JPEG. Trên iPhone, chọn ảnh từ Thư viện ảnh thay vì từ Tệp.':'Không mở được ảnh này');}
    try{
      const {width:w,height:h}=pic,c=F.shrink(pic,w,h,480);set(a,{w,h,thumb:c});let blob=f;
      if(!GOOD.test(f.type)||await turned(f))blob=await F.jpeg(F.shrink(pic,w,h,4096),.92);
      if(blob.size>MAX.image)throw say('Ảnh nặng quá 25 MB');
      return {blob,extra:[{role:'thumb',blob:await F.jpeg(c,.8),w,h}]};
    }finally{pic.close();}
  }
  async function letters(f){                 // CSV của Excel hay lưu kiểu cũ: đổi sang UTF-8 để bot đọc đúng dấu
    const b=new Uint8Array(await f.arrayBuffer());try{new TextDecoder('utf-8',{fatal:true}).decode(b);return f;}catch{}
    return new Blob([new TextDecoder(b[0]===0xff&&b[1]===0xfe?'utf-16le':b[0]===0xfe&&b[1]===0xff?'utf-16be':'windows-1258').decode(b)]);
  }
  async function work(a){
    const up=(blob,q,step)=>link.upload(blob,q,step,a.stop.signal).then(r=>{if(!r.ok)throw say(r.error);return r.id;});
    let main,extra;
    const send=blob=>{stopHere(a);set(a,{state:'up'});return up(blob,{chatId:a.chatId,name:a.name},p=>{const n=Math.floor(p*20)/20;if(n!==a.pct)set(a,{pct:Math.min(.95,n)});});};
    try{
      if(a.kind==='file'){main=await send(/^(txt|md|csv)$/.test(a.ext)?await letters(a.file):a.file);extra=[];}
      else if(a.kind==='image'){const r=await turn(()=>image(a));main=await send(r.blob);extra=r.extra;}
      else{                                  // vừa tải video gốc vừa trích khung hình
        const cut=turn(()=>F.grab(a.file)).then(r=>{if(r)set(a,{thumb:r.thumb,w:r.w,h:r.h,dur:r.dur,frames:r.frames.length});else set(a,{frames:0});return r;});
        [main,extra]=await Promise.all([send(a.file),cut]);
        extra=extra?[...extra.frames.map(x=>({role:'frame',...x})),{role:'thumb',blob:await F.jpeg(extra.thumb,.8),w:extra.w,h:extra.h,dur:extra.dur}]:[];
      }
      for(const {blob,...q} of extra){stopHere(a);await up(blob,{of:main,...q});}
      stopHere(a);set(a,{sid:main,state:'done',pct:1});
    }catch(e){a.stop.abort();if(main)link.unattach(main);throw e;}
  }

  function discard(a){a.gone=true;if(a.sid)link.unattach(a.sid);else a.stop?.abort();}
  const remove=(chatId,a)=>{discard(a);put(chatId,list(chatId).filter(x=>x!==a));};
  const retry=a=>{if(a.file){begin(a);emit();}};
  const take=chatId=>{const l=list(chatId);put(chatId,[]);return l;};
  const restore=(chatId,atts)=>put(chatId,[...atts,...list(chatId)]);
  /** Đợi tải xong. Gửi lại thì tải lại tệp hỏng. */
  async function ready(atts){
    for(const a of atts)if(a.state==='error')retry(a);
    await Promise.all(atts.map(a=>a.job));const bad=atts.find(a=>a.state!=='done');
    return bad?{ok:false,error:named(bad)+': '+(bad.error||'chưa tải lên được')+(bad.file?'':'. Bấm Sửa rồi đính kèm lại.')}:{ok:true,ids:atts.map(a=>a.sid)};
  }
  const progress=atts=>atts.reduce((n,a)=>n+(a.pct||0),0)/(atts.length||1);
  return {list,add,remove,retry,take,restore,ready,discard,progress,pack,unpack,named,onChange(f){listeners.add(f);}};
})();
