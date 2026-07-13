/* ============================================================
   Muladeco ERP MVP — 報價單橋接（quote-bridge.js）
   計算器頁面引入本檔後呼叫 mdRegisterCollector(collectFn, 工種名)：
   右下角出現「➕ 加入報價單」浮動按鈕 → collectFn() 回傳
   {items:[{name,spec,qty,unit,cost,margin?}]} 或 {error:'訊息'}
   → 品項寫入 localStorage 佇列，報價單頁面一鍵帶入。
   ============================================================ */
(function(){
  const KEY = 'md_quote_queue';

  function queue(){ try{ return JSON.parse(localStorage.getItem(KEY)) || []; }catch(e){ return []; } }
  function push(items){
    const q = queue();
    items.forEach(i => q.push(i));
    localStorage.setItem(KEY, JSON.stringify(q));
    return q.length;
  }

  let toastEl = null, toastTimer = null;
  function toast(html, ok){
    if(!toastEl){
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:fixed;bottom:86px;right:20px;z-index:9999;max-width:280px;'+
        'padding:12px 16px;border-radius:12px;font-size:13.5px;line-height:1.6;'+
        'box-shadow:0 4px 16px rgba(0,0,0,.18);transition:opacity .3s';
      document.body.appendChild(toastEl);
    }
    toastEl.style.background = ok ? '#3f5c38' : '#8a2f22';
    toastEl.style.color = '#fff';
    toastEl.innerHTML = html;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>{ toastEl.style.opacity = '0'; }, 6000);
  }

  // 報價單產生器已封存（2026-07-07）：不顯示「加入報價單」按鈕。
  // 待其他工具完成後恢復：把下行改為 false（quote/ 程式與橋接皆保留）。
  const MD_QUOTE_ARCHIVED = true;

  window.mdRegisterCollector = function(collect, groupName){
    if(MD_QUOTE_ARCHIVED) return;
    const btn = document.createElement('button');
    btn.textContent = '➕ 加入報價單';
    btn.style.cssText = 'position:fixed;bottom:24px;right:20px;z-index:9999;'+
      'padding:13px 20px;border:none;border-radius:26px;cursor:pointer;'+
      'background:#8a6d3b;color:#fff;font-size:14.5px;font-weight:700;font-family:inherit;'+
      'box-shadow:0 4px 14px rgba(0,0,0,.25)';
    btn.onclick = function(){
      let res;
      try{ res = collect(); }catch(e){ res = {error:'讀取計算結果失敗：'+e.message}; }
      if(!res || res.error){ toast('⚠ '+((res && res.error) || '目前無法取得計算結果'), false); return; }
      const items = res.items.map(i => Object.assign({group: groupName, mark:'normal'}, i));
      const n = push(items);
      toast('✅ 已加入 '+items.length+' 筆品項<br>'+
            '<a href="../quote/" style="color:#ffe9c7;font-weight:700">前往報價單（佇列共 '+n+' 筆）→</a>', true);
    };
    document.body.appendChild(btn);
  };
})();
