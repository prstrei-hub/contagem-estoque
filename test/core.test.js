// Testes básicos para core.js (rodar com: node test/core.test.js)
const Core = require('../core.js');
const assert = require('assert');

function testParseNum() {
  assert.strictEqual(Core.parseNum('1,5'), 1.5);
  assert.strictEqual(Core.parseNum('1.234,56'), 1234.56);
  assert.strictEqual(Core.parseNum('10'), 10);
  assert.ok(isNaN(Core.parseNum('')));
  console.log('parseNum OK');
}

function testParseClipp() {
  const json = JSON.stringify({ list_name: 'teste', items: [
    { codigo: '123', descricao: 'Item A', quantidade: '10,5', preco: 5.99 },
    { codigo: '123', descricao: 'dup', quantidade: 1 },
    { codigo: '', descricao: 'vazio' }
  ]});
  const s = Core.parseClipp(json);
  assert.strictEqual(s.list_name, 'teste');
  assert.strictEqual(s.items.length, 1);
  assert.strictEqual(s.items[0].estoque, 10.5);
  console.log('parseClipp OK');
}

function testAddCount() {
  const state = { items: [{ codigo: 'A', descricao: 'A', estoque: 5, contado: null }] };
  Core.addCount(state, 'A', '2,5', 'add');
  assert.strictEqual(state.items[0].contado, 2.5);
  Core.addCount(state, 'B', 1, 'set', 'Novo');
  assert.strictEqual(state.items.length, 2);
  assert.strictEqual(state.items[1].manual, true);
  Core.addCount(state, 'B', 0, 'set', 'Editado');
  assert.strictEqual(state.items[1].descricao, 'Editado');
  console.log('addCount OK');
}

function testBuildExport() {
  const state = { list_name: 'original', items: [
    { codigo: '1', descricao: 'Um', contado: 3, preco: 1 },
    { codigo: '2', descricao: 'Dois', contado: null, preco: 0 }
  ]};
  const exp = Core.buildExport(state, { includeUncounted: false });
  assert.strictEqual(exp.items.length, 1);
  assert.strictEqual(exp.list_name, 'original');
  const exp2 = Core.buildExport(state, { includeUncounted: true });
  assert.strictEqual(exp2.items.length, 2);
  assert.strictEqual(exp2.items[1].quantidade, 0);
  console.log('buildExport OK');
}

testParseNum();
testParseClipp();
testAddCount();
testBuildExport();
console.log('Todos os testes passaram.');
const fs=require('fs'),C=Core;
const exp=C.parseClipp('\uFEFF'+fs.readFileSync(__dirname+'/clipp_export_amostra.json','utf8'));
assert.equal(exp.items.length,3);assert.equal(exp.items[1].estoque,-140);assert.equal(exp.items[0].contado,null);
const ret=C.parseClipp(fs.readFileSync(__dirname+'/retorno_celular.json','utf8'));assert.ok(ret.items.length>50);
assert.equal(C.parseNum('1,5'),1.5);assert.equal(C.parseNum('1.234,5'),1234.5);assert.equal(C.parseNum('2'),2);assert.ok(isNaN(C.parseNum('abc')));
C.addCount(exp,'5545',1,'add');C.addCount(exp,'5545',1,'add');C.addCount(exp,'5545','0,5','add');assert.equal(C.find(exp,'5545').contado,2.5);
C.addCount(exp,'5545','10','set');assert.equal(C.diff(C.find(exp,'5545')),-3);
C.addCount(exp,'999','3','add','Novo');assert.equal(C.find(exp,'999').manual,true);
assert.throws(()=>C.addCount(exp,'5545','-1','add'));
assert.equal(C.search(exp,'leite').length,1);assert.equal(C.search(exp,'2274').length,1);
const out=C.buildExport(exp,{fileName:C.fileName(new Date(2026,10,1,9,5,7))});
assert.equal(out.list_name,exp.list_name);// v1.1: exportação mantém o list_name da lista
assert.equal(C.fileName(new Date(2026,10,1,9,5,7)),'conferencia_20261101_090507.json');assert.match(out.id,/^[0-9a-f-]{36}$/);
assert.equal(out.items.length,2);// só contados
const sample=JSON.parse(fs.readFileSync(__dirname+'/retorno_celular.json','utf8'));
assert.deepEqual(Object.keys(out).sort(),Object.keys(sample).sort());
assert.deepEqual(Object.keys(out.items[0]).sort(),Object.keys(sample.items[0]).sort());
assert.ok(out.items.every(i=>i.conferred===true&&typeof i.quantidade==='number'));
const all=C.buildExport(exp,{includeUncounted:true});assert.equal(all.items.length,4);assert.equal(all.items.find(i=>i.codigo==='2274').quantidade,0);
assert.ok(!JSON.stringify(out).startsWith('\uFEFF'));

