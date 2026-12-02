(function(){
  // Third-party embeds load only after a click; local ones (data-trusted) load straight away.
  document.querySelectorAll('.embed').forEach(function(el){
    function load(){
      if(el.dataset.loaded)return;el.dataset.loaded='1';
      var f=document.createElement('iframe');
      f.src=el.dataset.src;f.title=el.dataset.title;f.loading='lazy';f.referrerPolicy='no-referrer';
      f.setAttribute('sandbox',el.dataset.trusted==='true'?'allow-scripts':'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
      f.style.height=el.dataset.height+'px';
      el.textContent='';el.appendChild(f);
    }
    if(el.dataset.trusted==='true')load();else el.addEventListener('click',load);
  });
  // Options box: CRT and rain. Values live on <html data-*> and in localStorage.
  var root=document.documentElement,choices={crt:['on','off'],rain:['on','off']};
  document.querySelectorAll('[data-opt]').forEach(function(b){
    var k=b.dataset.opt;
    function label(){b.textContent=b.dataset.label+': '+root.dataset[k]}
    label();
    b.addEventListener('click',function(){
      var list=choices[k],n=list[(list.indexOf(root.dataset[k])+1)%list.length];
      root.dataset[k]=n;try{localStorage.setItem(k,n)}catch(e){}
      label();document.dispatchEvent(new Event('optionchange'));
    });
  });
})();
