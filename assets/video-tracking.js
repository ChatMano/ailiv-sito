(function(){
  'use strict';
  const debug=new URLSearchParams(location.search).get('video_debug')==='1';
  const players=document.querySelectorAll('[data-video-player]');
  players.forEach(root=>{
    const video=root.querySelector('video');
    let pending=false,started=false,completed=false,ended=false,reported=0;
    const milestones=new Set();
    function watched(){let seconds=0;for(let i=0;i<video.played.length;i++)seconds+=video.played.end(i)-video.played.start(i);return seconds;}
    function emit(name,extra={}){
      if(typeof window.gtag!=='function')return;
      const source=new URL(video.dataset.src,location.href);
      const detail={video_id:root.dataset.videoId,video_title:root.dataset.videoTitle,video_placement:root.dataset.videoPlacement,video_provider:'self_hosted',video_url:source.origin+source.pathname,video_current_time:Math.round(video.currentTime||0),video_duration:Math.round(Number.isFinite(video.duration)?video.duration:0),...extra};
      if(debug)detail.debug_mode=true;
      try{window.gtag('event',name,detail);}catch(_){}
    }
    function flush(){
      const seconds=watched(),delta=seconds-reported;
      if(delta>=.1){reported=seconds;emit('video_watch',{watch_seconds:Math.round(delta*100)/100});}
    }
    root.addEventListener('ailiv:video-intent',event=>{
      pending=true;const d=event.detail;
      emit(d.action==='chapter'?'video_chapter_select':'video_play_click',{play_trigger:d.trigger,chapter_id:d.chapter||'none',video_current_time:Math.round(d.time)});
    });
    root.addEventListener('ailiv:video-settled',event=>{pending=false;if(!event.detail.ok&&!event.detail.cancelled)emit('video_play_error');});
    video.addEventListener('play',()=>{if(!pending)emit('video_play_click',{play_trigger:'native_controls',chapter_id:'none'});pending=false;});
    video.addEventListener('playing',()=>{if(!started){started=true;emit('video_start');}});
    video.addEventListener('timeupdate',()=>{
      if(!Number.isFinite(video.duration)||!video.duration||video.seeking)return;
      const percent=watched()/video.duration*100;
      [25,50,75].forEach(p=>{if(percent>=p&&!milestones.has(p)){milestones.add(p);emit('video_progress',{video_percent:p});}});
    });
    video.addEventListener('pause',flush);
    video.addEventListener('ended',()=>{
      flush();if(!ended){ended=true;emit('video_end');}
      // Reaching the ending via a chapter is not equivalent to watching the film.
      if(!completed&&video.duration&&watched()/video.duration>=.95){completed=true;emit('video_complete',{video_percent:100});}
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
    window.addEventListener('pagehide',flush);
  });
})();
