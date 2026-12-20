// Fixed Vondrak 2011 / IAU 2000B specialization of Taiyin 1.4.0's
// earth_orientation.cpp. Vondrak Table 9 + signed pole transport; the equation
// of origins uses Wallace & Capitaine (2006), Eq. 16. No IAU 2006 polynomial
// or s06 is used for this long-term frame (only the conventional J2000 anchor).
import { ARCSEC_TO_RAD as A, J2000, vondrak2011PrecessionMatrixState, iau2000bNutation } from './coordinates.js';
import { IAU2000B_TERMS } from './nutation-series.js';

const C = 36525, TILE = 8 * 365.25, PANEL = 96 * 365.25;
const ANCHOR = -1.0133965177563562e-8; // SOFA/ERFA XYS06a at J2000
const TAU = 2 * Math.PI, U = 1e-7 * A;
const TERMS = [
  [256.75,861.759585,17367.906013],[402.79,-3534.781660,-206.865955],
  [708.15,-1757.969632,937.453020],[288.92,-379.971514,794.788562],
  [274.20,808.400066,101.350197],[537.22,528.646661,-509.801031],
  [241.45,566.991239,-302.310637],[729.81,-164.251097,-538.092166],
  [483.00,239.102099,383.848135],[438.22,-239.146933,-373.925805],
  [128.38,-61.768986,-344.946642],[1552.00,-279.716974,-85.660616],
  [2022.00,-96.750819,-132.781674],[230.44,-57.265608,38.452480],
];
const ARG = [485868.249036,1287104.79305,335779.526232,1072260.70369,450160.398036];
const FREQ = [1717915923.2178,129596581.0481,1739527262.8478,1602961601.2090,-6962890.5431];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mm = (a,b) => a.map(r => [0,1,2].map(i => r[0]*b[0][i]+r[1]*b[1][i]+r[2]*b[2][i]));
const rx = x => [[1,0,0],[0,Math.cos(x),Math.sin(x)],[0,-Math.sin(x),Math.cos(x)]];
const rz = x => [[Math.cos(x),Math.sin(x),0],[-Math.sin(x),Math.cos(x),0],[0,0,1]];
const pole = d => vondrak2011PrecessionMatrixState(J2000+d).matrix[2];
const transport = (a,b) => -2*Math.atan2(a[0]*b[1]-a[1]*b[0],1+a[2]+b[2]+dot(a,b));

