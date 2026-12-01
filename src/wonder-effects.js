// Original procedural artwork: no remote textures, downloads or camera uploads.
export const WONDER_EFFECTS = [
  [84,'极光漫游','Aurora','scene','绿色与紫色的极光，轻轻掠过画面。','星空 夜晚 北极',true],
  [85,'流星邮局','Meteor mail','scene','把心愿交给从镜头前划过的流星。','星空 宇宙 流星雨',true],
  [86,'海底水母','Jellyfish','scene','透明的小水母带着发光触须，慢慢游过。','海洋 潜水 蓝色',true],
  [87,'蝴蝶花园','Butterfly garden','scene','彩色蝴蝶扇动翅膀，在身边绕个圈。','春天 花朵 仙子',true],
  [88,'云朵热气球','Balloon voyage','scene','带上彩色热气球，去云朵上旅行。','天空 飞行 旅行',true],
  [89,'雨窗故事','Rainy window','scene','隔着会流动的雨滴，拍一张雨天照片。','玻璃 雨水 天气',true],
  [90,'烟花花园','Firework garden','scene','柔和的彩色烟花一朵朵展开。','庆典 生日 派对',true],
  [91,'纸飞机巡游','Paper planes','scene','折好的小飞机，沿着弯弯的路线飞行。','纸艺 飞行 天空',true],
  [92,'灯笼夜游','Lantern parade','scene','暖暖的小灯笼在镜头前缓缓升起。','灯会 节日 中秋 春节',true],
  [93,'彩虹丝带','Ribbon dance','scene','一条条彩色丝带，像风一样轻轻摆动。','彩虹 庆典 派对',true],
  [94,'音符游乐场','Melody park','scene','让彩色小音符跳起来；不需要打开麦克风。','音乐 音乐会 跳舞',true],
  [95,'蒲公英旅行','Dandelion drift','scene','毛茸茸的小种子，乘着风慢慢飘远。','植物 春天 森林',true],
  [96,'纸雕绘本','Paper relief','art','层层彩纸和细小阴影，拼成一本立体绘本。','纸艺 立体 童话',false],
  [97,'印章工坊','Rubber stamp','art','把你的样子印成一枚朱红色的小印章。','红色 版画 纸艺',false],
  [98,'彩色套印','Riso layers','art','青、红、黄三层油墨，故意错开一点点。','印刷 海报 复古',false],
  [99,'玻璃镶嵌','Mosaic windows','art','不规则的彩色玻璃，镶出闪亮的肖像。','彩窗 马赛克 拼图',false],
  [100,'三角折纸','Origami facets','art','一片片三角形，折出有明暗的纸面。','几何 纸艺 折纸',false],
  [101,'扭扭棒画像','Pipe-cleaner art','art','用弯弯的小绒条，把照片绕成彩色手工。','手工 绒线 曲线',false],
  [102,'气泡包装','Bubble wrap','art','每颗透明小气泡，都放大一小块画面。','玻璃 放大 泡泡',false],
  [103,'积木工厂','Building bricks','art','把自己拼成一块块带有圆钉的小积木。','玩具 乐高 建造',false],
  [104,'星点拼画','Star mosaic','art','用大小不同的彩色星星，拼出你的轮廓。','星空 马赛克 拼图',false],
  [105,'字符终端','ASCII portrait','art','点、线和字符拼成一张发光的代码肖像。','代码 像素 电脑 黑客',false],
  [106,'地形等高线','Contour map','art','把光影变成地图上弯弯曲曲的等高线。','地图 线条 探险',false],
  [107,'蜡封浮雕','Wax relief','art','带着柔和金属光泽的立体浮雕肖像。','雕塑 铜色 印章',false],
  [108,'拍立得墙','Instant gallery','fun','三张歪歪的拍立得，拼成今天的照片墙。','照片 拼贴 胶片',false],
  [109,'无限画廊','Endless gallery','fun','照片里面还有照片，一层层慢慢呼吸。','分身 隧道 镜子',true],
  [110,'折叠画册','Accordion book','fun','把整幅画面折成有明暗的手风琴画册。','纸艺 立体 折纸',false],
  [111,'黑胶肖像','Portrait record','fun','让照片在唱片中央缓缓转动。','音乐 唱片 复古',true],
  [112,'邮票旅行','Postcard stamps','fun','六张带齿孔的小邮票，装下今天的表情。','照片 分身 旅行 邮局',false],
  [113,'撕纸拼贴','Torn paper','fun','错开的照片条和不规则纸边，拼出手账感。','纸艺 手账 照片',false],
  [114,'聚光小舞台','Follow the light','interactive','拖动画面空白处，把聚光灯移到想照亮的位置。','互动 光束 舞台',false],
  [115,'星环指挥家','Orbit conductor','interactive','拖动星环中心，让小星星围着你转。','互动 星空 星星',true],
  [116,'涟漪魔法','Ripple touch','interactive','拖动水波中心，让一圈圈涟漪从指尖散开。','互动 水波 魔法',true],
  [117,'彩虹传送门','Rainbow portal','interactive','拖动彩虹圆环，把想看的地方放进传送门。','互动 宇宙 魔法',true],
  [118,'像素放大镜','Pixel loupe','interactive','拖动小圆镜，看看局部变成大颗像素的样子。','互动 游戏 像素',false],
  [119,'彩虹引力洞','Rainbow vortex','interactive','拖动小漩涡，让附近的画面轻轻卷起来。','互动 宇宙 搞怪',true]
].map(([id,name,en,category,description,keywords,animated]) => ({
  id,name,en,category,description,keywords,animated,interactive:category==='interactive',fresh:true
}));

