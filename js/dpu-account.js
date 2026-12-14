/**
 * DPU Account — ล็อกอินด้วยบัญชี pokemongodpu.com แล้วซิงก์แผน (โปรเจกต์)
 * และการตั้งค่าขึ้น Supabase
 *
 * ล็อกอิน: ส่งไปหน้า <origin>/login/wayspot?return=<URL นี้>&state=<สุ่ม>
 *   เว็บหลักให้ล็อกอินตามปกติ (รหัสผ่าน / Google / Passkey / MFA) แล้วส่งกลับมาที่
 *   <URL นี้>#wayspot_state=…&token_hash=…  → ตรวจ state แล้ว verifyOtp ได้
 *   session ของ tool เอง (เก็บใน localStorage key 'caDpuAuth')
 *
 * ซิงก์: ตาราง wayspot_projects (1 แถว/โปรเจกต์) + wayspot_settings (1 แถว/บัญชี)
 *   เก็บ snapshot ของสิ่งที่ซิงก์ล่าสุด (hash + updated_at ของ server) ต่อบัญชี
 *   เพื่อแยกว่า "แก้ในเครื่องนี้" หรือ "แก้จากอุปกรณ์อื่น":
 *   - แก้ฝั่งเดียว → ฝั่งนั้นชนะ
 *   - แก้ทั้งสองฝั่ง → เก็บทั้งคู่ (ของอีกเครื่องเป็นสำเนาชื่อ "(จากอุปกรณ์อื่น)")
 *   ข้อมูลในเครื่องยังเป็นตัวหลักเสมอ ใช้งานต่อได้แม้ออฟไลน์หรือซิงก์ไม่สำเร็จ
 *
 * ไม่ซิงก์: Campfire token, Google Maps API key (ความลับ อยู่ในเครื่องเท่านั้น)
 *   และตำแหน่งแผนที่ล่าสุด (ขึ้นกับอุปกรณ์)
 */
