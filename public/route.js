// All coordinates use the same portrait page. The image and download share this drawing.
function bracketPoster(champion, draw, results, dedication) {
  const width = 1200;
  const height = 2575;
  const accent = '#326f9a', muted = '#526a79', ink = '#263f58';
  const parts = [];
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function text(x,y,value,size=20,color=ink,weight=500,anchor='start') {
    parts.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+escape(value)+'</text>');
  }
  function rect(x,y,w,h,r,fill,stroke='none',sw=1) {
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
  }
  function path(d,stroke,w=2,dash='') {
    parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${dash || 'none'}"/>`);
  }
  function lines(value, units) {
    const out = []; let line='', used=0;
    for (const char of value) {
      const cost = char.charCodeAt(0)<128 ? 0.62 : 1;
      if (used + cost > units && line) {out.push(line); line=''; used=0;}
      line+=char; used+=cost;
    }
    if (line) out.push(line);
    return out;
  }
  function image(id,x,y,w,h) {
    parts.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" xlink:href="${posterThumbs[id]}"/>`);
  }
  rect(0,0,width,height,0,'url(#ice)');
  text(600,70,'周 由 世 界',24,accent,650,'middle');
  text(600,139,'心动世界杯',60,ink,800,'middle');
  text(600,185,'32 个名场面  ·  我的晋级图',22,'#345d77',500,'middle');
  const tileWidth=180, tileHeight=50;
  function tile(node) {
    const {id,x,y}=node, hot=id===champion;
    rect(x,y-25,tileWidth,tileHeight,10,hot?'#bde7fa':'#f5fbff',hot?accent:'#adccd9',hot?3:1);
    if (posterThumbs[id]) image(id,x+7,y-16,32,32);
    else {
      rect(x+7,y-16,32,32,6,hot?'#eaf8ff':'#dfF2ff');
      text(x+23,y+5,id,14,hot?accent:'#345d77',700,'middle');
    }
    const label=lines(clips[id].title,8.6);
    label.forEach((s,i)=>text(x+45,y+6+(i-(label.length-1)/2)*18,s,15.4,hot?ink:'#263f58',hot?700:500));
  }
  for(let side=0;side<2;side++) {
    const innerX=level=>side?width-20-tileWidth-level*90:20+level*90;
    let previous=[];
    for(let level=0;level<4;level++) {
      const count=16/(2**level);
      const base=[0,0,16,24][level];
      const nodes=Array.from({length:count},(_,i)=>{
        const index=side*count+i;
        return {x:innerX(level),y:246+((2**level)*(i+0.5)-0.5)*108,
          id:level?results[base+index].winner:draw[index]};
      });
      for(let i=0;level && i<count;i++) {
        const parent=nodes[i];
        for(const child of previous.slice(2*i,2*i+2)) {
          // Adjacent columns interleave vertically; route around the outside of each card.
          const elbow=side?child.x-9:child.x+tileWidth+9;
          const from=side?child.x:child.x+tileWidth;
          const end=side?parent.x+tileWidth:parent.x;
          path(`M ${from} ${child.y} H ${elbow} V ${parent.y} H ${end}`,
            child.id===champion?accent:'#88aeba',child.id===champion?3:1.5);
        }
      }
      nodes.forEach(tile);
      previous=nodes;
    }
  }
  const mid=1056;
  // The champion can reach the centre through either side of the double-elimination stage.
  const slot=results.slice(24,28).findIndex(r=>r.winner===champion);
  const fromLeft=slot<2;
  const entryY=246+(slot%2*8+3.5)*108;
  const edge=fromLeft?470:730;
  const direction=entryY<mid?1:-1;
  path(`M ${edge} ${entryY} H 600 V ${mid-direction*129}`,accent,3);
  rect(533,entryY-15,134,30,15,'#bde7fa');
  text(600,entryY+6,'经四强双败',17,accent,650,'middle');
  rect(486,mid-129,228,258,20,'#cceafa',accent,2);
  if(posterThumbs[champion]) image(champion,500,mid-115,200,93);
  else text(600,mid-38,'♥',85,accent,700,'middle');
  text(600,mid+10,'我的心动冠军',18,accent,700,'middle');
  const name=lines(clips[champion].title,8);
  name.forEach((s,i)=>text(600,mid+64+(i-(name.length-1)/2)*29,s,24,ink,750,'middle'));
  parts.push('<g transform="translate(0 735)">');
  text(600,1210,'32 强 → 16 强 → 8 强 → 四强',21,'#345d77',550,'middle');
  path('M 38 1246 H 1162','#adccd9');
  text(42,1305,'四强双败',34,ink,750);
  text(1158,1303,'实线 · 胜者晋级     虚线 · 负者转入败者组',18,'#526a79',500,'end');
  const stages=[
    ['胜者组第一场',32,1350],['胜者组第二场',32,1535],
    ['败者组首轮',273,1535],['胜者组决赛',273,1350],
    ['败者组决赛',511,1535],['总决赛',749,1350],['决赛加赛',978,1535]
  ];
  const boxW=190, boxH=120;
  function wire(from,to,lost=false,offset=0) {
    const [,x,y]=stages[from], [,tx,ty]=stages[to];
    const start=x+boxW, end=tx, a=y+(lost?88:46), b=ty+60+offset;
    const bend=start+Math.min(28,(end-start)/2)+(lost?5:0);
    path(`M ${start} ${a} H ${bend} V ${b} H ${end}`,lost?'#778c9c':'#5086a5',2,lost?'5 6':'');
  }
  wire(0,3,false,-15);wire(1,3,false,15);wire(0,2,true,-15);wire(1,2,true,15);
  wire(2,4,false,15);wire(3,4,true,-15);wire(3,5,false,-15);wire(4,5,false,15);
  if(results.length===35)wire(5,6);
  for(let i=28;i<results.length;i++){
    const record=results[i], [label,x,y]=stages[i-28];
    const last=i===results.length-1;
    rect(x,y,boxW,boxH,12,'#f5fbff',last?accent:'#adccd9',last?3:1);
    text(x+12,y+26,label,17,ink,650);
    [record.winner,record.loser].forEach((id,j)=>{
      const rowY=y+54+j*40;
      text(x+12,rowY,j?'负':'胜',15,j?muted:accent,700);
      const titleLines=lines(clips[id].title,10);
      titleLines.forEach((s,k)=>text(x+39,rowY+k*15,s,13.5,j?'#526a79':ink,550));
    });
  }
  path('M 38 1705 H 1162','#adccd9');
  text(600,1773,dedication,24,'#345d77',550,'middle');
  parts.push('</g>');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><radialGradient id="ice" cx="50%" cy="38%" r="85%"><stop stop-color="#effaff"/><stop offset=".55" stop-color="#dff2ff"/><stop offset="1" stop-color="#d8effb"/></radialGradient></defs><g font-family="PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif">${parts.join('')}</g></svg>`;
}
function showRoutePoster(champion, draw, results) {
  const svg=bracketPoster(champion,draw,results,document.getElementById('dedication').textContent);
  const image=document.getElementById('routeImage'), save=document.getElementById('saveRoute');
  const source='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  const filename='心动世界杯-'+clips[champion].title.replace(/[\\/:*?"<>|]/g,'·')+'-晋级图';
  image.alt='本局32强晋级对阵图，冠军为'+clips[champion].title+'。四强赛果：'+results.slice(28).map(r=>r.stage+'，'+clips[r.winner].title+'胜'+clips[r.loser].title).join('；');
  if(save.href.startsWith('blob:'))URL.revokeObjectURL(save.href);
  save.href=source;
  save.download=filename+'.svg';
  image.onload=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1800; canvas.height=3863;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    canvas.toBlob(blob=>{
      if(!blob || image.src!==source)return;
      if(save.href.startsWith('blob:'))URL.revokeObjectURL(save.href);
      save.href=URL.createObjectURL(blob);
      save.download=filename+'.png';
    },'image/png');
  };
  image.src=source;
}