export const wonderHelpers = `
mat2 wRotate(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
float wHash(vec2 p){return fract(sin(dot(p,vec2(12.17,73.63)))*157.97);}
float wNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wHash(i),wHash(i+vec2(1.,0.)),f.x),mix(wHash(i+vec2(0.,1.)),wHash(i+1.),f.x),f.y);}
float wBox(vec2 p,vec2 b){return 1.-smoothstep(-.002,.002,max(abs(p.x)-b.x,abs(p.y)-b.y));}
float wLine(vec2 p,vec2 a,vec2 b,float width){vec2 d=b-a;float h=clamp(dot(p-a,d)/max(dot(d,d),.00001),0.,1.);return 1.-smoothstep(width,width+.002,length(p-a-d*h));}
float wStar(vec2 p,float radius){float a=atan(p.y,p.x);float edge=radius*(.7+.3*cos(a*5.));return 1.-smoothstep(edge-.002,edge+.002,length(p));}
vec3 wPhoto(vec2 uv,float aspect){return sampleAt(.5+(uv-.5)*vec2(min(aspect/u_aspect,1.),min(u_aspect/aspect,1.)));}
vec3 wCell(vec2 p){vec2 cell=floor(p),center=cell;float first=9.,second=9.;
  for(int iy=-1;iy<=1;iy++)for(int ix=-1;ix<=1;ix++){
    vec2 id=cell+vec2(float(ix),float(iy));vec2 point=id+.2+.6*vec2(wHash(id),wHash(id+17.));float d=length(p-point);
    if(d<first){second=first;first=d;center=point;}else if(d<second){second=d;}
  }return vec3(center,second-first);
}
float wGlyph(vec2 p,float value){
  float row=floor(p.y*5.),bits=0.;
  if(value<.18){bits=row<1.?4.:0.;}
  else if(value<.34){bits=(row==1.||row==3.)?4.:0.;}
  else if(value<.5){bits=row==2.?31.:4.;}
  else if(value<.66){bits=(row==0.||row==4.)?17.:(row==2.?4.:10.);}
  else if(value<.82){bits=(row==1.||row==3.)?31.:10.;}
  else{bits=(row==0.||row==4.)?14.:(row==2.?23.:(row==1.?16.:17.));}
  vec2 pixel=fract(p*5.);float dotPixel=wBox(pixel-.5,vec2(.39));
  return mod(floor(bits/exp2(floor(p.x*5.))),2.)*dotPixel;
}
`;

