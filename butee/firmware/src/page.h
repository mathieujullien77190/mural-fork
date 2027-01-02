// Produit par npm run app:butee depuis butee/app/index.html : ne pas le modifier ici.
#pragma once
const char PAGE[] PROGMEM = R"html(<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Butée</title>
<style>body{font:18px system-ui;margin:0 auto;max-width:480px;padding:16px;background:#f6f3ec;color:#222}input,button{font:inherit;width:100%;box-sizing:border-box;padding:14px;margin:6px 0;border:1px solid #999;border-radius:8px;background:#fff}#mm{font-size:40px;text-align:center}#at{border-radius:12px;padding:14px 10px;margin:10px 0;text-align:center;font-size:96px;line-height:1;font-weight:700;color:#fff;background:#b3261e}#at.ok{background:#2f6b3a}#say{font-size:24px;font-weight:700;text-align:center;min-height:1.4em}#go{background:#2f6b3a;color:#fff;font-size:30px;padding:20px}#go small{display:block;font-size:16px}#stop{background:#b3261e;color:#fff;font-size:44px;padding:30px}#fix{display:flex;gap:8px;align-items:center}#fix[hidden]{display:none}#fix button{width:auto}</style>
<label for="mm">Longueur (mm)</label>
<input id="mm" type="number" inputmode="decimal" step="0.1" min="1">
<div id="at" role="status" hidden></div>
<div id="say" role="status"></div>
<button id="go" hidden><span id="do"></span><small>Lame arrêtée, mains loin</small></button>
<button id="stop" hidden>STOP</button>
<div id="fix" hidden><input id="real" type="number" inputmode="decimal" step="0.1" placeholder="Mesuré, mm" aria-label="Longueur mesurée, en mm"><button id="cal">Étalonner</button></div>
<script>
const $=i=>document.getElementById(i);let s=null,error=''
// dans la simulation du site, la carte est dans la page autour
const call=(u,o)=>parent!==window&&parent.buteeBoard?parent.buteeBoard(u,o?.method||'GET'):fetch(u,o)
const post=async u=>{error='';try{const r=await call(u,{method:'POST',headers:{'X-Butee':'1'}});if(!r.ok)error=await r.text();show();return r.ok}catch{error='Carte perdue';show()}}
const num=i=>parseFloat($(i).value.replace(',','.'))
// la place à prendre : celle où il est déjà, si la longueur y passe
const goal=()=>!s||!(num('mm')>0)?'':s.ask.includes(s.place)?s.place:s.ask[0]||''
const show=()=>{const lost=error==='Carte perdue';$('stop').hidden=!lost&&!s?.moving;if(!s)return $('say').textContent=error
const g=goal(),here=g&&g===s.place,done=here&&s.ready&&Math.abs(s.length-num('mm'))<.06
// verte s'il y est, rouge s'il faut l'y mettre
$('at').hidden=!g;$('at').textContent=g;$('at').className=here?'ok':''
$('say').textContent=error||s.error||(s.moving?'Il bouge':done?'Prêt : '+s.length.toFixed(1)+' mm':num('mm')>0&&!g?'Trop court ou trop long':'')
$('go').hidden=lost||!g||s.moving||done;$('do').textContent=here?'Régler':'C’est fait'
$('fix').hidden=lost||!done}
const tick=async()=>{const c=new AbortController(),k=setTimeout(()=>c.abort(),1000);try{const r=await call('/state?mm='+(num('mm')||0),{signal:c.signal});s=await r.json();if(error==='Carte perdue')error=''}catch{error='Carte perdue'}clearTimeout(k);show();setTimeout(tick,350)}
$('go').onclick=()=>post('/go?place='+goal()+'&mm='+num('mm'));$('stop').onclick=()=>post('/stop');$('cal').onclick=async()=>{if(await post('/cal?mm='+num('real')))$('real').value=''};$('mm').oninput=()=>{error='';show()}
tick()
</script></html>
)html";
