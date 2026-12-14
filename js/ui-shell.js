/**
 * UI Shell (v4.2) — ชั้น UI ใหม่ (liquid glass) ที่วางทับ logic เดิม
 *
 * ไม่แตะ state ของแอปโดยตรง: อ่านค่าจาก DOM/CA_* แล้วสะท้อนออกมา
 * - แท็บในหน้าตั้งค่า (สลับ .accordion-item.active)
 * - ชิปเลือกประเภทหมุดใหม่ (ผูกกับ <select id="spotType"> ที่ซ่อนไว้)
 * - ชิปโปรเจกต์ปัจจุบันที่ topbar
 * - pill สถานะ POI จาก Wayfarer บนแผนที่ (สะท้อน #live-poi-status)
 */
(function () {
    const $ = (id) => document.getElementById(id);
    const TYPES = ['pokestop', 'gym', 'caspot', 'cagym', 'powerspot'];
    const THEMES = ['default', 'paper'];

    // ธีมเก่า (pokemongo / ios26 / darktheme) ยุบรวมเป็นธีมมืด — ต้องตั้งก่อน
    // app.init() (DOMContentLoaded) เรียก CA_UI.setTheme(currentTheme)
    if (typeof CA_UI !== 'undefined' && !THEMES.includes(CA_UI.currentTheme)) {
        CA_UI.currentTheme = 'default';
    }

    // ── Settings tabs ───────────────────────────────────────────────────────
    function showTab(id) {
        const nav = $('ui-settings-nav');
        if (!nav || !$(id)) return;
        document.querySelectorAll('#settings-modal .accordion-item').forEach(s => s.classList.toggle('active', s.id === id));
        nav.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
        const pages = document.querySelector('.settings-pages');
        if (pages) pages.scrollTop = 0;
        const btn = nav.querySelector(`[data-tab="${id}"]`);
        if (btn && btn.scrollIntoView) btn.scrollIntoView({ block: 'nearest', inline: 'center' });
        try { sessionStorage.setItem('caUiSettingsTab', id); } catch (e) { }
    }

    function initSettingsTabs() {
        const nav = $('ui-settings-nav');
        if (!nav) return;
        nav.addEventListener('click', (e) => {
            const b = e.target.closest('[data-tab]');
            if (b) showTab(b.dataset.tab);
        });
        let last = null;
        try { last = sessionStorage.getItem('caUiSettingsTab'); } catch (e) { }
        showTab(last && $(last) ? last : 'acc-map');
    }

    function openSettings(tab) {
        const btn = $('fab-settings-mode');
        if (btn) btn.click(); // ใช้ handler เดิม (sync ช่อง API key ด้วย)
        if (tab) showTab(tab);
    }

    // ── New-pin type chips ──────────────────────────────────────────────────
    function typeColor(type) {
        const el = $('color-' + type);
        return (el && el.value) || '#888888';
    }

    function renderTypeChips() {
        const wrap = $('ui-type-chips');
        const sel = $('spotType');
        if (!wrap || !sel) return;
        wrap.innerHTML = '';
        Array.from(sel.options).forEach(opt => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'type-chip' + (opt.value === sel.value ? ' active' : '');
            b.setAttribute('role', 'radio');
            b.setAttribute('aria-checked', String(opt.value === sel.value));
            b.dataset.type = opt.value;
            b.style.setProperty('--c', typeColor(opt.value));
            b.innerHTML = `<i></i><span></span>`;
            b.querySelector('span').textContent = opt.textContent.trim();
            // POI กำหนดเองที่มีรูป — แสดงรูปแทนจุดสี
            const ct = window.CA_CustomTypes && CA_CustomTypes.get(opt.value);
            if (ct && ct.img) {
                const i = b.querySelector('i');
                i.className = 'has-img';
                i.style.backgroundImage = `url("${ct.img}")`;
            }
            b.addEventListener('click', () => {
                sel.value = opt.value;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                try { localStorage.setItem('caUiNewPinType', opt.value); } catch (e) { }
                renderTypeChips();
            });
            wrap.appendChild(b);
        });
        if (window.CA_CustomTypes) {
            const add = document.createElement('button');
            add.type = 'button';
            add.className = 'type-chip type-chip-add';
            add.setAttribute('aria-label', (typeof CA_UI !== 'undefined' && CA_UI.t('ctAdd')) || 'เพิ่ม POI กำหนดเอง');
            add.title = add.getAttribute('aria-label');
            add.innerHTML = '<svg class="ic ic-sm"><use href="#i-plus"/></svg><span></span>';
            add.querySelector('span').textContent = (typeof CA_UI !== 'undefined' && CA_UI.t('ctChip')) || 'กำหนดเอง';
            add.addEventListener('click', () => CA_CustomTypes.openEditor(null));
            if (CA_CustomTypes.list().length >= CA_CustomTypes.MAX_TYPES) add.hidden = true;
            wrap.appendChild(add);
        }
    }

    function refreshChipColors() {
        document.querySelectorAll('#ui-type-chips .type-chip[data-type]').forEach(b => b.style.setProperty('--c', typeColor(b.dataset.type)));
        document.querySelectorAll('#acc-styles .color-dot').forEach(inp => inp.style.setProperty('--c', inp.value));
    }

    function initTypeChips() {
        const sel = $('spotType');
        let saved = null;
        try { saved = localStorage.getItem('caUiNewPinType'); } catch (e) { }
        if (sel && saved && Array.from(sel.options).some(o => o.value === saved)) sel.value = saved;
        renderTypeChips();
        TYPES.forEach(t => {
            const el = $('color-' + t);
            if (el) { el.addEventListener('input', refreshChipColors); el.addEventListener('change', refreshChipColors); }
        });
        const reset = $('btn-reset-colors');
        if (reset) reset.addEventListener('click', () => setTimeout(refreshChipColors, 0));
        const lang = $('setting-language');
        if (lang) lang.addEventListener('change', () => setTimeout(() => { renderTypeChips(); updateProjectChip(); }, 0));
        refreshChipColors();
    }

    // ── Project chip ────────────────────────────────────────────────────────
    function updateProjectChip() {
        const nameEl = $('ui-project-name');
        const countEl = $('ui-project-count');
        if (!nameEl || typeof CA_Storage === 'undefined' || !CA_Storage.projects) return;
        const p = CA_Storage.projects.find(x => x.id === CA_Storage.activeProjectId);
        nameEl.textContent = p ? p.name : '—';
        const n = (typeof CA_Map !== 'undefined' && CA_Map.spotsData) ? Object.keys(CA_Map.spotsData).length : (p ? p.data.length : 0);
        countEl.textContent = n;
    }

    function initProjectChip() {
        const chip = $('ui-project-chip');
        if (chip) chip.addEventListener('click', () => openSettings('acc-projects'));
        // refreshProjectListUI / refreshInfoPanel re-render เมื่อข้อมูลเปลี่ยน — ใช้เป็นสัญญาณ
        ['project-list-container', 'info-content'].forEach(id => {
            const el = $(id);
            if (el) new MutationObserver(updateProjectChip).observe(el, { childList: true });
        });
        updateProjectChip();
    }

    // ── Mode buttons ────────────────────────────────────────────────────────
    function initModes() {
        const add = $('fab-add-mode');
        const edit = $('fab-edit-mode');
        if (add && edit && !edit.classList.contains('active')) add.classList.add('active');
        // กด "ปักหมุด" ซ้ำตอนอยู่โหมดนี้แล้ว = เปิด/ปิดฟอร์มรายละเอียดหมุดใหม่
        // (capture phase = ทำงานก่อน setMode ของ app.js จึงยังเห็นสถานะก่อนกด)
        if (add) add.addEventListener('click', () => {
            if (add.classList.contains('active') && typeof CA_UI !== 'undefined') CA_UI.toggleControlPanel();
        }, true);
    }

    // ── Map status pill (POI loading / zoom hint) ───────────────────────────
    function initMapStatus() {
        const src = $('live-poi-status');
        const err = $('live-poi-error');
        const pill = $('ui-map-status');
        if (!src || !pill) return;
        const sync = () => {
            const errText = err && err.style.display !== 'none' ? err.textContent.trim() : '';
            const text = errText || src.textContent.trim();
            pill.textContent = text;
            pill.classList.toggle('is-error', !!errText);
            pill.hidden = !text;
        };
        new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true });
        if (err) new MutationObserver(sync).observe(err, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['style'] });
        sync();
    }

    // ── Misc ────────────────────────────────────────────────────────────────
    function initMisc() {
        const install = $('ui-toggle-install');
        const box = $('install-instructions');
        if (install && box) install.addEventListener('click', () => {
            box.style.display = box.style.display === 'none' ? 'block' : 'none';
        });

        // Esc ปิดแผงรายการ (modal เดิมปิดด้วยการคลิกพื้นหลังอยู่แล้ว)
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            const info = $('info-panel');
            if (info && info.style.display === 'block') info.style.display = 'none';
        });

        // รายการเปิดอยู่ = ปุ่ม "รายการ" ไฮไลต์
        const info = $('info-panel');
        const listBtn = $('fab-info-mode');
        if (info && listBtn) new MutationObserver(() => {
            listBtn.classList.toggle('active', info.style.display === 'block');
        }).observe(info, { attributes: true, attributeFilter: ['style'] });

        // theme-color ของ PWA ตามธีม
        const meta = document.querySelector('meta[name="theme-color"]');
        const syncMeta = () => {
            if (meta) meta.setAttribute('content', document.documentElement.getAttribute('data-theme') === 'paper' ? '#f2eadb' : '#000000');
        };
        new MutationObserver(syncMeta).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        syncMeta();
    }

    function init() {
        initSettingsTabs();
        initTypeChips();
        initProjectChip();
        initModes();
        initMapStatus();
        initMisc();
    }

    // ต้องรันหลัง app.init() (ซึ่งผูกกับ DOMContentLoaded ก่อนไฟล์นี้)
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    window.CA_Shell = { showTab, openSettings, updateProjectChip, renderTypeChips };
})();
