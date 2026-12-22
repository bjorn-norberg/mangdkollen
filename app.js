/* Mängdkollen v49 */ (window.MK = window.MK || {}).app = 49;
/* Mängdkollen – räkna åtgång för avjämning, fix och bruk */
(function () {
  'use strict';

  // ---- Inställningar för kontaktformuläret --------------------------------
  // formEndpoint: Cloudflare Workern som mejlar meddelandet vidare (samma som för vvs.junestaden.se).
  //               Sajtens adress måste finnas med i SITES i Workern (worker/contact.js i VVS-Formelsamlings repo).
  var CONFIG = {
    name: 'Björn',
    formEndpoint: 'https://junestaden-kontakt.bjorn-jkpg.workers.dev/api/contact'
  };

  var D = window.ATGANG_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var nf0 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 });
  var nf1 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1 });
  var nf2 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 2 });
  var nf4 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 4 });
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(el) {
    var v = parseFloat(String(el.value).replace(/\s/g, '').replace(',', '.'));
    return isFinite(v) ? v : NaN;
  }
  // Mjuk skrollning, utom för den som valt mindre rörelse i sin enhet
  function smooth() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'; }
  // Medan en helskärmsvy är öppen går resten av sidan inte att nå med tangentbord eller skärmläsare
  function modal(box, open) {
    Array.prototype.forEach.call(document.body.children, function (n) { if (n !== box && n.tagName !== 'SCRIPT') n.inert = open; });
  }
  function range(fmt, a, b) {
    return b != null && b !== a ? fmt.format(a) + '–' + fmt.format(b) : fmt.format(a);
  }

  // Mängder med lagom många decimaler: 0,21 · 1,3 · 176,4. Intervall från 10 och uppåt visas i heltal.
  function amount(a, b) {
    var hi = b == null ? a : b;
    var f = hi < 1 ? nf2 : hi < 10 || b == null || b === a ? nf1 : nf0;
    var s1 = f.format(a), s2 = f.format(hi);
    return s1 === s2 ? s2 : s1 + '–' + s2;
  }
  // Liter: heltal från 10 och uppåt, annars en decimal
  function liter(a, b) {
    var hi = b == null ? a : b, f = hi < 10 ? nf1 : nf0, s1 = f.format(a), s2 = f.format(hi);
    return s1 === s2 ? s2 : s1 + '–' + s2;
  }

  /* =========================================================
     Tema
     ========================================================= */
  var root = document.documentElement;
  var themeToggle = $('#themeToggle');

  // Mörkt är standard. Knappen växlar mellan mörkt och ljust, och valet sparas i webbläsaren.
  function isDark() { return root.dataset.theme !== 'light'; }
  function syncTheme() {
    themeToggle.setAttribute('aria-checked', String(isDark()));
    var bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', bg); });
  }
  themeToggle.addEventListener('click', function () {
    var next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    syncTheme();
  });
  syncTheme();

  /* =========================================================
     Statistik
     ========================================================= */
  var enabledUsage = D.usage.filter(function (u) { return u.enabled; });
  var calcProducts = new Set(enabledUsage.map(function (u) { return u.productId; }));
  // Kort rad under ingressen: fabrikat, produkter med kalkyl och när värdena kontrollerades
  var MONTHS = ['jan', 'feb', 'mars', 'april', 'maj', 'juni', 'juli', 'aug', 'sep', 'okt', 'nov', 'dec'];
  var checkedParts = String(D.checked).split('-');
  var checkedText = checkedParts.length === 3 ? MONTHS[+checkedParts[1] - 1] + ' ' + checkedParts[0] : D.checked;
  $('#stats').innerHTML =
    '<a href="#register"><b>' + D.brands.length + '</b> fabrikat</a>' +
    '<a href="#register"><b>' + calcProducts.size + '</b> produkter med kalkyl</a>' +
    '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Värden kontrollerade ' + esc(checkedText) + '</span>';
  $('#footerMeta').textContent = 'Data kontrollerad mot tillverkarnas källor ' + D.checked + '. ' +
    D.usage.length + ' åtgångsrader, varav ' + enabledUsage.length + ' med aktiv kalkyl.';

  /* =========================================================
     Kalkylator
     ========================================================= */
  // Fog och silikon är generella räknare med var sin knapp
  var FOG_MODE = { 'Fog': 'joint', 'Silikon': 'seal' };
  function isFog(g) { return Object.prototype.hasOwnProperty.call(FOG_MODE, g === undefined ? state.group : g); }
  var GROUPS = ['Avjämningsmassa', 'Bruk', 'Fix', 'Primer, tätskikt & spackel', 'Betong', 'EPS-betong', 'Fog', 'Silikon'];
  var FOG_DEFAULT_RHO = 1.6; // snitt av Schönox cementfogar (1,45–1,88 kg/l)
  // Generella räknare för fog och silikon (ersätter enskilda fogprodukter i kalkylatorn)
  var GENERIC = {
    joint: {
      id: 'FOG', brand: 'Generell', product: 'Fog för kakel och klinker', model: 'JOINT', unit: 'kg/l fogvolym',
      enabled: true, joint: null, extras: [], packKg: 15, url: null, status: 'Uppskattning',
      packs: [{ kg: 5, label: '5 kg påse' }, { kg: 15, label: '15 kg säck' }, { kg: 20, label: '20 kg säck' }],
      ref: '((L+B)/(L×B)) × fogbredd × fogdjup × densitet',
      check: 'Densiteten avgör åtgången. Utan tillverkarens värde används ett snitt för cementbaserade fogbruk (Schönox: 1,45–1,88 kg/l)'
    },
    seal: {
      id: 'SIL', brand: 'Generell', product: 'Silikon / mjukfog', model: 'SEALANT', unit: 'ml', min: 1,
      enabled: true, joint: null, extras: [], packKg: 300, url: null, status: 'Geometrisk beräkning',
      packs: [{ kg: 290, label: '290 ml patron' }, { kg: 300, label: '300 ml patron' }, { kg: 600, label: '600 ml foliepåse' }],
      ref: 'Fogbredd × fogdjup × längd',
      check: 'Rektangulär fogprofil. Bottningslist och konkav fog minskar åtgången något'
    }
  };
  var MODEL_TEXT = {
    AREA_THICKNESS: 'Yta × skikt × faktor',
    AREA: 'Yta × faktor',
    AREA_TROWEL: 'Yta × tandspackelfaktor',
    VOLUME_YIELD: 'Volym ÷ utbyte per säck',
    JOINT: 'Fogvolym × faktor',
    SEALANT: 'Bredd × djup × längd',
    UNSUPPORTED: 'Kräver geometri'
  };
  var el = {
    chips: $('#groupChips'), brand: $('#brandSelect'), usage: $('#usageSelect'), info: $('#productInfo'),
    area: $('#area'), thickness: $('#thickness'), waste: $('#waste'), wasteOut: $('#wasteOut'), pack: $('#pack'),
    packSelect: $('#packSelect'), packCustom: $('#packCustom'),
    slopeToggle: $('#slopeToggle'), slopeBox: $('#slopeBox'), slopeMin: $('#slopeMin'), slopeMax: $('#slopeMax'),
    jointBox: $('#jointBox'), tileL: $('#tileL'), tileB: $('#tileB'), jointW: $('#jointW'), jointD: $('#jointD'),
    sealBox: $('#sealBox'), sealW: $('#sealW'), sealD: $('#sealD'), sealLen: $('#sealLen'), packUnit: $('#packUnit'),
    jointRho: $('#jointRho'), fogPick: $('#fogPick'), fogPickName: $('#fogPickName'), jointHint: $('#jointHint'), productPick: $('#productPick'),
    trowel: $('#trowelSelect'), trowelField: document.querySelector('[data-for="trowel"]'),
    result: $('#result'), calcForm: $('#calcForm')
  };
  var SAVED_INPUTS = ['area', 'thickness', 'waste', 'tileL', 'tileB', 'jointW', 'jointD', 'sealW', 'sealD', 'sealLen'];
  var saved = store.get('calc') || {};
  var state = { group: saved.group || GROUPS[0], brand: saved.brand || null, usageId: saved.usageId || null, packTouched: false,
    perGroup: saved.perGroup || {},  // senaste val per kategori: { grupp: { brand, usageId } }
    fogId: saved.fogId || null,      // vald fog- eller silikonprodukt från registret; null = den allmänna räknaren
    rho: saved.rho || null,          // egen densitet i den allmänna fogräknaren
    tKey: saved.tKey || 'std', thick: saved.thick || {},  // fix har tunna skikt och därför en egen tjocklek
    rooms: Array.isArray(saved.rooms) ? saved.rooms : null,  // rumsmått [{ l, b }] när ytan räknas från rum, annars null
    tOwn: saved.tOwn || null };      // har man skrivit tjockleken själv? { std: true, fix: true }
  SAVED_INPUTS.forEach(function (k) { if (saved[k] != null) el[k].value = saved[k]; });
  var JOINT_HINT = el.jointHint.textContent;

  function rowsIn(group) { return D.usage.filter(function (u) { return group === 'Alla' || u.group === group; }); }

  function renderChips() {
    if (el.chips.children.length) {
      // knapparna finns redan: uppdatera bara vilken som är vald, så att fokus stannar kvar
      chipList().forEach(function (b) {
        var on = b.dataset.g === state.group;
        b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      });
    } else el.chips.innerHTML = GROUPS.map(function (g) {
      // antal valbara produkter (fix med flera tandningar räknas en gång)
      var keys = {};
      rowsIn(g).forEach(function (u) { if (u.enabled) keys[u.model === 'AREA_TROWEL' ? u.productId : u.id] = 1; });
      var n = Object.keys(keys).length;
      return '<button type="button" class="chip" role="radio" aria-checked="' + (g === state.group) + '" tabindex="' + (g === state.group ? 0 : -1) + '" data-g="' + esc(g) + '">' +
        esc(g) + (isFog(g) ? '' : '<small>' + n + '</small>') + '</button>';
    }).join('');
    var sel = el.chips.querySelector('[aria-checked="true"]');
    if (sel && el.chips.scrollWidth > el.chips.clientWidth) {
      el.chips.scrollLeft = sel.offsetLeft - el.chips.offsetLeft - (el.chips.clientWidth - sel.offsetWidth) / 2;
    }
  }
  function chipList() { return Array.prototype.slice.call(el.chips.querySelectorAll('.chip')); }
  // Som vanliga alternativknappar: Tabb till gruppen, piltangenter mellan valen
  el.chips.addEventListener('keydown', function (e) {
    var list = chipList(), i = list.indexOf(e.target.closest('.chip')), last = list.length - 1;
    var to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[e.key];
    if (i < 0 || to == null) return;
    e.preventDefault();
    var b = list[to < 0 ? last : to > last ? 0 : to];
    b.click(); b.focus({ preventScroll: true });
  });
  el.chips.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    state.group = b.dataset.g;
    state.fogId = null;
    var mem = state.perGroup[state.group] || {};
    state.brand = mem.brand || null;
    state.usageId = mem.usageId || null;
    renderChips(); renderBrands(); renderUsage(); update();
  });
  el.jointRho.addEventListener('input', function () {
    state.rho = el.jointRho.value;
    syncFog(); update();
  });
  // Fog och silikon: visa vald produkt och lås densiteten till tillverkarens värde.
  // Den egna densiteten i den allmänna räknaren påverkas inte.
  function syncFog() {
    var p = isFog() ? fogProduct() : null, joint = p && p.model === 'JOINT';
    el.fogPick.dataset.hidden = String(!p);
    if (p) el.fogPickName.textContent = fullName(p);
    el.jointRho.readOnly = !!joint;
    var text = joint ? nf2.format(p.min) : state.rho != null ? state.rho : nf2.format(FOG_DEFAULT_RHO);
    if (el.jointRho.value !== text) el.jointRho.value = text;
    el.jointHint.textContent = joint ? 'Densitet enligt tillverkarens kalkylator' +
        (p.joint ? ', för fogbredd ' + nf1.format(p.joint[0]) + '–' + nf1.format(p.joint[1]) + ' mm' : '') + '. Fogdjup är normalt plattans tjocklek.' :
      num(el.jointRho) === FOG_DEFAULT_RHO ? JOINT_HINT :
      'Egen densitet. Snittvärdet för cementbaserade fogbruk är ' + nf2.format(FOG_DEFAULT_RHO) + ' kg/l.';
  }
  $('#fogGeneric').addEventListener('click', function () { state.fogId = null; renderUsage(); update(); });

  function renderBrands() {
    if (isFog()) return;
    var rows = rowsIn(state.group);
    var brands = [];
    rows.forEach(function (u) { if (brands.indexOf(u.brand) < 0) brands.push(u.brand); });
    brands.sort(function (a, b) {
      // fabrikat med aktiv kalkyl först, sedan alfabetiskt
      var ea = rows.some(function (u) { return u.brand === a && u.enabled; });
      var eb = rows.some(function (u) { return u.brand === b && u.enabled; });
      return ea === eb ? a.localeCompare(b, 'sv') : (ea ? -1 : 1);
    });
    if (brands.indexOf(state.brand) < 0) state.brand = brands[0];
    el.brand.innerHTML = brands.map(function (b) {
      var n = rows.filter(function (u) { return u.brand === b && u.enabled; }).length;
      return '<option value="' + esc(b) + '"' + (b === state.brand ? ' selected' : '') + '>' + esc(b) + (n ? '' : ' (ingen kalkyl)') + '</option>';
    }).join('');
  }
  el.brand.addEventListener('change', function () {
    state.brand = el.brand.value; state.usageId = null; renderUsage(); update();
  });

  function usageLabel(u) {
    var ref = u.ref && u.ref.length > 44 ? u.ref.slice(0, 42) + '…' : u.ref;
    return u.product + (ref ? ' · ' + ref : '') + (u.enabled ? '' : ' (ingen kalkyl)');
  }
  // Fix: en rad per produkt i listan, tandningen väljs i en egen lista
  function isTrowel(u) { return u.model === 'AREA_TROWEL'; }
  function trowelLabel(u) { return (u.ref || '').replace(/\s*tandning$/i, ''); }
  function trowelSize(u) { var m = /(\d+(?:[.,]\d+)?)/.exec(u.ref || ''); return m ? parseFloat(m[1].replace(',', '.')) : 0; }
  function defaultTrowel(members) {
    // 8 mm är tillverkarnas vanligaste referens; annars första
    return members.find(function (u) { return u.enabled && trowelSize(u) === 8; }) ||
      members.find(function (u) { return u.enabled && /normal|plattsättning|golv \(/i.test(u.ref || ''); }) ||
      members.find(function (u) { return u.enabled; }) || members[0];
  }
  var entries = [];
  function entryOf(id) { return entries.find(function (e) { return e.members.some(function (u) { return u.id === id; }); }); }
  function renderUsage() {
    if (isFog()) { el.trowelField.dataset.hidden = 'true'; syncFog(); renderPacks(current()); return; }
    var rows = rowsIn(state.group).filter(function (u) { return u.brand === state.brand; });
    var byKey = {};
    entries = [];
    rows.forEach(function (u) {
      var key = isTrowel(u) ? 'P:' + u.productId : u.id;
      if (!byKey[key]) entries.push(byKey[key] = { key: key, members: [] });
      byKey[key].members.push(u);
    });
    entries.forEach(function (e) {
      e.members.sort(function (a, b) { return trowelSize(a) - trowelSize(b); });
      e.enabled = e.members.some(function (u) { return u.enabled; });
      // referenstext bara när produkten har flera varianter (t.ex. HA med KH resp. SPR)
      var u0 = e.members[0];
      var variants = rows.filter(function (u) { return u.productId === u0.productId; }).length;
      e.label = isTrowel(u0) || variants === 1 ? u0.product + (e.enabled ? '' : ' (ingen kalkyl)') : usageLabel(u0);
    });
    entries.sort(function (a, b) { return (a.enabled === b.enabled ? 0 : a.enabled ? -1 : 1) || a.label.localeCompare(b.label, 'sv'); });
    var sel = entryOf(state.usageId) || entries[0];
    if (sel && !sel.members.some(function (u) { return u.id === state.usageId; })) state.usageId = defaultTrowel(sel.members).id;
    if (!sel) state.usageId = null;
    el.usage.innerHTML = entries.map(function (e) {
      return '<option value="' + esc(e.key) + '"' + (e === sel ? ' selected' : '') + '>' + esc(e.label) + '</option>';
    }).join('');
    renderTrowel(sel);
    renderPacks(current());
  }
  function renderTrowel(entry) {
    var show = !!entry && isTrowel(entry.members[0]);
    el.trowelField.dataset.hidden = String(!show);
    if (!show) return;
    el.trowel.innerHTML = entry.members.map(function (u) {
      return '<option value="' + u.id + '"' + (u.id === state.usageId ? ' selected' : '') + '>' + esc(trowelLabel(u)) + (u.enabled ? '' : ' (ingen kalkyl)') + '</option>';
    }).join('');
  }
  el.usage.addEventListener('change', function () {
    var e = entries.find(function (x) { return x.key === el.usage.value; });
    state.usageId = e ? defaultTrowel(e.members).id : null;
    renderTrowel(e);
    renderPacks(current());
    update();
    rememberRecent();
  });
  el.trowel.addEventListener('change', function () {
    state.usageId = el.trowel.value; // samma produkt: behåll vald förpackning
    update();
  });

  // Förpackningar: lista med tillverkarens storlekar + "Annan storlek"
  function renderPacks(u) {
    var packs = (u && u.packs) || [];
    var sel = packs.some(function (p) { return p.kg === (u && u.packKg); }) ? u.packKg : (packs[0] && packs[0].kg);
    el.packSelect.innerHTML = packs.map(function (p) {
      return '<option value="' + p.kg + '"' + (p.kg === sel ? ' selected' : '') + '>' + esc(p.label) + '</option>';
    }).join('') + '<option value="custom"' + (packs.length ? '' : ' selected') + '>' + (packs.length ? 'Annan storlek…' : 'Ange egen vikt…') + '</option>';
    el.pack.value = '';
    syncPackCustom();
  }
  function syncPackCustom() {
    var custom = el.packSelect.value === 'custom';
    el.packCustom.hidden = !custom;
    state.packTouched = custom;
  }
  function selectedPack() {
    if (el.packSelect.value === 'custom') {
      var v = num(el.pack);
      return v > 0 ? { kg: v, label: nf2.format(v) + (current() && current().model === 'SEALANT' ? ' ml' : ' kg') + ' (egen)' } : null;
    }
    var u = current(), kg = parseFloat(el.packSelect.value);
    return (u && u.packs.find(function (p) { return p.kg === kg; })) || null;
  }
  el.packSelect.addEventListener('change', function () {
    syncPackCustom();
    if (state.packTouched) el.pack.focus();
    update();
  });
  el.pack.addEventListener('input', update);

  // "SCHÖNOX" + "SCHÖNOX Q4" ska bli "SCHÖNOX Q4"
  function fullName(u) {
    return u.product.toLowerCase().indexOf(u.brand.toLowerCase()) === 0 ? u.product : u.brand + ' ' + u.product;
  }
  function fogProduct() {
    var model = GENERIC[FOG_MODE[state.group]].model;
    return D.usage.find(function (u) { return u.id === state.fogId && u.model === model && u.enabled; }) || null;
  }
  function current() {
    if (isFog()) {
      if (fogProduct()) return fogProduct();
      var g = GENERIC[FOG_MODE[state.group]];
      if (FOG_MODE[state.group] === 'joint') g.min = num(el.jointRho) > 0 ? num(el.jointRho) : FOG_DEFAULT_RHO;
      return g;
    }
    return D.usage.find(function (u) { return u.id === state.usageId; }) || null;
  }

  // Rumsmått: ytan blir summan av längd × bredd. Ett halvifyllt rum ger ett fel i stället för att tyst hoppas över.
  var roomBox = $('#roomBox'), roomList = $('#roomList'), roomToggle = $('#roomToggle'), roomAdd = $('#roomAdd');
  var MAX_ROOMS = 20, areaBefore = '';
  function toNum(s) { return num({ value: s }); }
  function roomArea(r) { var a = toNum(r.l) * toNum(r.b); return toNum(r.l) > 0 && toNum(r.b) > 0 ? a : 0; }
  function roomEmpty(r) { return !r.l.trim() && !r.b.trim(); }
  function roomError() {
    var n = state.rooms.findIndex(function (r) { return !roomEmpty(r) && !roomArea(r); });
    if (n >= 0) return 'Fyll i både längd och bredd' + (state.rooms.length > 1 ? ' för rum ' + (n + 1) : '') + '.';
    return state.rooms.every(roomEmpty) ? 'Ange rummets längd och bredd.' : null;
  }
  function renderRooms() {
    var open = !!state.rooms;
    roomBox.hidden = !open;
    roomToggle.textContent = open ? 'Ange ytan direkt' : 'Räkna från rumsmått';
    roomToggle.setAttribute('aria-expanded', String(open));
    el.area.readOnly = open;
    if (!open) { roomList.innerHTML = ''; return; }
    roomList.innerHTML = state.rooms.map(function (r, i) {
      var n = i + 1, field = function (k, name) {
        return '<span class="input-unit"><input class="input" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-room="' + i + '" data-k="' + k +
          '" placeholder="' + name + '" aria-label="' + name + ' rum ' + n + ', meter" value="' + esc(r[k]) + '"><span>m</span></span>';
      };
      return '<div class="room" role="group" aria-label="Rum ' + n + '"><div class="room__head"><span>Rum ' + n + '</span><span class="room__sum"></span>' +
        (state.rooms.length > 1 ? '<button type="button" class="linkbtn" data-room-del="' + i + '" aria-label="Ta bort rum ' + n + '">Ta bort</button>' : '') +
        '</div><div class="room__dims">' + field('l', 'Längd') + '<span aria-hidden="true">×</span>' + field('b', 'Bredd') + '</div></div>';
    }).join('');
    roomAdd.hidden = state.rooms.length >= MAX_ROOMS;
    syncRooms();
  }
  function syncRooms() {
    if (!state.rooms) return;
    var total = 0;
    state.rooms.forEach(function (r, i) {
      var a = roomArea(r), box = roomList.children[i];
      total += a;
      box.querySelector('.room__sum').textContent = a ? nf2.format(a) + ' m²' : '';
      box.querySelectorAll('.input').forEach(function (inp) {
        inp.setAttribute('aria-invalid', String(!roomEmpty(r) && !(toNum(r[inp.dataset.k]) > 0)));
      });
    });
    el.area.value = total ? String(Math.round(total * 100) / 100).replace('.', ',') : '';
  }
  function roomField(i, k) { return roomList.querySelector('[data-room="' + i + '"][data-k="' + k + '"]'); }
  roomToggle.addEventListener('click', function () {
    if (state.rooms) {
      state.rooms = null;
      if (!el.area.value) el.area.value = areaBefore || '12';  // inget ifyllt: tillbaka till ytan man hade
      renderRooms(); update();
      return;
    }
    areaBefore = el.area.value;
    state.rooms = [{ l: '', b: '' }];
    renderRooms(); update();
    roomField(0, 'l').focus();
  });
  roomAdd.addEventListener('click', function () {
    state.rooms.push({ l: '', b: '' });
    renderRooms(); update();
    roomField(state.rooms.length - 1, 'l').focus();
  });
  roomList.addEventListener('input', function (e) {
    state.rooms[+e.target.dataset.room][e.target.dataset.k] = e.target.value;
    syncRooms(); update();
  });
  roomList.addEventListener('click', function (e) {
    var b = e.target.closest('[data-room-del]');
    if (!b) return;
    var i = +b.dataset.roomDel;
    state.rooms.splice(i, 1);
    renderRooms(); update();
    (roomList.querySelectorAll('[data-room-del]')[Math.min(i, state.rooms.length - 1)] || roomAdd).focus();
  });

  // Lutande yta
  function setSlope(open) {
    el.slopeBox.hidden = !open;
    el.slopeToggle.textContent = el.slopeBox.hidden ? 'Lutande yta? Räkna medeltjocklek' : 'Ange medeltjocklek direkt';
    el.thickness.readOnly = open;
    syncSlope();
  }
  el.slopeToggle.addEventListener('click', function () { setSlope(el.slopeBox.hidden); state.tOwn[state.tKey] = true; update(); });
  // Fix läggs i 3–5 mm, avjämning ofta i 10 mm eller mer. Tjockleken får därför inte följa med mellan dem.
  var THICK_DEFAULT = { std: '10', fix: '4' };
  // Sparat innan tOwn fanns: ett annat värde än standard har man skrivit själv
  if (!state.tOwn) {
    state.tOwn = {};
    if (saved.thickness != null) state.tOwn[state.tKey] = saved.thickness !== THICK_DEFAULT[state.tKey];
    Object.keys(state.thick).forEach(function (k) { if (k !== state.tKey) state.tOwn[k] = state.thick[k] !== THICK_DEFAULT[k]; });
  }
  function inLayer(u, t) { return Math.min(Math.max(t, u.layerMin != null ? u.layerMin : t), u.layerMax != null ? u.layerMax : Infinity); }
  function setThickness(t) { el.thickness.value = String(t).replace('.', ','); }
  function syncThickness(u) {
    var key = u.group === 'Fix' ? 'fix' : 'std';
    el.slopeToggle.hidden = key === 'fix';
    if (key !== state.tKey) {
      state.thick[state.tKey] = el.thickness.value;
      if (!el.slopeBox.hidden) setSlope(false);
      el.thickness.value = state.thick[key] || THICK_DEFAULT[key];
      state.tKey = key;
    }
    // Börja på en tjocklek som produkten klarar. Ett värde man har skrivit själv ändras aldrig.
    if (!state.tOwn[key]) setThickness(inLayer(u, +THICK_DEFAULT[key]));
  }
  el.thickness.addEventListener('input', function () { state.tOwn[state.tKey] = true; });
  el.result.addEventListener('click', function (e) {
    var b = e.target.closest('[data-thick]');
    if (!b) return;
    state.tOwn[state.tKey] = true;
    setThickness(b.dataset.thick);
    update();
    el.result.focus({ preventScroll: true }); // knappen försvinner när svaret visas
  });
  function syncSlope() {
    if (el.slopeBox.hidden) return;
    var a = num(el.slopeMin), b = num(el.slopeMax);
    if (isFinite(a) && isFinite(b)) el.thickness.value = String(Math.round(((a + b) / 2) * 10) / 10).replace('.', ',');
  }
  [el.slopeMin, el.slopeMax].forEach(function (i) { i.addEventListener('input', function () { syncSlope(); update(); }); });
  [el.area, el.thickness, el.tileL, el.tileB, el.jointW, el.jointD, el.sealW, el.sealD, el.sealLen].forEach(function (i) { i.addEventListener('input', update); });
  el.waste.addEventListener('input', update);

  function infoTags(u) {
    var t = [];
    t.push('<span class="tag">' + esc(MODEL_TEXT[u.model]) + '</span>');
    if (u.min != null && u.model !== 'SEALANT') t.push('<span class="tag">' + range(nf4, u.min, u.max) + ' ' + esc(u.unit) + '</span>');
    if (u.joint) t.push('<span class="tag">Fogbredd ' + nf1.format(u.joint[0]) + '–' + nf1.format(u.joint[1]) + ' mm</span>');
    if (u.layerMin != null || u.layerMax != null) {
      t.push('<span class="tag">Skikt ' + (u.layerMin == null ? 'max ' + nf1.format(u.layerMax) : u.layerMax == null ? 'från ' + nf1.format(u.layerMin) :
        nf1.format(u.layerMin) + '–' + nf1.format(u.layerMax)) + ' mm</span>');
    }
    var ok = /verifierat/i.test(u.status || '');
    t.push('<span class="tag ' + (ok ? 'tag--ok' : 'tag--warn') + '">' + esc(u.status || 'Status saknas') + '</span>');
    return t.join('');
  }

  var bagIcon = '<svg class="bags__icon" viewBox="0 0 40 40" aria-hidden="true"><path d="M9 8h22l3 6-2 20H8L6 14z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M6 14h28M14 21h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  // Några datablad finns bara hos återförsäljare
  var RETAILER = /^https:\/\/[^/]*(derome\.se|bygma\.se|k-rauta\.fi)\//;
  function sourceLink(u) {
    return u.url ? '<a class="source" href="' + esc(u.url) + '" target="_blank" rel="noopener">' +
      (RETAILER.test(u.url) ? 'Öppna uppgiften hos återförsäljaren ↗' : 'Öppna tillverkarens källa ↗') + '</a>' : '';
  }
  function checkNote(u) {
    var parts = [];
    if (u.ref) parts.push('Referens: ' + u.ref + '.');
    if (u.check) parts.push(u.check + '.');
    if (u.original) parts.push('Originaluppgift: ”' + u.original + '”.');
    return parts.length ? '<div class="note"><strong>Kontrollera</strong><p>' + esc(parts.join(' ')) + '</p></div>' : '';
  }

  function renderResult() {
    el.wasteOut.textContent = el.waste.value + ' %';
    var u = current();
    var isFogGroup = isFog();
    var needsT = !!u && (u.model === 'AREA_THICKNESS' || u.model === 'VOLUME_YIELD');
    if (needsT) syncThickness(u);
    el.productPick.dataset.hidden = String(isFogGroup);
    if (!isFog() && state.usageId) state.perGroup[state.group] = { brand: state.brand, usageId: state.usageId };
    var snapshot = { group: state.group, brand: state.brand, usageId: state.usageId, perGroup: state.perGroup,
      fogId: state.fogId, rho: state.rho, tKey: state.tKey, thick: state.thick, tOwn: state.tOwn, rooms: state.rooms };
    SAVED_INPUTS.forEach(function (k) { snapshot[k] = el[k].value; });
    saveCalc(snapshot);

    if (!u) {
      el.info.innerHTML = '';
      el.result.innerHTML = '<p class="result__title">Resultat</p><p class="empty">Inga produkter i den här gruppen ännu.</p>';
      return;
    }
    el.info.innerHTML = infoTags(u);
    document.querySelector('[data-for="thickness"]').dataset.hidden = String(!needsT);
    el.slopeBox.dataset.hidden = String(!needsT);
    var isJoint = u.model === 'JOINT', isSeal = u.model === 'SEALANT';
    el.jointBox.dataset.hidden = String(!(isJoint && u.enabled));
    el.sealBox.dataset.hidden = String(!(isSeal && u.enabled));
    document.querySelector('[data-for="area"]').dataset.hidden = String(isSeal);
    roomBox.dataset.hidden = String(isSeal);
    document.querySelector('[data-for="pack"]').dataset.hidden = String(!u.enabled);
    var unit = isSeal ? 'ml' : 'kg';
    el.packUnit.textContent = unit;

    var head = '<p class="result__title">Resultat</p><p class="result__product">' + esc(u.brand === 'Generell' ? u.product : fullName(u)) + '</p>';

    if (!u.enabled) {
      el.result.innerHTML = head +
        '<div class="note note--block"><strong>Ingen automatisk mängd</strong><p>' + esc(u.blockReason || 'Villkor saknas') +
        '. Registrerat värde: ' + (u.min != null ? range(nf2, u.min, u.max) + ' ' + esc(u.unit) : 'saknas') + '.</p></div>' +
        checkNote(u) + sourceLink(u);
      return;
    }

    var A = num(el.area), T = num(el.thickness), W = num(el.waste) / 100;
    var pk = selectedPack(), P = pk ? pk.kg : NaN;
    var err = null, better = null;
    var tl = num(el.tileL) * 10, tb = num(el.tileB) * 10, jw = num(el.jointW), jd = num(el.jointD);
    var sw = num(el.sealW), sd = num(el.sealD), sl = num(el.sealLen);
    el.area.setAttribute('aria-invalid', String(!isSeal && !state.rooms && !(A > 0)));
    el.thickness.setAttribute('aria-invalid', String(needsT && !(T > 0)));
    el.jointW.setAttribute('aria-invalid', String(isJoint && u.joint && !(jw >= u.joint[0] && jw <= u.joint[1])));
    if (!isSeal && state.rooms && roomError()) err = roomError();
    else if (!isSeal && !(A > 0)) err = 'Ange en yta större än noll.';
    else if (needsT && !(T > 0)) err = 'Ange en medeltjocklek större än noll.';
    else if (isJoint && !(tl > 0 && tb > 0 && jw > 0 && jd > 0)) err = 'Ange plattans mått, fogbredd och fogdjup.';
    else if (isJoint && u.joint && (jw < u.joint[0] || jw > u.joint[1])) {
      err = 'Fogbredden ' + nf1.format(jw) + ' mm ligger utanför produktens intervall ' + nf1.format(u.joint[0]) + '–' + nf1.format(u.joint[1]) + ' mm.';
    }
    else if (isSeal && !(sw > 0 && sd > 0 && sl > 0)) err = 'Ange fogbredd, fogdjup och foglängd.';
    else if (needsT && ((u.layerMin != null && T < u.layerMin) || (u.layerMax != null && T > u.layerMax))) {
      var span = u.layerMin == null ? 'högst ' + nf1.format(u.layerMax) : u.layerMax == null ? 'minst ' + nf1.format(u.layerMin) :
        nf1.format(u.layerMin) + '–' + nf1.format(u.layerMax);
      err = 'Skikttjockleken ' + nf1.format(T) + ' mm passar inte produkten (' + span + ' mm). Välj en annan produkt eller justera skiktet.';
      if (el.slopeBox.hidden) better = inLayer(u, T);
    }
    if (err) {
      el.result.innerHTML = head + '<div class="note note--warn"><strong>Kan inte räkna ännu</strong><p>' + esc(err) + '</p>' +
        (better != null ? '<button type="button" class="btn2" data-thick="' + better + '">Räkna med ' + nf1.format(better) + ' mm</button>' : '') + '</div>' + checkNote(u) + sourceLink(u);
      return;
    }

    var html = head;
    if (u.model === 'VOLUME_YIELD') {
      var liters = A * T * (1 + W); // m² × mm = liter
      if (!(P > 0)) P = u.packKg, pk = { label: nf1.format(u.packKg) + ' kg säck' };
      // utbytet (l/säck) skalas med förpackningens vikt; intervall ger antal säckar min–max
      var yMin = u.min / u.packKg * P, yMax = (u.max != null ? u.max : u.min) / u.packKg * P;
      var bagsMin = Math.ceil(liters / yMax - 1e-9), bagsMax = Math.ceil(liters / yMin - 1e-9);
      html += '<div class="big"><span class="big__num">' + liter(liters) + '</span><span class="big__unit">liter färdig massa</span></div>' +
        '<div class="bags">' + bagIcon + '<div><div class="bags__num">' + (bagsMin === bagsMax ? nf0.format(bagsMax) : nf0.format(bagsMin) + '–' + nf0.format(bagsMax)) +
        ' st</div><div class="bags__txt">' + esc(pk.label) + ' · ca ' + range(nf1, yMin, yMax !== yMin ? yMax : null) + ' l per st</div></div></div>' +
        '<dl class="kv"><dt>Volym utan spill</dt><dd>' + nf1.format(A * T) + ' l (' + nf2.format(A * T / 1000) + ' m³)</dd>' +
        '<dt>Utbyte enligt källa</dt><dd>' + range(nf1, u.min, u.max) + ' l / ' + nf0.format(u.packKg) + ' kg</dd>' +
        '<dt>Torrvikt</dt><dd>' + nf0.format(bagsMax * P) + ' kg</dd>';
      if (u.waterMin != null) {
        var wPer = P / u.packKg;
        html += '<dt>Blandningsvatten</dt><dd class="hl">ca ' + liter(bagsMin * u.waterMin * wPer, bagsMax * (u.waterMax || u.waterMin) * wPer) + ' l</dd>' +
          '<dt>Vatten per säck</dt><dd>' + range(nf1, u.waterMin, u.waterMax) + ' l / ' + nf0.format(u.packKg) + ' kg</dd>';
      }
      html += '<dt>Spill</dt><dd>' + nf0.format(W * 100) + ' %</dd></dl>';
    } else {
      // Bas: m² (yta), m²·mm (skikt), liter fogvolym (fog) eller ml (mjukfog)
      var jointLpm2 = isJoint ? (tl + tb) / (tl * tb) * jw * jd : 0; // mm-mått ger liter per m²
      var base = u.model === 'AREA_THICKNESS' ? A * T : isJoint ? A * jointLpm2 : isSeal ? sw * sd * sl : A;
      var kgMin = base * u.min * (1 + W);
      var kgMax = base * (u.max != null ? u.max : u.min) * (1 + W);
      var fmtKg = function (a, b) { return isSeal ? nf0.format(a) : amount(a, b); };
      html += '<div class="big"><span class="big__num">' + fmtKg(kgMin, kgMax) + '</span><span class="big__unit">' + unit + ' inkl. spill</span></div>';
      if (P > 0) {
        var bMin = Math.ceil(kgMin / P - 1e-9), bMax = Math.ceil(kgMax / P - 1e-9);
        html += '<div class="bags">' + bagIcon + '<div><div class="bags__num">' + (bMin === bMax ? nf0.format(bMin) : nf0.format(bMin) + '–' + nf0.format(bMax)) +
          ' st</div><div class="bags__txt">' + esc(pk.label) + ', avrundat uppåt</div></div></div>';
      } else {
        html += '<div class="note note--warn"><strong>Förpackning saknas</strong><p>' + (u.packs.length ? 'Fyll i förpackningens storlek för att få antal.' :
          'Källan anger ingen förpackningsstorlek för produkten. Fyll i vikten för att få antal.') + '</p></div>';
      }
      (u.extras || []).forEach(function (x) {
        var xkg = base * x.factor * (1 + W);
        // Sand till slipsats säljs löst eller i olika säckar: då visas bara vikten
        html += '<div class="bags bags--extra">' + bagIcon + '<div><div class="bags__num">+ ' +
          (x.packKg ? nf0.format(Math.ceil(xkg / x.packKg - 1e-9)) + ' st' : amount(xkg) + ' kg') + '</div><div class="bags__txt">' +
          esc(x.name) + (x.packKg ? ' · ' + amount(xkg) + ' kg, ' + nf0.format(x.packKg) + ' kg säck' : ' tillkommer') + '</div></div></div>';
      });
      html += '<dl class="kv">';
      if (!isSeal) html += '<dt>Faktor</dt><dd>' + range(nf4, u.min, u.max) + ' ' + esc(u.unit) + '</dd>';
      if (isJoint) html += '<dt>Fogvolym</dt><dd>' + nf2.format(jointLpm2) + ' l/m² · ' + nf1.format(base) + ' l</dd>' +
        '<dt>Per m² fogad yta</dt><dd>' + nf2.format(jointLpm2 * u.min) + ' kg/m²</dd>';
      if (isSeal) html += '<dt>Per meter fog</dt><dd>' + nf0.format(sw * sd) + ' ml/m</dd>';
      html += '<dt>Utan spill</dt><dd>' + fmtKg(kgMin / (1 + W), kgMax / (1 + W)) + ' ' + unit + '</dd>';
      if (u.model === 'AREA_THICKNESS') html += '<dt>Färdig volym (geometri)</dt><dd>' + liter(A * T * (1 + W)) + ' l</dd>';
      if (u.waterMin != null && u.packKg) {
        var wMin = kgMin / u.packKg * u.waterMin, wMax = kgMax / u.packKg * (u.waterMax != null ? u.waterMax : u.waterMin);
        html += '<dt>Blandningsvatten</dt><dd class="hl">ca ' + liter(wMin, wMax) + ' l</dd>';
        html += '<dt>Vatten per säck</dt><dd>' + range(nf1, u.waterMin, u.waterMax) + ' l / ' + nf0.format(u.packKg) + ' kg</dd>';
      }
      html += '<dt>Spill</dt><dd>' + nf0.format(W * 100) + ' %</dd></dl>';
    }
    html += shareButton() + checkNote(u) + sourceLink(u);
    el.result.innerHTML = html;
  }

  function update() {
    renderResult();
    syncBar();
    announce();
  }
  // Skärmläsare: läs bara upp själva svaret, och först när man har slutat skriva. Inget läses upp när sidan öppnas.
  var srResult = $('#srResult'), srTimer = 0, srLast = null;
  function resultText() {
    var t = function (s) { var n = el.result.querySelector(s); return n ? n.textContent.trim() : ''; };
    if (!t('.big__num')) return t('.note--warn p, .note--block p') || t('.empty');
    var parts = [t('.result__product') + ': ' + t('.big__num') + ' ' + t('.big__unit')];
    el.result.querySelectorAll('.bags').forEach(function (b) {
      parts.push(b.querySelector('.bags__num').textContent + ' ' + b.querySelector('.bags__txt').textContent);
    });
    return parts.join('. ');
  }
  function announce() {
    clearTimeout(srTimer);
    if (srLast === null) { srLast = resultText(); return; }
    srTimer = setTimeout(function () {
      var text = resultText();
      if (text !== srLast) srResult.textContent = srLast = text;
    }, 900);
  }

  // ---- Fast resultatrad på mobil: visar svaret medan man fyller i fälten ----
  var bar = $('#resultBar'), barMain = $('#resultBarMain'), barSub = $('#resultBarSub');
  var mqMobile = window.matchMedia('(max-width: 920px)');
  function syncBar() {
    var big = el.result.querySelector('.big__num'), unit = el.result.querySelector('.big__unit');
    var bags = el.result.querySelector('.bags__num'), bagsTxt = el.result.querySelector('.bags__txt');
    var note = el.result.querySelector('.note--warn strong, .note--block strong');
    if (big) {
      barMain.textContent = big.textContent + ' ' + (unit ? unit.textContent.replace(' inkl. spill', '') : '');
      barSub.textContent = bags ? bags.textContent + ' · ' + (bagsTxt ? bagsTxt.textContent.split(', ')[0].split(' · ')[0] : '') : 'Visa detaljer';
    } else {
      barMain.textContent = note ? note.textContent : 'Resultat';
      barSub.textContent = note ? note.parentNode.querySelector('p').textContent : 'Visa detaljer';
    }
    // Visa raden när man arbetar i formuläret och resultatkortet inte syns
    var vh = window.innerHeight, f = el.calcForm.getBoundingClientRect(), r = el.result.getBoundingClientRect();
    var calcInView = f.top < vh * 0.6 && f.bottom > 120;
    var resultInView = r.top < vh - 120 && r.bottom > 120;
    var show = mqMobile.matches && calcInView && !resultInView;
    bar.classList.toggle('is-visible', show);
    document.body.classList.toggle('has-resultbar', show);
  }
  bar.addEventListener('click', function () { el.result.scrollIntoView({ behavior: smooth(), block: 'start' }); });
  window.addEventListener('scroll', syncBar, { passive: true });
  window.addEventListener('resize', syncBar);
  (mqMobile.addEventListener ? mqMobile.addEventListener.bind(mqMobile, 'change') : mqMobile.addListener.bind(mqMobile))(syncBar);

  // ---- Markera vilken del av sidan man är i (flikrad i appen och menyn i sidhuvudet) ----
  var SECTIONS = ['kalkyl', 'register', 'kontakt'];
  var navLinks = document.querySelectorAll('.tabbar a, .nav a');
  function syncNav() {
    var vh = window.innerHeight, active = SECTIONS[0];
    SECTIONS.forEach(function (id) {
      var sec = document.getElementById(id);
      if (sec && sec.getBoundingClientRect().top < vh * 0.45) active = id;
    });
    // längst ner på sidan: sista sektionen
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) active = SECTIONS[SECTIONS.length - 1];
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + active) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', syncNav, { passive: true });
  window.addEventListener('resize', syncNav);
  syncNav();

  /* ---- Dela en uträkning ----
     Allt ligger i adressens #-del, som webbläsaren aldrig skickar till servern:
     #p=A038&n=alfix-planemix-10&a=18.48&t=10&w=5&k=20
     p = åtgångsrad, n = produktnamn (kontroll), a = yta, t = tjocklek, w = spill, k = förpackning, c = egen förpackning.
     Fog: L, B, jw, jd, r (densitet). Silikon: sw, sd, sl. */
  var SHARE_FIELDS = {
    a: 'area', t: 'thickness', L: 'tileL', B: 'tileB', jw: 'jointW', jd: 'jointD', sw: 'sealW', sd: 'sealD', sl: 'sealLen'
  };
  var SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 11H5.5v9h13v-9H17"/></svg>';
  // Telefoner har en egen delningsmeny. På datorn är det enklare att få texten och länken kopierade.
  var phoneShare = !!navigator.share && window.matchMedia('(pointer: coarse)').matches;
  function shareButton() {
    return '<button type="button" class="btn2 share" data-share>' + SHARE_ICON + '<span>' + (phoneShare ? 'Dela uträkningen' : 'Kopiera uträkningen med länk') + '</span></button>';
  }
  function slug(u) { return norm(u.brand === 'Generell' ? u.product : fullName(u)).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  // Vilka fält som behövs för produkten
  function shareKeys(u) {
    return u.model === 'SEALANT' ? ['sw', 'sd', 'sl'] : u.model === 'JOINT' ? ['a', 'L', 'B', 'jw', 'jd'] :
      u.model === 'AREA_THICKNESS' || u.model === 'VOLUME_YIELD' ? ['a', 't'] : ['a'];
  }
  function shareUrl(u) {
    var q = ['p=' + u.id, 'n=' + slug(u)];
    shareKeys(u).forEach(function (k) { q.push(k + '=' + num(el[SHARE_FIELDS[k]])); });
    if (u.id === 'FOG') q.push('r=' + num(el.jointRho));
    q.push('w=' + el.waste.value);
    if (el.packSelect.value !== 'custom') q.push('k=' + el.packSelect.value);
    else if (num(el.pack) > 0) q.push('c=' + num(el.pack));
    return location.origin + location.pathname + '#' + q.join('&');
  }
  function shareText(u) {
    var t = function (n, s) { var x = n.querySelector(s); return x ? x.textContent.trim() : ''; };
    var res = el.result, bags = res.querySelector('.bags:not(.bags--extra)'), amountText = t(res, '.big__num') + ' ' + t(res, '.big__unit').replace(' inkl. spill', '');
    var lines = [t(res, '.result__product') + ': ' + (bags ? t(bags, '.bags__num') + ' ' + t(bags, '.bags__txt').split(', ')[0].split(' · ')[0] + ', ' + amountText : amountText)];
    res.querySelectorAll('.bags--extra').forEach(function (b) { lines.push(t(b, '.bags__num') + ' ' + t(b, '.bags__txt')); });
    var v = function (k) { return nf2.format(num(el[k])); };
    lines.push((u.model === 'SEALANT' ? 'Fog ' + v('sealW') + ' × ' + v('sealD') + ' mm, ' + v('sealLen') + ' m' :
      v('area') + ' m²' + (u.model === 'JOINT' ? ', platta ' + v('tileL') + ' × ' + v('tileB') + ' cm, fog ' + v('jointW') + ' × ' + v('jointD') + ' mm' :
        shareKeys(u).indexOf('t') > 0 ? ', ' + v('thickness') + ' mm' : isTrowel(u) ? ', fixkam ' + trowelLabel(u) : '')) + ', ' + el.waste.value + ' % spill');
    return lines.join('\n');
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject(new Error('Urklipp saknas'));
  }
  el.result.addEventListener('click', function (e) {
    var b = e.target.closest('[data-share]');
    if (!b) return;
    var u = current(), text = shareText(u), url = shareUrl(u), label = b.querySelector('span'), old = label.textContent;
    if (phoneShare) {
      navigator.share({ title: 'Mängdkollen', text: text, url: url }).catch(function () {}); // avbruten delning är inget fel
      return;
    }
    copyText(text + '\n' + url).then(function () {
      label.textContent = srResult.textContent = 'Kopierat';
      setTimeout(function () { label.textContent = old; }, 2000);
    }, function () { window.prompt('Kopiera länken:', url); });
  });

  // Läser en delad länk. Ger null om adressen inte är en sådan, och { error } om den inte går att använda.
  function readShare() {
    if (!/^#p=/.test(location.hash)) return null;
    var q = {}, bad = { error: 'Länken är ofullständig, så uträkningen kunde inte öppnas.' };
    location.hash.slice(1).split('&').forEach(function (s) { var i = s.indexOf('='); if (i > 0) q[s.slice(0, i)] = s.slice(i + 1); });
    var u = q.p === 'FOG' ? GENERIC.joint : q.p === 'SIL' ? GENERIC.seal : D.usage.find(function (x) { return x.id === q.p; });
    if (!u || !u.enabled || slug(u) !== q.n) return { error: 'Produkten i länken finns inte längre i registret.' };
    // bara vanliga positiva tal
    var good = function (s) { return /^\d{1,7}(\.\d{1,6})?$/.test(s || '') && +s > 0; };
    if (!shareKeys(u).every(function (k) { return good(q[k]); })) return bad;
    if (!/^\d{1,2}$/.test(q.w || '') || +q.w > 30 || (u.id === 'FOG' && !good(q.r))) return bad;
    return { u: u, q: q, pack: good(q.c) ? null : q.k, custom: good(q.c) ? q.c : null };
  }
  // En delad uträkning visas utan att skriva över besökarens egen. Den egna ersätts först när man ändrar något.
  var shared = null, sharedNote = $('#sharedNote');
  function saveCalc(snapshot) {
    if (shared) {
      var now = JSON.stringify(snapshot);
      if (shared.snap == null) shared.snap = now;
      if (shared.snap === now) return;
      endShared();
    }
    store.set('calc', snapshot);
  }
  function endShared() {
    shared = null; sharedNote.hidden = true;
    if (/^#p=/.test(location.hash)) endSharedAddress();
  }
  function endSharedAddress() { history.replaceState(history.state, '', location.pathname + location.search); }
  function applyShare(s) {
    var u = s.u, generic = u.id === 'FOG' || u.id === 'SIL', comma = function (v) { return String(+v).replace('.', ','); };
    state.group = u.model === 'JOINT' ? 'Fog' : u.model === 'SEALANT' ? 'Silikon' : u.group;
    state.fogId = isFog() && !generic ? u.id : null;
    state.rho = u.id === 'FOG' ? comma(s.q.r) : null;
    if (!isFog()) { state.brand = u.brand; state.usageId = u.id; }
    state.rooms = null;
    shareKeys(u).forEach(function (k) { el[SHARE_FIELDS[k]].value = comma(s.q[k]); });
    el.waste.value = s.q.w;
    if (s.q.t) { state.tKey = u.group === 'Fix' ? 'fix' : 'std'; state.tOwn[state.tKey] = true; }
    shared = { snap: null };
  }
  function showShared(text, own) {
    $('#sharedText').textContent = text;
    $('#sharedClose').textContent = own ? 'Visa min egen' : 'Stäng';
    sharedNote.hidden = false;
  }
  $('#sharedClose').addEventListener('click', function () {
    var reload = !!shared && hadOwn;
    endShared(); sharedNote.hidden = true;
    if (reload) location.reload(); // den egna uträkningen ligger kvar i webbläsaren
    else el.result.focus({ preventScroll: true });
  });
  // Appen är redan öppen och man trycker på en delad länk
  window.addEventListener('hashchange', function () { if (/^#p=/.test(location.hash)) location.reload(); });

  function selectUsage(id) {
    var generic = GENERIC.joint.id === id ? GENERIC.joint : GENERIC.seal.id === id ? GENERIC.seal : null;
    var u = generic || D.usage.find(function (x) { return x.id === id; });
    if (!u) return;
    if (u.model === 'JOINT' || u.model === 'SEALANT') {
      state.group = u.model === 'JOINT' ? 'Fog' : 'Silikon';
      state.fogId = generic ? null : u.id;
      renderChips(); renderUsage(); update();
      rememberRecent();
      document.getElementById('kalkyl').scrollIntoView({ behavior: smooth() });
      return;
    }
    state.group = u.group; state.brand = u.brand; state.usageId = u.id;
    renderChips(); renderBrands(); renderUsage(); update();
    rememberRecent();
    document.getElementById('kalkyl').scrollIntoView({ behavior: smooth() });
  }

  if (!GROUPS.includes(state.group)) state.group = GROUPS[0];
  if (state.rooms) {
    state.rooms = state.rooms.slice(0, MAX_ROOMS).map(function (r) { return { l: String(r && r.l || ''), b: String(r && r.b || '') }; });
    if (!state.rooms.length) state.rooms = null;
  }
  var share = readShare(), hadOwn = !!store.get('calc');
  if (share && share.u) applyShare(share);
  renderRooms();
  renderChips(); renderBrands(); renderUsage();
  if (shared) {
    if (share.custom) { el.packSelect.value = 'custom'; el.pack.value = String(+share.custom).replace('.', ','); syncPackCustom(); }
    else if (Array.prototype.some.call(el.packSelect.options, function (o) { return o.value === share.pack; })) { el.packSelect.value = share.pack; syncPackCustom(); }
  }
  update();
  if (share) {
    showShared(share.error || 'Det här är en delad uträkning.' + (hadOwn ? ' Din egen finns kvar tills du ändrar något här.' : ''), !!shared && hadOwn);
    if (!shared) endSharedAddress();
    window.addEventListener('load', function () {
      // upplysningen överst och svaret i den gula raden (mobil) eller i kortet bredvid (dator)
      setTimeout(function () { document.getElementById('kalkyl').scrollIntoView({ behavior: 'instant', block: 'start' }); }, 50);
    });
  }

  /* =========================================================
     Produktregister
     ========================================================= */
  // Grupperat per fabrikat i hopfällbara rader. Produkter utan åtgångsvärde ligger i en egen hopfälld del
  // med en knapp som fyller i kontaktformuläret.
  var reg = { q: '', brand: '', open: {} };
  var regList = $('#regList'), regCount = $('#regCount'), regToggle = $('#regToggleAll');
  var brandNames = D.brands.map(function (b) { return b.name; }).sort(function (a, b) { return a.localeCompare(b, 'sv'); });
  $('#regBrand').innerHTML = '<option value="">Alla fabrikat</option>' + brandNames.map(function (b) { return '<option>' + esc(b) + '</option>'; }).join('');
  $('#brandList').innerHTML = brandNames.map(function (b) { return '<option value="' + esc(b) + '">'; }).join('');

  var firstEnabled = {};
  enabledUsage.forEach(function (u) {
    // för fix: välj 8 mm-raden om den finns
    var isEight = u.model === 'AREA_TROWEL' && trowelSize(u) === 8;
    if (!firstEnabled[u.productId] || isEight) firstEnabled[u.productId] = u.id;
  });
  var productById = {};
  D.products.forEach(function (p) { productById[p.id] = p; });
  // Sökbar text per produkt, utan accenter. Silikonerna heter bara ES, SMP osv. och får därför ordet med.
  var regHay = {};
  D.products.forEach(function (p) { regHay[p.id] = norm(p.brand + ' ' + p.name + ' ' + p.category); });
  D.usage.forEach(function (u) { if (u.model === 'SEALANT') regHay[u.productId] += ' silikon mjukfog'; });
  var CHEVRON = '<svg class="regg__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var byName = function (a, b) { return a.name.localeCompare(b.name, 'sv'); };

  function source(p) {
    return p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">Källa ↗</a>' : '';
  }
  function calcItem(p) {
    return '<li><span class="reg__name">' + esc(p.name) + '</span>' +
      '<div class="reg__meta"><span class="tag">' + esc(p.category) + '</span>' +
      '<button class="reg__use btn2" type="button" data-u="' + firstEnabled[p.id] + '" aria-label="Räkna ' + esc(p.name) + '">Räkna</button>' + source(p) + '</div></li>';
  }
  function missItem(p) {
    var gone = /utg/i.test(p.status || '');
    return '<li><span class="reg__name">' + esc(p.name) + '</span>' +
      '<div class="reg__meta"><span class="tag">' + esc(p.category) + '</span>' +
      (gone ? '<span class="tag tag--warn">Utgången</span>'
            : '<button class="reg__wish" type="button" data-wish="' + esc(p.id) + '">Önska kalkyl</button>') +
      source(p) + '</div></li>';
  }

  function renderReg() {
    var q = reg.q.trim(), words = queryWords(q);
    var searching = !!(q || reg.brand);
    var nCalc = 0, nMiss = 0, nGroups = 0;
    var html = brandNames.map(function (name) {
      if (reg.brand && name.toLowerCase() !== reg.brand.toLowerCase()) return '';
      var ps = D.products.filter(function (p) {
        return p.brand.toLowerCase() === name.toLowerCase() &&
          words.every(function (w) { return regHay[p.id].indexOf(w) >= 0; });
      });
      if (!ps.length) return '';
      var calc = ps.filter(function (p) { return firstEnabled[p.id]; }).sort(byName);
      var miss = ps.filter(function (p) { return !firstEnabled[p.id]; }).sort(byName);
      nCalc += calc.length; nMiss += miss.length; nGroups++;
      var open = searching || reg.open[name];
      var missOpen = (q && miss.length) || !calc.length;
      return '<details class="regg" data-b="' + esc(name) + '"' + (open ? ' open' : '') + '>' +
        '<summary><span class="regg__name">' + esc(name) + '</span>' +
        '<span class="regg__count">' + (calc.length ? calc.length + ' med kalkyl' : 'Ingen kalkyl än') +
        (miss.length ? '<span class="regg__miss-n"> · ' + miss.length + ' saknar</span>' : '') + '</span>' + CHEVRON + '</summary>' +
        (calc.length ? '<ul class="reg">' + calc.map(calcItem).join('') + '</ul>' : '') +
        (miss.length ? '<details class="regg__miss"' + (missOpen ? ' open' : '') + '><summary>' + CHEVRON +
          'Saknar åtgångsvärde (' + miss.length + ')</summary>' +
          '<p class="regg__hint">Tillverkaren anger inget åtgångsvärde som vi har kunnat verifiera. Tryck på Önska kalkyl så tittar jag på den.</p>' +
          '<ul class="reg reg--miss">' + miss.map(missItem).join('') + '</ul></details>' : '') +
        '</details>';
    }).join('');
    regList.innerHTML = html || '<p class="regg__empty">Inga produkter matchar sökningen.</p>';
    regCount.textContent = searching
      ? (nCalc + nMiss) + (nCalc + nMiss === 1 ? ' träff i ' : ' träffar i ') + nGroups + ' fabrikat'
      : nCalc + ' produkter med kalkyl från ' + nGroups + ' fabrikat' + (nMiss ? ' · ' + nMiss + ' saknar åtgångsvärde' : '');
    regToggle.hidden = searching;
    syncToggle();
  }
  function syncToggle() {
    var all = regList.querySelectorAll('.regg');
    var anyClosed = Array.prototype.some.call(all, function (d) { return !d.open; });
    regToggle.textContent = anyClosed ? 'Fäll ut alla' : 'Fäll ihop alla';
  }
  // Kom ihåg vilka fabrikat som är utfällda (toggle-händelsen bubblar inte, därför capture)
  regList.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d.classList || !d.classList.contains('regg') || reg.q.trim() || reg.brand) return;
    reg.open[d.dataset.b] = d.open;
    syncToggle();
  }, true);
  regToggle.addEventListener('click', function () {
    var openAll = regToggle.textContent === 'Fäll ut alla';
    brandNames.forEach(function (b) { reg.open[b] = openAll; });
    renderReg();
  });
  $('#regSearch').addEventListener('input', function (e) { reg.q = e.target.value; renderReg(); });
  $('#regBrand').addEventListener('change', function (e) { reg.brand = e.target.value; renderReg(); });
  regList.addEventListener('click', function (e) {
    var b = e.target.closest('[data-u]');
    if (b) { selectUsage(b.dataset.u); return; }
    var w = e.target.closest('[data-wish]');
    if (w) wishProduct(productById[w.dataset.wish]);
  });
  // "Önska kalkyl": fyll i kontaktformuläret och hoppa dit
  function wishProduct(p) {
    if (!p) return;
    var f = $('#contactForm');
    f.elements.fabrikat.value = p.brand;
    f.elements.produkt.value = p.name;
    if (!f.elements.meddelande.value.trim()) f.elements.meddelande.value = 'Jag skulle vilja kunna räkna åtgång för den här produkten.';
    var msgEl = $('#formMsg');
    msgEl.className = 'form-msg ok'; msgEl.textContent = 'Produkten är ifylld. Skriv ditt namn och din e-post och skicka.';
    $('#kontakt').scrollIntoView({ behavior: smooth(), block: 'start' });
    setTimeout(function () { f.elements.namn.focus({ preventScroll: true }); }, 450);
  }
  renderReg();

  /* =========================================================
     Produktsök: rullgardin på datorn, helskärmsvy på mobilen
     ========================================================= */
  // Gemener utan accenter, så att "schonox" hittar SCHÖNOX och "avjamning" hittar avjämning
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  var searchItems = [], searchByPid = {};
  enabledUsage.forEach(function (u) {
    if (searchByPid[u.productId]) return;
    var p = productById[u.productId];
    var group = u.model === 'JOINT' ? 'Fog' : u.model === 'SEALANT' ? 'Silikon' : u.group;
    if (GROUPS.indexOf(group) < 0) return;
    addSearchItem({ pid: u.productId, uid: firstEnabled[u.productId], name: p ? p.name : u.product, brand: u.brand, group: group });
  });
  // De allmänna räknarna för fog och silikon, med vanliga ord för samma sak
  addSearchItem({ pid: GENERIC.joint.id, uid: GENERIC.joint.id, name: GENERIC.joint.product, brand: 'Allmän räknare', group: 'Fog', first: true }, 'fogbruk fogmassa kakelfog klinkerfog');
  addSearchItem({ pid: GENERIC.seal.id, uid: GENERIC.seal.id, name: GENERIC.seal.product, brand: 'Allmän räknare', group: 'Silikon', first: true }, 'fogmassa sanitetssilikon våtrumssilikon');
  function addSearchItem(it, extra) {
    it.hay = norm(it.brand + ' ' + it.name + ' ' + it.group + ' ' + (extra || ''));
    searchByPid[it.pid] = it;
    searchItems.push(it);
  }
  function queryWords(q) { return norm(q).split(/\s+/).filter(Boolean); }
  function findProducts(q, max) {
    var words = queryWords(q);
    if (!words.length) return [];
    var rank = function (it) {
      var n = norm(it.name);
      return it.first ? -1 : n.indexOf(words[0]) === 0 ? 0 : norm(it.brand).indexOf(words[0]) === 0 ? 1 : 2;
    };
    return searchItems.filter(function (it) {
      return words.every(function (w) { return it.hay.indexOf(w) >= 0; });
    }).sort(function (a, b) {
      return rank(a) - rank(b) || a.name.localeCompare(b.name, 'sv');
    }).slice(0, max);
  }
  // Markera de delar av namnet som matchar sökorden
  function highlight(name, q) {
    var words = queryWords(q), n = name.split('').map(function (c) { return norm(c).charAt(0) || c; }).join('');
    var on = new Array(name.length);
    words.forEach(function (w) {
      for (var i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + w.length)) for (var k = 0; k < w.length; k++) on[i + k] = true;
    });
    var out = '', open = false;
    for (var i = 0; i < name.length; i++) {
      if (on[i] && !open) { out += '<mark>'; open = true; }
      if (!on[i] && open) { out += '</mark>'; open = false; }
      out += esc(name.charAt(i));
    }
    return out + (open ? '</mark>' : '');
  }
  function noHits(q) {
    return '<div class="psearch__empty">Ingen produkt med kalkyl matchar <b>' + esc(q) + '</b>.' +
      ' <button type="button" class="linkbtn" data-wish-q="' + esc(q) + '">Önska den</button></div>';
  }

  // Senast räknade produkter (sparas bara i den här webbläsaren)
  function rememberRecent() {
    var u = current(), pid = u && (u.productId || u.id);
    if (!u || !searchByPid[pid]) return;
    var r = (store.get('recent') || []).filter(function (id) { return id !== pid; });
    r.unshift(pid);
    store.set('recent', r.slice(0, 4));
  }
  function recentItems() {
    return (store.get('recent') || []).map(function (id) { return searchByPid[id]; }).filter(Boolean);
  }

  // Välj en träff: rätt kategori, fabrikat och produkt, och markören i Yta (eller Foglängd för silikon)
  function firstField() { return state.group === 'Silikon' ? el.sealLen : state.rooms ? roomField(0, 'l') : el.area; }
  function scrollToArea() { firstField().scrollIntoView({ behavior: smooth(), block: 'center' }); }
  function pickProduct(it, deferScroll) {
    selectUsage(it.uid);
    rememberRecent();
    if (!deferScroll) scrollToArea();
    // fokus direkt i samma tryck, annars öppnar inte iPhone tangentbordet
    firstField().focus({ preventScroll: true });
    firstField().select();
  }
  function wishQuery(q) { wishProduct({ brand: '', name: q }); }

  var ps = $('#psearch'), psList = $('#psearchList'), psActive = -1, psHits = [];
  var ms = $('#msearch'), msIn = $('#msearchInput'), msBody = $('#msearchBody');
  var MOBILE = window.matchMedia('(max-width: 720px)');
  function syncSearchMode() { ps.readOnly = MOBILE.matches; if (MOBILE.matches) closeDrop(); }
  if (MOBILE.addEventListener) MOBILE.addEventListener('change', syncSearchMode); else MOBILE.addListener(syncSearchMode);
  syncSearchMode();

  // ---- Datorn: rullgardin under fältet ----
  function closeDrop() {
    psList.hidden = true; psList.innerHTML = ''; psActive = -1;
    ps.setAttribute('aria-expanded', 'false'); ps.removeAttribute('aria-activedescendant');
  }
  function renderDrop() {
    var q = ps.value.trim();
    if (MOBILE.matches || !q) { closeDrop(); return; }
    psHits = findProducts(q, 8); psActive = -1;
    psList.innerHTML = psHits.length ? psHits.map(function (it, i) {
      return '<li role="option" id="ps-opt-' + i + '" data-i="' + i + '" aria-selected="false">' +
        '<span class="psearch__name">' + highlight(it.name, q) + '</span>' +
        '<span class="psearch__meta"><b>' + esc(it.brand) + '</b> · ' + esc(it.group) + '</span></li>';
    }).join('') : '<li class="psearch__none" role="presentation">' + noHits(q) + '</li>';
    psList.hidden = false;
    ps.setAttribute('aria-expanded', 'true');
  }
  function setActive(i) {
    var opts = psList.querySelectorAll('[role="option"]');
    if (!opts.length) return;
    psActive = (i + opts.length) % opts.length;
    opts.forEach(function (o, k) { o.setAttribute('aria-selected', String(k === psActive)); });
    opts[psActive].scrollIntoView({ block: 'nearest' });
    ps.setAttribute('aria-activedescendant', opts[psActive].id);
  }
  ps.addEventListener('input', renderDrop);
  ps.addEventListener('focus', function () { if (ps.value.trim()) renderDrop(); });
  ps.addEventListener('keydown', function (e) {
    if (MOBILE.matches) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (psList.hidden) renderDrop(); setActive(psActive + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(psActive - 1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      var it = psHits[psActive >= 0 ? psActive : 0];
      if (it && !psList.hidden) { closeDrop(); ps.value = ''; pickProduct(it); }
    } else if (e.key === 'Escape') { closeDrop(); }
  });
  psList.addEventListener('mousedown', function (e) { e.preventDefault(); }); // behåll fokus i fältet
  psList.addEventListener('click', function (e) {
    var w = e.target.closest('[data-wish-q]');
    if (w) { closeDrop(); wishQuery(w.dataset.wishQ); return; }
    var li = e.target.closest('[data-i]');
    if (!li) return;
    var it = psHits[+li.dataset.i];
    closeDrop(); ps.value = '';
    pickProduct(it);
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.psearch')) closeDrop(); });

  // ---- Mobilen: egen sökvy över hela skärmen ----
  var GO = '<svg class="msearch__go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var msPushed = false, afterClose = null, msReturn = null;
  function msRow(it, q) {
    return '<li><button type="button" class="msearch__row" data-pid="' + esc(it.pid) + '">' +
      '<span class="msearch__ico" aria-hidden="true">' + esc(it.brand.replace(/[^A-Za-zÅÄÖåäö]/g, '').slice(0, 2).toUpperCase()) + '</span>' +
      '<span class="msearch__txt"><span class="psearch__name">' + (q ? highlight(it.name, q) : esc(it.name)) + '</span>' +
      '<span class="psearch__meta"><b>' + esc(it.brand) + '</b> · ' + esc(it.group) + '</span></span>' + GO + '</button></li>';
  }
  function renderMs() {
    var q = msIn.value.trim();
    if (!q) {
      var rec = recentItems();
      msBody.innerHTML = (rec.length ? '<h3 class="msearch__h">Senast räknade</h3><ul class="msearch__list">' +
        rec.map(function (it) { return msRow(it); }).join('') + '</ul>' : '') +
        '<h3 class="msearch__h">' + (rec.length ? 'Eller välj materialtyp' : 'Välj materialtyp') + '</h3><div class="chips msearch__cats">' +
        GROUPS.map(function (g) { return '<button type="button" class="chip" data-g="' + esc(g) + '">' + esc(g) + '</button>'; }).join('') + '</div>';
      return;
    }
    var hits = findProducts(q, 40);
    msBody.innerHTML = hits.length ? '<ul class="msearch__list">' + hits.map(function (it) { return msRow(it, q); }).join('') + '</ul>' : noHits(q);
    msBody.scrollTop = 0;
  }
  function openMs() {
    if (!ms.hidden) return;
    msReturn = document.activeElement;
    ms.hidden = false;
    modal(ms, true);
    document.documentElement.classList.add('msearch-open');
    msIn.value = '';
    renderMs();
    msIn.focus();
    // Mobilens bakåtknapp ska stänga sökvyn, inte lämna sidan
    try {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      history.pushState({ msearch: 1 }, '');
      msPushed = true;
    } catch (e) { msPushed = false; }
  }
  function hideMs() {
    ms.hidden = true;
    modal(ms, false);
    document.documentElement.classList.remove('msearch-open');
    if (msReturn && msReturn !== document.body) msReturn.focus({ preventScroll: true }); // tillbaka till knappen man kom från
    msReturn = null;
  }
  function closeMs() {
    if (ms.hidden) return;
    hideMs();
    if (msPushed) { msPushed = false; history.back(); }
  }
  window.addEventListener('popstate', function () {
    if (!ms.hidden) hideMs();
    msPushed = false;
    // Vänta tills webbläsaren är klar med bakåtsteget, annars tar den över skrollningen
    var fn = afterClose; afterClose = null;
    setTimeout(function () {
      try { if ('scrollRestoration' in history) history.scrollRestoration = 'auto'; } catch (e) {}
      if (fn) fn();
    }, 60);
  });
  ps.addEventListener('click', function () { if (MOBILE.matches) openMs(); });
  ps.addEventListener('keydown', function (e) { if (MOBILE.matches && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openMs(); } });
  $('#msearchBack').addEventListener('click', closeMs);
  msIn.addEventListener('input', renderMs);
  msIn.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); msIn.blur(); } // stäng tangentbordet och visa träffarna
  });
  ms.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMs(); });
  msBody.addEventListener('click', function (e) {
    var row = e.target.closest('[data-pid]'), cat = e.target.closest('[data-g]'), w = e.target.closest('[data-wish-q]');
    if (!row && !cat && !w) return;
    // Skrollning körs när bakåtsteget är klart (annars avbryts den). Val och fokus görs direkt i trycket.
    var later;
    msReturn = null; modal(ms, false); // fokus ska till det man valde
    if (row) { pickProduct(searchByPid[row.dataset.pid], true); later = scrollToArea; }
    else if (cat) {
      var chip = el.chips.querySelector('.chip[data-g="' + cat.dataset.g + '"]');
      if (chip) chip.click();
      if (chip) chip.focus({ preventScroll: true });
      later = function () { el.chips.scrollIntoView({ behavior: smooth(), block: 'start' }); };
    } else { var q = w.dataset.wishQ; later = function () { wishQuery(q); }; }
    if (msPushed) { afterClose = later; closeMs(); } else { closeMs(); later(); }
  });


  // Förstoringsglaset i sidhuvudet och Sök-fliken: helskärmssök på mobilen, annars sökfältet i kalkylatorn
  document.querySelectorAll('[data-search-open]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (MOBILE.matches) { openMs(); return; }
      ps.focus({ preventScroll: true });
      ps.scrollIntoView({ behavior: smooth(), block: 'center' });
    });
  });

  // Sifferfälten: första klicket lägger alltid markören sist, var man än klickar i fältet.
  // Klickar man igen när fältet redan är aktivt kan markören flyttas som vanligt.
  var caretField = null, caretAt = 0;
  function isNumField(t) { return t && t.tagName === 'INPUT' && t.getAttribute('inputmode') === 'decimal'; }
  document.addEventListener('focusin', function (e) {
    if (isNumField(e.target)) { caretField = e.target; caretAt = Date.now(); }
  });
  function caretToEnd(e) {
    var t = e.target;
    if (t !== caretField || Date.now() - caretAt > 700) return;
    var put = function () { var n = t.value.length; try { t.setSelectionRange(n, n); } catch (err) {} };
    put(); setTimeout(put, 0); // mobiler placerar markören lite senare, därför två gånger
  }
  ['mouseup', 'touchend', 'click'].forEach(function (ev) { document.addEventListener(ev, caretToEnd); });

  /* =========================================================
     Kontakt
     ========================================================= */
  var photo = $('#contactPhoto');
  photo.alt = 'Porträtt av ' + CONFIG.name;
  photo.addEventListener('error', function () { photo.src = 'img/profil.svg'; }, { once: true });
  $('#contactName').textContent = '/ ' + CONFIG.name;

  var form = $('#contactForm'), msg = $('#formMsg'), formOpened = Date.now();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.className = 'form-msg'; msg.textContent = '';
    var fd = new FormData(form);
    if (fd.get('_gotcha')) return; // bot
    var bad = null;
    ['namn', 'epost'].forEach(function (n) {
      var i = form.elements[n], ok = i.value.trim() && i.checkValidity();
      i.setAttribute('aria-invalid', String(!ok));
      if (!ok && !bad) bad = i;
    });
    if (!fd.get('fabrikat') && !fd.get('produkt') && !fd.get('meddelande')) {
      msg.className = 'form-msg err'; msg.textContent = 'Skriv vilken produkt du saknar.'; return;
    }
    if (bad) { bad.focus(); msg.className = 'form-msg err'; msg.textContent = 'Fyll i namn och en giltig e-postadress.'; return; }

    // Fälten i det format Workern förväntar sig. t = hur länge sidan varit öppen (spamskydd).
    var subject = 'Produktönskemål: ' + ([fd.get('fabrikat'), fd.get('produkt')].filter(Boolean).join(' ') || 'övrigt');
    var payload = {
      name: fd.get('namn'), email: fd.get('epost'), subject: subject,
      message: 'Fabrikat: ' + (fd.get('fabrikat') || '–') + '\nProdukt: ' + (fd.get('produkt') || '–') + '\n\n' + (fd.get('meddelande') || ''),
      website: fd.get('_gotcha') || '', t: Date.now() - formOpened
    };

    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    msg.className = 'form-msg'; msg.textContent = 'Skickar…';
    fetch(CONFIG.formEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      form.reset();
      msg.className = 'form-msg ok'; msg.textContent = 'Tack! Ditt önskemål är skickat.';
    }).catch(function () {
      msg.className = 'form-msg err'; msg.textContent = navigator.onLine === false
        ? 'Du verkar vara offline. Försök igen när du har internet.'
        : 'Kunde inte skicka just nu. Försök igen om en stund.';
    }).finally(function () { btn.disabled = false; });
  });

  /* =========================================================
     PWA: service worker och installation
     ========================================================= */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  // Raden "Installera" under resultatet. Den visas först när man har räknat något, aldrig som flytande ruta.
  // Knappen tar en direkt till sista steget:
  // Android/Chrome/Edge/Samsung visar webbläsarens egen installationsruta,
  // på iPhone/iPad (där Apple inte tillåter att sidan öppnar den) visas en kort guide som pekar på Dela-knappen.
  var toast = $('#installToast'), installBtn = $('#installBtn'), sheet = $('#installSheet'), deferred = null;
  var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var ua = navigator.userAgent;
  var isIPad = /ipad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isIOS = /iphone|ipod/i.test(ua) || isIPad;
  var isMobile = isIOS || /android|mobile/i.test(ua) || window.matchMedia('(pointer: coarse)').matches;
  var hiddenByUser = store.get('installHidden');
  var ICON = { share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 10H5.5A1.5 1.5 0 0 0 4 11.5v8A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H17"/></svg>', add: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>', dots: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/></svg>' };

  var calculated = false;  // sant efter första ändringen i kalkylatorn
  // På mobilen visas raden även där webbläsaren saknar egen installationsruta (iPhone, Firefox m.fl.)
  function showToast() { if (!standalone && !hiddenByUser && calculated && (deferred || isMobile)) toast.hidden = false; }
  function hideToast() { toast.hidden = true; }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    showToast();
  });
  ['input', 'change'].forEach(function (ev) {
    el.calcForm.addEventListener(ev, function () { if (!calculated) { calculated = true; showToast(); } });
  });

  function openGuide() {
    var steps, hint;
    if (isIOS) {
      steps = [
        'Tryck på <b>Dela</b> <i>' + ICON.share + '</i>' + (isIPad ? '' : ' <span class="muted">(i nyare iOS ligger den under <i>' + ICON.dots + '</i>)</span>'),
        'Välj <b>Lägg till på hemskärmen</b> <i>' + ICON.add + '</i>',
        'Tryck på <b>Lägg till</b> uppe till höger'
      ];
      hint = isIPad ? 'Dela-knappen finns uppe till höger i Safari.' : 'Dela-knappen finns i verktygsfältet längst ner i Safari.';
    } else {
      steps = [
        'Öppna webbläsarens meny <i>' + ICON.dots + '</i>',
        'Välj <b>Installera app</b> eller <b>Lägg till på startskärmen</b> <i>' + ICON.add + '</i>',
        'Bekräfta med <b>Installera</b>'
      ];
      hint = 'Menyn finns oftast uppe till höger, i Firefox och Samsung Internet ibland längst ner.';
    }
    $('#installSteps').innerHTML = steps.map(function (s) { return '<li>' + s + '</li>'; }).join('');
    $('#installHint').textContent = hint;
    $('#installArrow').className = 'sheet__arrow' + (isIOS && !isIPad ? ' is-down' : ' is-up');
    sheet.hidden = false; modal(sheet, true); hideToast();
    sheet.querySelector('.sheet__close').focus();
  }
  function closeGuide() {
    sheet.hidden = true; modal(sheet, false); showToast();
    if (!toast.hidden) installBtn.focus({ preventScroll: true });
  }
  sheet.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeGuide(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeGuide(); });

  installBtn.addEventListener('click', function () {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (r) { if (r.outcome === 'accepted') hideToast(); }).finally(function () { deferred = null; });
    } else {
      openGuide();
    }
  });
  $('#installClose').addEventListener('click', function () { hideToast(); hiddenByUser = true; store.set('installHidden', true); });
  window.addEventListener('appinstalled', function () { standalone = true; hideToast(); if (!sheet.hidden) closeGuide(); });

  window.MK.ready = true;  // hela skriptet har körts; läses av skriptet sist i index.html
})();
