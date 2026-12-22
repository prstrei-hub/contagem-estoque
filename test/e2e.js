// Requer: npm i playwright bwip-js ; servidor em http://localhost:8765
const {chromium}=require('playwright'),bwip=require('bwip-js'),assert=require('assert'),fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:800},acceptDownloads:true});
const errs=[];p.on('pageerror',e=>errs.push(e.message));const dialogs=[];
p.on('dialog',d=>{dialogs.push(d.message());d.accept()});
await p.goto('http://localhost:8765/');await p.setInputFiles('#file',__dirname+'/clipp_export_amostra.json');
await p.waitForSelector('#work:not([hidden])');assert.match(await p.textContent('#stats'),/Itens: 3/);
await p.check('#fast');for(let i=0;i<3;i++){await p.fill('#code','7891000100103');await p.press('#code','Enter');}
await p.uncheck('#fast');await p.fill('#code','5545');await p.press('#code','Enter');await p.fill('#qty','2,5');await p.click('#qtyOk');await p.waitForFunction(()=>document.getElementById('stats').textContent.includes('Contados: 2'));
await p.reload();await p.waitForSelector('#work:not([hidden])');assert.match(await p.textContent('#stats'),/Contados: 2/);// persistiu
await p.click('#export');const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#expDl')]);
const out=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));assert.match(dl.suggestedFilename(),/^conferencia_\d{8}_\d{6}\.json$/);
assert.equal(out.items.length,2);assert.equal(out.items.find(i=>i.codigo==='5545').quantidade,2.5);assert.equal(out.items.find(i=>i.codigo==='7891000100103').quantidade,3);
// CSV ANSI do Clipp: carregar por cima pergunta antes (há contagem em andamento)
await p.click('#menu');await p.click('#menuDlg button[value=new]');await p.waitForSelector('#start:not([hidden])');
await p.setInputFiles('#file',__dirname+'/produtos_exportados_amostra.csv');
await p.waitForSelector('#work:not([hidden])');assert.match(await p.textContent('#stats'),/Itens: 7/);
assert.ok(dialogs.some(m=>/CSV do Clipp carregado: 7 produtos/.test(m)&&/1 código\(s\) de barras estão repetidos/.test(m)),dialogs.join('|'));
assert.match(await p.textContent('#list'),/ROSQUINHA DE NATA DA LÉIA/);// ANSI decodificado certo
await p.check('#fast');await p.fill('#code','78913547');await p.press('#code','Enter');// código de barras -> codigo 2
await p.fill('#code','2');await p.press('#code','Enter');// mesmo item pelo código (ID_IDENTIFICADOR)
await p.uncheck('#fast');await p.fill('#code','66');await p.press('#code','Enter');// código 66 = PAO DE QUEIJO
assert.equal(await p.textContent('#qtyTitle'),'PAO DE QUEIJO');await p.fill('#qty','1,5');await p.click('#qtyOk');
await p.waitForFunction(()=>document.getElementById('stats').textContent.includes('Contados: 2'));
const lis=await p.$$eval('#list li',els=>els.map(e=>e.textContent));
assert.ok(lis.some(t=>t.includes('BOMBOM SONHO DE VALSA')&&t.includes('Cont: 2')),lis.join('|'));
assert.ok(lis.some(t=>t.includes('PAO DE QUEIJO')&&t.includes('Cont: 1,5')),lis.join('|'));
// ID_IDENTIFICADOR 6579 x ID_ESTOQUE 6580: bipar o código de barras conta no 6579 e exporta codigo "6579"
await p.check('#fast');await p.fill('#code','7890000000017');await p.press('#code','Enter');
await p.waitForFunction(()=>document.getElementById('stats').textContent.includes('Contados: 3'));
const lisL=await p.$$eval('#list li',els=>els.map(e=>e.textContent));
assert.ok(lisL.some(t=>t.includes('ROSQUINHA DE NATA DA LÉIA')&&t.includes('6579')&&t.includes('Cont: 1')),lisL.join('|'));
assert.ok(!lisL.some(t=>t.includes('ROSQUINHA DE NATA DA LÉIA')&&t.includes('6580')),lisL.join('|'));
await p.uncheck('#fast');
// código de barras repetido: avisa e abre a quantidade sem somar sozinho
await p.check('#fast');const nDlg=dialogs.length;await p.fill('#code','9990001112223');await p.press('#code','Enter');
await p.waitForSelector('#qtyDlg[open]');assert.ok(dialogs.slice(nDlg).some(m=>/está em 2 produtos/.test(m)));
assert.match(await p.textContent('#qtyTitle'),/ITEM BARRA DUP A/);await p.click('#qtyDlg button[value=cancel]');await p.uncheck('#fast');
await p.click('#export');const [dl2]=await Promise.all([p.waitForEvent('download'),p.click('#expDl')]);
const out2=JSON.parse(fs.readFileSync(await dl2.path(),'utf8'));
assert.equal(out2.items.length,3);assert.deepEqual(out2.items.map(i=>i.codigo).sort(),['2','6579','66']);
assert.equal(out2.items.find(i=>i.codigo==='6579').descricao,'ROSQUINHA DE NATA DA LÉIA');assert.ok(!out2.items.some(i=>i.codigo==='6580'));
out2.items.forEach(i=>assert.deepEqual(Object.keys(i).sort(),['codigo','conferred','descricao','preco','quantidade']));
// ZXing local decodifica EAN-13 e Code128
for(const [bcid,text] of [['ean13','7891000100103'],['code128','ABC-123'],['ean8','96385074']]){
 const png=(await bwip.toBuffer({bcid,text,scale:3,height:12,includetext:false})).toString('base64');
 const r=await p.evaluate(async d=>{const img=new Image();img.src='data:image/png;base64,'+d;await img.decode();const c=document.createElement('canvas');c.width=img.width+40;c.height=img.height+40;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,20,20);const F=ZXing.BarcodeFormat,h=new Map();h.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.CODE_128]);h.set(ZXing.DecodeHintType.TRY_HARDER,true);const m=new ZXing.MultiFormatReader();m.setHints(h);return zxDecode(m,c)},png);
 assert.equal(r,text);}
const sw=await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));assert.ok(sw);
assert.deepEqual(errs,[]);console.log('OK: e2e passou');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
