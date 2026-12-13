// Portable bounded raster pass. No canvas, GPU, external assets or Node APIs.
// Opaque meshes use per-pixel perspective depth and interpolated vertex normals.
import type {StudioLook} from '../../sdk/studio-look.js';
type P={x:number;y:number;z:number};
type V=readonly number[];
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=(a:V)=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const key=unit([-.45,.85,.65]),fill=unit([.8,.25,-.6]);
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
const u32=(n:number)=>Uint8Array.of(n>>>24,n>>>16,n>>>8,n);
const concat=(parts:Uint8Array[])=>{const b=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){b.set(p,at);at+=p.length;}return b;};
function chunk(name:string,data:Uint8Array){const body=concat([Uint8Array.from(name,c=>c.charCodeAt(0)),data]);let crc=0xffffffff;for(const b of body)crc=crcTable[(crc^b)&255]^(crc>>>8);return concat([u32(data.length),body,u32((crc^0xffffffff)>>>0)]);}
function png(w:number,h:number,rgba:Uint8Array){
 const rows=new Uint8Array(h*(w*4+1));for(let y=0;y<h;y++)rows.set(rgba.subarray(y*w*4,(y+1)*w*4),y*(w*4+1)+1);
 let a=1,b=0;for(const v of rows){a=(a+v)%65521;b=(b+a)%65521;}
 const blocks=[Uint8Array.of(0x78,0x01)];for(let i=0;i<rows.length;i+=65535){const len=Math.min(65535,rows.length-i);blocks.push(Uint8Array.of(i+len===rows.length?1:0,len&255,len>>>8,(~len)&255,((~len)>>>8)&255),rows.subarray(i,i+len));}
 blocks.push(u32((b<<16)|a));
 const data=concat([Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',concat([u32(w),u32(h),Uint8Array.of(8,6,0,0,0)])),chunk('IDAT',concat(blocks)),chunk('IEND',new Uint8Array())]);
 let binary='';for(let i=0;i<data.length;i+=8192)binary+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(binary);
}
export function createSmoothRaster(width:number,height:number,view:V,look?:StudioLook){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>1100000)throw Error('SMOOTH_PIXEL_BUDGET');
 const depth=new Float32Array(width*height).fill(Infinity),pixels=new Uint8Array(width*height*4);
 let minX=width,minY=height,maxX=-1,maxY=-1,work=0,covered=0;
 const put=(x:number,y:number,z:number,r:number,g:number,b:number,a=255)=>{
  const i=y*width+x;if(z>=depth[i])return;depth[i]=z;const p=i*4;
  if(!pixels[p+3])covered++;pixels[p]=r;pixels[p+1]=g;pixels[p+2]=b;pixels[p+3]=a;
  minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
 };
 const edge=(a:P,b:P,x:number,y:number)=>(x-a.x)*(b.y-a.y)-(y-a.y)*(b.x-a.x);
 const account=(n:number)=>{work+=n;if(work>18000000)throw Error('SMOOTH_RASTER_BUDGET');};
 function triangle(a:P,b:P,c:P,na:V,nb:V,nc:V,base:V){
  const area=edge(a,b,c.x,c.y);if(Math.abs(area)<1e-8)return;
  const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x))),y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
  if(x1<x0||y1<y0)return;account((x1-x0+1)*(y1-y0+1));
  const half=unit([key[0]+view[0],key[1]+view[1],key[2]+view[2]]);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const aa=edge(b,c,x+.5,y+.5)/area,bb=edge(c,a,x+.5,y+.5)/area,cc=1-aa-bb;
   if(aa< -1e-8||bb< -1e-8||cc< -1e-8)continue;
   const wa=aa/a.z,wb=bb/b.z,wc=cc/c.z,z=1/(wa+wb+wc);
   if(z>=depth[y*width+x])continue;
   let nx=wa*na[0]+wb*nb[0]+wc*nc[0],ny=wa*na[1]+wb*nb[1]+wc*nc[1],nz=wa*na[2]+wb*nb[2]+wc*nc[2];
   const len=Math.hypot(nx,ny,nz)||1;nx/=len;ny/=len;nz/=len;
   if(nx*view[0]+ny*view[1]+nz*view[2]<0){nx=-nx;ny=-ny;nz=-nz;}
   const n=[nx,ny,nz],diff=.19+.63*Math.max(0,dot(n,key))+.22*Math.max(0,dot(n,fill)),gloss=(look?(.15+.65*(1-look.roughness)):.48)*Math.pow(Math.max(0,dot(n,half)),look?8+40*(1-look.roughness):28),rim=.12*Math.pow(1-Math.max(0,dot(n,view)),2);
   const color=(k:number)=>Math.round(255*Math.pow(clamp((Math.pow(base[k],2.2)*diff+gloss)*(look?(.3+look.light):1)+rim*[.45,.68,1][k]),1/2.2));
   put(x,y,z,color(0),color(1),color(2));
  }
 }
 function particle(p:P,r:number){
  const x0=Math.max(0,Math.floor(p.x-r)),x1=Math.min(width-1,Math.ceil(p.x+r)),y0=Math.max(0,Math.floor(p.y-r)),y1=Math.min(height-1,Math.ceil(p.y+r));if(x1<x0||y1<y0)return;account((x1-x0+1)*(y1-y0+1));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const d=((x+.5-p.x)/r)**2+((y+.5-p.y)/r)**2;if(d<=1)put(x,y,p.z,210,234,255,Math.round(230*(1-d*.55)));}
 }
 function image(){
  if(!covered)return '';
  const w=maxX-minX+1,h=maxY-minY+1,crop=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)crop.set(pixels.subarray(((minY+y)*width+minX)*4,((minY+y)*width+minX+w)*4),y*w*4);
  return '<image x="'+minX+'" y="'+minY+'" width="'+w+'" height="'+h+'" href="data:image/png;base64,'+png(w,h,crop)+'"/>';
 }
 return {triangle,particle,image,metrics:()=>({covered,work})};
}
