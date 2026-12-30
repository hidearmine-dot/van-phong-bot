'use strict';
/* DỮ LIỆU MẪU, chỉ dùng khi mở từ file://. Cùng dạng với GET /api/state. Tên bot, việc, chat lấy từ sample-bots.js. */
window.SampleState = now => {
  const min=60000,B=window.BotMau;
  const plan={
    'truong-nhom':['ask',6],'diem-tin':['ask',21],'tho-code':['work',14],'tho-may':['work',4],
    'soi-loi':['err',33],'do-thi-truong':['rest',190],'san-tu-khoa':['work',9],'dang-bai':['wait',52],
    'ke-toan':['work',18],'cham-soc-khach':['rest',75],'thu-ky':['rest',240],'don-kho':['work',2]
  };
  const asks={
    'truong-nhom':{title:'Bảng giá bánh Tết',comment:'Có hai cách tính giá hộp quà.',question:'Hộp quà Tết tính giá theo cách nào?',options:['Một giá cho cả hộp','Cộng từng món','Để tôi xem lại'],recommended:0,chat:'Bảng giá bánh Tết'},
    'diem-tin':{title:'Giờ gửi bản tin',comment:'',question:'Gửi bản tin lúc 8 giờ sáng nhé?',options:['Gửi lúc 8 giờ','Đổi giờ khác','Chưa cần'],recommended:0,chat:'Chat chính'}
  };
  const id=(b,i)=>b.g+'#'+i;
  return {at:now,ok:true,error:null,congTy:{ten:'Tiệm bánh Nắng',bien:'TIỆM NẮNG',ngan:'TIỆM NẮNG'},truongNhom:'truong-nhom',handoffs:[],bots:B.map((b,k)=>{
    const [state,ago]=plan[b.g]??['rest',60],since=now-ago*min,q=asks[b.g];
    const chats=b.c.map((c,i)=>({id:id(b,i),title:c.t,home:c.t==='Chat chính',lastActivityAt:i?c.a:since,running:state==='work'&&i===0,lastOutcome:state==='err'&&i===0?'failed':'completed',lastSaid:null}));
    const chat=q?chats.find(c=>c.title===q.chat):chats[0];
    return {id:b.g,name:b.n,slug:b.g,cho:{ban:b.ban,hinh:b.hinh,mau:null},state,since,task:b.l,
      asks:q?[{item:k+1,title:q.title,comment:q.comment,question:q.question,options:q.options,recommended:q.recommended,chatId:chat.id,version:1}]:[],
      works:state==='work'?[{title:b.l,agent:null,startedAt:since,dispatchId:null,chatId:chat.id}]:[],
      items:state==='wait'?[{number:k+1,title:b.l,status:'waiting',updatedAt:since,chatId:chat.id,wait:null}]:state==='rest'&&ago<200?[{number:k+1,title:b.l,status:'done',updatedAt:since,chatId:chat.id,wait:null}]:[],
      chats};
  })};
};
