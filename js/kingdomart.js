// Cached isometric architecture for the seven Hall appearances.
// Uses the game's existing perspective, outline and daylight painter.
import { kingdomOf, hallBody, hallDeck } from './kingdoms.js';
const GEMS = ['#66e1c3','#8db0ff','#d5a3ff','#ffad82','#e9f6ff'];
const DARK = '#392f28';
const line = 'rgba(32,20,12,.55)';
function rectFace(p, side, a,b,u,h0,h1,c) { (side === 'L' ? p.qL : p.qR)(a,b,u,h0,h1,c,line); }
function ellipse(p,u,v,h,rx,ry,c,stroke=DARK) {
  const [x,y]=p.P(u,v,h), g=p.g;
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fillStyle=c;g.fill();
  if(stroke){g.lineWidth=1.4;g.strokeStyle=stroke;g.stroke();}
}
function emblem(p,u,v,h,k,r=9) {
  const [x,y]=p.P(u,v,h),g=p.g;
  g.save();g.translate(x,y);g.beginPath();g.arc(0,0,r+1.5,0,7);g.fillStyle=DARK;g.fill();
  g.beginPath();g.arc(0,0,r,0,7);g.fillStyle=k.trim;g.fill();
  g.fillStyle=k.door;g.strokeStyle=k.door;g.lineWidth=2;
  if(k.form==='garden'||k.form==='classic'){
    g.beginPath();g.moveTo(0,-r*.72);g.quadraticCurveTo(r*.8,r*.15,0,r*.72);g.quadraticCurveTo(-r*.8,r*.2,0,-r*.72);g.fill();
  }else if(k.form==='swamp'){
    g.beginPath();g.ellipse(-1,0,r*.55,r*.32,0,0,7);g.fill();g.beginPath();g.moveTo(r*.25,0);g.lineTo(r*.72,-r*.48);g.lineTo(r*.72,r*.48);g.closePath();g.fill();
  }else if(k.form==='beach'){
    g.beginPath();g.arc(0,0,r*.58,0,7);g.stroke();g.fillRect(-1,-r*.7,2,r*1.4);g.fillRect(-r*.7,-1,r*1.4,2);
  }else if(k.form==='hall'){
    g.beginPath();g.arc(0,0,r*.62,0,7);g.stroke();g.beginPath();g.moveTo(0,-r*.45);g.lineTo(0,0);g.lineTo(r*.34,r*.16);g.stroke();
  }else if(k.form==='castle'){
    g.beginPath();g.moveTo(0,-r*.7);g.lineTo(r*.55,0);g.lineTo(0,r*.7);g.lineTo(-r*.55,0);g.closePath();g.fill();
  }else{
    for(let j=0;j<5;j++){const a=j*6.283/5;g.beginPath();g.arc(Math.cos(a)*r*.38,Math.sin(a)*r*.38,r*.23,0,7);g.fill();}
  }
  g.restore();
}
function battlements(p,u,v,s,h,k){
  p.box(u,v,s,s,h,h+4,k.trim);
  for(let i=0;i<4;i++){const a=u+i*s/4,b=v+i*s/4, w=s/7;
    p.box(a,v,w,w,h+4,h+9,k.wall);p.box(a,v+s-w,w,w,h+4,h+9,k.wall);
    p.box(u,b,w,w,h+4,h+9,k.wall);p.box(u+s-w,b,w,w,h+4,h+9,k.wall);
  }
}
function roof(p,u,v,w,d,h,k){
  if(k.form==='garden'){
    // A real rounded green hill, not a green-painted pitched roof.
    const a=(u+w/2),b=(v+d/2),r=Math.min(w,d)*.56;
    for(let i=0;i<5;i++)p.cyl(a,b,r*(1-i*.145),h+i*2.7,h+(i+1)*2.7,i%2?'#659e42':k.roof,i===4?'#a1cb60':'#80b756');
    const [x,y]=p.P(a,b,h+12),g=p.g;
    for(let i=0;i<7;i++){const q=i*2.399,dx=Math.cos(q)*w*18,dy=Math.sin(q)*d*8;g.fillStyle=i%3===0?'#f5cd5f':i%3===1?'#f599af':'#fff1cc';g.beginPath();g.arc(x+dx,y+dy,1.9,0,7);g.fill();}
  }else if(k.form==='castle'){
    battlements(p,u,v,Math.min(w,d),h,k);
  }else if(k.form==='hall'){
    p.box(u-.08,v-.08,w+.16,d+.16,h,h+4,k.trim);p.gableU(u,v,w,d,h+4,12,k.roof,k.wall,.06);
  }else if(k.form==='swamp'){
    p.gableV(u,v,w,d,h,19,k.roof,k.wall,.23);
    for(let i=0;i<4;i++){const a=u+(i+.5)*w/4;p.poly([p.P(a,v-.1,h),p.P(a+w*.05,v-.12,h-3),p.P(a+w*.1,v-.1,h)],'#92a054',null);}
  }else{
    p.gableU(u,v,w,d,h,k.form==='trail'?23:k.form==='beach'?19:15,k.roof,k.wall,.17);
    if(k.form==='beach'){for(let i=0;i<6;i++){const a=u+i*w/6;p.poly([p.P(a,v+d+.13,h-2),p.P(a+w*.065,v+d+.13,h-5),p.P(a+w*.11,v+d+.13,h-2)],'#917549',null);} }
  }
}
function tower(p,u,v,w,base,h,k,lv,front=false) {
  if(k.form==='castle'||k.form==='beach'){
    p.cyl(u+w/2,v+w/2,w*.46,base,h,k.wall,k.trim);
    if(k.form==='beach') {p.cyl(u+w/2,v+w/2,w*.465,h-7,h-3,'#3b91b1');p.cyl(u+w/2,v+w/2,w*.45,h,h+9,k.trim);p.cyl(u+w/2,v+w/2,w*.31,h+9,h+15,'#66bbd0','#e7f2ea');p.pyramid(u+.1,v+.1,w-.2,w-.2,h+15,7,'#3b91b1');}
    else {p.cyl(u+w/2,v+w/2,w*.5,h,h+5,k.trim);p.pyramid(u-.06,v-.06,w+.12,w+.12,h+5,15,k.roof);}
  }else{
    p.box(u,v,w,w,base,h,k.wall);
    p.qL(u+.12,u+w-.12,v+w,h-15,h-7,k.door,line);p.qR(v+.12,v+w-.12,u+w,h-15,h-7,k.door,line);
    if(k.form==='hall') {p.box(u-.025,v-.025,w+.05,w+.05,h-1,h+3,k.trim);emblem(p,u+w*.5,v+w,h-7,k,8);p.pyramid(u+.08,v+.08,w-.16,w-.16,h+3,23,k.trim);}
    else p.pyramid(u-.06,v-.06,w+.12,w+.12,h,k.form==='trail'?20:14,k.roof);
  }
  if(lv>=11){
    const c=GEMS[lv-11]||GEMS[4],top=h+19;
    p.cyl(u+w/2,v+w/2,.13,top-4,top+3,k.trim);
    p.pyramid(u+w/2-.18,v+w/2-.18,.36,.36,top,8+(lv-11)*1.5,c);
  } else if(front&&lv>=8) p.ball(u+w*.5,v+w*.5,h+13,3.2,k.trim);
}
function gardenFlowers(p,u,v,h,r=4) {
  p.box(u-.18,v-.17,.36,.34,h,h+4,'#77523a');
  const cols=['#f4ce65','#e987ad','#fff2dc'];
  for(let i=0;i<3;i++)p.ball(u-.11+i*.11,v,h+7,r*.55,cols[i]);
}
// Entire Hall: dimensions stay inside its original 4×4 tiles.
export function drawKingdomHall(p,lv,id) {
  lv=Math.max(1,Math.min(15,lv|0));
  const k=kingdomOf(id), h=hallBody(lv), deck=hallDeck(lv), base=4+Math.floor((lv-1)/3)*2;
  const form=k.form, small=lv<=3, u=small?.89:.72, v=small?.84:.7, w=4-2*u,d=4-2*v;
  const by=v+d, bx=u+w, stone=k.stone, glass=form==='castle'?'#a8efd9':form==='beach'?'#95e9ff':'#ffe39b';
  p.box(.16,.16,3.68,3.68,0,base,stone,{top:k.trim});
  p.flat(.25,.25,3.5,3.5,base,form==='swamp'?'#537d64':form==='garden'?'#6eaa51':form==='beach'?'#e6c890':form==='trail'?'#c9aa64':stone,line);
  // Tile-safe base accents, boardwalk/water, entrance stairs.
  if(form==='swamp'||form==='beach'){
    p.flat(.32,.32,3.36,3.36,base,form==='swamp'?'#3e6754':'#96c9c8');
    p.box(.66,.66,2.68,2.68,base,base+5,'#a67748');
    for(let i=0;i<5;i++)p.flat(.72+i*.52,.7,.04,2.6,base+5,'#744b2e',null);
  }
  const floor=base+(form==='swamp'?13:form==='beach'?8:0);
  if(form==='swamp'||form==='beach'){
    // Open stilts under the house: visible braces and a real raised boardwalk.
    for(const [a,b] of [[.73,.73],[.73,3.23],[3.23,.73],[3.23,3.23],[1.52,3.18],[2.5,3.18]])p.box(a-.065,b-.065,.13,.13,base,floor,'#6d4a2d');
    p.box(.63,.63,2.74,2.74,floor-3,floor,'#b58654');
    for(let a=.75;a<3.3;a+=.31)p.flat(a,.66,.025,2.68,floor,'#795237',null);
  }
  if(lv>=3) tower(p,.35,.35,.83,floor,h+4+(lv>=10?9:0)+(form==='hall'?8:0),k,lv);
  if(lv>=4) {
    // Side wings expand the silhouette; one grows out to either side of the central hall.
    const a=lv>=5?1.06:.84, hh=Math.min(h-9,28+lv*2.8);
    p.box(.26,1.31,a,1.56,floor,hh,k.wall);roof(p,.26,1.31,a,1.56,hh,k);
    p.box(1.31,.26,1.56,a,floor,hh,k.wall);roof(p,1.31,.26,1.56,a,hh,k);
  }
  // Central home. More floors and architectural trim arrive as it rises.
  p.box(u,v,w,d,floor,h,k.wall);
  if(form==='trail') {for(let z=floor+4;z<h;z+=5){p.qL(u,bx,by,z,z+.8,'#6d4529',null);p.qR(v,by,bx,z,z+.8,'#6d4529',null);}}
  for(let z=floor+12;z<h-7;z+=14) {
    if(form==='hall'||form==='swamp'||form==='trail') {p.qL(u,bx,by,z,z+1.1,stone,null);p.qR(v,by,bx,z,z+1.1,stone,null);}
    else if(lv>=4){p.qL(u,bx,by,z,z+1.8,k.trim,null);p.qR(v,by,bx,z,z+1.8,k.trim,null);}
  }
  for(const side of ['L','R']){
    const a=side==='L'?u:v, b=side==='L'?by:bx, span=side==='L'?w:d;
    const rows=lv<4?1:lv<9?2:3;
    for(let f=0;f<rows;f++){
      const z=h-11-f*15;
      if(z<floor+6)continue;
      for(const off of [span*.12,span*.67])p.win(side,a+off,b,span*.18,z-6,z+2,glass);
      if(f===0&&lv>=8)p.win(side,a+span*.41,b,span*.18,z-6,z+2,glass);
    }
  }
  // Hall entry: distinct round garden door, brick portico, castle drawbridge, or cabin.
  const da=1.64, db=2.36, dh=14+Math.floor(lv/4)*2;
  if(form==='garden'){
    ellipse(p,2,by+.015,floor+13,22+lv*.25,17+lv*.24,stone);
    ellipse(p,2,by+.025,floor+13,18+lv*.25,14+lv*.24,k.door);
    ellipse(p,2.18,by+.06,floor+9,2,2,k.trim,null);
  }else{
    rectFace(p,'L',da-.07,db+.07,by,floor,floor+dh+3,k.trim);
    rectFace(p,'L',da,db,by+.01,floor,floor+dh,k.door);
    p.qL(1.98,2.02,by+.02,floor,floor+dh,DARK,null);
    if(form==='hall'||lv>=5)for(const a of (form==='hall'?[1.12,1.5,2.4,2.78]:[1.51,2.37]))p.box(a,by-.04,.10,.18,floor,floor+dh+6,k.trim);
    if(form==='hall'){p.poly([p.P(1.03,by+.1,floor+dh+6),p.P(2.91,by+.1,floor+dh+6),p.P(1.97,by+.1,floor+dh+16)],k.trim);p.qL(1.04,2.91,by+.11,floor+dh+4,floor+dh+6,k.trim,line);}
  }
  for(let i=0;i<(lv>=10?3:lv>=5?2:1);i++)p.box(1.43-i*.08,by+.02+i*.10,1.14+i*.16,.15,base-2*i,Math.max(base+4,floor-2*i),stone,{top:k.trim});
  roof(p,u,v,w,d,h,k);
  // The roof gun sits on a real central balcony instead of floating above the roof.
  p.cyl(2,2,.33,h+7,deck-2,stone,k.trim);p.cyl(2,2,.41,deck-2,deck+1,k.trim);
  if(lv>=8){p.cyl(2,2,.49,deck-4,deck-1,k.roof,k.trim);p.cyl(2,2,.36,deck-1,deck+1,stone);}
  if(lv>=2)for(const [a,b] of [[3.48,3.05],[3.05,3.48]]){p.box(a,b,.15,.15,base,base+10,k.trim);p.ball(a+.08,b+.08,base+13,3.7,glass);}
  if(form==='garden'||form==='trail') {gardenFlowers(p,.65,3.37,base);gardenFlowers(p,3.37,.65,base);}
  if(form==='trail'){for(let i=0;i<4;i++)p.ball(1.47+i*.16,by+.03,floor+dh+3,2.8,['#f7ce58','#df7ab4','#53b7dd','#70ae70'][i]);p.box(3.38,1.06,.08,.08,base,base+22,'#79552e');p.box(3.18,.98,.45,.1,base+16,base+23,'#eee0b7');}
  if(form==='beach') {ellipse(p,.65,3.36,base+8,8,6,k.trim);ellipse(p,.65,3.36,base+8,4.3,3.3,k.roof);
    const [x,y]=p.P(.5,3.32,base),g=p.g;g.strokeStyle='#98764c';g.lineWidth=5;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+6,y-18,x+5,y-32);g.stroke();for(let i=0;i<6;i++){const a=i*6.283/6;g.fillStyle=i%2?'#589956':'#418150';g.beginPath();g.moveTo(x+5,y-32);g.quadraticCurveTo(x+5+Math.cos(a)*18,y-32+Math.sin(a)*9-6,x+5+Math.cos(a)*26,y-32+Math.sin(a)*12+4);g.quadraticCurveTo(x+5+Math.cos(a)*12,y-32+Math.sin(a)*5,x+5,y-32);g.fill();}}
  if(form==='swamp') {ellipse(p,.66,3.4,base+1,8,4,'#76aa54');ellipse(p,3.42,.66,base+1,7,3.8,'#6ca95c');}
  if(lv>=6) tower(p,.31,2.84,.82,floor,h-2+(lv>=12?6:0),k,lv,true);
  if(lv>=7) tower(p,2.84,.31,.82,floor,h-2+(lv>=12?6:0),k,lv,true);
  if(lv>=9) {p.qL(.32,3.68,3.72,base,base+3,k.trim,null);p.qR(.32,3.68,3.72,base,base+3,k.trim,null);}
  if(lv>=10){p.box(.26,.26,3.48,.14,base,base+8,k.wall);p.box(.26,.26,.14,3.48,base,base+8,k.wall);}
  if(lv>=13){tower(p,3.19,3.19,.48,base,h-36,k,lv,true);}
  if(lv>=15){p.ball(.77,.77,h+41,5.5,GEMS[4]);p.pyramid(.54,.54,.46,.46,h+36,11,GEMS[4]);}
  // Front crest changes with the home; roof height and decoration genuinely evolve.
  emblem(p,bx+.05,2,h-10,k,lv>=13?11:lv>=8?9:7);
}

