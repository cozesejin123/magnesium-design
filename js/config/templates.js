export const DECK_SHELL = {
  before: `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600;700&display=swap" rel="stylesheet">
<script type="application/json" id="speaker-notes">__NOTES__</script>
<style>
:root{--w:1280px;--h:720px;--gold:#D4A574;--bg:#FAFAF8;--text:#2A2A2A}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Inter',-apple-system,sans-serif;background:#0f0f0f;overflow:hidden;width:100%;height:100%}
html{height:100%}
.deck-viewport{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0f0f0f}
.deck-wrapper{position:relative;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.5)}
.deck{display:flex;flex-direction:column;transition:transform .5s cubic-bezier(.4,0,.2,1)}
.slide{width:var(--w);height:var(--h);flex-shrink:0;overflow:hidden;position:relative}
.slide-inner{width:100%;height:100%;display:flex;flex-direction:column;padding:48px 72px 36px 72px;justify-content:space-between}
.eyebrow{font-size:8px;font-weight:400;letter-spacing:5px;text-transform:uppercase;color:#B0ACA4}
.page-num{font-size:8px;font-weight:400;color:#C8C4BC;letter-spacing:2px}
.top-row{display:flex;justify-content:space-between;align-items:flex-start}
.title-block{border-bottom:1px solid #EEECE8;padding-bottom:18px}
.main-title{font-size:28px;font-weight:200;color:var(--text);letter-spacing:-0.5px;line-height:1.2}
.main-title .accent{color:var(--gold);font-weight:300}
.subtitle{font-size:11px;font-weight:300;color:#A0A09A;margin-top:6px;letter-spacing:.3px}
.metrics-row{flex:1;display:flex;align-items:center;justify-content:center;border-bottom:1px solid #EEECE8}
.metric{flex:1;text-align:center;padding:20px 16px;position:relative}
.metric::after{content:'';position:absolute;right:0;top:20%;height:60%;width:1px;background:#E0DCD6;opacity:.6}
.metric:last-child::after{display:none}
.metric-val{font-size:80px;font-weight:200;color:var(--text);letter-spacing:-5px;line-height:1}
.metric-val .dot{color:var(--gold);font-weight:300}
.metric-label{font-size:10px;font-weight:500;letter-spacing:3px;text-transform:uppercase;color:#888;margin-top:10px}
.metric-sub{font-size:9px;font-weight:300;color:#B8B4AE;margin-top:4px}
.section-title{font-size:22px;font-weight:200;color:var(--text);letter-spacing:-0.5px}
.section-body{flex:1;display:flex;align-items:center;gap:48px;padding:28px 0}
.body-text{flex:1;font-size:11px;font-weight:300;line-height:2;color:#666}
.body-visual{flex:1;display:flex;align-items:center;justify-content:center}
.highlight-box{border:1px solid #E8E4DE;border-radius:8px;padding:28px;text-align:center;background:#fff}
.highlight-num{font-size:56px;font-weight:200;color:var(--gold);letter-spacing:-3px}
.highlight-label{font-size:10px;color:#999;margin-top:6px;letter-spacing:2px}
.bottom-row{display:flex;justify-content:space-between;align-items:flex-end;padding-top:14px;border-top:1px solid #F0EDE8}
.insight{font-size:10px;font-weight:300;color:#999;max-width:420px;line-height:1.8}
.brand-mark{display:flex;align-items:center;gap:12px;font-size:8px;color:#C8C4BC;letter-spacing:3px}
.brand-line{width:24px;height:1px;background:var(--gold);opacity:.6}
.nav-bar{position:fixed;bottom:0;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:16px;padding:12px;z-index:100;pointer-events:none}
.nav-bar>*{pointer-events:auto}
.nav-btn{width:36px;height:36px;border:1px solid rgba(255,255,255,.3);border-radius:50%;background:rgba(0,0,0,.5);color:#fff;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .2s}
.nav-btn:hover{background:rgba(0,0,0,.8);border-color:var(--gold)}
.slide-indicator{color:#888;font-size:11px;font-weight:300;letter-spacing:1px}
.click-zone{position:fixed;top:0;bottom:0;width:15%;cursor:pointer;z-index:50}
.click-zone.left{left:0}.click-zone.right{right:0}
.notes-panel{position:fixed;top:0;right:0;width:280px;height:100%;background:rgba(20,20,20,.95);color:#ccc;z-index:200;transform:translateX(100%);transition:transform .3s;padding:20px;font-size:12px;line-height:1.8;overflow-y:auto}
.notes-panel.open{transform:translateX(0)}
.notes-panel h3{font-size:13px;color:var(--gold);margin-bottom:12px;font-weight:400}
.notes-toggle{position:fixed;top:12px;right:12px;z-index:210;font-size:11px;color:#888;background:rgba(0,0,0,.5);border:1px solid #444;border-radius:4px;padding:4px 10px;cursor:pointer}
@media print{
  @page{size:1280px 720px;margin:0}
  html,body{background:#fff!important;overflow:visible!important;height:auto!important}
  .deck-viewport{width:auto!important;height:auto!important;background:#fff!important}
  .deck-wrapper{overflow:visible!important;box-shadow:none!important}
  .deck{transform:none!important}
  .slide{display:flex!important;page-break-after:always}
  .nav-bar,.click-zone,.notes-toggle,.notes-panel{display:none!important}
}
</style></head>
<body>
<div class="deck-viewport"><div class="deck-wrapper"><div class="deck" id="deck">`,

  after: (total) => `</div></div></div>
<button class="notes-toggle" id="notesToggle" title="演讲者备注">📝 Notes</button>
<div class="notes-panel" id="notesPanel"><h3>Speaker Notes</h3><p id="notesContent"></p></div>
<div class="click-zone left" id="clickLeft"></div>
<div class="click-zone right" id="clickRight"></div>
<nav class="nav-bar">
  <button class="nav-btn" id="btnPrev">←</button>
  <span class="slide-indicator" id="indicator">1 / ${total}</span>
  <button class="nav-btn" id="btnNext">→</button>
</nav>
<script>
(function(){
var cur=0,slides=document.querySelectorAll('.slide'),total=slides.length;
var deck=document.getElementById('deck'),ind=document.getElementById('indicator');
var notes=JSON.parse((document.getElementById('speaker-notes')||{textContent:'[]'}).textContent||'[]');
var storageKey='deck-'+location.pathname.replace(/\\//g,'_');
function resize(){
  var s=Math.min(window.innerWidth/1280,window.innerHeight/720);
  deck.parentElement.style.width=(1280*s)+'px';
  deck.parentElement.style.height=(720*s)+'px';
  deck.style.transform='translateY('+(-cur*720*s)+'px)';
  ind.textContent=(cur+1)+' / '+total;
  if(notes[cur]) document.getElementById('notesContent').textContent=notes[cur];
}
function goSlide(n){
  if(n<0||n>=total) return;
  cur=n;resize();
  try{localStorage.setItem(storageKey,String(cur));}catch(e){}
  try{if(location.hash!=='#'+(cur+1)) history.replaceState(null,'','#'+(cur+1));}catch(e){}
}
try{var v=parseInt(localStorage.getItem(storageKey));if(!isNaN(v)&&v>=0&&v<total) cur=v;}catch(e){}
var m=location.hash.match(/^#(\d+)$/);
if(m){var i=parseInt(m[1])-1;if(i>=0&&i<total) cur=i;}
document.addEventListener('keydown',function(e){
  if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA') return;
  switch(e.key){
    case 'ArrowRight':case ' ':case 'PageDown': e.preventDefault();goSlide(cur+1);break;
    case 'ArrowLeft':case 'PageUp': e.preventDefault();goSlide(cur-1);break;
    case 'Home': e.preventDefault();goSlide(0);break;
    case 'End': e.preventDefault();goSlide(total-1);break;
    case 'p':case 'P': window.print();break;
    default:if(e.key>='1'&&e.key<='9'){var n=parseInt(e.key)-1;if(n<total){e.preventDefault();goSlide(n);}}
  }
});
document.getElementById('btnPrev').addEventListener('click',function(){goSlide(cur-1)});
document.getElementById('btnNext').addEventListener('click',function(){goSlide(cur+1)});
document.getElementById('clickLeft').addEventListener('click',function(){goSlide(cur-1)});
document.getElementById('clickRight').addEventListener('click',function(){goSlide(cur+1)});
var nOpen=false;
document.getElementById('notesToggle').addEventListener('click',function(){nOpen=!nOpen;document.getElementById('notesPanel').classList.toggle('open',nOpen)});
var tsY=0;
document.addEventListener('touchstart',function(e){tsY=e.touches[0].clientY});
document.addEventListener('touchend',function(e){var dy=tsY-e.changedTouches[0].clientY;if(Math.abs(dy)>50) goSlide(cur+(dy>0?1:-1))});
window.addEventListener('resize',resize);resize();
})();
</script>
</body></html>`
};

