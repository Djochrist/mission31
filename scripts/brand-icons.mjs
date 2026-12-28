// Generates PNG variants of the Mission 31 brand at build time. No external dependencies.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const bg=[23,78,73], white=[255,255,255], gold=[247,185,85];
const book=[[256,352],[208,324],[132,324],[132,192],[194,192],[256,220],[318,192],[380,192],[380,324],[304,324],[256,352]];
const strokes=book.slice(1).map((p,i)=>[book[i],p]).concat([[[256,220],[256,352]]]);
const cross=[[[256,112],[256,180]],[[224,142],[288,142]]];
function near(x,y,segments){
 return segments.some(([[a,b],[c,d]])=>{const dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));return (x-a-t*dx)**2+(y-b-t*dy)**2<=121});
}
function pixel(x,y,rounded){
 if(rounded){const dx=Math.max(112-x,0,x-400),dy=Math.max(112-y,0,y-400);if(dx*dx+dy*dy>112**2)return [0,0,0,0]}
 if(x>110&&x<402&&y>90&&y<374){if(near(x,y,cross))return [...gold,255];if(near(x,y,strokes))return [...white,255]}
 return [...bg,255];
}
function crc(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function chunk(name,data){const type=Buffer.from(name),n=Buffer.alloc(4),sum=Buffer.alloc(4);n.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([type,data])));return Buffer.concat([n,type,data,sum])}
function png(w,h,side,rounded,splash=false){
 const raw=Buffer.alloc((w*4+1)*h), ox=(w-side)/2,oy=(h-side)/2;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*(w*4+1)+1+x*4;
   if(splash&&(x<ox||x>=ox+side||y<oy||y>=oy+side)){raw[i]=10;raw[i+1]=46;raw[i+2]=46;raw[i+3]=255;continue}
   let r=0,g=0,b=0,a=0;
   for(const [u,v] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){const p=pixel((x+u-ox)*512/side,(y+v-oy)*512/side,rounded);if(!p[3]&&splash){p[0]=10;p[1]=46;p[2]=46;p[3]=255}r+=p[0]*p[3];g+=p[1]*p[3];b+=p[2]*p[3];a+=p[3]}
   raw[i]=a?Math.round(r/a):0;raw[i+1]=a?Math.round(g/a):0;raw[i+2]=a?Math.round(b/a):0;raw[i+3]=Math.round(a/4);
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export function generateBrandIcons(dir){
 for(const [name,w,rounded] of [['icon-192.png',192,true],['icon-512.png',512,true],['icon-maskable-512.png',512,false],['apple-touch-icon.png',180,false]])writeFileSync(join(dir,name),png(w,w,w,rounded));
 for(const [w,h] of [[750,1334],[1170,2532],[1179,2556],[1290,2796]])writeFileSync(join(dir,'splash-'+w+'x'+h+'.png'),png(w,h,Math.round(w*.25),true,true));
}