// Other buildings retain their recognizable machinery and purpose. Upgrade
// architecture is a small permanent foundation: low footings, taller piers,
// themed railings, then visible Void crystal posts. No collision changes.
export function kingdomFoundation(p,t,lv,s,id,kind) {
  if(s<2||kind==='deco'||kind==='boss'||t==='hall'||t==='site')return;
  const k=kingdomOf(id), h=lv>=11?5:lv>=7?3:lv>=4?2:0;
  if(h) {p.box(.04,.04,s-.08,s-.08,-1,0,k.stone);p.flat(.11,.11,s-.22,s-.22,0,k.trim,null);}
  if(id!=='classic') {
    p.flat(.04,.04,s-.08,.075,0,k.roof,null);
    p.flat(.04,s-.12,s-.08,.075,0,k.roof,null);
    p.flat(s-.12,.04,.075,s-.08,0,k.roof,null);
  }
}
export function kingdomDetails(p,t,lv,s,id,kind) {
  if(s<2||kind==='deco'||kind==='boss'||t==='hall'||t==='site')return;
  const k=kingdomOf(id);
  // Level-dependent frontage: legs, raised rails, then a gem and crown.
  if(lv<3&&id==='classic')return;
  const tall=4+Math.floor(lv/2), n=Math.min(5,1+Math.floor((lv-1)/3));
  for(let i=0;i<n;i++){
    const a=.34+(s-.68)*(n===1?.5:i/(n-1));
    p.box(a-.035,s-.08,.07,.07,0,tall,k.roof);
    if(lv>=7)p.ball(a,s-.045,tall+1.4,1.8,k.trim);
  }
  if(lv>=5)p.qL(.29,s-.29,s-.045,tall-1.6,tall,k.trim,null);
  if(lv>=11){p.pyramid(s-.41,s-.41,.26,.27,4,9+(lv-11)*1.8,GEMS[lv-11]);}
  if(id!=='classic'&&s>=2&&kind!=='def')emblem(p,s-.15,.35,5,k,5);
}
