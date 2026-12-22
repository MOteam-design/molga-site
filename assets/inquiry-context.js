/* v14: единый стор контекста заявки (inquiryContext) — память + sessionStorage */
(function(){
  var KEY = 'molga_inquiry_ctx_v1';
  var mem = null;
  function read(){
    if (mem) return mem;
    try { var raw = sessionStorage.getItem(KEY); mem = raw ? JSON.parse(raw) : null; } catch (e) { mem = null; }
    return mem;
  }
  function write(v){ mem = v; try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch (e) {} }
  function norm(v){
    if (!v) return null;
    var items = Array.isArray(v.items) ? v.items.filter(Boolean).map(String) : [];
    var summary = String(v.summary || '').trim();
    if (!summary && items.length) summary = items.join(', ');
    if (!summary) return null;
    return { source: String(v.source || 'form'), items: items, summary: summary.slice(0, 500) };
  }
  window.MolgaInquiry = {
    set: function(v){ var c = norm(v); write(c); return c; },
    get: function(){ return read(); },
    clear: function(){ write(null); }
  };
})();
