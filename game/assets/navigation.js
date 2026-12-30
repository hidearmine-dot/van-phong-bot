'use strict';
window.OfficeNavigation = (() => {
  const M=window.OfficeLayout, width=(M.width-M.left)/M.cell, height=(M.height-M.top)/M.cell, total=width*height;
  const point=id=>({x:M.left+(id%width+.5)*M.cell,y:M.top+(Math.floor(id/width)+.5)*M.cell});
  const cellAt=(x,y)=>Math.floor((y-M.top)/M.cell)*width+Math.floor((x-M.left)/M.cell);
  const open=new Uint8Array(total);
  const touch=(b,id,more)=>{if(!b)return true;const p=point(id),m=(more+1)*M.cell+M.bodyRadius;return p.x>b[0]-m&&p.x<b[2]+m&&p.y>b[1]-m&&p.y<b[3]+m;};
  const link=(old,box)=>Array.from({length:total},(_,id)=>{
    if(old&&!touch(box,id,1))return old[id];if(!open[id])return [];
    const a=point(id);
    return [id-width,id+width,...(id%width?[id-1]:[]),...((id+1)%width?[id+1]:[])].filter(n=>{
      if(!open[n])return false;
      const b=point(n);
      return [1,2,3,4,5].every(k=>M.clear(a.x+(b.x-a.x)*k/6,a.y+(b.y-a.y)*k/6));
    });
  }),edges=[];
  /** Tính lại chỗ đi được, sau khi kê thêm bàn. Có box [trái,trên,phải,dưới] thì chỉ tính lại vùng đó. */
  function rebuild(box){for(let i=0;i<total;i++){if(!touch(box,i,0))continue;const p=point(i);open[i]=Number(M.clear(p.x,p.y));}edges.splice(0,edges.length,...link(box&&[...edges],box));}
  rebuild();
  const snap=(x,y)=>{
    const start=cellAt(x,y);
    if(open[start])return start;
    let best=-1,dist=Infinity;
    for(let i=0;i<total;i++)if(open[i]){
      const p=point(i),d=(p.x-x)**2+(p.y-y)**2;
      if(d<dist){best=i;dist=d;}
    }
    return best;
  };

  /** Ô đi được gần nhất chưa ai giữ, trong cùng phòng; -1 nếu quá xa. */
  const near=(x,y,taken)=>{
    let best=-1,dist=70*70;
    for(let i=0;i<total;i++)if(open[i]&&!taken.has(i)){const p=point(i),d=(p.x-x)**2+(p.y-y)**2;if(d<dist){best=i;dist=d;}}
    return best;
  };

  class Heap {
    constructor(){this.items=[];}
    push(v){
      const a=this.items;let i=a.length;a.push(v);
      while(i){const p=(i-1)>>1;if(a[p].priority<=v.priority)break;a[i]=a[p];i=p;}a[i]=v;
    }
    pop(){
      const a=this.items,head=a[0],tail=a.pop();
      if(a.length){let i=0;while(i*2+1<a.length){
        const l=i*2+1,r=l+1,p=r<a.length&&a[r].priority<a[l].priority?r:l;
        if(a[p].priority>=tail.priority)break;a[i]=a[p];i=p;
      }a[i]=tail;}
      return head;
    }
    get size(){return this.items.length;}
  }

  function locate(actor,time){
    const route=actor.route;
    return route?route.nodes[Math.min(Math.max(0,time-route.tick),route.nodes.length-1)]:actor.cell;
  }

  function staticPath(start,goal){
    if(!open[start]||!open[goal])return null;
    const from=new Int32Array(total).fill(-1),queue=[start];from[start]=start;
    for(let head=0;head<queue.length;head++){
      const at=queue[head];if(at===goal)break;
      for(const n of edges[at])if(from[n]<0){from[n]=at;queue.push(n);}
    }
    if(from[goal]<0)return null;
    const path=[goal];
    while(path.at(-1)!==start)path.push(from[path.at(-1)]);
    return path.reverse();
  }

  function plan(actor,goal,actors,tick){
    const start=actor.cell,horizon=148;
    if(!open[goal]||!open[start])return null;
    const others=actors.filter(p=>p!==actor);
    const reserved=Array.from({length:horizon+1},(_,i)=>new Set(others.map(p=>locate(p,tick+i))));
    if(reserved[horizon].has(goal))return null;
    const finalConflict=reserved.findLastIndex(set=>set.has(goal));
    const anchor=point(goal),heuristic=id=>{const p=point(id);return (Math.abs(p.x-anchor.x)+Math.abs(p.y-anchor.y))/M.cell;};
    const best=new Float32Array(total*(horizon+1)).fill(Infinity);
    const prev=new Int32Array(best.length).fill(-1),heap=new Heap();
    const weight=(a,b)=>{
      if(a===b)return 1.18;
      const p=point(a),q=point(b);
      if(p.y!==q.y||p.y<=M.hallY||p.y>=M.low)return 1;
      const lane=q.x>p.x?492:420;
      return 1+Math.abs(q.y-lane)/360;
    };
    best[start]=0;heap.push({at:start,t:0,key:start,price:0,priority:heuristic(start)});
    while(heap.size){
      const {at,t,key,price}=heap.pop();
      if(price>best[key]+.0001)continue;
      if(at===goal&&t>finalConflict){
        const path=[];
        for(let cur=key;cur>=0;cur=prev[cur])path.push(cur%total);
        return path.reverse();
      }
      if(t>=horizon)continue;
      for(const next of [...edges[at],at]){
        // Reserve both ends of the current movement tick, including at doorways.
        if(reserved[t+1].has(next)||reserved[t].has(next)||reserved[t+1].has(at))continue;
        const until=t+1,index=until*total+next,cost=price+weight(at,next);
        if(cost>=best[index]-.0001)continue;
        best[index]=cost;prev[index]=key;
        heap.push({at:next,t:until,key:index,price:cost,priority:cost+heuristic(next)*1.02});
      }
    }
    return null;
  }

  return {rebuild,point,cellAt,snap,near,locate,staticPath,plan,open,edges};
})();
