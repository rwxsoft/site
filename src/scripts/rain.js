// Retro rain: drawn on a tiny canvas (PX screen pixels per rain pixel), no anti-aliasing,
// a fixed palette, a stepped 12 fps tick, and little pixel splashes along the bottom.
(function(){
  var cv=document.getElementById('rain'),ctx=cv.getContext('2d'),root=document.documentElement;
  var PX=4,FPS=12,W,H,drops=[],splash=[],tick=0,acc=0,last=0;
  var still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function mk(init){var near=Math.random()<.35;return{x:Math.floor(Math.random()*(W+20)),y:init?Math.floor(Math.random()*H):-6,near:near,len:near?4:2,v:near?3:2}}
  function size(){
    W=Math.ceil(innerWidth/PX);H=Math.ceil(innerHeight/PX);cv.width=W;cv.height=H;
    drops=[];splash=[];
    for(var i=0,n=Math.round(W*H/260);i<n;i++)drops.push(mk(true));
    draw();
  }
  function step(){
    tick++;
    for(var i=0;i<drops.length;i++){
      var d=drops[i];d.y+=d.v;if(d.near||tick%2)d.x-=1;
      if(d.y>=H){
        if(d.near&&Math.random()<.6)splash.push({x:d.x,t:0});
        drops[i]=mk(false);
      }
    }
    for(var j=splash.length-1;j>=0;j--){if(++splash[j].t>3)splash.splice(j,1)}
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    var far='#4b3a80',near='#b69cf5';
    for(var i=0;i<drops.length;i++){
      var d=drops[i];ctx.fillStyle=d.near?near:far;
      for(var k=0;k<d.len;k++)ctx.fillRect(d.x+(k>>1),d.y-k,1,1);
    }
    ctx.fillStyle=near;
    for(var s=0;s<splash.length;s++){
      var p=splash[s],t=p.t;
      if(t===0)ctx.fillRect(p.x,H-1,1,1);
      else{ctx.fillRect(p.x-t,H-1-t,1,1);ctx.fillRect(p.x+t,H-1-t,1,1)}
    }
  }
  function frame(ts){
    acc+=Math.min((ts-last)/1000,.25);last=ts;
    if(acc>=1/FPS){acc=0;if(!document.hidden&&root.dataset.rain!=='off'){step();draw()}}
    requestAnimationFrame(frame);
  }
  size();
  addEventListener('resize',size);
  if(still)document.addEventListener('optionchange',draw);
  else requestAnimationFrame(function(ts){last=ts;requestAnimationFrame(frame)});
})();
