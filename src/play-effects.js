// Original procedural camera play. No downloaded artwork or camera uploads.
export const PLAY_EFFECTS = [
  [120,'风车小镇','Pinwheel parade','scene','彩纸风车在身边转起来，转速可以自己调。','风车 纸艺 童年 玩具',true],
  [121,'向日葵派对','Sunflower party','scene','大大的向日葵摇头晃脑，陪你一起合影。','花朵 植物 花园 夏天',true],
  [122,'轨道星球','Orbital planets','scene','带着彩色星环的小行星，缓缓飘过镜头。','宇宙 太空 土星 星空',true],
  [123,'火箭出发','Rocket rally','scene','小火箭带着跳动的火焰，向天空出发。','太空 飞行 火箭 探险',true],
  [124,'彩虹泡泡机','Rainbow bubbles','scene','大颗透明肥皂泡，映着彩虹和闪亮的高光。','泡泡 彩虹 玻璃 梦幻',true],
  [125,'果冻糖弹跳','Jelly bounce','scene','圆滚滚的果冻小伙伴，带着笑脸弹起来。','糖果 玩具 笑脸 软糖',true],
  [126,'三色电影分镜','Cinema triptych','art','三个斜切分镜，各自留下一种电影配色。','分身 海报 分屏 电影',false],
  [127,'漫画疾速','Comic rush','art','放射速度线和鲜明色块，让动作更有漫画感。','漫画 运动 超人 速度线',false],
  [128,'彩丝拉伸','Chromatic threads','art','把局部颜色拖成长长的彩丝，保留中间的肖像。','故障 条纹 拉丝 数码',false],
  [129,'波纹版画','Wave engraving','art','用粗细变化的波浪线，把光影刻成彩色版画。','版画 线条 波纹 印刷',false],
  [130,'连环漫画','Comic story','art','一张大主画面和两张小分镜，拼成自己的漫画页。','漫画 拼贴 分屏 故事',false],
  [131,'鱼眼拼盘','Lens quilt','art','四颗圆形小镜头，用不同的角度拼出你。','鱼眼 拼图 分身 镜头',false],
  [132,'主角登场','Hero entrance','interactive','拖动漫画爆炸框，把任何地方变成主角登场的位置。','互动 漫画 爆炸框 超人',true],
  [133,'三棱魔法镜','Prism lens','interactive','拖动透明三角镜，让局部画面折出彩色重影。','互动 三角 棱镜 彩虹',false],
  [134,'霓虹取景框','Neon finder','interactive','拖动霓虹小画框，在黑白世界里留下一块彩色。','互动 取景 霓虹 黑白 局部色彩',false],
  [135,'花瓣分身','Petal mirrors','interactive','拖动花朵中心，让六片小镜子花瓣围着你旋转。','互动 花朵 分身 万花筒',true],
  [136,'磁力彩带','Ribbon magnet','interactive','拖动彩带的交汇点，看弯弯的彩带向指尖聚拢。','互动 彩带 磁力 彩虹',true],
  [137,'翻转魔法卡','Magic flip card','interactive','拖动会翻转的小卡片，一面是照片，一面是彩色版画。','互动 卡片 翻转 照片 魔法',true]
].map(([id,name,en,category,description,keywords,animated]) => ({
  id,name,en,category,description,keywords,animated,interactive:category==='interactive',fresh:true
}));

export const playHelpers = `
float pCircle(vec2 p,float r){return 1.-smoothstep(r-.002,r+.002,length(p));}
float pRoundRect(vec2 p,vec2 halfSize,float radius){
  vec2 d=abs(p)-halfSize+radius;return 1.-smoothstep(-.002,.002,length(max(d,0.))+min(max(d.x,d.y),0.)-radius);
}
float pTriangle(vec2 p){
  return 1.-smoothstep(-.002,.002,max(-p.y-.5,abs(p.x)*1.73205+p.y-.5));
}
vec3 pDuotone(vec3 color,vec3 dark,vec3 light){return mix(dark,light,smoothstep(.08,.95,lum(color)));}
vec3 pComic(vec2 pos){
  vec3 color=sampleAt(pos);float edge=length(sampleAt(pos+vec2(.003,0.))-sampleAt(pos-vec2(.003,0.)))+length(sampleAt(pos+vec2(0.,.003))-sampleAt(pos-vec2(0.,.003)));
  return mix(floor(color*5.+.5)/5.,vec3(.07,.065,.12),smoothstep(.12,.35,edge));
}
`;

