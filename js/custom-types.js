/**
 * POI กำหนดเอง — ผู้ใช้สร้างประเภทจุดเองได้ (ชื่อ, รูปที่อัปโหลด, สี)
 *
 * เก็บใน localStorage 'caWayspotCustomTypes' = [{ id: 'ct_xxxx', name, color, img }]
 *   img = data URL ที่ย่อเหลือ 96×96 แล้ว (webp, ถ้าเบราว์เซอร์ไม่รองรับใช้ jpeg)
 *   ให้เล็กพอจะซิงก์ขึ้น DPU Account ไปกับการตั้งค่าได้ (js/dpu-account.js)
 * จุดที่ใช้ประเภทนี้เก็บ spot.type = id — ถ้าประเภทหายไป (ลบ/ยังไม่ซิงก์/เพื่อนใน
 * ห้องทำงานร่วมกันไม่มี) จุดยังอยู่ครบ แค่แสดงแบบทั่วไปในหมวด "อื่นๆ"
 *
 * ประกอบ UI เอง: <option> ใน #spotType/#editType (ชิปหมุดใหม่สร้างจากตรงนี้),
 * แถวในแท็บการแสดงผล (สี + สวิตช์ + ปุ่มแก้ไข) และหน้าต่างสร้าง/แก้ไข
 */
