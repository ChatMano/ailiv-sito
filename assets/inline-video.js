(function(){
  'use strict';
  const players=[...document.querySelectorAll('[data-video-player]')];
  const videos=players.map(root=>root.querySelector('video'));
  players.forEach(root=>{
    const video=root.querySelector('video'),status=root.querySelector('[data-video-status]');
    const chapters=[...root.querySelectorAll('[data-video-chapter]')];
    let requestedTime=null,request=0,failedRequest=0;
    video.setAttribute('aria-hidden','true');
    function setStatus(text){if(status)status.textContent=text;}
    function currentChapter(){
      const ordered=chapters.slice().sort((a,b)=>Number(a.dataset.time)-Number(b.dataset.time));
      let active=null;ordered.forEach(b=>{if(video.currentTime>=Number(b.dataset.time))active=b;});
      chapters.forEach(b=>{if(b===active)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
    }
    function seek(){
      if(requestedTime===null||!video.readyState)return;
      video.currentTime=Math.min(requestedTime,Number.isFinite(video.duration)?Math.max(0,video.duration-.1):requestedTime);
      requestedTime=null;currentChapter();
    }
    function failed(id,error){
      if(!id||id!==request||id===failedRequest)return;
      failedRequest=id;
      root.classList.remove('video-loading');root.removeAttribute('aria-busy');
      if(error?.name==='AbortError'){
        setStatus('');root.dispatchEvent(new CustomEvent('ailiv:video-settled',{detail:{ok:false,cancelled:true}}));return;
      }
      setStatus('Il video non è partito. Puoi riprovare con Play o scegliere un capitolo.');
      if(video.error){video.removeAttribute('src');video.load();root.classList.remove('video-started');video.controls=false;video.setAttribute('aria-hidden','true');}
      root.dispatchEvent(new CustomEvent('ailiv:video-settled',{detail:{ok:false}}));
    }
    function start(time,button){
      const id=++request;requestedTime=Number(time)||0;
      root.dispatchEvent(new CustomEvent('ailiv:video-intent',{detail:{action:button.hasAttribute('data-video-chapter')?'chapter':'play',trigger:button.dataset.playTrigger||'chapter',time:requestedTime,chapter:button.dataset.videoChapter||''}}));
      videos.forEach(other=>{if(other!==video)other.pause();});
      root.classList.add('video-loading');root.setAttribute('aria-busy','true');setStatus('Caricamento del video…');
      if(!video.getAttribute('src')){video.src=video.dataset.src;video.load();}
      seek();video.controls=true;video.removeAttribute('aria-hidden');
      video.play().then(()=>{
        if(id!==request)return;root.dispatchEvent(new CustomEvent('ailiv:video-settled',{detail:{ok:true}}));
        if(button.classList.contains('video-cover-ui'))video.focus({preventScroll:true});
      }).catch(error=>failed(id,error));
    }
    root.querySelectorAll('[data-video-play],[data-video-chapter]').forEach(button=>button.addEventListener('click',()=>start(button.dataset.videoPlay??button.dataset.time,button)));
    video.addEventListener('loadedmetadata',seek);
    video.addEventListener('playing',()=>{
      videos.forEach(other=>{if(other!==video)other.pause();});
      root.classList.add('video-started');root.classList.remove('video-loading');root.removeAttribute('aria-busy');setStatus('');
    });
    video.addEventListener('waiting',()=>{if(!video.paused)setStatus('Caricamento del video…');});
    video.addEventListener('timeupdate',currentChapter);video.addEventListener('seeked',currentChapter);
    video.addEventListener('pause',()=>{root.classList.remove('video-loading');root.removeAttribute('aria-busy');setStatus('');});
    video.addEventListener('ended',()=>setStatus('Puoi rivedere il video o scegliere un altro capitolo.'));
    video.addEventListener('error',()=>failed(request));
    // Preserve native scrolling. Out-of-view videos pause, and never resume automatically.
    if('IntersectionObserver' in window)new IntersectionObserver(entries=>{if(!entries[0].isIntersecting&&!video.paused)video.pause();},{threshold:0}).observe(video);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)videos.forEach(video=>video.pause());});
})();