// Image remapping lives in the colour branches so intensity zero is exactly neutral.
export const playTransforms = '';

export const playColors = `
if(u_effect>=120 && u_effect<=137){
  vec2 pp=(uv-.5)*vec2(u_aspect,1.);float pt=u_time;
  if(u_effect==120){
    for(int i=0;i<4;i++){float fi=float(i);vec2 center=vec2(.12+mod(fi,2.)*.76,.22+floor(fi/2.)*.55);
      center.x+=sin(pt*.65+fi)*.018;vec2 d=(uv-center)*vec2(u_aspect,1.);float size=.095+mod(fi,2.)*.018;
      outColor=mix(outColor,vec3(.3,.56,.42),wLine(d,vec2(0.,-.29),vec2(0.,0.),.004));
      vec2 blade=wRotate(pt*(.65+fi*.13)+fi)*d;float a=atan(blade.y,blade.x),sector=floor((a+3.14159)/1.5708);
      float foldAngle=a+3.14159-sector*1.5708;vec2 folded=vec2(cos(foldAngle),sin(foldAngle))*length(blade);
      float shape=1.-smoothstep(-.001,.002,max(max(folded.y-folded.x,folded.x-size),-folded.y));
      vec3 tint=rainbow(sector*.23+fi*.17)*.65+.3;tint*=.85+.15*step(0.,folded.x);
      outColor=mix(outColor,tint,shape);outColor=mix(outColor,vec3(1.,.92,.52),pCircle(d,.012));
    }
  }
  if(u_effect==121){
    for(int i=0;i<4;i++){float fi=float(i);vec2 center=vec2(.1+mod(fi,2.)*.8,.14+floor(fi/2.)*.68);
      vec2 d=wRotate(sin(pt*.8+fi)*.15)*(uv-center-vec2(sin(pt*.6+fi)*.015,0.))*vec2(u_aspect,1.);
      float rad=length(d),angle=atan(d.y,d.x);float petals=1.-smoothstep(.1+.018*cos(angle*10.),.104+.018*cos(angle*10.),rad);
      vec3 yellow=mix(vec3(1.,.6,.12),vec3(1.,.91,.28),.5+.5*sin(angle*10.));outColor=mix(outColor,yellow,petals);
      outColor=mix(outColor,vec3(.42,.22,.1),pCircle(d,.048));
      float eyes=pCircle(d-vec2(-.017,.008),.004)+pCircle(d-vec2(.017,.008),.004);
      float smile=(1.-smoothstep(.002,.004,abs(length(d-vec2(0.,.007))-.027)))*(1.-step(-.005,d.y));
      outColor=mix(outColor,vec3(1.,.9,.61),clamp(eyes+smile,0.,1.));
    }
  }
  if(u_effect==122){outColor=c*vec3(.88,.91,.99);
    for(int i=0;i<4;i++){float fi=float(i);vec2 center=vec2(.13+mod(fi,2.)*.74+.025*sin(pt*.35+fi),.18+floor(fi/2.)*.64+.035*cos(pt*.45+fi));
      vec2 d=wRotate(.4+fi*.55)*(uv-center)*vec2(u_aspect,1.);float size=.055+fi*.008;
      vec3 tint=rainbow(fi*.23+.1)*.6+.32;float ring=1.-smoothstep(.004,.007,abs(length(d/vec2(1.65,.38))-size));
      outColor=mix(outColor,tint*.75+.25,ring*.8);float disc=pCircle(d,size);
      float bands=.83+.17*sin(d.y*130.+sin(d.x*40.)*.3+pt*.35);float shade=.6+.4*sqrt(max(0.,1.-dot(d,d)/(size*size)));
      outColor=mix(outColor,tint*bands*shade,disc);outColor=mix(outColor,tint*.75+.25,ring*step(d.y,0.));
      outColor+=vec3(.65)*pCircle(d-vec2(-size*.27,size*.33),size*.16)*.27;
    }
  }
  if(u_effect==123){
    for(int i=0;i<3;i++){float fi=float(i);vec2 center=vec2(.13+fi*.37+.03*sin(pt*.6+fi),fract(.13+fi*.37+pt*.075)*1.35-.18);
      vec2 d=wRotate(-.25+fi*.19)*(uv-center)*vec2(u_aspect,1.);
      float flame=pTriangle(vec2(d.x,-d.y-.115)/vec2(.035,.07+.013*sin(pt*9.+fi)));
      outColor=mix(outColor,vec3(1.,.64,.14),flame);float fins=pTriangle((d-vec2(0.,-.028))/vec2(.115,.11));
      outColor=mix(outColor,rainbow(fi*.27+.1)*.65+.3,fins);
      float body=pRoundRect(d,vec2(.032,.072),.031);outColor=mix(outColor,vec3(.97,.95,.88),body);
      outColor=mix(outColor,vec3(.22,.3,.46),pCircle(d-vec2(0.,.025),.021));
      outColor=mix(outColor,vec3(.33,.82,.93),pCircle(d-vec2(0.,.025),.015));
      outColor=mix(outColor,vec3(1.),pCircle(d-vec2(-.005,.031),.004));
    }
  }
  if(u_effect==124){
    for(int i=0;i<5;i++){float fi=float(i);vec2 center=vec2(.12+fract(fi*.273)*.76+.045*sin(pt*.4+fi),fract(fi*.231+pt*.045)*1.28-.14);
      vec2 d=(uv-center)*vec2(u_aspect,1.);float size=.065+fract(fi*.43)*.075,rad=length(d),angle=atan(d.y,d.x);
      float rim=exp(-abs(rad-size)*290.);vec3 iridescent=rainbow(angle*.31+fi*.11+pt*.055)*.6+.4;
      outColor=mix(outColor,outColor*.92+iridescent*.16,pCircle(d,size));outColor=mix(outColor,iridescent,rim*.85);
      float glint=(1.-smoothstep(.003,.009,abs(rad-size*.83)))*smoothstep(.5,.75,d.y/max(rad,.001))*(1.-smoothstep(-.03,.04,d.x));
      outColor=mix(outColor,vec3(.98,1.,1.),glint*.87);
    }
  }
  if(u_effect==125){
    for(int i=0;i<5;i++){float fi=float(i),bounce=abs(sin(pt*.95+fi*1.7));vec2 center=vec2(.08+fi*.21,.09+bounce*(.1+mod(fi,2.)*.45));
      vec2 d=wRotate(sin(pt*.7+fi)*.18)*(uv-center)*vec2(u_aspect,1.);d/=vec2(1.13-.2*bounce,.82+.27*bounce);
      vec3 tint=rainbow(fi*.18+.03)*.55+.4;float shape=pRoundRect(d,vec2(.055,.061),.025);
      outColor=mix(outColor,tint*(.87+.13*clamp(d.y/.06+.5,0.,1.)),shape*.94);
      outColor=mix(outColor,vec3(1.),pRoundRect(d-vec2(-.023,.033),vec2(.012,.006),.005)*.7);
      float eyes=pCircle(d-vec2(-.019,.002),.004)+pCircle(d-vec2(.019,.002),.004);
      float smile=(1.-smoothstep(.0015,.0035,abs(length(d-vec2(0.,.004))-.018)))*(1.-step(-.008,d.y));
      outColor=mix(outColor,vec3(.23,.15,.29),clamp(eyes+smile,0.,1.)*shape);
    }
  }
  if(u_effect==126){float strip=uv.x+(uv.y-.5)*.16,index=floor(clamp(strip,0.,.999)*3.);vec2 local=vec2(fract(clamp(strip,0.,.999)*3.),uv.y);
    vec3 photo=wPhoto(local,u_aspect/3.);vec3 dark=index<.5?vec3(.12,.19,.34):(index<1.5?vec3(.28,.09,.28):vec3(.1,.31,.28));
    vec3 light=index<.5?vec3(1.,.78,.44):(index<1.5?vec3(1.,.7,.79):vec3(.81,1.,.86));outColor=pDuotone(photo,dark,light);
    float divider=1.-smoothstep(.006,.013,min(abs(strip-.3333),abs(strip-.6667)));outColor=mix(outColor,vec3(.99,.96,.86),divider);
  }
  if(u_effect==127){float rad=length(pp),angle=atan(pp.y,pp.x),sector=floor((angle+3.14159)*38.);float seed=wHash(vec2(sector,9.));
    float line=step(.61,seed)*(1.-smoothstep(.16+seed*.1,.23+seed*.17,rad));
    float rays=step(.68,fract((angle+3.14159)*38.))*smoothstep(.16+seed*.1,.39+seed*.17,rad);
    outColor=pComic(uv);outColor=mix(outColor,vec3(1.,.96,.74),smoothstep(.2,.75,rad)*.24);
    outColor=mix(outColor,vec3(.1,.08,.18),rays*.82);outColor+=vec3(.05,.025,0.)*line;
  }
  if(u_effect==128){vec2 grid=vec2(110.*u_aspect,110.);float column=floor(uv.x*grid.x);float start=.18+wHash(vec2(column,2.))*.38;
    float pull=smoothstep(start,start+.1,abs(uv.y-.5)*2.);float anchor=.5+sign(uv.y-.5)*start*.5;
    vec2 source=vec2((column+.5)/grid.x,mix(uv.y,anchor,pull));vec3 silk=sampleAt(source);
    silk=mix(silk,silk.gbr,.18*wHash(vec2(column,8.)));silk*=.8+.2*smoothstep(.04,.35,fract(uv.x*grid.x));outColor=mix(c,silk,pull*.94);
  }
  if(u_effect==129){float wave=uv.y*64.+sin(uv.x*17.)*1.5;float line=abs(fract(wave)-.5);float thickness=mix(.42,.055,y);
    vec3 ink=mix(vec3(.12,.12,.28),c*.58,.7);outColor=mix(vec3(.99,.95,.86),ink,1.-smoothstep(thickness,thickness+.035,line));
  }
  if(u_effect==130){float split=.58;vec2 local=uv;float panel=0.;
    if(uv.x<split){local.x=uv.x/split;}else{local=vec2((uv.x-split)/(1.-split),fract(uv.y*2.));panel=1.+floor(uv.y*2.);}
    float aspect=panel<.5?u_aspect*split:u_aspect*(1.-split)*2.;vec2 source=.5+(local-.5)*vec2(min(aspect/u_aspect,1.),min(u_aspect/aspect,1.));
    outColor=pComic(source);if(panel>.5)outColor=mix(outColor,pDuotone(outColor,vec3(.19,.1,.28),panel<1.5?vec3(1.,.81,.39):vec3(.51,.91,1.)),.65);
    float border=max(1.-smoothstep(.006,.012,abs(uv.x-split)),step(split,uv.x)*(1.-smoothstep(.006,.012,abs(uv.y-.5))));
    border=max(border,1.-smoothstep(.008,.014,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y))));outColor=mix(outColor,vec3(.99,.96,.86),border);
  }
  if(u_effect==131){vec2 cell=floor(uv*2.),local=fract(uv*2.)-.5;vec2 d=local*vec2(u_aspect,1.);float radius=min(u_aspect,1.)*.46;
    float dist=length(d)/radius;vec2 source=.5+wRotate((cell.x-cell.y)*.22)*d/vec2(u_aspect,1.)*(1.15-.38*min(dist,1.));
    vec3 photo=sampleAt(source);vec3 paper=mix(vec3(.96,.85,.66),vec3(.73,.88,.88),mod(cell.x+cell.y,2.));outColor=mix(paper*.91,vec3(.21,.25,.35),pCircle(d,radius+.009));
    outColor=mix(outColor,photo,pCircle(d,radius));outColor+=vec3(.24)*exp(-abs(length(d-vec2(-radius*.15,radius*.2))-radius*.68)*200.)*step(radius*.13,d.y)*pCircle(d,radius)*.35;
  }
  if(u_effect==132){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);float angle=atan(d.y,d.x),rad=length(d);float edge=.235+.028*cos(angle*12.)+.008*sin(pt*1.5);
    float inner=1.-smoothstep(edge-.016,edge-.012,rad),outer=1.-smoothstep(edge,edge+.003,rad);
    outColor=mix(c*.78+.08,vec3(.12,.075,.21),outer);vec3 hero=pComic(uv)*.83+vec3(.15,.1,.015);outColor=mix(outColor,hero,inner);
    float star=wStar((d-vec2(.25,.17))/.9,.035)+wStar(d-vec2(-.24,-.15),.027);outColor=mix(outColor,vec3(1.,.78,.16),min(star,1.));
  }
  if(u_effect==133){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);vec2 local=wRotate(-.23)*d;float inside=pTriangle(local/.43);
    vec2 offset=vec2(.04,-.016)/vec2(u_aspect,1.);vec2 source=u_focus+(uv-u_focus)*.73;
    vec3 prism=vec3(sampleAt(source+offset).r,sampleAt(source).g,sampleAt(source-offset).b);
    float rim=max(0.,pTriangle(local/.45)-pTriangle(local/.428));outColor=mix(outColor,prism*.91+.1,inside);outColor=mix(outColor,rainbow(local.y*1.2+.2)*.45+.55,rim*.95);
  }
  if(u_effect==134){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);vec2 halfSize=vec2(.19,.14);float inside=pRoundRect(d,halfSize,.023);
    float outside=pRoundRect(d,halfSize+.007,.03),glow=pRoundRect(d,halfSize+.024,.045);vec3 neon=mix(vec3(.23,.87,1.),vec3(1.,.36,.69),clamp(d.x/.38+.5,0.,1.));
    outColor=mix(vec3(y*.7+.05),c,inside);outColor+=neon*max(0.,glow-outside)*.25;outColor=mix(outColor,neon,max(0.,outside-inside));
    float cross=wLine(d,vec2(-.012,0.),vec2(.012,0.),.001)+wLine(d,vec2(0.,-.012),vec2(0.,.012),.001);outColor=mix(outColor,vec3(1.),clamp(cross,0.,1.)*.6);
  }
  if(u_effect==135){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);
    for(int i=0;i<6;i++){float fi=float(i),angle=fi*1.0472+pt*.22;vec2 center=vec2(cos(angle),sin(angle))*.19;vec2 local=wRotate(-angle)*(d-center);
      float petal=1.-smoothstep(.98,1.02,length(local/vec2(.105,.065)));float outer=1.-smoothstep(.98,1.02,length(local/vec2(.111,.071)));
      vec3 photo=wPhoto(.5+local/vec2(.24,.16),1.5);outColor=mix(outColor,rainbow(fi*.16+.1)*.55+.4,outer);outColor=mix(outColor,photo,petal);
    }outColor=mix(outColor,vec3(1.,.86,.37),pCircle(d,.04));
  }
  if(u_effect==136){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);float rad=length(d),angle=atan(d.y,d.x);float curl=angle+sin(rad*9.-pt*.65)*.32+pt*.1;
    float strand=abs(fract(curl*3.1831)-.5),width=.06+.13*smoothstep(0.,.6,rad);float ribbon=(1.-smoothstep(width,width+.025,strand))*smoothstep(.035,.09,rad);
    vec3 tint=rainbow(floor(curl*3.1831)*.1+pt*.02)*.65+.3;outColor=mix(c,tint,ribbon*.65);outColor=mix(outColor,vec3(1.,.97,.78),pCircle(d,.025));
  }
  if(u_effect==137){vec2 d=(uv-u_focus)*vec2(u_aspect,1.);float turn=cos(pt*.85),width=max(abs(turn),.055);vec2 local=vec2(d.x/width,d.y);local.y*=1.+d.x*.45;
    float shadow=pRoundRect(local-vec2(.016,-.016),vec2(.16,.21),.015);outColor=mix(c,c*.65,shadow*.6);
    float card=pRoundRect(local,vec2(.16,.21),.015),photo=pRoundRect(local-vec2(0.,.02),vec2(.142,.174),.004);vec2 source=.5+local/vec2(.32,.38);source.x=mix(1.-source.x,source.x,step(0.,turn));
    vec3 color=wPhoto(source,.8421);if(turn<0.)color=pDuotone(color,vec3(.22,.15,.43),vec3(1.,.77,.47));
    outColor=mix(outColor,vec3(.99,.96,.87),card);outColor=mix(outColor,color,photo*card);
  }
}
`;
