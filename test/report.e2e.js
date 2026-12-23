// Relatório da contagem (CSV / PDF). Requer: playwright ; servidor em http://localhost:8765
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs');
const OUT='/workspace/contagem-relatorio-work';
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true,isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.addInitScript(()=>{window.print=function(){window.__printed=(window.__printed||0)+1;window.__printTitle=document.title}});
await p.goto('http://localhost:8765/');await p.setInputFiles('#file',__dirname+'/produtos_exportados_amostra.csv');
await p.waitForSelector('#work:not([hidden])');
// nenhuma contagem ainda: relatório avisa
await p.click('#menu');await p.click('#menuRep');await p.waitForSelector('#repDlg[open]');
await p.click('#repCsvDl');await p.waitForFunction(()=>/Nenhum item contado/.test(document.getElementById('toast').textContent));
// contagens: BOMBOM (est -3) 2 un; PAO DE QUEIJO 66 -> 1,5; LÉIA 6579 -> 1; item fora da lista
await p.check('#fast');await p.fill('#code','78913547');await p.press('#code','Enter');await p.fill('#code','2');await p.press('#code','Enter');await p.uncheck('#fast');
await p.fill('#code','66');await p.press('#code','Enter');await p.fill('#qty','1,5');await p.click('#qtyOk');await p.waitForFunction(()=>!document.getElementById('qtyDlg').open);await p.waitForTimeout(150);
await p.fill('#code','7890000000017');await p.press('#code','Enter');await p.waitForSelector('#qtyDlg[open]');await p.fill('#qty','1');await p.click('input[name=qm][value=set]');await p.click('#qtyOk');await p.waitForFunction(()=>!document.getElementById('qtyDlg').open);await p.waitForTimeout(150);
await p.fill('#code','5550001');await p.press('#code','Enter');await p.waitForSelector('#qtyDlg[open]');await p.fill('#qtyDesc','OLEO AVULSO');await p.fill('#qty','3');await p.click('#qtyOk');await p.waitForFunction(()=>!document.getElementById('qtyDlg').open);await p.waitForTimeout(150);
await p.waitForFunction(()=>document.getElementById('stats').textContent.includes('Contados: 4'));
// abrir pelo menu ⋯
await p.click('#menu');await p.screenshot({path:OUT+'/menu_390.png'});
await p.click('#menuRep');await p.waitForSelector('#repDlg[open]');
assert.match(await p.textContent('#repInfo'),/Contados: 4 · Não contados: 4/);
await p.screenshot({path:OUT+'/relatorio_dialog_390.png'});
// CSV baixar
let [dl]=await Promise.all([p.waitForEvent('download'),p.click('#repCsvDl')]);
assert.match(dl.suggestedFilename(),/^relatorio_contagem_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.csv$/);
const buf=fs.readFileSync(await dl.path());assert.equal(buf[0],0xEF);assert.equal(buf[1],0xBB);assert.equal(buf[2],0xBF);
const lines=buf.toString('utf8').slice(1).split('\r\n').filter(Boolean);
assert.equal(lines[0],'Data_Hora;Codigo;Cod_Barras;Descricao;Estoque_Anterior;Contado;Diferenca;Status');
assert.equal(lines.length,5);
const bb=lines.find(l=>l.includes('BOMBOM SONHO DE VALSA')).split(';');assert.equal(bb[1],'2');assert.equal(bb[2],'78913547');assert.equal(bb[5],'2');assert.equal(Number(bb[6].replace(',','.')),Number((2-Number(bb[4].replace(',','.'))).toFixed(3)));
assert.ok(lines.some(l=>/;5550001;;OLEO AVULSO;;3;;Contado \(fora da lista\)$/.test(l)),lines.join('\n'));
assert.ok(lines.some(l=>/ROSQUINHA DE NATA DA LÉIA/.test(l)));
fs.writeFileSync(OUT+'/relatorio.csv',buf);
// CSV com todos os itens
await p.click('#menu');await p.click('#menuRep');await p.waitForSelector('#repDlg[open]');await p.check('#repAll');
[dl]=await Promise.all([p.waitForEvent('download'),p.click('#repCsvDl')]);
const all=fs.readFileSync(await dl.path(),'utf8').slice(1).split('\r\n').filter(Boolean);
assert.equal(all.length,9);assert.equal(all.filter(l=>/;Não contado$/.test(l)).length,4);
// botão CSV compartilhar: sem navigator.share cai no download
await p.click('#menu');await p.click('#menuRep');await p.waitForSelector('#repDlg[open]');
[dl]=await Promise.all([p.waitForEvent('download'),p.click('#repDlg button[value=csv]')]);
assert.match(dl.suggestedFilename(),/^relatorio_contagem_.*\.csv$/);
// PDF: chama window.print com o relatório montado e título = nome do arquivo
await p.click('#menu');await p.click('#menuRep');await p.waitForSelector('#repDlg[open]');await p.click('#repPdf');
await p.waitForFunction(()=>window.__printed===1);
assert.match(await p.evaluate(()=>window.__printTitle),/^relatorio_contagem_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}$/);
assert.equal(await p.evaluate(()=>document.getElementById('repDlg').open),false);
// na tela o relatório fica escondido; na impressão aparece e o app some
assert.equal(await p.$eval('#report',e=>getComputedStyle(e).display),'none');
await p.emulateMedia({media:'print'});
assert.equal(await p.$eval('#report',e=>getComputedStyle(e).display),'block');
assert.equal(await p.$eval('nav',e=>getComputedStyle(e).display),'none');
assert.equal(await p.$eval('header',e=>getComputedStyle(e).display),'none');
const rt=await p.textContent('#report');
assert.ok(rt.includes('Relatório de Contagem de Estoque — Info Soluções')&&rt.includes('somente os itens contados')&&rt.includes('Responsável pela contagem'));
await p.screenshot({path:OUT+'/relatorio_print_emulado_390.png',fullPage:true});
await p.pdf({path:OUT+'/relatorio.pdf',format:'A4',printBackground:true});
await p.emulateMedia({media:null});
await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
assert.equal(await p.title(),'Contagem de Estoque – Info Soluções');
// PDF com todos
await p.click('#menu');await p.click('#menuRep');await p.waitForSelector('#repDlg[open]');await p.check('#repAll');await p.click('#repPdf');
await p.waitForFunction(()=>window.__printed===2);
assert.match(await p.textContent('#report'),/todos os itens da lista/);assert.equal(await p.$$eval('#report tr.nc',e=>e.length),4);
await p.emulateMedia({media:'print'});await p.pdf({path:OUT+'/relatorio_todos.pdf',format:'A4',printBackground:true});
// muitas linhas: várias páginas, cabeçalho repetido
await p.evaluate(()=>{const k='contagem-estoque-v1',s=JSON.parse(localStorage.getItem(k));for(let i=0;i<70;i++)s.items.push({codigo:String(9000+i),descricao:'INSUMO DE TESTE COM DESCRIÇÃO BEM LONGA PARA VER QUEBRA DE LINHA '+i,estoque:10+i,contado:i%3===0?5:20+i,manual:false});localStorage.setItem(k,JSON.stringify(s))});
await p.emulateMedia({media:null});await p.reload();await p.waitForSelector('#work:not([hidden])');
await p.click('#menu');await p.click('#menuRep');await p.waitForSelector('#repDlg[open]');await p.click('#repPdf');
await p.waitForFunction(()=>window.__printed===1);
await p.emulateMedia({media:'print'});await p.pdf({path:OUT+'/relatorio_longo.pdf',format:'A4',printBackground:true});
await p.emulateMedia({media:null});
// o .json para o Clipp continua funcionando igual
await p.click('#export');const [dj]=await Promise.all([p.waitForEvent('download'),p.click('#expDl')]);
assert.match(dj.suggestedFilename(),/^conferencia_\d{8}_\d{6}\.json$/);
// service worker v8
await p.evaluate(()=>navigator.serviceWorker.ready);const keys=await p.evaluate(()=>caches.keys());assert.ok(keys.includes('contagem-v8'),keys.join(','));
assert.deepEqual(errs,[]);console.log('OK: report.e2e passou');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
