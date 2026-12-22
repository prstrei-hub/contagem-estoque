// Lógica pura (testável em Node)
(function (root) {
  function parseNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (v == null) return NaN;
    var s = String(v).trim().replace(/\s/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }
  function round3(n) { return Math.round(n * 1000) / 1000; }
  // Decodifica bytes do arquivo: UTF-8 (com ou sem BOM); se não for UTF-8 válido, Windows-1252 (ANSI do Clipp)
  function decodeBytes(buf) {
    var u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (u8.length >= 2 && ((u8[0] === 0xFF && u8[1] === 0xFE) || (u8[0] === 0xFE && u8[1] === 0xFF))) {
      try { return new TextDecoder(u8[0] === 0xFF ? 'utf-16le' : 'utf-16be').decode(u8); } catch (e) {}
    }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); }
    catch (e) { return new TextDecoder('windows-1252').decode(u8); }
  }
  function parseJson(data) {
    if (!data || !Array.isArray(data.items)) throw new Error('Arquivo não está no formato do Clipp (falta "items").');
    var items = [], seen = {};
    data.items.forEach(function (it) {
      var codigo = String(it.codigo == null ? '' : it.codigo).trim();
      if (!codigo || seen[codigo]) return;
      seen[codigo] = 1;
      var q = parseNum(it.quantidade);
      items.push({ codigo: codigo, descricao: String(it.descricao || ''), preco: isNaN(parseNum(it.preco)) ? 0 : parseNum(it.preco),
        estoque: isNaN(q) ? null : q, contado: null, manual: false });
    });
    return { list_name: String(data.list_name || 'conferencia'), items: items };
  }
  // Leitor CSV estilo RFC 4180: campos entre aspas, aspas escapadas "", quebras de linha dentro de aspas, CRLF/LF
  function parseCsvRows(text, delim) {
    var rows = [], row = [], field = '', q = false, i = 0, n = text.length, touched = false;
    function endField() { row.push(field); field = ''; }
    function endRow() { endField(); rows.push(row); row = []; touched = false; }
    while (i < n) {
      var c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          q = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"' && field === '') { q = true; touched = true; i++; continue; }
      if (c === delim) { endField(); touched = true; i++; continue; }
      if (c === '\r' || c === '\n') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        endRow(); i++; continue;
      }
      field += c; touched = true; i++;
    }
    if (touched || field !== '' || row.length) endRow();
    return rows;
  }
  function detectDelim(text) {
    var line = text.split(/\r?\n/, 1)[0] || '';
    var sc = (line.match(/;/g) || []).length, cc = (line.match(/,/g) || []).length, tc = (line.match(/\t/g) || []).length;
    if (sc >= cc && sc >= tc && sc > 0) return ';';
    if (tc > cc && tc > 0) return '\t';
    if (cc > 0) return ',';
    return ';';
  }
  function normHeader(h) {
    var s = String(h == null ? '' : h).replace(/^\uFEFF/, '').trim().toUpperCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/[\s\-]+/g, '_');
  }
  function pick(headers, names) {
    for (var k = 0; k < names.length; k++) { var i = headers.indexOf(names[k]); if (i >= 0) return i; }
    return -1;
  }
  function parseClippCsv(text) {
    text = String(text).replace(/^\uFEFF/, '');
    var rows = parseCsvRows(text, detectDelim(text)).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
    if (!rows.length) throw new Error('Arquivo CSV vazio.');
    var headers = rows[0].map(normHeader);
    // Conferência de Estoque do Clipp usa SEMPRE o ID_IDENTIFICADOR (confirmado pelo suporte Clipp em 21/12/2026).
    // ID_ESTOQUE/CODIGO só entram se a coluna do identificador não existir ou estiver em branco na linha.
    var iCods = ['ID_IDENTIFICADOR', 'IDENTIFICADOR', 'ID_ESTOQUE', 'CODIGO', 'COD'].map(function (n) { return headers.indexOf(n); }).filter(function (i) { return i >= 0; });
    var iDesc = pick(headers, ['DESCRICAO', 'PRODUTO', 'DESCRICAO_PRODUTO', 'NOME_PRODUTO']);
    var iPreco = pick(headers, ['PRC_VENDA', 'PRECO_VENDA', 'PRECO', 'PRC_VENDA_']);
    var iQtd = pick(headers, ['QTD_ATUAL', 'QTD_ESTOQUE', 'QUANTIDADE', 'ESTOQUE', 'QTD']);
    var iBar = pick(headers, ['COD_BARRA', 'CODIGO_BARRAS', 'COD_BARRAS', 'EAN', 'GTIN']);
    var iRef = pick(headers, ['REFERENCIA', 'REF']);
    if (!iCods.length) throw new Error('CSV não parece ser a exportação de produtos do Clipp (não achei a coluna ID_IDENTIFICADOR).');
    if (iDesc < 0) throw new Error('CSV não parece ser a exportação de produtos do Clipp (não achei a coluna DESCRICAO).');
    var items = [], seen = {}, avisos = { barrasDup: 0, semCodigo: 0 };
    function cell(r, i) { return i < 0 || i >= r.length || r[i] == null ? '' : String(r[i]).trim(); }
    for (var k = 1; k < rows.length; k++) {
      var r = rows[k], codigo = '';
      for (var ci = 0; ci < iCods.length && !codigo; ci++) codigo = cell(r, iCods[ci]);
      if (!codigo) { avisos.semCodigo++; continue; }
      if (seen[codigo]) continue;
      seen[codigo] = 1;
      var q = parseNum(cell(r, iQtd)), p = parseNum(cell(r, iPreco));
      var it = { codigo: codigo, descricao: cell(r, iDesc), preco: isNaN(p) ? 0 : p,
        estoque: isNaN(q) ? null : q, contado: null, manual: false };
      var b = cell(r, iBar), ref = cell(r, iRef);
      if (b) it.cod_barra = b;
      if (ref) it.referencia = ref;
      items.push(it);
    }
    if (!items.length) throw new Error('O CSV não tem nenhum produto com código.');
    // códigos de barras repetidos em mais de um produto (a leitura pega o primeiro; o app avisa)
    var bc = {};
    items.forEach(function (it) { if (it.cod_barra) bc[it.cod_barra] = (bc[it.cod_barra] || 0) + 1; });
    Object.keys(bc).forEach(function (b) { if (bc[b] > 1) avisos.barrasDup++; });
    return { list_name: 'conferencia', origem: 'csv', items: items, avisos: avisos };
  }
  function parseClipp(text) {
    if (typeof text !== 'string') return parseJson(text);
    var t = text.replace(/^\uFEFF/, '');
    var first = t.replace(/^\s+/, '').charAt(0);
    if (first === '{' || first === '[') return parseJson(JSON.parse(t));
    return parseClippCsv(t);
  }
  function eq(a, b) { return a != null && String(a).trim() === b; }
  // Procura: 1) código (ID_IDENTIFICADOR) 2) código de barras 3) referência. Devolve o item ou null.
  function find(state, code) {
    code = String(code == null ? '' : code).trim();
    if (!code) return null;
    var i, items = state.items;
    for (i = 0; i < items.length; i++) if (items[i].codigo === code) return items[i];
    for (i = 0; i < items.length; i++) if (eq(items[i].cod_barra, code)) return items[i];
    for (i = 0; i < items.length; i++) if (eq(items[i].referencia, code)) return items[i];
    return null;
  }
  // Como find, mas informa por onde achou e se há mais de um produto com esse código de barras/referência
  function lookup(state, code) {
    code = String(code == null ? '' : code).trim();
    var items = state.items, i, hits = [];
    if (!code) return { item: null, via: null, ambiguo: [] };
    for (i = 0; i < items.length; i++) if (items[i].codigo === code) return { item: items[i], via: 'codigo', ambiguo: [] };
    for (i = 0; i < items.length; i++) if (eq(items[i].cod_barra, code)) hits.push(items[i]);
    if (hits.length) return { item: hits[0], via: 'cod_barra', ambiguo: hits.length > 1 ? hits : [] };
    for (i = 0; i < items.length; i++) if (eq(items[i].referencia, code)) hits.push(items[i]);
    if (hits.length) return { item: hits[0], via: 'referencia', ambiguo: hits.length > 1 ? hits : [] };
    return { item: null, via: null, ambiguo: [] };
  }
  function addCount(state, code, qty, mode, descricao) {
    code = String(code).trim();
    if (!code) throw new Error('Código vazio');
    var q = parseNum(qty);
    if (isNaN(q) || q < 0) throw new Error('Quantidade inválida');
    var it = find(state, code);
    if (!it) { it = { codigo: code, descricao: descricao || '(item não cadastrado na lista)', preco: 0, estoque: null, contado: null, manual: true }; state.items.push(it); }
    else if (descricao && it.manual) it.descricao = descricao;
    it.contado = round3(mode === 'set' ? q : (it.contado || 0) + q);
    it.ts = Date.now();
    return it;
  }
  function diff(it) { return (it.contado == null || it.estoque == null) ? null : round3(it.contado - it.estoque); }
  function search(state, term) {
    term = String(term || '').trim().toLowerCase();
    if (!term) return state.items.slice();
    return state.items.filter(function (i) {
      return i.codigo.toLowerCase().indexOf(term) >= 0 || i.descricao.toLowerCase().indexOf(term) >= 0 ||
        String(i.cod_barra || '').toLowerCase().indexOf(term) >= 0 || String(i.referencia || '').toLowerCase().indexOf(term) >= 0;
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fileName(d) {
    d = d || new Date();
    return 'conferencia_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.json';
  }
  function uuid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }
  function buildExport(state, opts) {
    opts = opts || {};
    var name = opts.fileName || fileName();
    var items = [];
    state.items.forEach(function (it) {
      if (it.contado == null && !opts.includeUncounted) return;
      items.push({ codigo: it.codigo, descricao: it.descricao, quantidade: it.contado == null ? 0 : it.contado, preco: it.preco || 0, conferred: true });
    });
    return { id: opts.id || uuid(), list_name: opts.listName || (state && state.list_name) || name, items: items };
  }
  var api = { parseNum: parseNum, decodeBytes: decodeBytes, parseClipp: parseClipp, parseClippCsv: parseClippCsv, parseCsvRows: parseCsvRows,
    addCount: addCount, find: find, lookup: lookup, diff: diff, search: search, buildExport: buildExport, fileName: fileName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