export const ANIMATED_DECK_SHELL = {
  before: `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600;700&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/animejs@4.4.1/dist/bundles/anime.umd.min.js"></script>
<script type="application/json" id="speaker-notes">__NOTES__</script>
<style>
:root{--w:1280px;--h:720px;--gold:#D4A574;--bg:#FAFAF8;--text:#2A2A2A}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Inter',-apple-system,sans-serif;background:#0f0f0f;overflow:hidden;width:100%;height:100%}
html{height:100%}
.deck-viewport{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0f0f0f}
.deck-wrapper{position:relative;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.5)}
.deck{position:relative;width:var(--w);height:var(--h)}
.slide{width:var(--w);height:var(--h);position:absolute;top:0;left:0;display:none;opacity:0;overflow:hidden}
.slide.active{display:flex;opacity:1}
.slide-inner{width:100%;height:100%;display:flex;flex-direction:column;padding:48px 72px 36px 72px;justify-content:space-between}
.eyebrow{font-size:8px;font-weight:400;letter-spacing:5px;text-transform:uppercase;color:#B0ACA4}
.page-num{font-size:8px;font-weight:400;color:#C8C4BC;letter-spacing:2px}
.top-row{display:flex;justify-content:space-between;align-items:flex-start}
.title-block{border-bottom:1px solid #EEECE8;padding-bottom:18px}
.main-title{font-size:28px;font-weight:200;color:var(--text);letter-spacing:-0.5px;line-height:1.2}
.main-title .accent{color:var(--gold);font-weight:300}
.subtitle{font-size:11px;font-weight:300;color:#A0A09A;margin-top:6px;letter-spacing:.3px}
.metrics-row{flex:1;display:flex;align-items:center;justify-content:center;border-bottom:1px solid #EEECE8}
.metric{flex:1;text-align:center;padding:20px 16px;position:relative}
.metric::after{content:'';position:absolute;right:0;top:20%;height:60%;width:1px;background:#E0DCD6;opacity:.6}
.metric:last-child::after{display:none}
.metric-val{font-size:80px;font-weight:200;color:var(--text);letter-spacing:-5px;line-height:1}
.metric-val .dot{color:var(--gold);font-weight:300}
.metric-label{font-size:10px;font-weight:500;letter-spacing:3px;text-transform:uppercase;color:#888;margin-top:10px}
.metric-sub{font-size:9px;font-weight:300;color:#B8B4AE;margin-top:4px}
.section-title{font-size:22px;font-weight:200;color:var(--text);letter-spacing:-0.5px}
.section-body{flex:1;display:flex;align-items:center;gap:48px;padding:28px 0}
.body-text{flex:1;font-size:11px;font-weight:300;line-height:2;color:#666}
.body-visual{flex:1;display:flex;align-items:center;justify-content:center}
.highlight-box{border:1px solid #E8E4DE;border-radius:8px;padding:28px;text-align:center;background:#fff}
.highlight-num{font-size:56px;font-weight:200;color:var(--gold);letter-spacing:-3px}
.highlight-label{font-size:10px;color:#999;margin-top:6px;letter-spacing:2px}
.bottom-row{display:flex;justify-content:space-between;align-items:flex-end;padding-top:14px;border-top:1px solid #F0EDE8}
.insight{font-size:10px;font-weight:300;color:#999;max-width:420px;line-height:1.8}
.brand-mark{display:flex;align-items:center;gap:12px;font-size:8px;color:#C8C4BC;letter-spacing:3px}
.brand-line{width:24px;height:1px;background:var(--gold);opacity:.6}
.anim-controls{position:fixed;bottom:0;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:12px;padding:14px 20px;z-index:100;background:rgba(0,0,0,.85);border-top:1px solid rgba(255,255,255,.1)}
.anim-btn{width:38px;height:38px;border:1px solid rgba(255,255,255,.25);border-radius:50%;background:rgba(255,255,255,.08);color:#fff;font-size:15px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .2s;flex-shrink:0}
.anim-btn:hover:not(:disabled){background:rgba(255,255,255,.18);border-color:var(--gold)}
.anim-btn:disabled{opacity:.3;cursor:not-allowed}
.anim-btn.recording{background:rgba(239,68,68,.5);border-color:#EF4444;animation:pulse 1s infinite}
@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,.4)}50%{box-shadow:0 0 0 8px rgba(239,68,68,0)}}
.anim-label{color:#888;font-size:10px;letter-spacing:1px;text-transform:uppercase;flex-shrink:0}
.anim-slider{-webkit-appearance:none;width:80px;height:4px;border-radius:2px;background:rgba(255,255,255,.2);outline:none;flex-shrink:0}
.anim-slider::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:var(--gold);cursor:pointer}
.anim-speed{color:#999;font-size:10px;min-width:30px;text-align:center;flex-shrink:0}
.anim-check{display:flex;align-items:center;gap:4px;color:#888;font-size:10px;cursor:pointer;flex-shrink:0;user-select:none}
.anim-check input{accent-color:var(--gold);cursor:pointer}
.recording-toast{position:fixed;top:20px;left:50%;transform:translateX(-50%);background:rgba(239,68,68,.9);color:#fff;padding:8px 20px;border-radius:20px;font-size:12px;z-index:300;display:none;align-items:center;gap:8px;letter-spacing:1px}
.recording-toast .rec-dot{width:8px;height:8px;border-radius:50%;background:#fff;animation:pulse 1s infinite}
.progress-bar{position:fixed;top:0;left:0;height:2px;background:var(--gold);z-index:200;transition:width .3s;opacity:.7}
</style></head>
<body>
<div class="deck-viewport"><div class="deck-wrapper"><div class="deck" id="deck">`,

  after: (total) => `</div></div></div>
<div class="progress-bar" id="progressBar" style="width:0%"></div>
<div class="recording-toast" id="recToast"><span class="rec-dot"></span>录制中... <span id="recTimer">00:00</span></div>
<div class="anim-controls" id="animControls">
	<button class="anim-btn" id="btnPlay" title="自动播放">▶</button>
	<button class="anim-btn" id="btnStop" title="停止" disabled>⏹</button>
	<span class="anim-label">速度</span>
	<input type="range" class="anim-slider" id="speedSlider" min="0.5" max="2" step="0.1" value="1">
	<span class="anim-speed" id="speedLabel">1.0x</span>
	<label class="anim-check"><input type="checkbox" id="chkLoop"> 循环</label>
	<span class="anim-label" style="margin-left:4px">│</span>
	<button class="anim-btn" id="btnRecordAnimated" title="录制视频">⏺</button>
	<button class="anim-btn" id="btnPrev" title="上一页">←</button>
	<span style="color:#888;font-size:11px;min-width:55px;text-align:center" id="slideIndicator">1 / ${total}</span>
	<button class="anim-btn" id="btnNext" title="下一页">→</button>
</div>
<script>
(function(){
var slides=[],cur=0,total=${total},autoPlaying=false,loopMode=false,speed=1,timeout=null,recorder=null,stream=null,chunks=[],recStart=0,recTimer=null;

function init(){
	slides=Array.from(document.querySelectorAll('.slide'));
	total=slides.length;
	if(!slides.length) return;
	for(var i=0;i<slides.length;i++){slides[i].style.display='none';slides[i].style.opacity='0'}
	goSlide(0);
	resize();
}
function killAnims(){
	if(typeof anime==='undefined') return;
	try{anime.running.forEach(function(a){a.pause()})}catch(e){}
}
function playSlideAnim(idx){
	var slide=slides[idx];if(!slide) return 4000;
	killAnims();
	var animEl=slide.querySelector('.slide-anim');
	var holdTime=4000;
	if(animEl&&anime){
		try{
			var config=JSON.parse(animEl.textContent||'{}');
			holdTime=(config.holdTime||4000)/speed;
			var anims=config.animations||[];
			var maxEnd=0;
			anims.forEach(function(a){
				var targets=slide.querySelectorAll(a.target);
				if(!targets.length) return;
				var delay=(a.delay||0)/speed;
				var dur=((a.props&&a.props.duration)||800)/speed;
				var endTime=delay+dur;
				if(endTime>maxEnd) maxEnd=endTime;
				try{
					if(a.stagger&&targets.length>1){
						targets.forEach(function(el,i){
							var p=JSON.parse(JSON.stringify(a.props||{}));
							p.delay=delay+i*a.stagger/speed;p.duration=dur;
							anime.animate(el,p);
						});
					}else{
						var p=JSON.parse(JSON.stringify(a.props||{}));
						p.delay=delay;p.duration=dur;
						anime.animate(targets,p);
					}
				}catch(e){}
			});
			holdTime=Math.max(holdTime,maxEnd+600/speed);
		}catch(e){}
	}
	return holdTime;
}
function goSlide(n){
	if(n<0||n>=total) return;
	var prev=slides[cur],next=slides[n];
	killAnims();
	if(prev&&prev!==next){
		anime.animate(prev,{opacity:[1,0],duration:350/speed,easing:'easeInQuad',complete:function(){prev.style.display='none';prev.classList.remove('active')}});
	}
	next.style.display='flex';next.classList.add('active');
	anime.animate(next,{opacity:[0,1],duration:350/speed,easing:'easeOutQuad',complete:function(){playSlideAnim(n)}});
	cur=n;updateUI();
}
function updateUI(){
	var pct=total>1?Math.round(cur/(total-1)*100):100;
	document.getElementById('progressBar').style.width=pct+'%';
	document.getElementById('slideIndicator').textContent=(cur+1)+' / '+total;
	document.getElementById('btnPrev').disabled=cur===0;
	document.getElementById('btnNext').disabled=cur===total-1;
}
function autoPlay(){
	autoPlaying=true;loopMode=document.getElementById('chkLoop').checked;
	document.getElementById('btnPlay').textContent='⏸';document.getElementById('btnPlay').title='暂停';
	document.getElementById('btnStop').disabled=false;
	goSlide(cur);setTimeout(function(){playCurrentAndAdvance()},400/speed);
}
function playCurrentAndAdvance(){
	if(!autoPlaying) return;
	var holdTime=playSlideAnim(cur);
	timeout=setTimeout(function(){
		if(!autoPlaying) return;
		if(cur<total-1){
			goSlide(cur+1);
			setTimeout(function(){if(autoPlaying) playCurrentAndAdvance()},400/speed);
		}else if(loopMode){
			goSlide(0);
			setTimeout(function(){if(autoPlaying) playCurrentAndAdvance()},400/speed);
		}else{
			autoPlaying=false;updateAutoUI();
			if(recorder&&recorder.state==='recording') stopRecording();
		}
	},holdTime);
}
function stopAutoPlay(){
	autoPlaying=false;clearTimeout(timeout);
	updateAutoUI();
}
function updateAutoUI(){
	document.getElementById('btnPlay').textContent='▶';document.getElementById('btnPlay').title='自动播放';
	document.getElementById('btnStop').disabled=true;
}
function startRecording(){
	if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia){
		alert('您的浏览器不支持屏幕录制。\\n请使用 Chrome/Edge，或手动用屏幕录制软件录制自动播放。');
		return;
	}
	document.getElementById('btnRecordAnimated').classList.add('recording');
	document.getElementById('btnRecordAnimated').textContent='⏹';
	document.getElementById('recToast').style.display='flex';
	navigator.mediaDevices.getDisplayMedia({video:{width:1280,height:720,frameRate:30},audio:false})
	.then(function(s){
		stream=s;chunks=[];
		var mime='video/webm;codecs=vp9';
		if(!MediaRecorder.isTypeSupported(mime)) mime='video/webm;codecs=vp8';
		if(!MediaRecorder.isTypeSupported(mime)) mime='video/webm';
		recorder=new MediaRecorder(s,{mimeType:mime,videoBitsPerSecond:3000000});
		recorder.ondataavailable=function(e){if(e.data.size>0) chunks.push(e.data)};
		recorder.onstop=function(){
			var blob=new Blob(chunks,{type:mime});
			var url=URL.createObjectURL(blob);
			var a=document.createElement('a');a.href=url;a.download='magnesium-video-'+new Date().toISOString().slice(0,10)+'.webm';
			document.body.appendChild(a);a.click();document.body.removeChild(a);
			setTimeout(function(){URL.revokeObjectURL(url)},5000);
			s.getTracks().forEach(function(t){t.stop()});
			document.getElementById('btnRecordAnimated').classList.remove('recording');
			document.getElementById('btnRecordAnimated').textContent='⏺';
			document.getElementById('recToast').style.display='none';
			if(recTimer){clearInterval(recTimer);recTimer=null}
			recorder=null;stream=null;
		};
		recorder.start();
		recStart=Date.now();
		recTimer=setInterval(function(){
			var elapsed=Math.floor((Date.now()-recStart)/1000);
			var min=Math.floor(elapsed/60),sec=elapsed%60;
			document.getElementById('recTimer').textContent=(min<10?'0':'')+min+':'+(sec<10?'0':'')+sec;
		},1000);
		cur=total-1;goSlide(0);
		setTimeout(function(){autoPlay()},500/speed);
	})
	.catch(function(e){
		document.getElementById('btnRecordAnimated').classList.remove('recording');
		document.getElementById('btnRecordAnimated').textContent='⏺';
		document.getElementById('recToast').style.display='none';
		if(e.name!=='AbortError') alert('录制失败: '+e.message+'\\n\\n请允许屏幕录制权限后重试。');
	});
}
function stopRecording(){
	if(recorder&&recorder.state==='recording') recorder.stop();
	stopAutoPlay();
}
function resize(){
	var s=Math.min(window.innerWidth/1280,window.innerHeight/720);
	document.querySelector('.deck-wrapper').style.width=(1280*s)+'px';
	document.querySelector('.deck-wrapper').style.height=(720*s)+'px';
	document.querySelector('.deck').style.transform='scale('+s+')';
	document.querySelector('.deck').style.transformOrigin='top left';
}
document.getElementById('btnPlay').addEventListener('click',function(){autoPlaying?stopAutoPlay():autoPlay()});
document.getElementById('btnStop').addEventListener('click',stopAutoPlay);
document.getElementById('btnPrev').addEventListener('click',function(){stopAutoPlay();goSlide(cur-1)});
document.getElementById('btnNext').addEventListener('click',function(){stopAutoPlay();goSlide(cur+1)});
document.getElementById('btnRecordAnimated').addEventListener('click',function(){
	if(recorder&&recorder.state==='recording'){stopRecording();return}
	startRecording();
});
document.getElementById('speedSlider').addEventListener('input',function(){
	speed=parseFloat(this.value);
	document.getElementById('speedLabel').textContent=speed.toFixed(1)+'x';
});
document.addEventListener('keydown',function(e){
	if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA') return;
	switch(e.key){
		case 'ArrowRight':case ' ':case 'PageDown':e.preventDefault();stopAutoPlay();goSlide(cur+1);break;
		case 'ArrowLeft':case 'PageUp':e.preventDefault();stopAutoPlay();goSlide(cur-1);break;
		case 'Home':e.preventDefault();stopAutoPlay();goSlide(0);break;
		case 'End':e.preventDefault();stopAutoPlay();goSlide(total-1);break;
		case 'p':case 'P':if(!autoPlaying){autoPlay()}else{stopAutoPlay()};break;
	}
});
var tsY=0;
document.addEventListener('touchstart',function(e){tsY=e.touches[0].clientY});
document.addEventListener('touchend',function(e){var dy=tsY-e.changedTouches[0].clientY;if(Math.abs(dy)>50){stopAutoPlay();goSlide(cur+(dy>0?1:-1))}});
window.addEventListener('resize',resize);
init();
})();
</script>
</body></html>`
};