const CA_CustomTypes = (() => {
    const KEY = 'caWayspotCustomTypes';
    const MAX_TYPES = 12;
    const MAX_NAME = 40;
    const IMG_SIZE = 96;
    const PRESETS = ['#ff9500', '#ffcc00', '#34c759', '#00c7be', '#5ac8fa', '#5856d6', '#ff2d55', '#a2845e', '#8e8e93'];

    let types = load();
    const listeners = [];
    const hiddenFilters = new Set(); // สวิตช์ซ่อนประเภทที่ปิดไว้ (ไม่ persist เหมือนประเภทในตัว)

    const $ = (id) => document.getElementById(id);
    const t = (k, fb) => {
        try { const v = CA_UI.t(k); return v === k ? fb : v; } catch (e) { return fb; }
    };
    const esc = (s) => CA_UI.escapeHTML(String(s ?? ''));

    function load() {
        try {
            const arr = JSON.parse(localStorage.getItem(KEY));
            if (!Array.isArray(arr)) return [];
            return arr.filter(x => x && typeof x.id === 'string' && /^ct_[A-Za-z0-9]+$/.test(x.id))
                .map(x => ({
                    id: x.id,
                    name: String(x.name || '').slice(0, MAX_NAME),
                    color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#ff9500',
                    img: typeof x.img === 'string' && x.img.startsWith('data:image/') ? x.img : '',
                }));
        } catch (e) { return []; }
    }

    function save() {
        localStorage.setItem(KEY, JSON.stringify(types));
    }

    function emit(type) {
        renderOptions();
        renderRows();
        if (window.CA_Shell && CA_Shell.renderTypeChips) CA_Shell.renderTypeChips();
        listeners.forEach(fn => { try { fn(type); } catch (e) { console.error(e); } });
    }

    function newId() {
        const b = new Uint8Array(6);
        crypto.getRandomValues(b);
        return 'ct_' + Array.from(b, x => x.toString(36).padStart(2, '0')).join('').slice(0, 10);
    }

    // ── Public data API ─────────────────────────────────────────────────────
    const list = () => types.slice();
    const get = (id) => types.find(x => x.id === id) || null;
    const isCustom = (id) => typeof id === 'string' && id.startsWith('ct_');

    function upsert(data) {
        const name = String(data.name || '').trim().slice(0, MAX_NAME);
        const color = /^#[0-9a-f]{6}$/i.test(data.color) ? data.color.toLowerCase() : '#ff9500';
        const img = data.img || '';
        let id = data.id;
        const i = id ? types.findIndex(x => x.id === id) : -1;
        if (i >= 0) types[i] = { id, name, color, img };
        else {
            if (types.length >= MAX_TYPES) return null;
            id = newId();
            types.push({ id, name, color, img });
        }
        save();
        emit(id);
        return id;
    }

    function setColor(id, color) {
        const x = get(id);
        if (!x || x.color === color) return;
        x.color = color;
        save();
        // ไม่ render แถวใหม่ระหว่างลากสีอยู่ — แค่แจ้งให้แอปวาดหมุดใหม่
        if (window.CA_Shell && CA_Shell.renderTypeChips) CA_Shell.renderTypeChips();
        listeners.forEach(fn => { try { fn(id); } catch (e) { console.error(e); } });
    }

    function remove(id) {
        types = types.filter(x => x.id !== id);
        hiddenFilters.delete(id);
        save();
        emit(id);
    }

    const onChange = (fn) => listeners.push(fn);

    // ── Image → small data URL ──────────────────────────────────────────────
    function loadImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
            img.src = url;
        });
    }

    async function fileToIcon(file) {
        const img = await loadImage(file);
        const c = document.createElement('canvas');
        c.width = c.height = IMG_SIZE;
        const ctx = c.getContext('2d');
        // ครอบตัดตรงกลางให้เป็นสี่เหลี่ยมจัตุรัส (หมุดแสดงเป็นวงกลม)
        const s = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - s) / 2;
        const sy = (img.naturalHeight - s) / 2;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, s, s, 0, 0, IMG_SIZE, IMG_SIZE);
        let out = c.toDataURL('image/webp', 0.82);
        if (!out.startsWith('data:image/webp')) {
            // Safari เก่าเข้ารหัส webp ไม่ได้ (คืน png ขนาดใหญ่) — ใช้ jpeg บนพื้นขาว
            const c2 = document.createElement('canvas');
            c2.width = c2.height = IMG_SIZE;
            const ctx2 = c2.getContext('2d');
            ctx2.fillStyle = '#ffffff';
            ctx2.fillRect(0, 0, IMG_SIZE, IMG_SIZE);
            ctx2.drawImage(c, 0, 0);
            out = c2.toDataURL('image/jpeg', 0.85);
        }
        return out;
    }

    // ── <option> ใน select ประเภท ──────────────────────────────────────────
    function renderOptions() {
        ['spotType', 'editType'].forEach(selId => {
            const sel = $(selId);
            if (!sel) return;
            const keep = sel.value;
            sel.querySelectorAll('option[data-custom]').forEach(o => o.remove());
            types.forEach(x => {
                const o = document.createElement('option');
                o.value = x.id;
                o.textContent = x.name;
                o.dataset.custom = '1';
                sel.appendChild(o);
            });
            if (Array.from(sel.options).some(o => o.value === keep)) sel.value = keep;
            else if (sel.options.length) sel.value = sel.options[0].value;
        });
    }

    // ── แถวในแท็บการแสดงผล ─────────────────────────────────────────────────
    function renderRows() {
        const wrap = $('ui-custom-type-rows');
        if (!wrap) return;
        wrap.innerHTML = types.map(x => `
            <div class="row custom-type-row" data-ct="${esc(x.id)}">
                <input type="color" id="color-${esc(x.id)}" class="color-dot" value="${esc(x.color)}" style="--c:${esc(x.color)}" aria-label="${esc(t('ctColor', 'สี'))}">
                <span class="ct-thumb" style="--c:${esc(x.color)}">${x.img ? `<img src="${esc(x.img)}" alt="">` : `<svg class="ic"><use href="#i-pin"/></svg>`}</span>
                <span class="row-text">${esc(x.name)}</span>
                <button class="icon-btn icon-btn-sm" type="button" data-ct-edit="${esc(x.id)}" aria-label="${esc(t('ctEdit', 'แก้ไข'))}"><svg class="ic ic-sm"><use href="#i-pencil"/></svg></button>
                <span class="switch"><input type="checkbox" id="filter-${esc(x.id)}" ${hiddenFilters.has(x.id) ? '' : 'checked'}><span class="slider"></span></span>
            </div>`).join('');
        const add = $('btn-add-custom-type');
        if (add) {
            add.disabled = types.length >= MAX_TYPES;
            add.title = add.disabled ? t('ctLimit', 'สร้างได้สูงสุด 12 ประเภท') : '';
        }
    }

    // ── Editor modal ────────────────────────────────────────────────────────
    let editing = null; // { id|null, name, color, img }
    let confirmDelete = false;

    function openEditor(id) {
        const x = id ? get(id) : null;
        if (!x && types.length >= MAX_TYPES) { alert(t('ctLimit', 'สร้างได้สูงสุด 12 ประเภท')); return; }
        editing = x ? { ...x } : { id: null, name: '', color: PRESETS[types.length % PRESETS.length], img: '' };
        confirmDelete = false;
        $('ct-title').textContent = x ? t('ctEditTitle', 'แก้ไข POI กำหนดเอง') : t('ctNewTitle', 'POI กำหนดเอง');
        $('ct-name').value = editing.name;
        $('ct-error').textContent = '';
        renderEditor();
        CA_UI.openModal('custom-type-modal-overlay');
        setTimeout(() => { try { $('ct-name').focus(); } catch (e) { } }, 250);
    }

    function closeEditor() {
        CA_UI.closeModal('custom-type-modal-overlay');
        editing = null;
    }

    function renderEditor() {
        if (!editing) return;
        const prev = $('ct-preview');
        prev.style.setProperty('--c', editing.color);
        prev.innerHTML = editing.img
            ? `<img src="${esc(editing.img)}" alt="">`
            : `<svg class="ic"><use href="#i-camera"/></svg>`;
        $('ct-remove-img').hidden = !editing.img;
        $('ct-upload-label').textContent = editing.img ? t('ctChangeImage', 'เปลี่ยนรูป') : t('ctUploadImage', 'อัปโหลดรูป');
        $('ct-swatches').innerHTML = PRESETS.map(c => `
            <button type="button" class="ct-swatch${c === editing.color ? ' active' : ''}" data-color="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('')
            + `<label class="ct-swatch ct-swatch-custom${PRESETS.includes(editing.color) ? '' : ' active'}" style="--c:${esc(editing.color)}" title="${esc(t('ctPickColor', 'เลือกสีเอง'))}">
                 <input type="color" id="ct-color" value="${esc(editing.color)}">
               </label>`;
        const del = $('ct-delete');
        del.hidden = !editing.id;
        if (editing.id) {
            const n = window.CAWayspotApp && CAWayspotApp.countSpotsOfType ? CAWayspotApp.countSpotsOfType(editing.id) : 0;
            del.textContent = confirmDelete
                ? (n > 0
                    ? t('ctDeleteConfirmN', 'ยืนยันลบ ({n} จุดจะเปลี่ยนเป็น PokéStop)').replace('{n}', n)
                    : t('ctDeleteConfirm', 'กดอีกครั้งเพื่อยืนยันการลบ'))
                : t('ctDelete', 'ลบประเภทนี้');
            del.classList.toggle('is-confirm', confirmDelete);
        }
    }

    function bindEditor() {
        const overlay = $('custom-type-modal-overlay');
        if (!overlay) return;
        overlay.addEventListener('click', (e) => { if (e.target === overlay) closeEditor(); });
        $('ct-cancel').addEventListener('click', closeEditor);
        $('ct-name').addEventListener('input', (e) => { if (editing) editing.name = e.target.value; $('ct-error').textContent = ''; });
        $('ct-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveEditor(); } });
        $('ct-file').addEventListener('change', async (e) => {
            const f = e.target.files && e.target.files[0];
            e.target.value = '';
            if (!f || !editing) return;
            if (!/^image\//.test(f.type)) { $('ct-error').textContent = t('ctErrImage', 'ไฟล์นี้ไม่ใช่รูปภาพ'); return; }
            try {
                editing.img = await fileToIcon(f);
                $('ct-error').textContent = '';
                renderEditor();
            } catch (err) {
                $('ct-error').textContent = t('ctErrDecode', 'เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG');
            }
        });
        $('ct-remove-img').addEventListener('click', () => { if (editing) { editing.img = ''; renderEditor(); } });
        $('ct-swatches').addEventListener('click', (e) => {
            const b = e.target.closest('[data-color]');
            if (b && editing) { editing.color = b.dataset.color; renderEditor(); }
        });
        $('ct-swatches').addEventListener('input', (e) => {
            if (e.target.id === 'ct-color' && editing) {
                editing.color = e.target.value;
                $('ct-preview').style.setProperty('--c', editing.color);
                const lab = e.target.closest('.ct-swatch-custom');
                if (lab) lab.style.setProperty('--c', editing.color);
            }
        });
        $('ct-swatches').addEventListener('change', (e) => { if (e.target.id === 'ct-color') renderEditor(); });
        $('ct-save').addEventListener('click', saveEditor);
        $('ct-delete').addEventListener('click', () => {
            if (!editing || !editing.id) return;
            if (!confirmDelete) { confirmDelete = true; renderEditor(); return; }
            const id = editing.id;
            if (window.CAWayspotApp && CAWayspotApp.retypeSpots) CAWayspotApp.retypeSpots(id, 'pokestop');
            remove(id);
            closeEditor();
        });
    }

    function saveEditor() {
        if (!editing) return;
        const name = $('ct-name').value.trim();
        if (!name) { $('ct-error').textContent = t('ctErrName', 'ตั้งชื่อประเภทก่อน'); $('ct-name').focus(); return; }
        editing.name = name;
        const isNew = !editing.id;
        const id = upsert(editing);
        if (!id) { $('ct-error').textContent = t('ctLimit', 'สร้างได้สูงสุด 12 ประเภท'); return; }
        closeEditor();
        if (isNew) {
            // ประเภทใหม่ → เลือกเป็นหมุดถัดไปเลย
            const sel = $('spotType');
            if (sel) {
                sel.value = id;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                try { localStorage.setItem('caUiNewPinType', id); } catch (e) { }
                if (window.CA_Shell) CA_Shell.renderTypeChips();
            }
        }
    }

    function bindRows() {
        const wrap = $('ui-custom-type-rows');
        if (wrap) {
            wrap.addEventListener('click', (e) => {
                const b = e.target.closest('[data-ct-edit]');
                if (b) openEditor(b.getAttribute('data-ct-edit'));
            });
            wrap.addEventListener('input', (e) => {
                if (e.target.classList.contains('color-dot')) {
                    const id = e.target.id.replace(/^color-/, '');
                    e.target.style.setProperty('--c', e.target.value);
                    const th = e.target.parentElement.querySelector('.ct-thumb');
                    if (th) th.style.setProperty('--c', e.target.value);
                    setColor(id, e.target.value);
                }
            });
            wrap.addEventListener('change', (e) => {
                if (e.target.type === 'checkbox' && e.target.id.startsWith('filter-')) {
                    const id = e.target.id.replace(/^filter-/, '');
                    if (e.target.checked) hiddenFilters.delete(id); else hiddenFilters.add(id);
                }
            });
        }
        const add = $('btn-add-custom-type');
        if (add) add.addEventListener('click', () => openEditor(null));
    }

    function init() {
        renderOptions();
        renderRows();
        bindRows();
        bindEditor();
        const lang = $('setting-language');
        if (lang) lang.addEventListener('change', () => setTimeout(() => { renderRows(); }, 0));
    }

    // ต้องเติม <option> ก่อน app.js/ui-shell.js อ่าน select (ทั้งคู่เริ่มตอน DOMContentLoaded)
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    return { list, get, isCustom, upsert, setColor, remove, onChange, openEditor, MAX_TYPES };
})();
window.CA_CustomTypes = CA_CustomTypes;
