'use strict';
(function () {
  const KEY = 'krax_onboarded_v1';
  if (localStorage.getItem(KEY)) return;
  const steps = [
    { title: '3B Görünüm', text: 'Orta alandaki 3B görünümü fare/sürükleme ile döndürün, yakınlaştırın.' },
    { title: 'Malzeme & Ayarlar', text: 'Sol accordion menüden malzeme, gövde, tırnak, montaj, LED ve dilimleme ayarlarına ulaşın.' },
    { title: 'Maliyet', text: 'Sağ panelde BOM ve maliyet özeti ile pasta grafiği görüntülenir. Değişiklikler anlık güncellenir.' }
  ];
  let idx = 0;
  function render() {
    let m = document.getElementById('kraxOnboard');
    if (!m) {
      m = document.createElement('div');
      m.id = 'kraxOnboard';
      m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:10001;';
      document.body.appendChild(m);
    }
    const s = steps[idx];
    m.innerHTML = '<div style="background:#fff;border-radius:8px;padding:18px;max-width:360px;width:90%;box-shadow:0 8px 30px rgba(0,0,0,.2);">' +
      '<div style="font-weight:600;font-size:15px;color:#1F2933;margin-bottom:6px;">' + s.title + '</div>' +
      '<div style="font-size:13px;color:#52606D;margin-bottom:14px;">' + s.text + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<button id="obSkip" style="background:none;border:none;color:#52606D;cursor:pointer;font-size:12px;">Atla</button>' +
      '<div><span style="font-size:11px;color:#52606D;margin-right:8px;">' + (idx + 1) + '/' + steps.length + '</span>' +
      '<button id="obNext" style="padding:6px 12px;border:1px solid #E4E7EB;border-radius:6px;background:#2F6FED;color:#fff;cursor:pointer;font-size:12px;">' + (idx === steps.length - 1 ? 'Bitir' : 'İleri') + '</button></div></div></div>';
    document.getElementById('obSkip').onclick = finish;
    document.getElementById('obNext').onclick = () => {
      if (idx === steps.length - 1) finish();
      else { idx++; render(); }
    };
  }
  function finish() {
    localStorage.setItem(KEY, '1');
    const m = document.getElementById('kraxOnboard');
    if (m) m.remove();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(render, 1200));
  } else {
    setTimeout(render, 1200);
  }
})();
