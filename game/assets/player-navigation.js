'use strict';
/* Đường đi của sếp: cả trong nhà lẫn ngoài sân, tự tìm đường và lách mép cửa. */
window.PlayerNavigation = (() => {
  const M=window.OfficeLayout,W=window.WorldPlan,B=W.building,Z=M.wing,R=M.bodyRadius,step=12,{x0,y0,x1,y1}=W.walk;
  const inWing=(x,y)=>x>Z.x&&x<=Z.r&&y>Z.y&&y<Z.b,inBuilding=(x,y)=>x>B.x&&x<B.r&&y>12&&y<896||inWing(x,y);
  function clear(x,y){
    if(x<x0||x>x1||y<y0||y>y1)return false;
    if(inBuilding(x,y))return !M.obstacles.some(b=>M.hit(x,y,b,R));
    if(M.hit(x,y,[B.x,B.y,B.r,B.b],R)&&Math.abs(x-M.entrance.x)>M.entrance.half-R)return false;
    if(M.hit(x,y,[Z.x,Z.y,Z.r,Z.b],R))return false;
    if(y>B.b-R&&y<B.b+20&&M.obstacles.some(b=>b[3]>880&&M.hit(x,y,b,R)))return false;
    return !W.solids.some(b=>M.hit(x,y,b,R));
  }
  const w=Math.floor((x1-x0)/step),h=Math.floor((y1-y0)/step),open=new Uint8Array(w*h),free=new Uint8Array(w*h);
  const at=(i,j)=>({x:x0+(i+.5)*step,y:y0+(j+.5)*step});
  const cost=new Float32Array(w*h),from=new Int32Array(w*h);
  // chỉ giữ ô nối được với cổng, để bấm vào đâu cũng tới được chỗ gần nhất
  function rebuild(b){for(let j=0;j<h;j++)for(let i=0;i<w;i++){const p=at(i,j);if(!b||p.x>b[0]-R-step&&p.x<b[2]+R+step&&p.y>b[1]-R-step&&p.y<b[3]+R+step)free[j*w+i]=clear(p.x,p.y)?1:0;}open.set(free);
    const s=Math.floor((W.start.y-y0)/step)*w+Math.floor((W.start.x-x0)/step),q=[s],seen=new Uint8Array(w*h);seen[s]=1;
    for(let k=0;k<q.length;k++)for(const n of [q[k]-1,q[k]+1,q[k]-w,q[k]+w])if(n>=0&&n<open.length&&open[n]&&!seen[n]){seen[n]=1;q.push(n);}
    for(let i=0;i<open.length;i++)open[i]=open[i]&seen[i];}
  rebuild();
  function nearest(x,y){
    const ci=Math.floor((x-x0)/step),cj=Math.floor((y-y0)/step);let best=-1,bd=1e9;
    for(let r=0;r<40&&(best<0||r*step*r*step<bd*2);r++)for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){
      if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==r||i<0||j<0||i>=w||j>=h||!open[j*w+i])continue;
      const p=at(i,j),d=(p.x-x)**2+(p.y-y)**2;if(d<bd){bd=d;best=j*w+i;}
    }
    return best;
  }
  function sight(a,b){
    const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/5);
    for(let k=1;k<n;k++)if(!clear(a.x+(b.x-a.x)*k/n,a.y+(b.y-a.y)*k/n))return false;
    return true;
  }
  function path(a,b){
    const s=nearest(a.x,a.y),g=nearest(b.x,b.y);if(s<0||g<0)return null;
    cost.fill(Infinity);cost[s]=0;from[s]=-1;
    const gi=g%w,gj=(g/w)|0,est=n=>{const dx=Math.abs(n%w-gi),dy=Math.abs(((n/w)|0)-gj);return Math.max(dx,dy)+.41*Math.min(dx,dy);};
    const heap=[[est(s),s]];
    const push=v=>{let i=heap.length;heap.push(v);while(i){const p=(i-1)>>1;if(heap[p][0]<=v[0])break;heap[i]=heap[p];i=p;}heap[i]=v;};
    const pop=()=>{const top=heap[0],v=heap.pop();if(heap.length){let i=0;for(;;){let c=i*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=v[0])break;heap[i]=heap[c];i=c;}heap[i]=v;}return top;};
    while(heap.length){
      const [f,n]=pop();if(n===g)break;if(f>cost[n]+est(n)+.01)continue;
      const i=n%w;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
        if(i+dx<0||i+dx>=w)continue;const m=n+dx+dy*w;if(m<0||m>=open.length||!open[m])continue;
        if(dx&&dy&&(!open[n+dx]||!open[n+dy*w]))continue;
        const c=cost[n]+(dx&&dy?1.41:1);if(c<cost[m]-.001){cost[m]=c;from[m]=n;push([c+est(m),m]);}
      }
    }
    if(cost[g]===Infinity)return null;
    const raw=[];for(let n=g;n!==-1;n=from[n])raw.push(at(n%w,(n/w)|0));raw.reverse();
    const end=clear(b.x,b.y)&&sight(raw.at(-1),b)?b:raw.at(-1);raw.push(end);
    const out=[];let cur=a,i=0;
    while(i<raw.length){let k=raw.length-1;while(k>i&&!sight(cur,raw[k]))k--;out.push(raw[k]);cur=raw[k];i=k+1;}
    return out;
  }
  return {rebuild,clear,path,sight,inBuilding,inWing,snap(x,y){const n=nearest(x,y);return n<0?null:at(n%w,(n/w)|0);}};
})();
