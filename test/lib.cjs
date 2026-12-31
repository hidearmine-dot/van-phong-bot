// Cần puppeteer-core (npm install) và Chrome trên máy. Đổi bằng biến PUPPETEER, CHROME.
const os=require('os'),path=require('path');
const pp=require(process.env.PUPPETEER||'puppeteer-core'),CH=require('./chrome.cjs');
exports.V=path.resolve(__dirname,'..').replaceAll('\\','/');exports.GAME=exports.V+'/game';exports.pp=pp;exports.CH=CH;exports.OUT=os.tmpdir()+'/';
require('fs').mkdirSync(exports.V+'/shots',{recursive:true});   // ảnh chụp khi kiểm, git bỏ qua
exports.sleep=ms=>new Promise(r=>setTimeout(r,ms));
exports.start=async(url,w,h,o={})=>{
  const b=await pp.launch({executablePath:CH.path,headless:true,ignoreDefaultArgs:o.bars?['--hide-scrollbars']:[],args:['--window-size='+w+','+h,...CH.args,'--disable-background-timer-throttling',...(o.args??[])],defaultViewport:{width:w,height:h}});
  const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push('PAGE '+e.stack));p.on('console',m=>{if(m.type()==='error')errors.push('CON '+m.text());});
  if(o.seen)await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('van-phong-vao-cua','1')}catch{}});
  await p.goto(url||'file:///'+exports.GAME+'/index.html');await p.waitForFunction(()=>window.VanPhong&&document.getElementById('loading').hidden,{timeout:12000});return {b,p,errors};
};