// ---- CSV exportado da grade de produtos do Clipp ----
const ansi=fs.readFileSync(__dirname+'/produtos_exportados_amostra.csv');
assert.throws(()=>new TextDecoder('utf-8',{fatal:true}).decode(ansi)); // é Windows-1252 mesmo
const txtAnsi=C.decodeBytes(ansi);
assert.ok(txtAnsi.includes('ROSQUINHA DE NATA DA LÉIA'));assert.ok(!txtAnsi.includes('\uFFFD'));
const txtUtf=C.decodeBytes(fs.readFileSync(__dirname+'/produtos_exportados_amostra_utf8.csv'));
assert.ok(txtUtf.includes('ROSQUINHA DE NATA DA LÉIA'));assert.ok(!txtUtf.includes('\uFFFD'));
assert.equal(C.decodeBytes(new TextEncoder().encode('{"items":[]}')),'{"items":[]}');
const csv=C.parseClipp(txtAnsi);
assert.equal(csv.origem,'csv');assert.equal(csv.items.length,7);
const b2=csv.items[0];
assert.deepEqual(b2,{codigo:'2',descricao:'BOMBOM SONHO DE VALSA',preco:1,estoque:-3,contado:null,manual:false,cod_barra:'78913547',referencia:'78913547'});
const alho=csv.items[1];assert.equal(alho.codigo,'8');assert.equal(alho.preco,13.25);assert.equal(alho.estoque,0);assert.equal(alho.referencia,'66');assert.equal(alho.cod_barra,'2000080');
assert.equal(csv.items[2].estoque,1.5);// vírgula decimal na quantidade
assert.equal(csv.items[3].codigo,'6579');// ID_IDENTIFICADOR (6579), não ID_ESTOQUE (6580) — regra do suporte Clipp
assert.equal(csv.items[3].descricao,'ROSQUINHA DE NATA DA LÉIA');
assert.equal(csv.items[4].descricao,'POTE "GRANDE" 500ML');// aspas escapadas ""
assert.equal(csv.items[4].estoque,null);// quantidade em branco
assert.equal(csv.avisos.barrasDup,1);
assert.deepEqual(C.parseClipp(txtUtf).items,csv.items);// UTF-8 com BOM dá o mesmo resultado
// leitura CSV: delimitador dentro de aspas, quebra de linha dentro de aspas, CRLF
assert.deepEqual(C.parseCsvRows('"a;b";"c""d"\r\n"x\ny";\r\n',';'),[['a;b','c"d'],['x\ny','']]);
// fallback separador vírgula (com decimal entre aspas)
const comma=C.parseClipp('ID_ESTOQUE,DESCRICAO,PRC_VENDA,QTD_ATUAL,COD_BARRA\n5,"ARROZ, TIPO 1","7,49","2,5",789\n');
assert.equal(comma.items[0].descricao,'ARROZ, TIPO 1');assert.equal(comma.items[0].preco,7.49);assert.equal(comma.items[0].estoque,2.5);
// cabeçalho em minúsculas e colunas alternativas
const alt=C.parseClipp('codigo;produto;preco;quantidade;ean\n9;FEIJAO;8,9;-2;555\n');
assert.equal(alt.items[0].codigo,'9');assert.equal(alt.items[0].estoque,-2);assert.equal(alt.items[0].cod_barra,'555');
assert.throws(()=>C.parseClipp('a;b;c\n1;2;3\n'),/ID_IDENTIFICADOR/);
// ID_IDENTIFICADOR x ID_ESTOQUE diferentes: importar, bipar o código de barras e exportar usam codigo "6579"
const leia=C.parseClipp(txtAnsi);
const rl=leia.items.find(i=>i.descricao==='ROSQUINHA DE NATA DA LÉIA');
assert.equal(rl.codigo,'6579');assert.equal(rl.cod_barra,'7890000000017');
assert.equal(C.find(leia,'7890000000017').codigo,'6579');assert.equal(C.lookup(leia,'7890000000017').via,'cod_barra');
assert.equal(C.addCount(leia,'7890000000017',4,'add').codigo,'6579');
assert.equal(C.find(leia,'6579').contado,4);
const outLeia=C.buildExport(leia);
assert.equal(outLeia.items.length,1);assert.equal(outLeia.items[0].codigo,'6579');assert.equal(outLeia.items[0].quantidade,4);
assert.ok(!outLeia.items.some(i=>i.codigo==='6580'));
// fallback: ID_IDENTIFICADOR em branco na linha -> usa ID_ESTOQUE; sem coluna ID_IDENTIFICADOR -> usa ID_ESTOQUE
const fb=C.parseClipp('ID_IDENTIFICADOR;ID_ESTOQUE;DESCRICAO;QTD_ATUAL\n;77;SEM IDENT;1\n78;79;COM IDENT;2\n');
assert.deepEqual(fb.items.map(i=>i.codigo),['77','78']);
const fb2=C.parseClipp('ID_ESTOQUE;DESCRICAO\n55;SO ESTOQUE\n');assert.equal(fb2.items[0].codigo,'55');
const fb3=C.parseClipp('IDENTIFICADOR;ID_ESTOQUE;DESCRICAO\n31;32;IDENT\n');assert.equal(fb3.items[0].codigo,'31');
// busca: código de barras -> item codigo "2"
assert.equal(C.find(csv,'78913547').codigo,'2');assert.equal(C.lookup(csv,'78913547').via,'cod_barra');
C.addCount(csv,'78913547',2,'add');assert.equal(C.find(csv,'2').contado,2);assert.equal(csv.items.length,7);
// busca pelo código (ID_IDENTIFICADOR)
C.addCount(csv,'8','1,5','add');assert.equal(C.find(csv,'8').contado,1.5);assert.equal(C.find(csv,'8').descricao,'ALHO KILO');
// referência: "66" é o código (ID_IDENTIFICADOR) do PAO DE QUEIJO, então o código interno vence a referência do ALHO
assert.equal(C.find(csv,'66').descricao,'PAO DE QUEIJO');assert.equal(C.lookup(csv,'66').via,'codigo');
// referência que não é código de ninguém
const csv2=C.parseClipp(txtAnsi);csv2.items[1].referencia='ABC66';
assert.equal(C.find(csv2,'ABC66').codigo,'8');assert.equal(C.lookup(csv2,'ABC66').via,'referencia');
C.addCount(csv2,'ABC66',3,'add');assert.equal(C.find(csv2,'8').contado,3);
// código de barras repetido: avisa e usa o primeiro
const dup=C.lookup(csv,'9990001112223');assert.equal(dup.item.codigo,'11');assert.equal(dup.ambiguo.length,2);
// desconhecido continua virando "fora da lista"
C.addCount(csv,'000111',1,'add');assert.equal(C.find(csv,'000111').manual,true);
// busca por texto também acha código de barras
assert.equal(C.search(csv,'78913547').length,1);
// exportação: só o formato do Clipp, com ID_IDENTIFICADOR, sem cod_barra/referencia
const outCsv=C.buildExport(csv,{fileName:'conferencia_teste.json'});
assert.deepEqual(Object.keys(outCsv).sort(),Object.keys(sample).sort());
outCsv.items.forEach(i=>assert.deepEqual(Object.keys(i).sort(),Object.keys(sample.items[0]).sort()));
const e2=outCsv.items.find(i=>i.codigo==='2');assert.ok(e2);assert.equal(e2.quantidade,2);assert.equal(e2.descricao,'BOMBOM SONHO DE VALSA');
assert.ok(!outCsv.items.some(i=>i.codigo==='78913547'));
assert.ok(!/cod_barra|referencia|origem|avisos/.test(JSON.stringify(outCsv)));
console.log('OK: todos os testes de core passaram');
