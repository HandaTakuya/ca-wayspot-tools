/**
 * เวอร์ชันและบันทึกการอัปเดต — แหล่งเดียวของเลขเวอร์ชันที่แสดงในแอป
 *
 * - เปิดเว็บครั้งแรกหลังอัปเดต: popup "มีอะไรใหม่" ของเวอร์ชันล่าสุด แสดงครั้งเดียว
 *   (จำใน localStorage 'caWayspotSeenVersion'); ผู้ใช้ใหม่ที่เห็นหน้าต้อนรับอยู่แล้วไม่ต้องเห็นซ้ำ
 * - กดเลขเวอร์ชันในการตั้งค่า > ทั่วไป: บันทึกการอัปเดตทุกเวอร์ชัน
 *
 * อัปเดตเวอร์ชันใหม่: เพิ่มรายการบนสุดของ CHANGELOG แล้วเปลี่ยน ?v= ใน index.html และ APP_VERSION ใน sw.js ให้ตรงกัน
 */
const CA_CHANGELOG = [
    {
        version: '5.0.2',
        date: '2026-12-14',
        th: {
            title: 'แก้ POI จาก Wayfarer ไม่โหลด',
            items: [
                'PokeStop และ Gym จาก Wayfarer โหลดตามปกติแล้ว แม้ Campfire Token จะหมดอายุ (Power Spot จะแจ้งให้ขอ Token ใหม่)',
            ],
        },
        en: {
            title: 'Fixed Wayfarer POIs not loading',
            items: [
                'Wayfarer PokéStops and Gyms now load even when the Campfire token has expired (Power Spots will ask for a new token)',
            ],
        },
    },
    {
        version: '5.0.1',
        date: '2026-12-14',
        th: {
            title: 'ลื่นขึ้น และไอคอนใหม่',
            items: [
                'ใช้งานแบบออฟไลน์ได้: เปิดแอปและดูแผนที่ที่วางแผนไว้ได้แม้ไม่มีเน็ต (แผนที่พื้นหลังต้องเคยโหลดไว้)',
                'ไอคอนแอปใหม่ เวลาติดตั้งลงหน้าจอโฮม',
                'ปิดช่องโหว่ความปลอดภัยเมื่อนำเข้าไฟล์ backup หรือทำงานร่วมกันกับผู้อื่น',
                'แผนที่ไม่กระตุกแล้วเมื่อเปิด S2 Grid ที่ซูมใกล้ (วาดเส้นกริดเร็วขึ้นมาก)',
                'หน้า 3D ไม่หน่วงลงเมื่อเปิด-ปิดหลายรอบ และคืนหน่วยความจำได้ครบ',
                'ลากหมุดลื่นขึ้น',
                'ปุ่มล็อก/ซ่อน และป้ายล็อกบนหมุดเปลี่ยนเป็นไอคอนเส้นสีน้ำตาล',
            ],
        },
        en: {
            title: 'Smoother, with new icons',
            items: [
                'Works offline: open the app and view your planned pins without a connection (map tiles must have been loaded before)',
                'New app icon when installed to the home screen',
                'Fixed a security issue when importing backup files or collaborating with others',
                'No more map stutter with the S2 Grid on at close zoom (grid draws much faster)',
                'The 3D view no longer slows down after opening it many times, and frees its memory',
                'Smoother pin dragging',
                'Lock/hide buttons and the lock badge on pins are now brown line icons',
            ],
        },
    },
    {
        version: '5.0.0',
        date: '2026-12-14',
        th: {
            title: 'โฉมใหม่ทั้งหมด พร้อมบัญชี DPU',
            items: [
                'UI ใหม่ทั้งหมดแบบ Liquid Glass ให้เข้ากับเว็บหลัก pokemongodpu.com มีธีมมืดและธีมกระดาษ',
                'แผง "หมุดใหม่" เลือกประเภทด้วยชิปสี แล้วดับเบิลคลิกบนแผนที่เพื่อปักหมุด',
                'Dock ด้านล่างรวมเครื่องมือหลัก: ปักหมุด, ย้ายจุด, เลือกเขต, ย้อนกลับ, รายการ, 3D, บันทึกภาพ',
                'เข้าสู่ระบบด้วย DPU Account เพื่อบันทึกแผนและการตั้งค่าไว้กับบัญชี เปิดต่อได้ทุกอุปกรณ์',
                'POI กำหนดเอง: สร้างประเภทจุดเองได้ ตั้งชื่อ อัปโหลดรูป และเลือกสี',
                'นำประเภท CL Wayspot และ CL Gym Wayspot ออก (จุดเดิมถูกเปลี่ยนเป็น CA PokéStop / CA Gym ให้อัตโนมัติ)',
                'หน้าการตั้งค่าแบบแท็บ และหน้าต่างบนมือถือเป็น bottom sheet ใช้งานด้วยนิ้วเดียวได้สะดวก',
                'กดที่เลขเวอร์ชันในการตั้งค่าเพื่อดูบันทึกการอัปเดตทั้งหมด',
            ],
        },
        en: {
            title: 'All-new look, plus DPU Account',
            items: [
                'Brand-new Liquid Glass UI matching pokemongodpu.com, with dark and paper themes',
                'A "New pin" panel: pick the type with color chips, then double-click the map to place it',
                'A bottom dock for the main tools: Pin, Move, Select, Undo, List, 3D, Capture',
                'Sign in with DPU Account to save your plans and settings and continue on any device',
                'Custom POIs: create your own pin types with a name, uploaded image and color',
                'Removed the CL Wayspot and CL Gym Wayspot types (existing pins become CA PokéStop / CA Gym)',
                'Tabbed settings, and bottom sheets on mobile for one-handed use',
                'Tap the version number in Settings to see the full update log',
            ],
        },
    },
    {
        version: '4.1.0',
        date: '2026-10-10',
        th: {
            title: 'POI จริงจาก Wayfarer',
            items: [
                'แสดง PokéStop / Gym / Power Spot จริงจาก Niantic บนแผนที่ พร้อมรูปและวง Exclusion Zone 45 เมตร',
                'ตั้งค่า Campfire API Token ได้ทั้งบนคอมพิวเตอร์ (Bookmarklet) และมือถือ (iOS Shortcut + QR)',
                'ซ่อน/แสดง Wayspot ได้ทีละจุดหรือทั้งหมวดหมู่',
                'โหมดวาดเขตเลือก: เลือกหลายจุดพร้อมกันแล้วลบหรือ Export เป็น JSON/KML',
                'โหลด POI เร็วขึ้นและไม่ค้างเวลาซูม/เลื่อนแผนที่เร็วๆ',
                'ปุ่มลอยบนมือถือเล็กลง 40%',
            ],
        },
        en: {
            title: 'Real POIs from Wayfarer',
            items: [
                'Real PokéStops, Gyms and Power Spots from Niantic on the map, with images and 45 m exclusion zones',
                'Campfire API token setup on desktop (bookmarklet) and mobile (iOS Shortcut + QR)',
                'Hide or show Wayspots one at a time or a whole category',
                'Draw mode: select many pins at once, then delete or export as JSON/KML',
                'Faster POI loading that no longer stalls while zooming or panning',
                'Floating buttons on mobile are 40% smaller',
            ],
        },
    },
    {
        version: '4.0.1',
        date: '2026-08-25',
        th: {
            title: 'ย้ายบ้านใหม่และเชื่อม Wayfarer',
            items: [
                'ย้ายเว็บไปที่อยู่ใหม่',
                'นำเข้า/ส่งออก Wayspot แยกจุดที่มาจาก Wayfarer กับจุดที่สร้างเองได้',
                'ปรับขนาดโมเดล PokéStop และ Gym ในมุมมอง 3D',
                'แก้บั๊กหลายจุด',
            ],
        },
        en: {
            title: 'New home and Wayfarer import',
            items: [
                'Moved the site to its new address',
                'Import/export now tells Wayfarer pins apart from your own',
                'Resized PokéStop and Gym models in the 3D view',
                'Several bug fixes',
            ],
        },
    },
    {
        version: '3.0.0',
        date: '2026-06-23',
        th: {
            title: 'มุมมอง 3 มิติ',
            items: [
                'จำลองพื้นที่แบบ 3 มิติบนแผนที่จริง พร้อมโมเดล PokéStop / Gym / Power Spot',
                'เดินด้วย Joystick, ดับเบิลคลิกเพื่อวาร์ป และวงรัศมีผู้เล่น 80 เมตร',
                'ขยาย Exclusion Zone เป็น 45 เมตร และใช้รัศมี 45 เมตรเป็นค่าเริ่มต้น',
            ],
        },
        en: {
            title: '3D view',
            items: [
                '3D simulation on the real map with PokéStop / Gym / Power Spot models',
                'Joystick movement, double-click teleport and an 80 m player radius',
                'Exclusion zone widened to 45 m, with 45 m as the default radius',
            ],
        },
    },
    {
        version: '2.8.0',
        date: '2026-04-17',
        th: {
            title: 'CA Wayspot Exporter',
            items: [
                'สคริปต์เสริม CA Wayspot Exporter ดึงข้อมูลจากเว็บ Niantic Wayfarer มาวางแผนต่อได้',
                'ลากไฟล์ .json หรือ .kml มาวางบนแผนที่เพื่อนำเข้า',
            ],
        },
        en: {
            title: 'CA Wayspot Exporter',
            items: [
                'CA Wayspot Exporter userscript brings data from Niantic Wayfarer into your plans',
                'Drag a .json or .kml file onto the map to import it',
            ],
        },
    },
    {
        version: '2.7.0',
        date: '2026-04-16',
        th: {
            title: 'ทำงานร่วมกันแบบเรียลไทม์',
            items: [
                'แชร์รหัสห้องให้ทีมเพื่อเพิ่ม แก้ไข และลบจุดบนแผนที่เดียวกันแบบเรียลไทม์ (Firebase)',
            ],
        },
        en: {
            title: 'Live collaboration',
            items: [
                'Share a room code so your team can add, edit and delete pins on the same map in real time (Firebase)',
            ],
        },
    },
    {
        version: '2.6.0',
        date: '2026-04-13',
        th: {
            title: 'Exclusion Zone และเมนูใหม่',
            items: [
                'จำลอง Exclusion Zone รอบทุก Wayspot',
                'เมนู Speed Dial รวมเครื่องมือให้เข้าถึงง่าย',
                'แชร์โปรเจกต์ผ่านลิงก์',
            ],
        },
        en: {
            title: 'Exclusion zones and a new menu',
            items: [
                'Exclusion zone around every Wayspot',
                'Speed-dial menu that gathers the tools',
                'Share a project by link',
            ],
        },
    },
    {
        version: '2.0.0',
        date: '2026-04-10',
        th: {
            title: 'โปรเจกต์ ธีม และ Google Drive',
            items: [
                'แยกงานเป็นหลายโปรเจกต์',
                'ธีม 4 แบบ และแผนที่สไตล์ Pokémon GO',
                'บันทึกภาพแผนที่ และค้นหาในรายการ Wayspot',
                'นำเข้า/ส่งออก JSON และ KML, สำรองข้อมูลผ่าน Google Drive',
                'ตาราง S2 Cell ระดับ L14 และ L17',
                'ติดตั้งเป็นแอปบนมือถือได้ (PWA)',
            ],
        },
        en: {
            title: 'Projects, themes and Google Drive',
            items: [
                'Split your work into multiple projects',
                '4 themes and a Pokémon GO-style map',
                'Map capture and search in the Wayspot list',
                'JSON and KML import/export, backup to Google Drive',
                'S2 cell grid at L14 and L17',
                'Installable on mobile (PWA)',
            ],
        },
    },
    {
        version: '1.0.0',
        date: '2026-04-09',
        th: {
            title: 'เปิดตัว',
            items: ['ปักหมุดวางแผน Wayspot บนแผนที่ พร้อมรัศมีและพิกัด'],
        },
        en: {
            title: 'First release',
            items: ['Plan Wayspots on the map with pins, radius and coordinates'],
        },
    },
];

