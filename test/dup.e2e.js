// Alerta de produto já contado. Requer: playwright ; servidor em http://localhost:8765
const {chromium}=require('playwright'),assert=require('assert');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const ctx=await b.newContext({viewport:{width:390,height:800},permissions:['camera']});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
p.on('dialog',d=>d.accept());
// espiona sons (forma de onda/frequência) e vibração; câmera falsa lida por um BarcodeDetector falso
await p.addInitScript(()=>{window.__snd=[];window.__vib=[];window.__cam=null;
 const AC=window.AudioContext;if(AC){const co=AC.prototype.createOscillator;AC.prototype.createOscillator=function(){const o=co.call(this);window.__snd.push(o);return o}}
 navigator.vibrate=function(v){window.__vib.push(v);return true};
 window.BarcodeDetector=class{static async getSupportedFormats(){return ['ean_13']}async detect(){return window.__cam?[{rawValue:window.__cam}]:[]}}});
const snd=()=>p.evaluate(()=>window.__snd.map(o=>o.type+':'+o.frequency.value));
const vib=()=>p.evaluate(()=>window.__vib);
const reset=()=>p.evaluate(()=>{window.__snd=[];window.__vib=[]});
const toast=()=>p.evaluate(()=>{const t=document.getElementById('toast');return {txt:t.textContent,dup:t.classList.contains('dup'),bg:getComputedStyle(t).backgroundColor}});
const item=(c)=>p.evaluate(c=>{const s=JSON.parse(localStorage.getItem('contagem-estoque-v1'));const i=s&&s.items.find(x=>x.codigo===c);return i?i.contado:undefined},c);
const waitItem=async(c,v)=>p.waitForFunction(([c,v])=>{const s=JSON.parse(localStorage.getItem('contagem-estoque-v1'));const i=s&&s.items.find(x=>x.codigo===c);return (i?i.contado:undefined)===v},[c,v]);
const closed=()=>p.waitForFunction(()=>!document.getElementById('qtyDlg').open);
const enter=async c=>{await p.fill('#code',c);await p.press('#code','Enter')};
const lastScan=()=>p.evaluate(()=>{const e=document.getElementById('lastScan');return {txt:e.textContent,dup:e.classList.contains('dup')}});
const DUP='square:880';

await p.goto('http://localhost:8765/');await p.setInputFiles('#file',__dirname+'/clipp_export_amostra.json');
await p.waitForSelector('#work:not([hidden])');

// --- modo normal: item ainda não contado -> sem faixa
await enter('5545');await p.waitForSelector('#qtyDlg[open]');
assert.equal(await p.isHidden('#qtyDup'),true);
await p.fill('#qty','2,5');await p.click('#qtyOk');await waitItem('5545',2.5);await closed();
// --- modo normal: digitar de novo item já contado -> faixa visível com valor atual
await reset();await enter('5545');await p.waitForSelector('#qtyDlg[open]');
assert.equal(await p.isVisible('#qtyDup'),true);
assert.equal(await p.textContent('#qtyDup'),'⚠ Este produto já foi contado (atual: 2,5). Escolha Somar para acrescentar ou Substituir para corrigir.');
assert.deepEqual(await p.$eval('#qtyDup',e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.borderTopColor]}),['rgb(255, 243, 224)','rgb(239, 108, 0)']);
assert.ok(await p.evaluate(()=>document.getElementById('qtyDup').getBoundingClientRect().top<document.getElementById('qtyTitle').getBoundingClientRect().top));
assert.deepEqual(await snd(),['sine:1400']);// digitado: sem o som de atenção (só quando vem da câmera)
await p.screenshot({path:'/workspace/contagem-dup-work/dialogo_ja_contado.png'});
await p.click('#qtyDlg button[value=cancel]');await closed();
// --- tocar no item da lista: contado mostra a faixa, não contado não mostra
await p.click('#list li:has-text("OLEO DE SOJA")');await p.waitForSelector('#qtyDlg[open]');
assert.equal(await p.isHidden('#qtyDup'),true);assert.equal(await p.textContent('#qtyDup'),'');
await p.fill('#qty','1');await p.click('#qtyOk');await waitItem('2274',1);await closed();
await p.click('#list li:has-text("OLEO DE SOJA")');await p.waitForSelector('#qtyDlg[open]');
assert.equal(await p.isVisible('#qtyDup'),true);assert.match(await p.textContent('#qtyDup'),/\(atual: 1\)/);
await p.click('#qtyDlg button[value=cancel]');await closed();
await p.click('#list li:has-text("AZEITE")');await p.waitForSelector('#qtyDlg[open]');
assert.equal(await p.isVisible('#qtyDup'),true);await p.click('#qtyDlg button[value=cancel]');await closed();
await enter('7891000100103');await p.waitForSelector('#qtyDlg[open]');
assert.equal(await p.isHidden('#qtyDup'),true);
await p.click('#qtyDlg button[value=cancel]');await closed();

