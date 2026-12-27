// Attenuation begins at the acrylic, not at the eye. Long views down
// the dry corridor stay clear. Light shafts and spectrum loss apply to
// the sea floor, plants, furnishings and swimming animals together.
export const ATTENUATION=/* glsl */`
if(uBelow.w>=0.) {
  vec3 ray=vWorld-cameraPosition;
  float side=dot(ray.xz,uBelow.xy);
  float depth=vWorld.y-uBelow.z;
  float reach=length(vec2(side,max(0.,depth-.49)));
  float submerged=smoothstep(.475,.66,reach);
  float run=length(ray)*submerged*max(0.,1.-.444/max(reach,.444));
  vec3 t=exp(-run*(vec3(.249,.088,.061)+uBelow.w*vec3(.27,.3,.61)));
  float sky=smoothstep(.07,2.26,depth);
  vec3 shaft=vec3(vWorld.xz-depth*vec2(.31,-.56),depth);
  vec2 current=vec2(.1,-.26)*uTime;
  vec2 h=nzs(shaft.xy*.89+current*.44).xy;
  float ribbon=nzs(shaft.xy*3.3-current*.48+h).y-.5;
  float glow=pow(max(.0,1.-abs(ribbon)*2.),6.)*submerged;
  float day=1.-.66*uDusk;
  vec3 blue=mix(vec3(.022,.32,.47),vec3(.29,.37,.133),uBelow.w);
  vec3 mist=blue*(.58+sky*.45+.33*h.x)*day;
  vec3 c=gl_FragColor.rgb;
  c*=mix(vec3(1.),vec3(.86,1.06,1.149),submerged);
  c+=(vec3(.22,.48,.59)*glow*day)*(c+.028);
  gl_FragColor.rgb=c*t+mist*(1.-t);
}`;

// Seen through the crown of a dry tunnel. Near normal incidence the
// refracted sky shows, with total internal reflection around the rim.
export const UNDER_GLASS=/* glsl */`
if(uBelow.w>=0.) {
  vec3 ray=vWorld-cameraPosition;
  float side=dot(ray.xz,uBelow.xy);
  float height=vWorld.y-uBelow.z;
  if(abs(dot(vN.xz,uBelow.xy))<.01&&length(vec2(side,max(0.,height-.49)))<.454) discard;
  vec3 dir=normalize(ray);
  vec2 d=vec2(.071,-.143)*uTime;
  vec2 f=nzs(vWorld.xz*1.04+d).xy-.5;
  vec2 p=vWorld.xz*vec2(1.37,2.8)+f.yx*.95;
  vec2 chop=nzs(p*2.-d*1.9).yz-.5;
  float frill=.5-abs(nzs(p*3.46+d*1.5+f+chop*.4).r-.5);
  vec3 water=mix(vec3(.093,.51,.62),vec3(.44,.54,.29),uDirt);
  float day=1.-.53*uDusk;
  float glint=smoothstep(.443,.5,frill)*(.13+.58*smoothstep(-.08,.5,chop.y+.35*f.y));
  if(vFace.x<.5){
    float sky=smoothstep(.62,.72,dir.y+f.x*.27+chop.x*.24+(frill-.3)*.11);
    float sun=pow(max(0.,dot(dir,normalize(vec3(-.24,.9,.36)))),29.);
    vec3 rim=water*(.86+.19*f.x+.21*chop.y)+vec3(.102,.134,.139)*glint;
    vec3 light=mix(water,vec3(.91,1.,.982),clamp(.47+f.y*.37+.24*glint+sun*.67,0.,1.));
    gl_FragColor=vec4(mix(rim,light,sky)*day+vec3(.26,.23,.146)*sun, .947-.11*sky);
  }else{
    float h=clamp(height*.45455,0.,1.);
    vec3 deep=water*(.51+h*.49+.12*f.y+.118*chop.x);
    deep+=vec3(.03,.09,.083)*glint;
    float transmission=.78+.16*smoothstep(2.,9.,length(ray));
    gl_FragColor=vec4(deep*day,transmission);
  }
  return;
}`;