const CA_Changelog = (() => {
    const SEEN_KEY = 'caWayspotSeenVersion';
    const VERSION = CA_CHANGELOG[0].version;
    // อ่านก่อน app.js ตั้งค่า (สคริปต์นี้โหลดก่อน app.js) — ผู้ใช้ใหม่จะเห็นหน้าต้อนรับแทน
    const isNewUser = !localStorage.getItem('caWayspotWelcomeShown');

    const $ = (id) => document.getElementById(id);
    const lang = () => (typeof CA_UI !== 'undefined' && CA_UI.currentLang === 'en' ? 'en' : 'th');
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const L = {
        th: { whatsNew: 'มีอะไรใหม่', all: 'บันทึกการอัปเดต', viewAll: 'ดูบันทึกการอัปเดตทั้งหมด', back: 'กลับ', ok: 'เริ่มใช้งาน', close: 'ปิด', latest: 'ล่าสุด' },
        en: { whatsNew: "What's new", all: 'Update log', viewAll: 'See the full update log', back: 'Back', ok: 'Get started', close: 'Close', latest: 'Latest' },
    };

    function fmtDate(iso) {
        try {
            return new Date(iso + 'T00:00:00').toLocaleDateString(lang() === 'en' ? 'en-US' : 'th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
        } catch (e) { return iso; }
    }

    function entryHTML(e, latest) {
        const d = e[lang()];
        return `
            <section class="cl-entry">
                <div class="cl-entry-head">
                    <span class="cl-version">v${esc(e.version)}</span>
                    ${latest ? `<span class="cl-badge">${esc(L[lang()].latest)}</span>` : ''}
                    <span class="cl-date">${esc(fmtDate(e.date))}</span>
                </div>
                <div class="cl-entry-title">${esc(d.title)}</div>
                <ul class="cl-list">${d.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
            </section>`;
    }

    let mode = 'new';

    function render() {
        const l = L[lang()];
        const body = $('cl-body');
        const title = $('cl-title');
        const primary = $('cl-primary');
        const secondary = $('cl-secondary');
        const modal = $('changelog-modal');
        if (!body) return;
        modal.classList.toggle('is-all', mode === 'all');
        if (mode === 'new') {
            const e = CA_CHANGELOG[0];
            title.innerHTML = `${esc(l.whatsNew)} <span class="cl-title-version">v${esc(e.version)}</span>`;
            body.innerHTML = `
                <div class="cl-hero">
                    <span class="cl-hero-mark"><svg class="ic"><use href="#i-pin"/></svg></span>
                    <div class="cl-hero-title">${esc(e[lang()].title)}</div>
                    <div class="cl-date">${esc(fmtDate(e.date))}</div>
                </div>
                <ul class="cl-list">${e[lang()].items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
            secondary.textContent = l.viewAll;
            primary.textContent = l.ok;
        } else {
            title.textContent = l.all;
            body.innerHTML = CA_CHANGELOG.map((e, i) => entryHTML(e, i === 0)).join('');
            secondary.textContent = l.close;
            primary.textContent = l.close;
        }
        secondary.hidden = mode === 'all';
        body.scrollTop = 0;
    }

    function open(m) {
        mode = m === 'all' ? 'all' : 'new';
        render();
        CA_UI.openModal('changelog-modal-overlay');
    }

    function close() {
        CA_UI.closeModal('changelog-modal-overlay');
        try { localStorage.setItem(SEEN_KEY, VERSION); } catch (e) { }
    }

    function init() {
        // เลขเวอร์ชันในการตั้งค่า
        document.querySelectorAll('[data-app-version]').forEach(el => { el.textContent = 'v' + VERSION; });
        const vbtn = $('btn-app-version');
        if (vbtn) {
            vbtn.addEventListener('click', () => open('all'));
            vbtn.title = L[lang()].all;
        }

        const overlay = $('changelog-modal-overlay');
        if (overlay) overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
        const primary = $('cl-primary');
        if (primary) primary.addEventListener('click', close);
        const secondary = $('cl-secondary');
        if (secondary) secondary.addEventListener('click', () => { mode = 'all'; render(); });
        const langSel = $('setting-language');
        if (langSel) langSel.addEventListener('change', () => setTimeout(() => { render(); if (vbtn) vbtn.title = L[lang()].all; }, 0));

        let seen = null;
        try { seen = localStorage.getItem(SEEN_KEY); } catch (e) { }
        if (seen === VERSION) return;
        if (isNewUser) {
            try { localStorage.setItem(SEEN_KEY, VERSION); } catch (e) { }
            return;
        }
        // รอแอปและแผนที่โหลดก่อน
        // ถือว่าเห็นแล้วตั้งแต่ตอนแสดง — รีโหลดโดยไม่กดปิดก็ไม่เด้งซ้ำ
        try { localStorage.setItem(SEEN_KEY, VERSION); } catch (e) { }
        setTimeout(() => open('new'), 700);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    return { VERSION, open };
})();
window.CA_Changelog = CA_Changelog;
