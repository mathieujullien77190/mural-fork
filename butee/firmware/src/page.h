// Produit par npm run app:butee depuis butee/app/index.html : ne pas le modifier ici.
#pragma once
const char PAGE[] PROGMEM = R"html(<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Butée</title>
<style>body{font:18px system-ui;margin:0 auto;max-width:480px;padding:16px;background:#f6f3ec;color:#222}h1{font-size:22px;margin:0 0 12px}input,select,button{font:inherit;width:100%;box-sizing:border-box;padding:14px;margin:6px 0;border:1px solid #999;border-radius:8px;background:#fff}#mm{font-size:36px;text-align:center}#say{font-size:24px;font-weight:700;min-height:2.4em;margin:12px 0}#go{background:#2f6b3a;color:#fff}#stop{background:#b3261e;color:#fff;font-size:28px;padding:24px}button:disabled{opacity:.4}p{margin:6px 0}#at{border-radius:8px;padding:10px;text-align:center;font-size:40px;font-weight:700;color:#fff;background:#b3261e}#at.ok{background:#2f6b3a}</style>
<h1>Butée de la scie</h1>
<label>Longueur, en mm<input id="mm" type="number" inputmode="decimal" step="0.1" min="1"></label>
<div id="at" role="status" hidden></div>
<div id="say" role="status"></div>
<button id="go" disabled>Lame arrêtée : avancer</button>
<button id="stop">STOP</button>
<button id="home">Lame arrêtée : retour au départ</button>
<div id="learn" hidden><p>L’outil est à quelle place ?</p><select id="place"></select><button id="keep">C’est cette place</button></div>
<details><summary>Étalonner cette place</summary><p>Scie débranchée. Mesure de la dent de la lame, côté butée, jusqu’à la joue du bras, ou la longueur d’une coupe d’essai.</p><input id="real" type="number" inputmode="decimal" step="0.1" placeholder="Longueur mesurée, en mm"><button id="cal">Garder cette mesure</button><button id="wrong">Ce n’est pas la bonne place</button></details>
<p id="info"></p>
<p>Jamais le bras en mouvement quand la lame tourne. L’autre morceau reste libre. Coupe droite seulement.</p>
<script>
const $=i=>document.getElementById(i);let s=null,error='',redo=false
// dans la simulation du site, la carte est dans la page autour
const call=(u,o)=>parent!==window&&parent.buteeBoard?parent.buteeBoard(u,o?.method||'GET'):fetch(u,o)
const post=async(u)=>{error='';try{const r=await call(u,{method:'POST',headers:{'X-Butee':'1'}});if(!r.ok)error=await r.text()}catch{error='Carte perdue'}show()}
const num=i=>parseFloat($(i).value.replace(',','.'))
const show=()=>{if(!s)return;const ask=s.ask,want=num('mm')>0,here=s.place&&ask.includes(s.place)
let t=error||s.error
if(!t)t=s.moving?'Il bouge. Mains loin du bras.':!want?'':!ask.length?'Aucune place pour cette longueur.':s.tag&&!s.place?'Puce inconnue.':!s.place?'Mets l’outil en '+ask[0]+(ask[1]?' (ou '+ask[1]+')':'')+'.':!here?'Il est en '+s.place+'. Mets-le en '+ask[0]+'.':!s.homed?'En '+s.place+'. Fais d’abord le retour au départ.':s.ready&&Math.abs(s.length-num('mm'))<.06?'Prêt : '+s.length.toFixed(1)+' mm':'En '+s.place+', bonne place.'
// la place où il est : verte si c'est la bonne, rouge sinon
$('at').hidden=!want||!s.place;$('at').className=here?'ok':'';$('at').textContent=s.place+(here?' ✓':' ✗')
$('say').textContent=t;$('go').disabled=s.moving||!here||!s.homed;$('home').disabled=s.moving||!s.place;$('cal').disabled=s.moving||!s.homed||!s.place
$('learn').hidden=!s.tag||!!s.place&&!redo;$('wrong').disabled=s.moving||!s.place
if(!$('place').options.length)s.places.forEach(p=>$('place').add(new Option(p,p)))
$('info').textContent=s.place?'Place '+s.place+(s.homed?' : butée à '+s.length.toFixed(1)+' mm':'')+(s.known?'':', pas encore étalonnée'):'Outil pas posé, ou puce pas lue.'}
const tick=async()=>{const c=new AbortController(),k=setTimeout(()=>c.abort(),1000);try{const r=await call('/state?mm='+(num('mm')||0),{signal:c.signal});s=await r.json();if(error==='Carte perdue')error=''}catch{error='Carte perdue'}clearTimeout(k);show();setTimeout(tick,350)}
$('go').onclick=()=>post('/go?mm='+num('mm'));$('stop').onclick=()=>post('/stop');$('home').onclick=()=>post('/home');$('wrong').onclick=()=>{redo=true;show()};$('keep').onclick=()=>{redo=false;post('/learn?place='+$('place').value)};$('cal').onclick=()=>post('/cal?mm='+num('real'));$('mm').oninput=()=>{error=''}
tick()
</script></html>)html";
