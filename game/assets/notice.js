'use strict';
/* Một thẻ báo duy nhất ở góc: ý họp đã về, hoặc thứ sáu. Họp sáng đang mời thì thẻ này nhường chỗ. */
window.Notice = (() => {
  const H=window.Hud,T=window.Coordination,{$,el,btn}=H,KEY='van-phong-da-bao',card=el('div');let gone=[],now=null;
  try{gone=JSON.parse(localStorage.getItem(KEY))??[];}catch{}
  const seen=id=>{gone=[...gone.filter(x=>x!==id),id].slice(-12);try{localStorage.setItem(KEY,JSON.stringify(gone));}catch{}};
  const title=el('b'),sub=el('span');card.id='notice';card.hidden=true;card.append(btn('go',()=>{const n=now;seen(n.id);refresh();n.go();},title,sub),btn('no',()=>{seen(now.id);refresh();},'Để sau'));$('hud').append(card);
  function refresh(){
    now=T.link.connected&&!H.sheetName&&$('invite').hidden?[window.Council.news(),window.Friday?.news()].find(n=>n&&!gone.includes(n.id))??null:null;
    card.hidden=!now;if(now){title.textContent=now.title;sub.textContent=now.sub;}
  }
  setInterval(refresh,3000);refresh();return {refresh};
})();
