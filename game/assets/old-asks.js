'use strict';
/* Chồng "Việc cũ" trên bàn Giám đốc: câu chờ quá 3 ngày. Bấm một tờ là mở sổ đúng chat, đúng câu. */
window.OldAsks = (() => {
  const H=window.Hud,T=window.Coordination,{el,btn}=H;let view=null,key='';
  function open(){view=el('div','oldlist');key='';H.sheet('old',el('div','sheet scroll',el('h2',null,'Việc cũ'),el('p','hint','Câu chờ sếp quá 3 ngày. Bấm để xem và trả lời.'),view),()=>{view=null;});refresh();}
  function refresh(){
    if(!view)return;const list=T.link.connected?T.oldAsks():[],k=JSON.stringify(list.map(({b,a})=>[T.askKey(b,a),T.ago(a.since)]));if(k===key)return;key=k;
    view.replaceChildren(...list.map(({b,a},i)=>{const m=btn('memo',()=>{H.closeSheet();H.openBot(b.slug,{chat:a.chatId,ask:a});},H.pic(b),el('span',null,el('b',null,a.question||a.title),el('small',null,b.name+', chờ '+T.ago(a.since)+(a.title&&a.title!==a.question?' · '+a.title:''))));m.style.setProperty('--a',[-.5,.4,-.3][i%3]+'deg');return m;}),
      ...(list.length?[]:[el('p','hint',T.link.connected?'Không còn việc cũ nào.':'Mất kết nối với Orca.')]));
  }
  return {open,refresh};
})();
