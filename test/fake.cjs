// Cầu nối thật + Orca CLI giả, chạy trong thư mục tạm. Không chạm tới bot thật.
const L=require('./lib.cjs'),fs=require('fs'),os=require('os'),path=require('path');
const REAL=process.env.APPDATA;   // kho mockup và phiên giả, không đọc kho thật
exports.make=async(extra={})=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ctyv2-')),file=path.join(dir,'s.json'),log=path.join(dir,'log');
 const T=await import('../bridge/fake/tiem-mau.mjs'),names=extra.names??T.BOTS.map(b=>b.name),office=extra.office===undefined?T.OFFICE:extra.office,book=extra.book===undefined?T.BOOK:extra.book;   // names, office, book: đổi khi thử văn phòng khác; null = để máy tự tạo
 const {arrange}=await import('../bridge/lib/office.mjs');
 const now=Date.now(),chat=(id,title,ago,home)=>({id,title,home:!!home,lastActivityAt:now-ago,lastAsked:'x',lastSaid:'cũ',lastTurn:{state:'settled',at:now-ago,outcome:'success'}});
 const s={bots:names.map((n,i)=>({id:'b'+i,name:n,agent:'claude'})),agents:[],work:[],chatsOf:{},itemsOf:{},transcripts:{},wait:{status:'timed_out',stage:'queued'},...extra};
 names.forEach((n,i)=>{s.chatsOf[n]=[chat('c'+i,'Home',(i+1)*36e5,true),chat('d'+i,'Chat phụ '+i,(i+30)*36e5)];s.itemsOf[n]=[];s.transcripts['c'+i]={entries:[{kind:'message',role:'user',text:'chào '+i},{kind:'tool',name:'Bash',state:'completed'},{kind:'tool',name:'Read',state:'completed'},{kind:'message',role:'assistant',text:'Trả lời của **'+n+'**'}]};s.transcripts['d'+i]={entries:[{kind:'message',role:'assistant',text:'phụ '+i}]};});
 const save=()=>{fs.writeFileSync(file+'.t',JSON.stringify(s));for(let i=0;;i++)try{fs.renameSync(file+'.t',file);break;}catch(e){if(i>50)throw e;}};save();
 const ask=(n,num,chatId,ago,q,options)=>s.itemsOf[names[n]].push({number:num,title:'Việc '+num,status:'needs_you',updatedAt:now-ago,version:1,chat:{id:chatId},links:[],question:{asked:{at:now-ago},gist:'bối cảnh',decisions:[{question:q,replies:options.map((label,i)=>({label,recommended:!i}))}]}});
 // kho dữ liệu trỏ vào thư mục tạm (CTY_DU_LIEU), không chạm du-lieu/ của máy
 const b2=path.join(dir,'bridge');fs.cpSync(L.V+'/bridge',b2,{recursive:true,filter:f=>!/[\\/]\.data/.test(f)});fs.mkdirSync(b2+'/.data',{recursive:true});if(office)fs.writeFileSync(b2+'/.data/van-phong.json',JSON.stringify(office));if(book)fs.writeFileSync(b2+'/.data/du-an.json',JSON.stringify(book));if(extra.phonePort){fs.writeFileSync(b2+'/.data/phone.json',JSON.stringify({port:extra.phonePort}));}if(extra.held){fs.writeFileSync(b2+'/.data/hang-giu.json',JSON.stringify(extra.held));}if(extra.numbers){fs.writeFileSync(b2+'/.data/so-du-an.json',JSON.stringify(extra.numbers));}fs.symlinkSync(L.V+'/game',path.join(dir,'game'),'junction');
 const {spawn}=require('child_process'),c=spawn('node',['server.mjs'],{cwd:b2,env:{...process.env,CTY_DU_LIEU:b2+'/.data',APPDATA:process.env.APPDATA&&process.env.APPDATA!==REAL?process.env.APPDATA:dir,PORT:String(4900+Math.floor(Math.random()*90)),BRIDGE_ORCA_BIN:b2+'/fake/fake-orca.mjs',BRIDGE_FAKE_FILE:file,BRIDGE_FAKE_LOG:log,BRIDGE_REPO_BIN:b2+'/fake/fake-repo.mjs'}});let out='';c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);
 for(let i=0;i<80&&!/http:\/\/127/.test(out);i++)await L.sleep(100);
 const calls=()=>fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').map(l=>JSON.parse(l).args):[];
 // văn phòng đã mở từ trước với các bot này: bot thêm sau đó là người mới. Gọi trước khi mở trang
 const quen=()=>fs.writeFileSync(b2+'/.data/cho-ngoi.json',JSON.stringify(arrange(names.map(n=>({slug:n.toLowerCase().replaceAll(' ','-')})),office?.bot??{}).book));
 return {s,quen,save,ask,names,now,chat,calls,sends:()=>calls().filter(a=>a[1]==='send'),reads:()=>calls().filter(a=>a[1]==='read').length,url:out.match(/http:\/\/127\S+/)[0],kill:()=>c.kill(),out:()=>out,dir};
};
let bad=0;exports.ck=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK  ':'HỎNG',n,v?'':x);};exports.bad=()=>bad;
exports.until=async(f,ms=9000)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return true;await L.sleep(120);}return false;};

/** Đợi bot đi bộ theo giờ TRONG GAME, không theo giây thật, nên máy bận cũng không hỏng oan. ok: hàm nhận OfficeSimulator. Trả {xong, giay} tính từ lúc bot đổi trạng thái gần nhất. */
exports.gio=(p,ok,max)=>p.evaluate(`(()=>{const S=OfficeSimulator,ok=${ok},from=Math.max(...S.actors.map(a=>a.changed));for(let i=0;!ok(S)&&i<${max*20};i++)S.advance(50);return {xong:!!ok(S),giay:+(S.seconds()-from).toFixed(1)};})()`);
