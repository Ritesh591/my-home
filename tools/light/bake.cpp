// Step 2: follows light rays through the triangles from export.mjs and writes the light on every dot of every piece.
// g++ -O3 -march=native -ffast-math -fno-finite-math-only -pthread bake.cpp -o bake ; ./bake <work folder> <rays per dot>
// The third number is the picture size from export.mjs. Add the word home to do only the private foyer.
// KNOWN=<file>: finished light of the home, 2048 x 2048 x rgb floats. Each triangle then carries 6 more numbers, its corners on that map (-1: not on it),
// and a ray that meets such a surface takes its light from there instead of wandering on.
// A piece marked .5 instead of 0 also gets direct sunlight, for things deep in a cupboard, where live shadows are too coarse.
// Writes lobby.raw and home.raw: for each dot r, g, b, weight. Light is stored as irradiance / pi. Direct sun is left out: the page adds it live.
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <thread>
#include <atomic>
#include <string>
using namespace std; typedef float F;
struct V{F x,y,z;V(F a=0,F b=0,F c=0):x(a),y(b),z(c){}F operator[](int i)const{return(&x)[i];}};
V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};}V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}V operator*(V a,F k){return{a.x*k,a.y*k,a.z*k};}V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}F len(V a){return sqrtf(dot(a,a));}V unit(V a){return a*(1/max(len(a),1e-12f));}
V lo(V a,V b){return{min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}V hi(V a,V b){return{max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Tri{V a,e,f,n,c,l;F u[6];};vector<F>known;struct Node{V lo,hi;int l,n;};vector<Tri>T;vector<Node>N;
vector<F> rd(string f){vector<F>v;FILE*h=fopen(f.c_str(),"rb");if(!h){puts("missing file");exit(1);}fseek(h,0,2);v.resize(ftell(h)/4);rewind(h);if(fread(v.data(),4,v.size(),h)!=v.size())exit(1);fclose(h);return v;}
void build(int id,int a,int n,vector<V>&cen){V L(1e9,1e9,1e9),H(-1e9,-1e9,-1e9),CL=L,CH=H;for(int i=a;i<a+n;i++){Tri&t=T[i];for(V p:{t.a,t.a+t.e,t.a+t.f})L=lo(L,p),H=hi(H,p);V c=t.a+(t.e+t.f)*(1/3.f);CL=lo(CL,c);CH=hi(CH,c);}
 N[id].lo=L;N[id].hi=H;if(n<=4){N[id].l=a;N[id].n=n;return;}
 int ba=-1,bs=0;F best=1e30;for(int ax=0;ax<3;ax++){F w=CH[ax]-CL[ax];if(w<1e-6)continue;const int B=16;V bl[B],bh[B];int bn[B]={};for(int i=0;i<B;i++)bl[i]=V(1e9,1e9,1e9),bh[i]=V(-1e9,-1e9,-1e9);
  for(int i=a;i<a+n;i++){Tri&t=T[i];V c=t.a+(t.e+t.f)*(1/3.f);int b=min(B-1,int((c[ax]-CL[ax])/w*B));bn[b]++;for(V p:{t.a,t.a+t.e,t.a+t.f})bl[b]=lo(bl[b],p),bh[b]=hi(bh[b],p);}
  F ra[B];V l(1e9,1e9,1e9),h(-1e9,-1e9,-1e9);int k=0;auto ar=[](V l,V h){V d=h-l;return d.x*d.y+d.y*d.z+d.z*d.x;};for(int i=B-1;i>0;i--){l=lo(l,bl[i]);h=hi(h,bh[i]);k+=bn[i];ra[i]=k?ar(l,h)*k:0;}
  l=V(1e9,1e9,1e9);h=V(-1e9,-1e9,-1e9);k=0;for(int i=0;i<B-1;i++){l=lo(l,bl[i]);h=hi(h,bh[i]);k+=bn[i];if(!k||k==n)continue;F s=ar(l,h)*k+ra[i+1];if(s<best)best=s,ba=ax,bs=i;}}
 int m=a+n/2;if(ba>=0){F w=CH[ba]-CL[ba];int ax=ba;m=partition(T.begin()+a,T.begin()+a+n,[&](const Tri&t){V c=t.a+(t.e+t.f)*(1/3.f);return min(15,int((c[ax]-CL[ax])/w*16))<=bs;})-T.begin();}
 if(m==a||m==a+n)m=a+n/2;int k=N.size();N.push_back({});N.push_back({});N[id].l=k;N[id].n=0;build(k,a,m-a,cen);build(k+1,m,a+n-m,cen);}
inline F slab(const Node&n,V o,V i,F t){F a=(n.lo.x-o.x)*i.x,b=(n.hi.x-o.x)*i.x,l=min(a,b),h=max(a,b);a=(n.lo.y-o.y)*i.y;b=(n.hi.y-o.y)*i.y;l=max(l,min(a,b));h=min(h,max(a,b));a=(n.lo.z-o.z)*i.z;b=(n.hi.z-o.z)*i.z;l=max(l,min(a,b));h=min(h,max(a,b));return h>=max(l,0.f)&&l<t?l:1e30f;}
int hit(V o,V d,F&t,bool any=false){auto s1=[](F v){return fabsf(v)<1e-9f?1e9f:1/v;};V inv(s1(d.x),s1(d.y),s1(d.z));int st[64],s=0,r=-1;st[s++]=0;while(s){Node&n=N[st[--s]];if(slab(n,o,inv,t)>1e29f)continue;if(n.n){for(int i=n.l;i<n.l+n.n;i++){Tri&q=T[i];V p=cross(d,q.f);F det=dot(q.e,p);if(fabsf(det)<1e-12f)continue;F k=1/det;V s=o-q.a;F u=dot(s,p)*k;if(u<0||u>1)continue;V w=cross(s,q.e);F v=dot(d,w)*k;if(v<0||u+v>1)continue;F z=dot(q.f,w)*k;if(z>1e-5f&&z<t){t=z;r=i;if(any)return i;}}}
  else{F a=slab(N[n.l],o,inv,t),b=slab(N[n.l+1],o,inv,t);if(a<b){if(b<1e29f)st[s++]=n.l+1;st[s++]=n.l;}else{if(a<1e29f)st[s++]=n.l;if(b<1e29f)st[s++]=n.l+1;}}}return r;}
struct Rng{unsigned long long s;F operator()(){s^=s<<13;s^=s>>7;s^=s<<17;return(s>>40)*(1/16777216.f);}};
vector<int>lampI;vector<F>lampC;F lampP=0;
V sky(V d){auto S=[](F r,F g,F b){return V(powf(r/255,2.2f),powf(g/255,2.2f),powf(b/255,2.2f));};auto sm=[](F a,F b,F x){x=min(1.f,max(0.f,(x-a)/(b-a)));return x*x*(3-2*x);};auto mx=[](V a,V b,F k){return a*(1-k)+b*k;};
 if(d.y<0)return V(.46,.43,.37);F y=d.y;V c=mx(S(226,229,224),S(176,205,224),sm(0,.3,y));c=mx(c,S(118,166,205),sm(.2,.95,y));return c+S(255,226,180)*(.16f*powf(max(dot(d,V(-.424,.8,-.424)),0.f),6.f));}
V local(V n,F a,F b){F p=6.2831853f*a,r=sqrtf(b);V u=unit(fabsf(n.x)>.7f?cross(n,V(0,1,0)):cross(n,V(1,0,0))),v=cross(n,u);return unit(u*(r*cosf(p))+v*(r*sinf(p))+n*sqrtf(max(0.f,1-b)));}
// Of several lamp places drawn at random, keep one in proportion to what it could give, then look whether it is in sight.
V lampLight(V p,V n,Rng&R,int tries){if(lampI.empty())return V();V keep,kd;F sum=0,kw=0,kr=0;for(int k=0;k<tries;k++){F q=(k+R())/tries*lampP;int i=min<int>(lampI.size()-1,lower_bound(lampC.begin(),lampC.end(),q)-lampC.begin());Tri&t=T[lampI[i]];F a=sqrtf(R()),b=R();V x=t.a+t.e*(1-a)+t.f*(a*b),d=x-p;F r=len(d);d=d*(1/r);F c=dot(n,d),l=-dot(t.n,d);if(c<=0||l<=0)continue;
  F pw=t.l.x+t.l.y+t.l.z,g=c*l/max(r*r,1e-4f);sum+=g;if(R()*sum<=g)keep=t.l*(1/pw),kd=d,kr=r;}
 if(sum<=0)return V();F z=kr-2e-3f;if(z>0&&hit(p,kd,z,true)>=0)return V();return keep*(sum/tries*lampP/3.14159265f);}
V trace(V p,V n,Rng&R,bool&in,F a,F b){V sum=lampLight(p,n,R,24),w(1,1,1);V d=local(n,a,b);for(int k=0;k<7;k++){F t=1e9;int i=hit(p,d,t);if(i<0){V s=sky(d);return sum+w*s;}Tri&q=T[i];if(dot(q.n,d)>0){if(!k&&t<.6f)in=true;return sum;}if(q.l.x>0)return sum;w=w*q.c;F m=max(w.x,max(w.y,w.z));if(k>1){if(R()>m)return sum;w=w*(1/max(m,1e-4f));}p=p+d*t+q.n*1e-4f;n=q.n;{const V u(-.4241f,.8001f,-.4241f);F c=dot(n,u),z=1e9;if(c>0&&hit(p,u,z,true)<0)sum=sum+w*V(1.95f,1.8f,1.56f)*c;} // sunlight, once it has bounced
  if(!known.empty()&&q.u[0]>=0){V r=p-n*1e-4f-q.a;F ee=dot(q.e,q.e),ef=dot(q.e,q.f),ff=dot(q.f,q.f),re=dot(r,q.e),rf=dot(r,q.f),k=1/max(ee*ff-ef*ef,1e-20f),s=min(1.f,max(0.f,(ff*re-ef*rf)*k)),t=min(1.f,max(0.f,(ee*rf-ef*re)*k));F u=q.u[0]+(q.u[2]-q.u[0])*s+(q.u[4]-q.u[0])*t,v=q.u[1]+(q.u[3]-q.u[1])*s+(q.u[5]-q.u[1])*t;int X=min(2047,max(0,int(u*2048))),Y=min(2047,max(0,int(v*2048)));F*m=&known[(Y*2048ll+X)*3];return sum+w*V(m[0],m[1],m[2]);}
  {V q=w*lampLight(p,n,R,6);F m=max(q.x,max(q.y,q.z));sum=sum+q*(m>.5f?.5f/m:1.f);} // a single lucky ray may not light a whole dot
  d=local(n,R(),R());}return sum;}
int main(int c,char**v){string dir=v[1];int spp=atoi(v[2]);auto tb=rd(dir+"/tris.bin"),cb=rd(dir+"/charts.bin"),vb=rd(dir+"/verts.bin");if(getenv("KNOWN"))known=rd(getenv("KNOWN"));const int step=known.empty()?15:21;for(size_t i=0;i<tb.size();i+=step){F*q=&tb[i];Tri t;t.a=V(q[0],q[1],q[2]);t.e=V(q[3],q[4],q[5])-t.a;t.f=V(q[6],q[7],q[8])-t.a;t.n=cross(t.e,t.f);if(len(t.n)<1e-12f)continue;t.n=unit(t.n);t.c=V(q[9],q[10],q[11]);t.l=V(q[12],q[13],q[14]);t.u[0]=-1;if(step>15)for(int k=0;k<6;k++)t.u[k]=q[15+k];T.push_back(t);}
 vector<V>cen;N.reserve(T.size()*2+8);N.push_back({});build(0,0,T.size(),cen);for(size_t i=0;i<T.size();i++)if(T[i].l.x>0){lampI.push_back(i);lampP+=len(cross(T[i].e,T[i].f))*.5f*(T[i].l.x+T[i].l.y+T[i].l.z);lampC.push_back(lampP);}
 int size[2]={atoi(v[3]),2048};vector<F>out[2];for(int k=0;k<2;k++)out[k].assign((size_t)size[k]*size[k]*4,0);int nc=cb.size()/15;atomic<int>next(0);atomic<long>dots(0);
 // of the home, only what faces the private foyer
 F G[4]={12.226f,4.5f,15.13f,5.76f};if(getenv("REGION"))sscanf(getenv("REGION"),"%f,%f,%f,%f",G,G+1,G+2,G+3); // REGION=x0,z0,x1,z1 chooses another part of the home
 auto there=[&](V p){return p.x>G[0]&&p.x<G[2]&&p.y>-.01f&&p.y<2.905f&&p.z>G[1]&&p.z<G[3];};
 auto work=[&]{for(;;){int i=next++;if(i>=nc)return;F*h=&cb[i*15];int pic=h[0],X=h[1],Y=h[2],W=h[3],H=h[4],first=h[13],cnt=h[14],S=size[pic];bool thin=min(h[10]-h[9],h[12]-h[11])<.009f;F u0=h[9],u1=h[10],v0=h[11],v1=h[12];
  if(c>4&&pic==0)continue;if(pic==1){V L(1e9,1e9,1e9),M(-1e9,-1e9,-1e9);for(int t=0;t<cnt*3;t++){F*q=&vb[(first*3+t)*8];V p(q[2],q[3],q[4]);L=lo(L,p);M=hi(M,p);}if(M.x<G[0]-.05f||L.x>G[2]+.02f||M.z<G[1]-.02f||L.z>G[3]+.02f||L.y>2.95)continue;}
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){F fu=min(1.f,max(0.f,(x+.5f-.3f)/max(W-.6f,1e-3f))),fv=min(1.f,max(0.f,(y+.5f-.3f)/max(H-.6f,1e-3f))),U=u0+fu*(u1-u0),Z=v0+fv*(v1-v0);V P,Q,C,A;F bd=1e9;
   for(int t=0;t<cnt;t++){F*q=&vb[(first+t)*24];F ax=q[0],ay=q[1],bx=q[8]-ax,by=q[9]-ay,cx=q[16]-ax,cy=q[17]-ay,D=bx*cy-by*cx;if(fabsf(D)<1e-12f)continue;F a=((U-ax)*cy-(Z-ay)*cx)/D,b=(bx*(Z-ay)-by*(U-ax))/D;F ca=max(0.f,a),cb2=max(0.f,b),s=ca+cb2;if(s>1)ca/=s,cb2/=s;F dx=ax+bx*ca+cx*cb2-U,dy=ay+by*ca+cy*cb2-Z,d=dx*dx+dy*dy;if(d<bd){bd=d;F e=1-ca-cb2;P=V(q[2],q[3],q[4])*e+V(q[10],q[11],q[12])*ca+V(q[18],q[19],q[20])*cb2;Q=unit(V(q[5],q[6],q[7])*e+V(q[13],q[14],q[15])*ca+V(q[21],q[22],q[23])*cb2);A=unit(V(q[5],q[6],q[7])+V(q[13],q[14],q[15])+V(q[21],q[22],q[23]));C=(V(q[2],q[3],q[4])+V(q[10],q[11],q[12])+V(q[18],q[19],q[20]))*(1/3.f);if(d<1e-10f)break;}}
   if(bd>1e8f)continue;{V g=C-P;F l=len(g);if(l>1e-6f)P=P+g*(min(.005f,l*.3f)/l);} // a little in from the edge, so no ray slips through a corner
   if(pic==1&&!there(P+Q*.02f))continue;dots++;Rng R{(unsigned long long)(i*7919ull+y*104729ull+x*1299709ull+1)*0x9E3779B97F4A7C15ull|1};for(int k=0;k<4;k++)R();V sum;int in=0;int g=sqrtf(spp);for(int k=0;k<g*g;k++){bool b=false;sum=sum+trace(thin?P+A*.012f:P+Q*6e-4f,Q,R,b,(k%g+R())/g,(k/g+R())/g);in+=b;}
   F*o=&out[pic][((size_t)(Y+y)*S+X+x)*4];F k=1.f/(g*g);V sun;if(h[0]>.2f&&h[0]<.8f)for(int j=0;j<36;j++){V u=unit(V(-.4241f,.8001f,-.4241f)+V(R()-.5f,R()-.5f,R()-.5f)*.035f);F c=dot(Q,u),z=1e9;if(c>0&&hit((thin?P+A*.012f:P+Q*6e-4f),u,z,true)<0)sun=sun+V(1.95f,1.8f,1.56f)*(c/36);}
   o[0]=sum.x*k+sun.x;o[1]=sum.y*k+sun.y;o[2]=sum.z*k+sun.z;o[3]=in>g*g*.3f?.001f:1;}}};
 vector<thread>th;for(unsigned i=0;i<max(1u,thread::hardware_concurrency());i++)th.emplace_back(work);for(auto&t:th)t.join();printf("triangles %zu, lamps %zu, dots %ld\n",T.size(),lampI.size(),dots.load());
 for(int k=c>4;k<2;k++){FILE*f=fopen((dir+(k?"/home.raw":"/lobby.raw")).c_str(),"wb");fwrite(out[k].data(),4,out[k].size(),f);fclose(f);}}