export const wonderTransforms = `
if(u_effect==89){vec2 grid=vec2(15.*u_aspect,15.);vec2 cell=floor(uv*grid);vec2 f=fract(uv*grid)-.5;
  float drop=1.-smoothstep(.15,.46,length(f*vec2(1.,.6)));float flow=sin(u_time*.8+wHash(cell)*6.);
  q+=vec2(f.x*.013,f.y*.022+flow*.006)*drop*s;
}
if(u_effect>=116 && u_effect<=119){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);float radius=length(d);
  if(u_effect==116){q+=d/max(radius,.001)/vec2(u_aspect,1.)*sin(radius*48.-u_time*2.)*.018*s*(1.-smoothstep(.1,.65,radius));}
  if(u_effect==117){vec2 portal=.5+wRotate(u_time*.13)*d/vec2(u_aspect,1.)*1.45;q=mix(uv,portal,(1.-smoothstep(.225,.24,radius))*s);}
  if(u_effect==118){vec2 grid=vec2(62.,62./u_aspect);vec2 zoom=u_focus+(uv-u_focus)*.4;zoom=(floor(zoom*grid)+.5)/grid;q=mix(uv,zoom,(1.-smoothstep(.22,.23,radius))*s);}
  if(u_effect==119){float fall=1.-smoothstep(0.,.46,radius);q=u_focus+wRotate(fall*fall*3.2*s)*d/vec2(u_aspect,1.);}
}
`;

