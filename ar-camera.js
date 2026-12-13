'use strict';
// Real image tracking only. No QR code, simulated success, or upload of camera frames.
(()=>{
 const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
 const session=params.get('session'),expected=Number(params.get('expected')),count=Number(params.get('count'));
 const MIND_FILE='./targets.mind?v=102';
 let scene=null,system=null,ready=false,finished=false,stopped=false,current=new Set(),messageTimer=0,bootTimer=0,fetchController=null;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const send=(type,extra={})=>{if(parent!==window)parent.postMessage({type,session,...extra},location.origin)};
 function message(text,error=false){$('message').classList.remove('fading');$('message').textContent=text;$('message').dataset.error=String(error)}
 function stop(){if(stopped)return;stopped=true;ready=false;clearTimeout(bootTimer);clearTimeout(messageTimer);fetchController?.abort();current.clear();try{system?.stop()}catch{};for(const video of document.querySelectorAll('video')){try{video.srcObject?.getTracks().forEach(t=>t.stop());video.pause();video.srcObject=null}catch{}}}
 function back(){finished=true;stop();send('cx-ar-back')}
 function fail(msg){if(finished)return;stop();$('submit').disabled=true;message(msg,true)}
 function status(){if(!ready||finished||stopped)return;message(current.size===1?'已辨識到照片，請按「送出答案」確認。':current.size>1?'請一次對準一張照片。':'請將找到的老照片對準鏡頭。')}
 function resetStatusSoon(){clearTimeout(messageTimer);messageTimer=setTimeout(()=>{messageTimer=0;status()},1100)}
 function submit(){if(!ready||finished||stopped)return;clearTimeout(messageTimer);if(current.size!==1){message(current.size?'請一次對準一張照片。':'尚未辨識到照片，請再試一次。');resetStatusSoon();return}
  const index=[...current][0];if(index!==expected){message('可惜，不是這張！');resetStatusSoon();return}
  finished=true;$('submit').disabled=true;$('back').disabled=true;$('successOverlay').hidden=false;
  setTimeout(()=>{$('successOverlay').classList.add('fading');setTimeout(()=>{stop();send('cx-ar-answer',{index})},reduced()?0:400)},reduced()?300:1100);
 }
 $('submit').onclick=submit;$('back').onclick=back;
 window.addEventListener('pagehide',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden&&!finished)back()});
 function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('相機元件載入失敗'));document.head.append(s)})}
 async function boot(){
  if(parent===window||!session||!params.has('expected')||!params.has('count')||!Number.isInteger(expected)||!Number.isInteger(count)||count<1||count>200||expected<0||expected>=count){fail('請從遊戲中的 Go Find 開啟尋影相機。');return}
  if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){fail('請使用支援相機的 HTTPS 瀏覽器開啟遊戲。');return}
  bootTimer=setTimeout(()=>fail('相機啟動逾時，請回上頁後再試。'),45000);
  try{
   fetchController=new AbortController();const res=await fetch(MIND_FILE,{method:'HEAD',cache:'no-cache',signal:fetchController.signal});if(!res.ok||/text\/html/i.test(res.headers.get('content-type')||'')){fail('尚未載入照片辨識檔，請通知館員。');return}
   await script('https://aframe.io/releases/1.5.0/aframe.min.js');if(stopped)return;
   await script('https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js');if(stopped)return;
   if(!window.AFRAME?.systems['mindar-image-system'])throw Error('MindAR 無法載入');
   scene=document.createElement('a-scene');scene.setAttribute('embedded','');scene.setAttribute('mindar-image',`imageTargetSrc: ${MIND_FILE}; autoStart: false; maxTrack: 1; uiLoading: no; uiScanning: no; uiError: no`);scene.setAttribute('vr-mode-ui','enabled: false');scene.setAttribute('device-orientation-permission-ui','enabled: false');scene.setAttribute('renderer','colorManagement: true; alpha: true');
   const camera=document.createElement('a-camera');camera.setAttribute('position','0 0 0');camera.setAttribute('look-controls','enabled: false');camera.setAttribute('wasd-controls','enabled: false');scene.append(camera);
   for(let i=0;i<count;i++){const entity=document.createElement('a-entity');entity.setAttribute('mindar-image-target',`targetIndex: ${i}`);entity.addEventListener('targetFound',()=>{if(!finished&&!stopped){current.add(i);if(!messageTimer)status()}});entity.addEventListener('targetLost',()=>{current.delete(i);if(!messageTimer)status()});scene.append(entity)}
   scene.addEventListener('arReady',()=>{if(stopped){try{system?.stop()}catch{};return}clearTimeout(bootTimer);ready=true;$('submit').disabled=false;status()});
   scene.addEventListener('arError',()=>fail('無法啟動相機或辨識檔，請確認相機權限與網路後再試。'));
   const start=()=>{if(stopped)return;system=scene.systems['mindar-image-system'];if(!system){fail('相機辨識元件無法啟動。');return}try{Promise.resolve(system.start()).catch(()=>fail('無法啟動相機，請確認相機權限。'))}catch{fail('無法啟動相機，請確認相機權限。')}};
   scene.addEventListener('loaded',start,{once:true});$('sceneHost').append(scene);
  }catch(err){if(!stopped)fail('無法載入尋影相機，請確認網路或通知館員。');console.warn(err)}
 }
 boot();
})();