const CA_DPU = (() => {
    const cfg = (typeof CA_DPU_CONFIG !== 'undefined') ? CA_DPU_CONFIG : null;
    const SETTINGS_KEYS = [
        'appLang', 'caWayspotTheme', 'caWayspotColors', 'caWayspotDarkMode', 'caWayspotIconSize',
        'caWayspotMapLayer', 'caWayspotShowRadius', 'caUiNewPinType', 'caWayspotSim3dLayer',
        'caWayspotCustomTypes', // POI กำหนดเอง (รูปย่อเหลือ 96px แล้ว)
    ];
    const STATE_KEY = 'caDpuLoginState';
    const SNAP_PREFIX = 'caDpuSnap:';
    const PUSH_DELAY = 1200;

    let client = null;
    let session = null;
    let profile = null;
    let status = 'signed-out';   // signed-out | syncing | synced | error
    let lastError = '';
    let lastSyncedAt = 0;
    let applyingRemote = false;  // กำลังเขียนข้อมูลจาก server ลงเครื่อง — ไม่ต้อง push กลับ
    let pushTimer = null;
    let settingsTimer = null;
    let queue = Promise.resolve();

    const $ = (id) => document.getElementById(id);
    const t = (k, fb) => {
        try { const v = CA_UI.t(k); return v === k ? fb : v; } catch (e) { return fb; }
    };
    const esc = (s) => (typeof CA_UI !== 'undefined' ? CA_UI.escapeHTML(String(s ?? '')) : String(s ?? ''));

    // ── utils ───────────────────────────────────────────────────────────────
    function hashStr(s) {
        let h = 0x811c9dc5;
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return (h >>> 0).toString(36) + ':' + s.length;
    }
    const projHash = (p) => hashStr(JSON.stringify([p.name || '', p.data || []]));

    function randomState() {
        const bytes = new Uint8Array(32);
        crypto.getRandomValues(bytes);
        return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function loadSnap(uid) {
        try { return JSON.parse(localStorage.getItem(SNAP_PREFIX + uid)) || {}; } catch (e) { return {}; }
    }
    function saveSnap(uid, snap) {
        localStorage.setItem(SNAP_PREFIX + uid, JSON.stringify(snap));
    }

    function enqueue(fn) {
        const run = queue.then(fn, fn);
        queue = run.catch(() => { });
        return run;
    }

    function setStatus(s, err) {
        status = s;
        lastError = err || '';
        if (s === 'synced') lastSyncedAt = Date.now();
        render();
    }

    function errText(e) {
        if (!e) return '';
        if (e.code === '42P01' || /does not exist|schema cache/i.test(e.message || '')) return t('dpuErrNoTable', 'ยังไม่ได้ตั้งค่าฐานข้อมูล (wayspot_projects)');
        if (e.code === '23514') return t('dpuErrTooBig', 'โปรเจกต์ใหญ่เกินกว่าจะบันทึกขึ้นบัญชีได้');
        if (!navigator.onLine) return t('dpuErrOffline', 'ออฟไลน์อยู่ — จะซิงก์ให้เมื่อกลับมาออนไลน์');
        return e.message || String(e);
    }

    // ── Toast ───────────────────────────────────────────────────────────────
    let toastTimer = null;
    function toast(msg, type) {
        let el = $('ui-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'ui-toast';
            el.className = 'ui-toast glass';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.toggle('is-error', type === 'error');
        el.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
    }

    // ── Local apply ─────────────────────────────────────────────────────────
    function applyLocalProjects(projects) {
        applyingRemote = true;
        try {
            CA_Storage.projects = projects;
            if (!projects.some(p => p.id === CA_Storage.activeProjectId)) CA_Storage.activeProjectId = projects[0].id;
            CA_Storage.saveAll();
        } finally { applyingRemote = false; }
        if (window.CAWayspotApp && CAWayspotApp.loadFromStorage) {
            applyingRemote = true;
            try { CAWayspotApp.loadFromStorage(); } finally { applyingRemote = false; }
        }
        if (window.CA_Shell) CA_Shell.updateProjectChip();
    }

    function readLocalSettings() {
        const out = {};
        SETTINGS_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v !== null) out[k] = v; });
        return out;
    }
    const settingsHash = (obj) => hashStr(JSON.stringify(SETTINGS_KEYS.map(k => [k, obj[k] ?? null])));

    function writeLocalSettings(obj) {
        applyingRemote = true;
        try {
            SETTINGS_KEYS.forEach(k => {
                const v = obj[k];
                if (typeof v === 'string') localStorage.setItem(k, v);
                else localStorage.removeItem(k);
            });
        } finally { applyingRemote = false; }
    }

    // ── Projects sync ───────────────────────────────────────────────────────
    const fromRow = (r) => ({ id: r.id, name: r.name, data: Array.isArray(r.data) ? r.data : [] });
    const toRow = (p, i, uid) => ({ user_id: uid, id: p.id, name: p.name || '', data: p.data || [], sort_order: i });

    async function upsertProjects(uid, list, order) {
        const out = {};
        if (!list.length) return out;
        const rows = list.map(p => toRow(p, Math.max(0, order.indexOf(p.id)), uid));
        const { data, error } = await client.from('wayspot_projects').upsert(rows, { onConflict: 'user_id,id' }).select('id,updated_at');
        if (error) throw error;
        (data || []).forEach(r => { out[r.id] = r.updated_at; });
        return out;
    }

    async function deleteProjects(ids) {
        if (!ids.length) return;
        const { error } = await client.from('wayspot_projects').delete().in('id', ids);
        if (error) throw error;
    }

    // ดึงทั้งหมดจาก server แล้วรวมกับในเครื่อง (ใช้ตอนล็อกอิน/เปิดแอป/กลับมาที่แท็บ)
    async function fullSyncProjects() {
        const uid = session.user.id;
        const snap = loadSnap(uid);
        const S = snap.projects || null;
        const first = !S;
        const { data: rows, error } = await client.from('wayspot_projects')
            .select('id,name,data,sort_order,updated_at').order('sort_order', { ascending: true });
        if (error) throw error;

        const local = CA_Storage.projects.slice();
        const localById = new Map(local.map(p => [p.id, p]));
        const remoteIds = new Set(rows.map(r => r.id));
        const result = [];
        const toPush = [];
        const toDelete = [];
        const remoteAt = {};
        let changedLocal = false;

        rows.forEach(r => {
            const L = localById.get(r.id);
            const s = S && S[r.id];
            const R = fromRow(r);
            if (!L) {
                if (s && s.at === r.updated_at) toDelete.push(r.id);            // ลบในเครื่องนี้หลังซิงก์ล่าสุด
                else { result.push(R); remoteAt[r.id] = r.updated_at; changedLocal = true; } // ใหม่จากอุปกรณ์อื่น
                return;
            }
            const lh = projHash(L);
            if (lh === projHash(R)) { result.push(L); remoteAt[r.id] = r.updated_at; return; }
            const localDirty = !s || s.h !== lh;
            const remoteDirty = !s || s.at !== r.updated_at;
            if (!localDirty) { result.push(R); remoteAt[r.id] = r.updated_at; changedLocal = true; }
            else if (!remoteDirty) { result.push(L); toPush.push(L); }
            else {
                // แก้ทั้งสองฝั่ง — ไม่ทิ้งอะไร: ของเครื่องนี้คงไว้ ของอีกเครื่องเป็นสำเนา
                result.push(L); toPush.push(L);
                const copy = { id: CA_UI.generateId(), name: R.name + t('dpuConflictSuffix', ' (จากอุปกรณ์อื่น)'), data: R.data };
                result.push(copy); toPush.push(copy); changedLocal = true;
            }
        });

        local.forEach(L => {
            if (remoteIds.has(L.id)) return;
            const s = S && S[L.id];
            if (s) {
                if (s.h === projHash(L)) { changedLocal = true; return; } // ถูกลบจากอุปกรณ์อื่น
                result.push(L); toPush.push(L);                          // ถูกลบที่อื่นแต่เครื่องนี้แก้ต่อ — เก็บไว้
            } else {
                // โปรเจกต์เปล่าที่ tool สร้างให้อัตโนมัติ — ไม่ต้องอัปโหลดซ้ำถ้าบัญชีมีโปรเจกต์อยู่แล้ว
                if (first && rows.length > 0 && (!L.data || L.data.length === 0)) { changedLocal = true; return; }
                result.push(L); toPush.push(L);
            }
        });

        if (!result.length) {
            const p = { id: CA_UI.generateId(), name: t('defaultProjectName', 'โปรเจกต์เริ่มต้น'), data: [] };
            result.push(p); toPush.push(p); changedLocal = true;
        }

        const order = result.map(p => p.id);
        Object.assign(remoteAt, await upsertProjects(uid, toPush, order));
        await deleteProjects(toDelete);

        if (changedLocal) applyLocalProjects(result);

        const nextSnap = loadSnap(uid);
        nextSnap.projects = {};
        result.forEach(p => { nextSnap.projects[p.id] = { h: projHash(p), at: remoteAt[p.id] || null }; });
        saveSnap(uid, nextSnap);
    }

    // ส่งเฉพาะที่เปลี่ยนในเครื่อง (ทุกครั้งที่บันทึก) — ถ้าเจอว่าอีกเครื่องแก้ไว้ก่อน สลับไปซิงก์เต็ม
    async function pushProjects() {
        const uid = session.user.id;
        const snap = loadSnap(uid);
        if (!snap.projects) return fullSyncProjects();
        const S = snap.projects;
        const local = CA_Storage.projects;
        const changed = local.filter(p => !S[p.id] || S[p.id].h !== projHash(p));
        const deleted = Object.keys(S).filter(id => !local.some(p => p.id === id));
        if (!changed.length && !deleted.length) return;

        const known = [...changed, ...deleted.map(id => ({ id }))].map(p => p.id).filter(id => S[id]);
        if (known.length) {
            const { data: heads, error } = await client.from('wayspot_projects').select('id,updated_at').in('id', known);
            if (error) throw error;
            const remoteMoved = known.some(id => {
                const h = (heads || []).find(x => x.id === id);
                return h ? h.updated_at !== S[id].at : !deleted.includes(id);
            });
            if (remoteMoved) return fullSyncProjects();
        }

        const order = local.map(p => p.id);
        const at = await upsertProjects(uid, changed, order);
        await deleteProjects(deleted);
        const next = loadSnap(uid);
        next.projects = next.projects || {};
        changed.forEach(p => { next.projects[p.id] = { h: projHash(p), at: at[p.id] || null }; });
        deleted.forEach(id => { delete next.projects[id]; });
        saveSnap(uid, next);
    }

    // ── Settings sync ───────────────────────────────────────────────────────
    // คืน true ถ้าเขียนการตั้งค่าจากบัญชีลงเครื่อง (ต้องรีโหลดหน้าให้มีผล)
    async function syncSettings(pushOnly) {
        const uid = session.user.id;
        const snap = loadSnap(uid);
        const s = snap.settings || null;
        const local = readLocalSettings();
        const lh = settingsHash(local);

        if (pushOnly && s && s.h === lh) return false;

        const { data: row, error } = await client.from('wayspot_settings')
            .select('settings,updated_at').eq('user_id', uid).maybeSingle();
        if (error) throw error;

        let applied = false;
        const remote = row && row.settings && typeof row.settings === 'object' ? row.settings : null;
        if (remote && settingsHash(remote) === lh) {
            snap.settings = { h: lh, at: row.updated_at };
        } else if (remote && (!s || (s.h === lh && s.at !== row.updated_at))) {
            // บัญชีมีการตั้งค่า และเครื่องนี้ไม่ได้แก้อะไรหลังซิงก์ล่าสุด (หรือเพิ่งล็อกอินครั้งแรก) → ใช้ของบัญชี
            writeLocalSettings(remote);
            snap.settings = { h: settingsHash(readLocalSettings()), at: row.updated_at };
            applied = true;
        } else {
            const { data: up, error: upErr } = await client.from('wayspot_settings')
                .upsert({ user_id: uid, settings: local, active_project_id: CA_Storage.activeProjectId || null }, { onConflict: 'user_id' })
                .select('updated_at').single();
            if (upErr) throw upErr;
            snap.settings = { h: lh, at: up.updated_at };
        }
        saveSnap(uid, snap);
        return applied;
    }

    // ── Orchestration ───────────────────────────────────────────────────────
    function fullSync(reason) {
        if (!session) return Promise.resolve();
        return enqueue(async () => {
            if (!session) return;
            setStatus('syncing');
            try {
                await fullSyncProjects();
                const applied = await syncSettings(false);
                setStatus('synced');
                if (applied) {
                    // ธีม/ภาษา/สี ถูกอ่านตอนเริ่มหน้าเท่านั้น — รีโหลดครั้งเดียวให้มีผล
                    sessionStorage.setItem('caDpuToast', t('dpuSettingsApplied', 'โหลดการตั้งค่าจากบัญชีแล้ว'));
                    location.reload();
                    return;
                }
                if (reason === 'login') toast(t('dpuSignedInToast', 'เข้าสู่ระบบแล้ว แผนของคุณซิงก์กับบัญชีแล้ว'));
            } catch (e) {
                console.error('[CA_DPU] sync failed', e);
                setStatus('error', errText(e));
                if (reason === 'login' || reason === 'manual') toast(t('dpuSyncError', 'ซิงก์ไม่สำเร็จ') + ': ' + errText(e), 'error');
            }
        });
    }

    function schedulePush() {
        if (!session) return;
        clearTimeout(pushTimer);
        if (status !== 'syncing') { status = 'syncing'; render(); }
        pushTimer = setTimeout(() => enqueue(async () => {
            if (!session) return;
            try { await pushProjects(); setStatus('synced'); }
            catch (e) { console.error('[CA_DPU] push failed', e); setStatus('error', errText(e)); }
        }), PUSH_DELAY);
    }

    function scheduleSettingsPush() {
        if (!session) return;
        clearTimeout(settingsTimer);
        settingsTimer = setTimeout(() => enqueue(async () => {
            if (!session) return;
            try { await syncSettings(true); if (status === 'error') setStatus('synced'); }
            catch (e) { console.error('[CA_DPU] settings push failed', e); setStatus('error', errText(e)); }
        }), PUSH_DELAY);
    }

    function installHooks() {
        // ทุกการแก้โปรเจกต์ใน tool ผ่าน CA_Storage.saveAll
        const origSave = CA_Storage.saveAll;
        CA_Storage.saveAll = function () {
            origSave.apply(this, arguments);
            if (!applyingRemote) schedulePush();
        };
        // การตั้งค่าเขียนลง localStorage ตรงๆ หลายจุด — ดักที่ Storage
        const origSet = Storage.prototype.setItem;
        const origRemove = Storage.prototype.removeItem;
        Storage.prototype.setItem = function (k, v) {
            origSet.call(this, k, v);
            if (this === window.localStorage && !applyingRemote && SETTINGS_KEYS.includes(k)) scheduleSettingsPush();
        };
        Storage.prototype.removeItem = function (k) {
            origRemove.call(this, k);
            if (this === window.localStorage && !applyingRemote && SETTINGS_KEYS.includes(k)) scheduleSettingsPush();
        };
    }

    // ── Auth ────────────────────────────────────────────────────────────────
    function signIn() {
        if (!cfg) return;
        const state = randomState();
        sessionStorage.setItem(STATE_KEY, state);
        const ret = location.origin + location.pathname;
        location.assign(`${cfg.origin}/login/wayspot?return=${encodeURIComponent(ret)}&state=${encodeURIComponent(state)}`);
    }

    async function signOut() {
        if (!client) return;
        clearTimeout(pushTimer);
        clearTimeout(settingsTimer);
        try { await queue; } catch (e) { }
        await client.auth.signOut({ scope: 'local' }).catch(() => { });
        session = null;
        profile = null;
        setStatus('signed-out');
        toast(t('dpuSignedOutToast', 'ออกจากระบบแล้ว ข้อมูลในเครื่องนี้ยังอยู่'));
    }

    // กลับมาจากหน้าล็อกอินของเว็บหลัก: #wayspot_state=…&token_hash=…
    async function handleRedirect() {
        if (!location.hash || location.hash.indexOf('token_hash=') === -1) return false;
        const params = new URLSearchParams(location.hash.slice(1));
        const tokenHash = params.get('token_hash');
        const state = params.get('wayspot_state');
        history.replaceState(null, '', location.pathname + location.search);
        const expected = sessionStorage.getItem(STATE_KEY);
        sessionStorage.removeItem(STATE_KEY);
        if (!tokenHash || !state || !expected || state !== expected) {
            toast(t('dpuSignInFailed', 'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง'), 'error');
            return false;
        }
        const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
        if (error || !data.session) {
            console.error('[CA_DPU] verifyOtp failed', error);
            toast(t('dpuSignInFailed', 'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง'), 'error');
            return false;
        }
        session = data.session;
        return true;
    }

    async function loadProfile() {
        if (!session) return;
        try {
            const { data } = await client.from('public_user_profiles')
                .select('full_name,avatar_url').eq('id', session.user.id).maybeSingle();
            profile = data || null;
        } catch (e) { profile = null; }
        render();
    }

    // ── UI ──────────────────────────────────────────────────────────────────
    function displayName() {
        return (profile && profile.full_name) || (session && session.user.email) || '';
    }

    function avatarHTML(size) {
        const name = displayName();
        const initial = esc((name.trim()[0] || '?').toUpperCase());
        let src = profile && profile.avatar_url ? String(profile.avatar_url) : '';
        if (src.startsWith('/') && cfg) src = cfg.origin + src;
        const img = /^https:\/\//.test(src)
            ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`
            : '';
        return `<span class="dpu-avatar dpu-avatar-${size}"><span>${initial}</span>${img}</span>`;
    }

    function fmtTime(ms) {
        if (!ms) return '';
        try {
            return new Date(ms).toLocaleTimeString(CA_UI.currentLang === 'en' ? 'en-US' : 'th-TH', { hour: '2-digit', minute: '2-digit' });
        } catch (e) { return ''; }
    }

    function statusLine() {
        if (status === 'syncing') return t('dpuSyncing', 'กำลังซิงก์…');
        if (status === 'error') return t('dpuSyncError', 'ซิงก์ไม่สำเร็จ') + (lastError ? ' — ' + lastError : '');
        if (status === 'synced') return t('dpuSynced', 'ซิงก์แล้ว') + (lastSyncedAt ? ' ' + fmtTime(lastSyncedAt) : '');
        return '';
    }

    function render() {
        const btn = $('ui-account-btn');
        if (btn) {
            btn.dataset.status = session ? status : 'signed-out';
            btn.innerHTML = session
                ? avatarHTML('sm') + '<i class="dpu-status-dot"></i>'
                : '<svg class="ic"><use href="#i-user"/></svg>';
            btn.setAttribute('data-tooltip', session ? displayName() : t('dpuSignIn', 'เข้าสู่ระบบด้วย DPU Account'));
        }
        const panel = $('ui-account-panel');
        if (!panel) return;
        if (!cfg || !client) {
            panel.innerHTML = `<p class="note">${esc(t('dpuUnavailable', 'ระบบบัญชียังไม่พร้อมใช้งาน'))}</p>`;
            return;
        }
        if (!session) {
            panel.innerHTML = `
                <div class="dpu-hero">
                    <span class="dpu-hero-mark"><svg class="ic"><use href="#i-cloud"/></svg></span>
                    <div class="dpu-hero-title">DPU Account</div>
                    <p class="dpu-hero-text">${esc(t('dpuSignedOutText', 'เข้าสู่ระบบเพื่อบันทึกแผนการปักจุดและการตั้งค่าไว้กับบัญชี เปิดต่อได้ทุกอุปกรณ์'))}</p>
                    <button class="btn btn-primary" type="button" data-dpu="signin">${esc(t('dpuSignIn', 'เข้าสู่ระบบด้วย DPU Account'))}</button>
                </div>
                <p class="note note-plain">${esc(t('dpuLocalNote', 'หากไม่ได้เข้าสู่ระบบ สามารถใช้ได้ตามปกติ ข้อมูลจะเก็บไว้ในเครื่องนี้เท่านั้น'))}</p>`;
            return;
        }
        const email = session.user.email || '';
        panel.innerHTML = `
            <div class="group list-group">
                <div class="row dpu-user-row">
                    ${avatarHTML('lg')}
                    <span class="row-text"><span>${esc(displayName())}</span>${profile && profile.full_name ? `<small>${esc(email)}</small>` : ''}</span>
                </div>
                <div class="row">
                    <span class="row-text"><span>${esc(t('dpuSyncTitle', 'ซิงก์แผนและการตั้งค่า'))}</span><small class="dpu-sync-line" data-status="${status}">${esc(statusLine())}</small></span>
                    <button class="btn btn-secondary btn-fit" type="button" data-dpu="sync" ${status === 'syncing' ? 'disabled' : ''}>${esc(t('dpuSyncNow', 'ซิงก์ตอนนี้'))}</button>
                </div>
            </div>
            <p class="note note-plain">${esc(t('dpuSecretsNote', 'Campfire Token และ Google Maps API Key ไม่ถูกบันทึกขึ้นบัญชี เก็บไว้ในเครื่องนี้เท่านั้น'))}</p>
            <button class="btn btn-danger-soft" type="button" data-dpu="signout">${esc(t('dpuSignOut', 'ออกจากระบบ'))}</button>`;
    }

    function bindUI() {
        const btn = $('ui-account-btn');
        if (btn) btn.addEventListener('click', () => {
            if (window.CA_Shell) CA_Shell.openSettings('acc-account');
        });
        const panel = $('ui-account-panel');
        if (panel) panel.addEventListener('click', (e) => {
            const a = e.target.closest('[data-dpu]');
            if (!a) return;
            const act = a.getAttribute('data-dpu');
            if (act === 'signin') signIn();
            else if (act === 'signout') signOut();
            else if (act === 'sync') fullSync('manual');
        });
        const lang = $('setting-language');
        if (lang) lang.addEventListener('change', () => setTimeout(render, 0));
    }

    // ── Init ────────────────────────────────────────────────────────────────
    async function init() {
        bindUI();
        const pending = sessionStorage.getItem('caDpuToast');
        if (pending) { sessionStorage.removeItem('caDpuToast'); setTimeout(() => toast(pending), 400); }

        if (!cfg || !window.supabase || !window.supabase.createClient) { render(); return; }
        client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
            auth: { storageKey: 'caDpuAuth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        });
        installHooks();

        let justSignedIn = false;
        try { justSignedIn = await handleRedirect(); } catch (e) { console.error('[CA_DPU] redirect', e); }
        if (!session) {
            const { data } = await client.auth.getSession();
            session = data.session;
        }
        client.auth.onAuthStateChange((event, s) => {
            session = s;
            if (event === 'SIGNED_OUT') { profile = null; status = 'signed-out'; }
            render();
        });

        render();
        if (session) {
            loadProfile();
            fullSync(justSignedIn ? 'login' : 'load');
        }

        // กลับมาที่แท็บหลังจากหายไปนาน — ดึงของที่แก้จากอุปกรณ์อื่น
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && session && Date.now() - lastSyncedAt > 60000) fullSync('focus');
        });
        window.addEventListener('online', () => { if (session && status === 'error') fullSync('online'); });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    return {
        signIn, signOut, sync: () => fullSync('manual'),
        get session() { return session; },
        get status() { return status; },
    };
})();