function integral(a,b) {
  const count = Math.ceil(Math.abs(b-a)/PANEL);
  if (!Number.isFinite(count) || count > 20000000) throw new RangeError('CIO integration interval too large');
  if (!count) return 0;
  const h=(b-a)/count;
  let first=pole(a), sum=0, correction=0;
  for(let i=0;i<count;i++) {
    const nodes=[first];
    for(let j=1;j<=8;j++) nodes.push(pole(a+h*(i+j/8)));
    const row=[0,0,0,0];
    for(let level=0;level<=3;level++) {
      const stride=8>>level;
      for(let j=stride;j<=8;j+=stride) row[level]+=transport(nodes[j-stride],nodes[j]);
    }
    for(let order=1, scale=4;order<=3;order++,scale*=4)
      for(let k=3;k>=order;k--) row[k]+=(row[k]-row[k-1])/(scale-1);
    const inc=row[3]-correction, next=sum+inc;
    correction=(next-sum)-inc; sum=next; first=nodes[8];
  }
  return sum;
}
function predictor(d) {
  const t=d/C;
  let s=t*(-414.3015011+t*(.00085448+t*365e-9));
  let v=-414.3015011+t*(2*.00085448+t*3*365e-9);
  for(const [period,c,b] of TERMS) {
    const w=TAU/period, p=w*t, sh=Math.sin(p/2), sp=Math.sin(p);
    s+=-2*c*sh*sh+b*sp; v+=w*(-c*sp+b*Math.cos(p));
  }
  return [-s*A,-v*A/C];
}
function meanRate(d) {
  const a=pole(d-.5), b=pole(d+.5), p=pole(d);
  return -(p[0]*(b[1]-a[1])-p[1]*(b[0]-a[0]))/(1+p[2]);
}
// One slowly varying tile, matching native cache policy. No caller-specific
// state is stored, since the lite orientation pair is fixed.
let checkpoint=0, atCheckpoint=ANCHOR, tile=NaN, y0,y1,d0,d1;
function meanLocator(days) {
  const t=Math.floor(days/TILE)*TILE;
  if(t!==tile) {
    const shortcut=Math.abs(t)<Math.abs(t-checkpoint);
    atCheckpoint=(shortcut?ANCHOR:atCheckpoint)+integral(shortcut?0:checkpoint,t);
    checkpoint=t;
    const [a,ar]=predictor(t), [b,br]=predictor(t+TILE);
    y0=atCheckpoint-a; y1=atCheckpoint+integral(t,t+TILE)-b;
    d0=TILE*(meanRate(t)-ar); d1=TILE*(meanRate(t+TILE)-br); tile=t;
  }
  const f=(days-t)/TILE,g=1-f;
  return predictor(days)[0]+g*g*((1+2*f)*y0+f*d0)+f*f*((3-2*f)*y1-g*d1);
}
const harmonics=IAU2000B_TERMS.map(r=>({r,w:r.slice(0,5).reduce((v,x,i)=>v+x*FREQ[i],0)*A}));
const area=harmonics.reduce((v,{r,w})=>{
  const [,,,,,ps,pst,pc,ec,ect,es]=r, k=.5*w*U*U;
  v[0]+=k*(ps*ec-pc*es); v[1]+=k*(ps*ect+pst*ec)/2; v[2]+=k*pst*ect/3;
  return v;
},[0,0,0]);
function periodic(days,p,eps) {
  const t=days/C, a=pole(days-.5),b=pole(days+.5),v=b.map((x,i)=>(x-a[i])*C);
  const vx=dot(v,p[0]),vy=dot(v,p[1]),se=Math.sin(eps);
  const fa=ARG.map((x,i)=>((x+t*FREQ[i])%1296000)*A);
  let s=0;
  for(const {r,w} of harmonics.slice(0,12)) {
    const [,,,,,ps,pst,pc,ec,ect,es]=r;
    const arg=r.slice(0,5).reduce((sum,x,i)=>sum+x*fa[i],0),sa=Math.sin(arg),ca=Math.cos(arg);
    const x=-(ps+t*pst)*ca+pc*sa, y=(ec+t*ect)*sa-es*ca;
    s+=(vx*y-vy*se*x)*(U/w);
  }
  return s;
}
function trueFrame(p,n) { return mm(mm(rx(-n.trueObliquity),rz(-n.dpsi)),mm(rx(n.meanObliquity),p)); }
let initial;
function origins(r,s) {
  const x=r[2][0], ax=x/(1+r[2][2]), v=[1-ax*x,-ax*r[2][1],-x];
  const p=dot(r[0],v),q=dot(r[1],v);
  return s-Math.atan2(q,p);
}
export function meanEquationOfOrigins(jdTT) {
  return origins(vondrak2011PrecessionMatrixState(jdTT).matrix,meanLocator(jdTT-J2000));
}
export function apparentEquationOfOrigins(jdTT,n) {
  const d=jdTT-J2000,t=d/C,p=vondrak2011PrecessionMatrixState(jdTT).matrix,r=trueFrame(p,n);
  if(initial===undefined) {
    const p0=vondrak2011PrecessionMatrixState(J2000).matrix,n0=iau2000bNutation(J2000);
    initial=transport(p0[2],trueFrame(p0,n0)[2])+periodic(0,p0,n0.meanObliquity);
  }
  const secular=Math.sin(n.meanObliquity)*t*(area[0]+t*(area[1]+t*area[2]));
  const s=meanLocator(d)+transport(p[2],r[2])+periodic(d,p,n.meanObliquity)-initial+secular;
  return origins(r,s);
}
export function earthRotationAngle(jdUT1) {
  return TAU*((jdUT1%1)+.7790572732640+.00273781191135448*(jdUT1-J2000));
}