export const wonderColors = `
if(u_effect>=84){
  vec2 wp=(uv-.5)*vec2(u_aspect,1.);float wt=u_time;
  if(u_effect==84){
    float curtain=sin(uv.x*8.+sin(uv.x*17.+wt*.28)*.7+wt*.16);
    float band=exp(-abs(uv.y-(.72+curtain*.11))*14.);float threads=.65+.35*sin(uv.x*150.+wNoise(vec2(uv.x*9.,wt*.12))*12.);
    vec3 color=mix(vec3(.16,.95,.6),vec3(.63,.3,.94),.5+.5*sin(uv.x*7.+wt*.2));
    outColor=c*vec3(.72,.78,.9)+color*band*threads*.52;
  }
  if(u_effect==85){outColor=c*.79+vec3(.01,.015,.04);
    for(int i=0;i<7;i++){float fi=float(i),phase=fract(wt*(.055+fi*.004)+fi*.147);
      vec2 head=vec2(fract(fi*.381+phase*.9)*u_aspect,1.1-phase*1.3);vec2 tail=head+vec2(-.12,.08);
      vec2 pos=uv*vec2(u_aspect,1.);float streak=wLine(pos,tail,head,.0017);float glow=exp(-length(pos-head)*180.);
      outColor+=(vec3(.65,.83,1.)*streak+vec3(1.,.91,.7)*glow)*sin(phase*3.14159);
    }
  }
  if(u_effect==86){outColor=c*vec3(.62,.86,.98)+vec3(.015,.025,.04);
    for(int i=0;i<5;i++){float fi=float(i);vec2 center=vec2(fract(fi*.371+.13+.04*sin(wt*.4+fi)),fract(fi*.219+wt*.035));
      vec2 d=(uv-center)*vec2(u_aspect,1.);float size=.035+fract(fi*.31)*.025;vec2 bell=d/vec2(size,size*.65);
      float cap=(1.-smoothstep(.85,1.05,length(bell)))*smoothstep(-.08,.02,bell.y);
      vec3 tint=rainbow(fi*.19+.1)*.55+.4;float strands=0.;
      for(int j=0;j<4;j++){float fj=float(j);float xx=(fj-1.5)*size*.34+sin(d.y*80.+wt*1.4+fi+fj)*.004;
        strands+= (1.-smoothstep(.001,.003,abs(d.x-xx)))*step(-size*2.2,d.y)*(1.-step(0.,d.y));}
      outColor=mix(outColor,tint,cap*.55);outColor+=tint*min(1.,strands)*.5;
    }
  }
  if(u_effect==87){
    for(int i=0;i<7;i++){float fi=float(i);vec2 center=vec2(fract(fi*.317+.12+.09*sin(wt*.38+fi)),fract(fi*.173+.15+.09*cos(wt*.27+fi*2.)));
      vec2 d=wRotate(sin(wt*.5+fi)*.4)*(uv-center)*vec2(u_aspect,1.);float size=.029+fract(fi*.37)*.019;
      float flap=.4+.6*abs(sin(wt*2.5+fi));vec2 wing=vec2((abs(d.x)-size*.65*flap)/(size*flap),d.y/(size*1.2));
      float wings=1.-smoothstep(.8,1.,length(wing));float dots=1.-smoothstep(.18,.3,length(wing-vec2(.1,.2)));
      vec3 tint=mix(rainbow(fi*.17)*.7+.25,vec3(1.,.94,.75),dots*.8);
      outColor=mix(outColor,tint,wings*.9);outColor=mix(outColor,vec3(.2,.15,.27),wLine(d,vec2(0.,-size*.65),vec2(0.,size*.65),.0015));
    }
  }
  if(u_effect==88){outColor=c*.94+vec3(.025,.035,.04);
    for(int i=0;i<5;i++){float fi=float(i);vec2 center=vec2(fract(.17+fi*.289+.025*sin(wt*.3+fi)),fract(.12+fi*.219+wt*.023));
      vec2 d=(uv-center)*vec2(u_aspect,1.);float size=.026+fract(fi*.43)*.025;
      float body=1.-smoothstep(.96,1.,length(d/vec2(size,size*1.25)));float stripe=.5+.5*cos(d.x/size*9.);
      vec3 tint=mix(rainbow(fi*.18)*.7+.25,vec3(1.,.88,.64),stripe*.6);outColor=mix(outColor,tint,body*.92);
      float basket=wBox(d-vec2(0.,-size*1.8),vec2(size*.37,size*.22));float ropes=wLine(d,vec2(-size*.5,-size),vec2(-size*.3,-size*1.7),.001)+wLine(d,vec2(size*.5,-size),vec2(size*.3,-size*1.7),.001);
      outColor=mix(outColor,vec3(.64,.39,.2),max(basket,min(1.,ropes))*.8);
    }
  }
  if(u_effect==89){outColor=c*vec3(.86,.94,1.02);
    for(int i=0;i<16;i++){float fi=float(i);vec2 center=vec2(fract(fi*.417+.17),1.-fract(fi*.173+wt*(.035+fract(fi*.31)*.045)));
      vec2 d=(uv-center)*vec2(u_aspect,1.);float rr=length(d/vec2(.008,.019));float rim=exp(-abs(rr-1.)*12.);
      outColor+=vec3(.55,.67,.75)*rim*.24;outColor+=vec3(.12)*wLine(d,vec2(0.,.018),vec2(0.,.065),.0007);
    }
  }
  if(u_effect==90){outColor=c*.82;
    for(int i=0;i<4;i++){float fi=float(i),phase=fract(wt*.14+fi*.241);vec2 center=vec2(.18+fract(fi*.387)*.65,.3+fract(fi*.571)*.57);
      vec2 d=(uv-center)*vec2(u_aspect,1.);float rr=length(d),a=atan(d.y,d.x);float radius=.02+phase*.2;
      float ring=exp(-abs(rr-radius)*220.)*pow(.5+.5*cos(a*14.+fi),12.);float fade=sin(phase*3.14159);
      outColor+=(rainbow(fi*.24)*.65+.35)*ring*fade*.85;
    }
  }
  if(u_effect==91){
    for(int i=0;i<5;i++){float fi=float(i),phase=fract(wt*.04+fi*.217);vec2 center=vec2(phase,.2+fract(fi*.311)*.58+.07*sin(phase*6.28+fi));
      vec2 d=wRotate(-.3-.15*cos(phase*6.28+fi))*(uv-center)*vec2(u_aspect,1.);d/=.035;
      float plane=step(-1.,d.x)*step(d.x,1.)*step(abs(d.y),(1.-d.x)*.42);float fold=step(d.y,0.);
      vec3 tint=mix(vec3(.99,.95,.85),rainbow(fi*.21)*.3+.55,fold*.75);outColor=mix(outColor,tint,plane*.94);
    }
  }
  if(u_effect==92){outColor=c*vec3(.87,.77,.76)+vec3(.035,.015,.015);
    for(int i=0;i<8;i++){float fi=float(i);vec2 center=vec2(fract(fi*.371+.09+.018*sin(wt*.4+fi)),fract(fi*.173+wt*.024));vec2 d=(uv-center)*vec2(u_aspect,1.);
      float size=.018+fract(fi*.31)*.015;float body=1.-smoothstep(.94,1.03,length(d/vec2(size,size*1.25)));
      float rib=.8+.2*cos(d.x/size*7.);outColor=mix(outColor,vec3(1.,.35+.25*fract(fi*.7),.12)*rib,body*.9);
      outColor+=vec3(.18,.075,.015)*exp(-dot(d,d)/(size*size*2.));outColor=mix(outColor,vec3(.85,.61,.17),wLine(d,vec2(0.,-size*1.2),vec2(0.,-size*2.),.001));
    }
  }
  if(u_effect==93){
    for(int i=0;i<5;i++){float fi=float(i);float xx=.08+fi*.21+.05*sin(uv.y*6.+wt*.65+fi);
      float stripe=exp(-pow((uv.x-xx)/(.01+.006*sin(uv.y*8.+wt+fi)),2.));float sheen=.55+.45*sin(uv.y*7.+wt*.7+fi);
      outColor=mix(outColor,rainbow(fi*.19+uv.y*.08)*.65+.3,stripe*.47*sheen);
    }
  }
  if(u_effect==94){
    for(int i=0;i<10;i++){float fi=float(i);vec2 center=vec2(fract(fi*.319+.1+.035*sin(wt*.6+fi)),fract(fi*.181+wt*.035));vec2 d=wRotate(.2*sin(wt+fi))*(uv-center)*vec2(u_aspect,1.);
      float note=(1.-smoothstep(.8,1.,length((d-vec2(-.004,-.012))/vec2(.009,.006))));note=max(note,wLine(d,vec2(.004,-.012),vec2(.004,.025),.0017));
      note=max(note,wLine(d,vec2(.004,.025),vec2(.017,.017),.002));outColor=mix(outColor,rainbow(fi*.14)*.7+.25,note*.95);
    }
  }
  if(u_effect==95){outColor=c*.94+vec3(.035,.028,.015);
    for(int i=0;i<12;i++){float fi=float(i);vec2 center=vec2(fract(fi*.319+wt*.018),fract(fi*.173+.025*sin(wt*.3+fi)));vec2 d=wRotate(.3*sin(wt*.7+fi))*(uv-center)*vec2(u_aspect,1.);
      float seed=wLine(d,vec2(0.,-.026),vec2(0.,.005),.0008);vec2 head=d-vec2(0.,.008);float a=atan(head.y,head.x);
      seed=max(seed,(1.-smoothstep(.012,.017,length(head)))*pow(abs(cos(a*7.)),12.));outColor=mix(outColor,vec3(1.,.98,.86),seed*.88);
    }
  }
  if(u_effect==96){vec3 paper=floor(c*5.+.5)/5.*.83+.12;float below=floor(lum(sampleAt(uv+vec2(.009,-.009)))*5.)/5.;
    float shadow=smoothstep(.08,.2,y-below);outColor=paper-shadow*.18+(wNoise(uv*360.)-.5)*.026;
  }
  if(u_effect==97){float grain=wNoise(uv*290.);float ink=1.-smoothstep(.31,.64,y+(grain-.5)*.2);
    float hatch=.75+.25*step(.22,fract((uv.x+uv.y)*210.));outColor=mix(vec3(.98,.94,.84),vec3(.64,.12,.12),ink*hatch);
  }
  if(u_effect==98){vec3 cyan=sampleAt(uv+vec2(.006,-.003)),red=sampleAt(uv-vec2(.005,-.002));vec2 f=fract(uv*vec2(130.,130./u_aspect))-.5;
    float dots=1.-smoothstep(.24,.46,length(f));vec3 ink=vec3(red.r,cyan.g,c.b);outColor=vec3(.99,.95,.83)*(floor(ink*5.+.5)/5.*.8+.18);outColor*=.85+.15*dots;
  }
  if(u_effect==99){vec2 grid=vec2(28.,28./u_aspect);vec3 cell=wCell(uv*grid);vec3 glass=sampleAt(cell.xy/grid)*1.12+.015;
    float seam=1.-smoothstep(.025,.075,cell.z);outColor=mix(glass,vec3(.12,.16,.22),seam*.85);
  }
  if(u_effect==100){vec2 grid=vec2(26.,26./u_aspect),f=fract(uv*grid);float upper=step(1.,f.x+f.y);vec2 center=(floor(uv*grid)+mix(.333,.667,upper))/grid;
    outColor=sampleAt(center)*mix(.84,1.12,upper)+.045;float crease=1.-smoothstep(.005,.04,abs(f.x+f.y-1.));outColor-=crease*.08;
  }
  if(u_effect==101){vec2 grid=vec2(42.,42./u_aspect),cell=floor(uv*grid),f=fract(uv*grid)-.5;float flip=step(.5,wHash(cell));
    vec2 corner=vec2(flip<.5?-.5:.5,-.5);float dd=abs(length(f-corner)-.5);float tube=1.-smoothstep(.09,.135,dd);
    vec3 yarn=sampleAt((cell+.5)/grid)*.85+.08;yarn+=exp(-dd*dd*700.)*.16;outColor=mix(vec3(.94,.9,.81),yarn,tube);
  }
  if(u_effect==102){vec2 grid=vec2(23.,23./u_aspect),cell=floor(uv*grid),f=fract(uv*grid)-.5;float rr=length(f);
    vec2 lens=(cell+.5+f*(.55+.8*rr))/grid;outColor=mix(c,sampleAt(lens),1.-smoothstep(.41,.45,rr));
    outColor+=exp(-abs(rr-.43)*85.)*.22;outColor+=exp(-length(f-vec2(-.15,.18))*32.)*.3;outColor-=exp(-length(f-vec2(.2,-.23))*25.)*.13;
  }
  if(u_effect==103){vec2 grid=vec2(24.,24./u_aspect),cell=floor(uv*grid),f=fract(uv*grid);vec3 brick=floor(sampleAt((cell+.5)/grid)*8.+.5)/8.;
    float body=wBox(f-.5,vec2(.48));vec2 stud=fract(f*2.)-.5;float rr=length(stud);float cap=1.-smoothstep(.29,.32,rr);
    float light=clamp(.4+(-stud.x+stud.y)*1.5,0.,1.);brick+=cap*(light-.3)*.22;brick-=exp(-abs(rr-.32)*55.)*.13;outColor=mix(vec3(.14,.15,.17),brick,body);
  }
  if(u_effect==104){vec2 grid=vec2(46.,46./u_aspect),cell=floor(uv*grid),f=fract(uv*grid)-.5;vec3 color=sampleAt((cell+.5)/grid);float star=wStar(f,.18+.3*lum(color));
    outColor=mix(vec3(.055,.07,.14),color*.86+.13,star);
  }
  if(u_effect==105){vec2 grid=vec2(68.,68./u_aspect),cell=floor(uv*grid),f=fract(uv*grid);vec3 color=sampleAt((cell+.5)/grid);float glyph=wGlyph(f,lum(color));
    outColor=mix(vec3(.035,.065,.085),mix(vec3(.2,.95,.67),color,.38),glyph);
  }
  if(u_effect==106){float contour=1.-smoothstep(.035,.09,abs(fract(y*12.)-.5));vec3 land=mix(vec3(.23,.57,.54),vec3(.98,.89,.64),y);
    outColor=mix(land,vec3(.13,.3,.29),contour*.8);float gridline=step(.98,fract(uv.x*18.))+step(.98,fract(uv.y*18./u_aspect));outColor+=min(gridline,1.)*.04;
  }
  if(u_effect==107){vec2 dx=vec2(.003,0.),dy=vec2(0.,.003);float gx=lum(sampleAt(uv+dx))-lum(sampleAt(uv-dx)),gy=lum(sampleAt(uv+dy))-lum(sampleAt(uv-dy));
    vec3 normal=normalize(vec3(-gx*10.,-gy*10.,1.));float light=max(0.,dot(normal,normalize(vec3(-.7,.6,1.))));
    outColor=vec3(.78,.43,.27)*(.28+.72*light)+vec3(.22,.14,.07)*pow(light,18.);outColor*=.68+y*.5;
  }
  if(u_effect==108){outColor=c*.16+vec3(.72,.7,.64);
    for(int i=0;i<3;i++){float fi=float(i);vec2 d=wRotate((fi-1.)*.14)*(wp-vec2((fi-1.)*u_aspect*.255,.025*sin(fi*2.)));
      vec2 bounds=vec2(u_aspect*.215,.34);float shadow=wBox(d-vec2(.008,-.012),bounds);outColor=mix(outColor,vec3(.34,.32,.29),shadow*.24);
      float card=wBox(d,bounds);outColor=mix(outColor,vec3(.99,.97,.91),card);vec2 photo=d-vec2(0.,.025);vec2 frame=vec2(u_aspect*.19,.255);
      outColor=mix(outColor,wPhoto(photo/(frame*2.)+.5,frame.x/frame.y),wBox(photo,frame));
    }
  }
  if(u_effect==109){outColor=c;
    for(int i=0;i<6;i++){float fi=float(i),scale=pow(.72,fi+1.)*(1.+.045*sin(wt*.7));vec2 local=(uv-.5)/scale;
      float border=wBox(local,vec2(.5));float photo=wBox(local,vec2(.478));outColor=mix(outColor,vec3(.97,.9,.72),border);outColor=mix(outColor,sampleAt(local+.5),photo);
    }
  }
  if(u_effect==110){float panel=floor(uv.x*3.),xx=fract(uv.x*3.);float fold=mod(panel,2.)<1.?xx:1.-xx;float height=mix(.72,1.,fold);
    vec2 paper=vec2(uv.x,.5+(uv.y-.5)/height);float inside=step(0.,paper.y)*step(paper.y,1.);outColor=mix(vec3(.92,.87,.76),sampleAt(paper)*(.7+.3*fold),inside);
    outColor-=inside*(1.-smoothstep(.0,.025,min(xx,1.-xx)))*.11;
  }
  if(u_effect==111){float rr=length(wp);float record=1.-smoothstep(.435,.44,rr);vec3 vinyl=vec3(.095,.1,.13)+.018*sin(rr*950.);
    vinyl+=pow(max(0.,cos(atan(wp.y,wp.x)-.7)),18.)*.11;outColor=mix(c*.18+vec3(.69,.67,.64),vinyl,record);
    vec2 photo=wRotate(wt*.22)*wp/.56+.5;outColor=mix(outColor,wPhoto(photo,1.),1.-smoothstep(.278,.282,rr));outColor=mix(outColor,vec3(.87,.77,.6),1.-smoothstep(.022,.026,rr));
  }
  if(u_effect==112){vec2 grid=vec2(3.,2.),f=fract(uv*grid);vec2 d=f-.5;float card=wBox(d,vec2(.46));
    float edge=min(.46-abs(d.x),.46-abs(d.y));float perforation=abs(d.x)>abs(d.y)?abs(fract(f.y*14.)-.5):abs(fract(f.x*14.)-.5);
    card*=smoothstep(.016,.035,length(vec2(edge,perforation*.071)));outColor=mix(vec3(.68,.71,.67),vec3(.97,.92,.78),card);
    vec2 imageUV=(f-vec2(.09,.16))/vec2(.82,.74);float photo=wBox(imageUV-.5,vec2(.5));vec3 color=wPhoto(imageUV,u_aspect*2./3.*.82/.74);
    outColor=mix(outColor,color*.9+vec3(.06,.035,.01),photo*card);float post=exp(-abs(length(d-vec2(.27,-.24))-.15)*140.);outColor-=post*.12*card;
  }
  if(u_effect==113){float torn=(sin(uv.x*53.)+sin(uv.x*119.)*.4)*.007;float row=floor((uv.y+torn)*3.);float local=fract((uv.y+torn)*3.);
    outColor=sampleAt(vec2(uv.x+(row-1.)*.055,uv.y))*mix(.88,1.04,mod(row,2.));float edge=1.-smoothstep(.0,.035,min(local,1.-local));outColor=mix(outColor,vec3(.99,.96,.86),edge);
  }
  if(u_effect>=114){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);float rr=length(d);float angle=atan(d.y,d.x);
    if(u_effect==114){float beam=1.-smoothstep(.17,.29,rr);outColor=mix(c*.19,c*vec3(1.09,1.035,.93)+vec3(.035,.02,0.),beam);}
    if(u_effect==115){outColor=c*.88;
      for(int i=0;i<3;i++){float fi=float(i),radius=.13+fi*.085;float ring=exp(-abs(rr-radius)*330.);outColor+=rainbow(fi*.27)*ring*.42;}
      for(int i=0;i<9;i++){float fi=float(i),radius=.13+mod(fi,3.)*.085;float a=fi*2.399+wt*(.35+mod(fi,3.)*.15);vec2 star=d-vec2(cos(a),sin(a))*radius;
        outColor=mix(outColor,rainbow(fi*.14)*.5+.5,wStar(wRotate(-a)*star,.017));}
    }
    if(u_effect==116){float wave=sin(rr*48.-wt*2.);outColor=c+vec3(.04,.07,.08)*wave*(1.-smoothstep(.1,.65,rr));}
    if(u_effect==117){float ring=exp(-abs(rr-.24)*120.);vec3 color=rainbow(angle/6.283+wt*.08)*.65+.35;outColor=c*.88+color*ring*.8;}
    if(u_effect==118){float inside=1.-smoothstep(.22,.23,rr);outColor=mix(c,floor(c*7.+.5)/7.,inside*.7);float rim=exp(-abs(rr-.232)*300.);
      outColor=mix(outColor,vec3(.98,.75,.34),rim);float handle=wLine(d,vec2(.163,-.163),vec2(.235,-.235),.012);outColor=mix(outColor,vec3(.72,.41,.2),handle);
    }
    if(u_effect==119){float glow=exp(-abs(rr-.15-.025*sin(angle*3.+wt*.8))*65.);outColor=c+rainbow(angle/6.283+wt*.04)*glow*.22;}
  }
}
`;