// --- câmera no modo normal: item já contado -> som de atenção + diálogo com faixa
await reset();await p.click('#scan');await p.waitForFunction(()=>/Leitor/.test(document.getElementById('scanMsg').textContent));
await p.evaluate(()=>window.__cam='5545');await p.waitForSelector('#qtyDlg[open]',{timeout:5000});
await p.evaluate(()=>window.__cam=null);
assert.equal(await p.isVisible('#qtyDup'),true);assert.match(await p.textContent('#qtyDup'),/atual: 2,5/);
assert.deepEqual(await snd(),[DUP,DUP]);assert.deepEqual(await vib(),[[80,60,80]]);
await p.click('#qtyDlg button[value=cancel]');await closed();
// câmera no modo normal: item não contado -> bip normal, sem faixa
await reset();await p.click('#scan');await p.waitForFunction(()=>/Leitor/.test(document.getElementById('scanMsg').textContent));
await p.evaluate(()=>window.__cam='7891000100103');await p.waitForSelector('#qtyDlg[open]',{timeout:5000});
await p.evaluate(()=>window.__cam=null);
assert.equal(await p.isHidden('#qtyDup'),true);assert.deepEqual(await snd(),['sine:1400']);
await p.click('#qtyDlg button[value=cancel]');await closed();

// --- modo rápido
await p.check('#fast');await reset();
await enter('7891000100103');// 1ª leitura: bip normal
let t=await toast();assert.equal(t.dup,false);assert.equal(t.txt,'LEITE CONDENSADO BAG → 1');
assert.deepEqual(await snd(),['sine:1400']);assert.deepEqual(await vib(),[80]);
await reset();await enter('7891000100103');// 2ª leitura: já contado
t=await toast();assert.equal(t.dup,true);assert.equal(t.bg,'rgb(239, 108, 0)');
assert.equal(t.txt,'⚠ Já contado! LEITE CONDENSADO BAG: 1 → 2');
assert.deepEqual(await snd(),[DUP,DUP]);assert.deepEqual(await vib(),[[80,60,80]]);
assert.equal(await item('7891000100103'),2);
await p.screenshot({path:'/workspace/contagem-dup-work/toast_ja_contado.png'});
// --- Desfazer no modo rápido desfaz a leitura repetida
await p.click('#undo');assert.equal(await item('7891000100103'),1);
await p.click('#undo');assert.equal(await item('7891000100103'),null);
// item fora da lista: 1ª vez normal, 2ª vez já contado
await reset();await enter('000999');t=await toast();assert.equal(t.dup,false);assert.match(t.txt,/Item fora da lista: 000999 → 1/);
await enter('000999');t=await toast();assert.equal(t.dup,true);assert.equal(t.txt,'⚠ Já contado! (item não cadastrado na lista): 1 → 2');
// --- câmera no modo rápido: #lastScan
await p.click('#scan');await p.waitForFunction(()=>/Leitor/.test(document.getElementById('scanMsg').textContent));
await reset();
await p.evaluate(()=>window.__cam='7891000100103');
await p.waitForFunction(()=>document.getElementById('lastScan').textContent!=='',null,{timeout:5000});
assert.deepEqual(await lastScan(),{txt:'Último: 7891000100103 → 1',dup:false});assert.deepEqual(await snd(),['sine:1400']);
await p.evaluate(()=>window.__cam=null);await p.waitForTimeout(2100);
await reset();await p.evaluate(()=>window.__cam='7891000100103');
await p.waitForFunction(()=>/Já contado/.test(document.getElementById('lastScan').textContent),null,{timeout:5000});
assert.deepEqual(await lastScan(),{txt:'⚠ Já contado: LEITE CONDENSADO BAG: 1 → 2',dup:true});
assert.deepEqual(await snd(),[DUP,DUP]);assert.equal((await toast()).dup,true);
assert.equal(await p.$eval('#lastScan',e=>getComputedStyle(e).color),'rgb(230, 81, 0)');
await p.screenshot({path:'/workspace/contagem-dup-work/camera_rapido_ja_contado.png'});
await p.evaluate(()=>window.__cam=null);await p.click('#scanClose');
assert.equal(await item('7891000100103'),2);
await p.click('#undo');assert.equal(await item('7891000100103'),1);
await p.uncheck('#fast');

// --- toast de erro continua vermelho e sem o destaque de atenção
await enter('5545');await p.waitForSelector('#qtyDlg[open]');
assert.equal(await p.isVisible('#qtyDup'),true);
await p.evaluate(()=>{const q=document.getElementById('qty');q.removeAttribute('required');q.value='abc'});
await p.click('#qtyOk');await p.waitForFunction(()=>document.getElementById('toast').style.background==='rgb(183, 28, 28)');
t=await toast();assert.equal(t.dup,false);assert.equal(t.bg,'rgb(183, 28, 28)');assert.equal(await item('5545'),2.5);
await closed();

// --- service worker contagem-v7
await p.evaluate(()=>navigator.serviceWorker.ready);
const keys=await p.evaluate(()=>caches.keys());assert.ok(keys.includes('contagem-v7'),keys.join(','));assert.ok(!keys.includes('contagem-v6'));
assert.deepEqual(errs,[]);console.log('OK: dup.e2e passou');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
