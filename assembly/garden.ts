// The park's soil atlas, tree shade, paving, construction grid and heat maps.
// Sample in world space so the texture stays put across scrolls and turns.
let soil:usize=0, canopy:usize=0, overlay:usize=0;
let width:i32, height:i32, shadeWidth:i32, shadeHeight:i32;
let scale:f32, margin:f32, wet:f32, snow:f32, shadow:f32, step:f32, grid:bool;
let x0:f32,x1:f32,x2:f32,z0:f32,z1:f32,z2:f32,dx:f32,dy:f32,dz:f32;
export function earth(soilMap:usize, shadeMap:usize, heatMap:usize, w:i32, h:i32, sw:i32,sh:i32,
                      dots:f32, pad:f32, rain:f32, frost:f32, dusk:f32, ruled:bool):void {
  soil=soilMap; canopy=shadeMap; overlay=heatMap;
  width=w; height=h; shadeWidth=sw; shadeHeight=sh;
  scale=dots; margin=pad; wet=rain; snow=frost;
  shadow=1-.79*dusk; grid=ruled;
}

// The same two ground-light channels as the WebGL scene. Street lamps
// and warm windows are in red, aquariums and cool glass in green.
let bulbs:usize=0,lw:i32,lh:i32,ls:f32,lx:f32,lz:f32;
let wr:f32,wg:f32,wb:f32,cr:f32,cg:f32,cb:f32;
export function illumination(p:usize,w:i32,h:i32,s:f32,u:f32,v:f32,
    r:f32,g:f32,b:f32,a:f32,d:f32,e:f32):void {
  bulbs=p; lw=w; lh=h; ls=s; lx=u-.5; lz=v-.5;
  wr=r;wg=g;wb=b;cr=a;cg=d;cb=e;
}

@inline function channel(p:usize,fx:f32,fy:f32):f32 {
  const q=p+(lw<<2);
  const a=<f32>load<u8>(p)*(1-fx)+<f32>load<u8>(p,4)*fx;
  const b=<f32>load<u8>(q)*(1-fx)+<f32>load<u8>(q,4)*fx;
  const v:f32=(a+(b-a)*fy)/255;
  return v*v;
}
@inline function lit(c:u32,gain:f32):u32 {
  return c+<u32>((<f32>255-<f32>c)*min<f32>(.87,gain*.55));
}
function lamplight(c:u32,x:f32,z:f32):u32 {
  const u=x*ls+lx,v=z*ls+lz;
  if(u<0||v<0||u>=<f32>(lw-1)||v>=<f32>(lh-1))return c;
  const i=<i32>u,j=<i32>v,p=bulbs+((i+j*lw)<<2);
  const fx=u-<f32>i,fy=v-<f32>j;
  const a=channel(p,fx,fy),b=channel(p+1,fx,fy);
  if(a+b<.001)return c;
  const r=lit(c&255,a*wr+b*cr),g=lit((c>>8)&255,a*wg+b*cg),blue=lit((c>>16)&255,a*wb+b*cb);
  return 0xff000000|r|(g<<8)|(blue<<16);
}

export function locate(camera:usize):void {
  const xx=load<f32>(camera),xy=load<f32>(camera,4),xz=load<f32>(camera,8);
  const yx=load<f32>(camera,16),yy=load<f32>(camera,20),yz=load<f32>(camera,24);
  const sx:f32=1/(xx*xx+xy*xy+xz*xz), sy:f32=1/(yx*yx+yy*yy+yz*yz);
  x0=xx*sx; x1=yx*sy; x2=load<f32>(camera,32);
  z0=xz*sx; z1=yz*sy; z2=load<f32>(camera,40);
  dx=load<f32>(camera,12);dy=load<f32>(camera,28);dz=load<f32>(camera,44);
  step=Mathf.sqrt(sx);
}

@inline function tint(c:u32, a:f32, b:f32, d:f32):u32 {
  const r=min<u32>(255,<u32>(<f32>(c&255)*a));
  const g=min<u32>(255,<u32>(<f32>((c>>8)&255)*b));
  const v=min<u32>(255,<u32>(<f32>((c>>16)&255)*d));
  return 0xff000000|r|g<<8|v<<16;
}
@inline function tile(x:f32):f32 { return x-Mathf.floor(x); }

function paving(id:i32,x:f32,y:f32):f32 {
  // Brick, boardwalk, flagstones and terrazzo have different laying patterns.
  const plank=id==4||id==15, brick=id==2||id==6;
  const width:f32=plank?1:brick?3:id==5?1:2, depth:f32=plank?6:brick?5:id==5?1:2;
  const u=y*depth, row=<i32>Mathf.floor(u);
  const v:f32=x*width+<f32>(row&(brick?1:0))*.5, col=<i32>Mathf.floor(v);
  const grit=<f32>(((row*73856093)^(col*19349663))&31);
  const line=min(abs(tile(v+.5)-.5)/width,abs(tile(u+.5)-.5)/depth);
  const pattern:f32=(id==3||id==8||id==9)&&((row+col)&1)?.09:0;
  return 1.018 + (grit-15)*.003 - pattern - (line<step*.48?(id==1?.045:.14):0);
}

export function texel(c:u32,kind:i32,sx:i32,sy:i32,depth:f32):u32 {
  const u=<f32>sx-dx,v=<f32>sy-dy,l=depth-dz;
  const x=x0*u+x1*v+x2*l,z=z0*u+z1*v+z2*l;
  const cx=<i32>Mathf.floor((x+margin)*scale), cy=<i32>Mathf.floor((z+margin)*scale);
  let ambient:f32=0;
  if(cx>=0 && cy>=0 && cx<shadeWidth && cy<shadeHeight) {
    const offset=canopy+((cy*shadeWidth+cx)<<1);
    ambient=<f32>load<u8>(offset)*.00067+<f32>load<u8>(offset,1)*shadow*.00119;
  }
  const material=kind&63;
  let value:f32=1;
  if(material<=13) {
    const a=<i32>Mathf.floor(x*116.3636), b=<i32>Mathf.floor(z*116.3636);
    const tex=load<u32>(soil+((((material-1)<<16)|((b&255)<<8)|(a&255))<<2));
    value=1+(<f32>(tex&255)-128)*.0031+(<f32>((tex>>8)&255)-128)*.0011;
  } else if(material>=16&&material<32)value=paving(material-16,x,z);
  if(grid&&x>=0&&z>=0&&x < <f32>width&&z < <f32>height){
    const d=min(abs(tile(x+.5)-.5),abs(tile(z+.5)-.5));
    if(d<step*.85)value*=.64;
  }
  value*=1-wet*.108;
  if(ambient>.001)value*=max<f32>(.5,1-ambient);
  c=tint(c,value,value+ambient*.06,value+ambient*.23);
  if(bulbs)c=lamplight(c,x,z);
  if (overlay && x>=0 && z>=0 && x < <f32>width && z < <f32>height) {
    const o=load<u32>(overlay+(((<i32>z)*width+(<i32>x))<<2));
    const t=o>>24;
    let rb=c&0xff00ff, g=c&0xff00;
    rb+=(((o&0xff00ff)-rb)*t)>>8;
    g+=(((o&0xff00)-g)*t)>>8;
    c=0xff000000|(rb&0xff00ff)|(g&0xff00);
  }
  return c;
}
