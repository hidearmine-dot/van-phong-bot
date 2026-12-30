'use strict';
/* DỮ LIỆU MẪU cho Phòng sản phẩm khi mở từ file://. Mọi con số ở đây là số bịa để xem hình. */
window.SampleProjects = (() => {
  const H=36e5,D=24*H;let one=null,skip=false;const quay={'cua-hang':'bang-chuyen',bep:'nha-mau','ban-tin':'sap-bao','lop-hoc':'lop-hoc',chatbot:'robot',video:'goc-quay',lich:'chong-so',thiep:'hop-go'},owner={},given=new Set(),noNeed=new Set();
  const make=()=>{
    const now=Date.now(),bot=g=>{const b=window.BotMau.find(b=>b.g===g);return b?{id:g,slug:g,name:b.n}:null;},no={co:false,cao:0,huong:null},la=(n,o={})=>({n,vang:false,loi:false,chua:false,last:n?now-H*5:null,...o}),chat=g=>({kind:'bot',botId:g});
    const P=(id,ten,o)=>{const b=bot(owner[id]??o.bot);return {id,ten,quay:quay[id]??null,trongTam:false,so:no,la:la(0),hang:[],vuong:[],soVuong:0,dangLam:[],...o,bot:b,chuaCanBot:!b&&noNeed.has(id),coder:b,buoc:!b&&!noNeed.has(id)?{id:'lo:'+id,kind:'lo',text:'Chọn một bot lo dự án này'}:o.buoc??{kind:'giao',text:'Chưa có việc nào đang chạy. Giao một việc'}};},ship=(text,ago,g,live=true)=>({id:text,text,at:now-ago,live,target:chat(g)});
    const duAn=[
      P('cua-hang','Cửa hàng online',{trongTam:true,so:{co:true,chiSo:'Đơn mỗi tuần',donVi:'đơn',giaTri:44,tu:'21/12',den:'27/12',cao:.5,huong:null,motKy:'một tuần',cu:null,nguon:'số mẫu',ghiChu:'Đây là số bịa.',phu:[],chuoi:null},la:la(0,{chua:true})}),
      P('bep','Bếp thử món',{trongTam:true,bot:'do-thi-truong',so:{co:true,chiSo:'Món lên thực đơn tháng này',donVi:'ý',giaTri:0,tu:'1/12',den:'30/12',cao:.5,huong:null,motKy:'một kỳ',cu:null,nguon:'số mẫu',ghiChu:null,phu:[],chuoi:[{ten:'món mới',giaTri:9},{ten:'đang nếm thử',giaTri:4},{ten:'món lên thực đơn tháng này',giaTri:0}]},la:la(1),hang:[ship('Danh sách món xếp theo điểm',5*D,'do-thi-truong')],
        vuong:[{id:'pr',kind:'pr',text:'Thang điểm nếm thử',who:null,since:now-5*D,botId:'tho-code',target:chat('tho-code')}],soVuong:1,buoc:{id:'so0',kind:'so0',text:'Chốt một món để bán thử'}}),
      P('ban-tin','Bản tin',{bot:'truong-nhom',la:la(8),hang:[ship('Bộ lọc tin mới',6*H,'truong-nhom')],vuong:[{id:'a',kind:'ask',text:'Giao diện mới',who:'sếp',since:now-3*H,botId:'truong-nhom',target:chat('truong-nhom')}],soVuong:1,buoc:{kind:'stuck',text:'Gỡ chỗ vướng ở trên'}}),
      P('lop-hoc','Lớp học',{bot:'truong-nhom',la:la(12),hang:[ship('Bài học nhồi bột',9*H,'truong-nhom')],buoc:{kind:'doing',text:'Đang làm: bài học tạo hình bánh'}}),
      P('chatbot','Chatbot Nắng',{bot:'thu-ky',la:la(3),hang:[ship('Trả lời câu hỏi về giờ mở cửa',2*D,'thu-ky',false)]}),P('video','Video ngắn',{la:la(0,{chua:true})}),
      P('lich','Lịch in',{la:la(4),hang:[ship('Thêm ô ngày lễ',4*H,'thu-ky',false)]}),P('thiep','Thiệp cưới',{la:la(0,{vang:true,last:now-40*D})})];
    const say=(ten,t)=>`Việc số một hôm nay của dự án ${ten}.\n${t}\nĐây chưa phải lời duyệt đưa lên web, chi tiền hay xoá dữ liệu.`;
    return {ok:true,duAn,homNay:one,daHop:skip,loi:[],chuaRo:[['m1','Nút chia sẻ','truong-nhom'],['m2','Báo cáo đầu tuần','san-tu-khoa']].filter(([k])=>!given.has(k)).map(([key,title,g])=>({key,title,bot:bot(g).name,botId:g})),hop:{lines:[
      {id:'dem',duAn:'ban-tin',text:'Bản tin: Bộ lọc tin mới, đã lên web. Và 3 thứ khác.',target:chat('truong-nhom')},{id:'vuong',duAn:'bep',text:'Bếp thử món: bản sửa "Thang điểm nếm thử" nằm chờ 5 ngày, chưa ai nhận.',target:chat('tho-code')},{id:'dang',duAn:'cua-hang',text:'Cửa hàng online: chưa có ai lo, chọn một bot để bắt đầu.',target:{kind:'project',project:'cua-hang'}}],
      picks:[{id:'pr',duAn:'bep',botId:'tho-code',mode:'gui',ten:'Gỡ bản sửa của Bếp thử món',tin:say('Bếp thử món','Bản sửa "Thang điểm nếm thử" đã chờ 5 ngày. Hãy xem lại rồi báo sếp một câu.')},{id:'lo',duAn:'cua-hang',botId:null,nhanLo:true,mode:'gui',ten:'Giao một bot lo Cửa hàng online',tin:say('Cửa hàng online','Từ nay sếp giao bạn lo dự án này. Hãy nêu 3 việc đáng làm nhất rồi đợi sếp chọn.')},{id:'so0',duAn:'bep',botId:'do-thi-truong',mode:'gui',ten:'Bếp thử món: Chốt một món để bán thử',tin:say('Bếp thử món','Nhờ bạn kể tên 3 món ngon nhất rồi chờ sếp nếm.')}]}};
  };
  make.write=b=>{if(b.do==='viec')one={...b.viec,luc:Date.now(),xongLuc:null};if(b.do==='xong'&&one)one.xongLuc=Date.now();if(b.do==='bo')one=null;if(b.do==='boqua')skip=true;if(b.do==='lo'){owner[b.duAn]=b.bot;if(b.bot)noNeed.delete(b.duAn);else if(b.chuaCanBot)noNeed.add(b.duAn);}if(b.do==='gan')given.add(b.key);};
  return make;
})();
