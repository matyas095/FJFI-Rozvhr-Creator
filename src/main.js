import { toPng, toSvg } from 'html-to-image';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile, writeTextFile } from '@tauri-apps/plugin-fs';

const REPO = 'matyas095/FJFI-Rozvhr-Creator';
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const FIRST_HOUR = 8;
const LAST_HOUR = 20;
const TEXT_FIELDS = ['name', 'teacher', 'room', 'katedra', 'day'];

// Colours per department (background gets 75% alpha)
const katedraColors = {
    "any": {
        background: "#cccccc",
        border: "#aeaeae"
    },

    "KM": {
        background: "#b9e98b",
        border: "#92d94c"
    },
    "KF": {
        background: "#fbbebe",
        border: "#f49999"
    },
    "KSI": {
        background: "#e0be88",
        border: "#cc9948"
    },
    "KCH": {
        background: "#baa8bd",
        border: "#937898"
    },
    "KVHJ": {
        background: "#d5d5d5",
        border: "#bbbbbb"
    },
    "KLFF": {
        background: "#f8a555",
        border: "#f3963c"
    },
    "KIPL": {
        background: "#de5555",
        border: "#d53c3c"
    },
    "KDAIZ": {
        background: "#7898c3",
        border: "#6387b7"
    },
    "KJR": {
        background: "#f3e355",
        border: "#eddb3c"
    }
};


for (const c of Object.values(katedraColors)) c.background = `${c.background}BF`;

// Fields of one subject, shared by the bot (`/rozvrh upload`, `/rozvrh export`) and this app.
// Returns { entry } or { error }.
function normalizeEntry(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'položka není objekt' };
    const e = {};
    for (const f of TEXT_FIELDS) {
        const v = raw[f];
        if (typeof v !== 'string' || v.trim() === '') return { error: `chybí pole '${f}'` };
        e[f] = v.trim();
    }
    e.day = e.day.toLowerCase();
    if (!DAYS.includes(e.day)) return { error: `neplatný den '${raw.day}'` };
    e.timeStart = Number(raw.timeStart);
    e.timeEnd = Number(raw.timeEnd);
    if (!Number.isInteger(e.timeStart) || !Number.isInteger(e.timeEnd)) return { error: 'čas musí být celé číslo' };
    e.minuteStart = raw.minuteStart === undefined || raw.minuteStart === '' ? 0 : Number(raw.minuteStart);
    e.minuteEnd = raw.minuteEnd === undefined || raw.minuteEnd === '' ? 0 : Number(raw.minuteEnd);
    for (const m of [e.minuteStart, e.minuteEnd]) {
        if (!Number.isInteger(m) || m < 0 || m > 59) return { error: `minuty musí být 0-59 (je ${m})` };
    }
    if (e.timeStart < FIRST_HOUR || e.timeEnd > LAST_HOUR || startMinutes(e) >= endMinutes(e) || endMinutes(e) > LAST_HOUR * 60) {
        return { error: `neplatný čas ${raw.timeStart}:${raw.minuteStart ?? 0}-${raw.timeEnd}:${raw.minuteEnd ?? 0} (${FIRST_HOUR}:00-${LAST_HOUR}:00, začátek před koncem)` };
    }
    if (typeof raw.textColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.textColor)) e.textColor = raw.textColor;
    return { entry: e };
}

const startMinutes = (e) => e.timeStart * 60 + (e.minuteStart ?? 0);
const endMinutes = (e) => e.timeEnd * 60 + (e.minuteEnd ?? 0);
// whole-hour entries keep the old key; minutes are appended only when used (same as the bot's export)
const entryId = (e) => `${e.day}-${e.timeStart}-${e.timeEnd}${e.minuteStart || e.minuteEnd ? `:${e.minuteStart}-${e.minuteEnd}` : ''}_${e.name}`;

document.addEventListener('DOMContentLoaded', () => {
    void checkForUpdates();

    const $ = (id) => document.getElementById(id);
    const container = document.querySelector('.canvas-container');
    const fileInput = $('file-input');
    const fileChosen = $('file-chosen');
    const startTimeSelect = $('timeStart');
    const endTimeSelect = $('timeEnd');
    const errorDisplay = $('time-error');
    const submitBtn = $('submit-btn');

    /** id -> { data, el } */
    const entries = new Map();

    // legend of department colours
    for (const [name, c] of Object.entries(katedraColors)) {
        const item = document.createElement('span');
        const dot = document.createElement('i');
        dot.style.background = c.border;
        item.append(dot, name);
        $('legend').append(item);
    }

    // ---------------------------------------------------------------- layout
    // start/end are minutes since midnight
    function getCoords(day, start, end) {
        return {
            x: 114 + ((start - FIRST_HOUR * 60) / 60) * 50,
            y: 57 + DAYS.indexOf(day) * 50,
            w: ((end - start) / 60) * 50,
            h: 50
        };
    }

    function updateLayout() {
        const rects = [...entries.values()].map(v => v.el);
        const stacks = [];

        for (const r of rects) {
            const start = +r.dataset.start, end = +r.dataset.end, day = r.dataset.day;
            const stack = stacks.find(st => st.some(s =>
                s.dataset.day === day && start < +s.dataset.end && +s.dataset.start < end));
            if (stack) stack.push(r); else stacks.push([r]);
        }

        for (const group of stacks) {
            // longest on top
            group.sort((a, b) => (b.dataset.end - b.dataset.start) - (a.dataset.end - a.dataset.start));
            const count = group.length;

            group.forEach((r, i) => {
                const start = +r.dataset.start, end = +r.dataset.end;
                const { x, y, w, h } = getCoords(r.dataset.day, start, end);
                const nHeight = h / count;
                const nBottom = Math.max(8, 16 / count);

                r.style.width = w + 'px';
                r.style.height = nHeight + 'px';
                r.style.left = x + 'px';
                r.style.top = (y + i * nHeight) + 'px';
                r.style.setProperty('--bottom-height', `${nBottom}px`);
                r.style.setProperty('--split-point', `${100 - (nBottom / nHeight) * 100}%`);
            });
        }

        const n = entries.size;
        $('count').textContent = `${n} ${n === 1 ? 'předmět' : n >= 2 && n <= 4 ? 'předměty' : 'předmětů'}`;
        $('json-output').textContent = JSON.stringify(
            Object.fromEntries([...entries].map(([id, v]) => [id, v.data])), null, 2);
    }

    // ---------------------------------------------------------------- entries
    // Adds one subject without re-laying out. Returns null or a Czech error string.
    function addEntry(raw) {
        const { entry, error } = normalizeEntry(raw);
        if (error) return error;

        const id = entryId(entry);
        if (entries.has(id)) return `Kolize: ${id} již existuje.`;

        const rect = document.createElement('div');
        rect.className = 'overlay-rect';
        rect.dataset.day = entry.day;
        rect.dataset.start = startMinutes(entry);
        rect.dataset.end = endMinutes(entry);

        const colors = katedraColors[entry.katedra];
        if (colors) {
            rect.style.background = colors.background;
            rect.style.setProperty('--top-color', colors.border);
            rect.style.setProperty('--bottom-color', colors.background);
        }

        const top = document.createElement('div');
        top.className = 'rect-top';
        if (entry.textColor) top.style.color = entry.textColor;
        top.textContent = entry.name;

        const bottom = document.createElement('div');
        bottom.className = 'rect-bottom';
        for (const text of [entry.teacher, entry.room]) {
            const span = document.createElement('span');
            span.textContent = text;
            bottom.append(span);
        }
        rect.append(top, bottom);

        rect.addEventListener('click', () => {
            rect.remove();
            entries.delete(id);
            updateLayout();
        });

        entries.set(id, { data: entry, el: rect });
        container.appendChild(rect);
        return null;
    }

    $('reservation-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = addEntry(Object.fromEntries(new FormData(e.target).entries()));
        if (err) alert(err);
        updateLayout();
    });

    // ---------------------------------------------------------------- import
    fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = ''; // allow choosing the same file again
        if (!file) { fileChosen.textContent = 'Nebyl vybrán žádný .json'; return; }
        fileChosen.textContent = file.name;

        let data;
        try {
            data = JSON.parse(await file.text());
        } catch {
            return alert('Soubor není platný JSON.');
        }
        if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length === 0) {
            return alert('JSON musí být neprázdný objekt (formát z /rozvrh export nebo z této aplikace).');
        }

        const problems = [];
        let added = 0;
        for (const [key, raw] of Object.entries(data)) {
            const err = addEntry(raw);
            if (err) problems.push(`${key}: ${err}`); else added++;
        }
        updateLayout();
        alert(`Načteno ${added} z ${Object.keys(data).length} předmětů.` +
            (problems.length ? `\n\nPřeskočeno:\n${problems.slice(0, 15).join('\n')}${problems.length > 15 ? `\n… a ${problems.length - 15} dalších` : ''}` : ''));
    });

    // ---------------------------------------------------------------- form
    for (let h = FIRST_HOUR; h <= LAST_HOUR; h++) {
        const label = `${String(h).padStart(2, '0')}:00`;
        startTimeSelect.add(new Option(label, h));
        endTimeSelect.add(new Option(label, h));
    }
    endTimeSelect.value = FIRST_HOUR + 1;

    function validateTime() {
        const ok = parseInt(startTimeSelect.value) * 60 + (parseInt($('minuteStart').value) || 0)
            < parseInt(endTimeSelect.value) * 60 + (parseInt($('minuteEnd').value) || 0)
            && endTimeSelect.value * 60 + (parseInt($('minuteEnd').value) || 0) <= LAST_HOUR * 60;
        errorDisplay.style.display = ok ? 'none' : 'block';
        submitBtn.disabled = !ok;
    }
    startTimeSelect.addEventListener('change', validateTime);
    endTimeSelect.addEventListener('change', validateTime);
    $('minuteStart').addEventListener('input', validateTime);
    $('minuteEnd').addEventListener('input', validateTime);
    validateTime();

    $('reset-color-btn').addEventListener('click', () => {
        $('text-color').value = '#000000';
    });

    // ---------------------------------------------------------------- export
    const toBytes = async (dataUrl) => new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());

    async function saveWith(ext, name, writer) {
        try {
            const path = await save({ filters: [{ name: ext.toUpperCase(), extensions: [ext] }], defaultPath: name });
            if (path) await writer(path);
        } catch (error) {
            console.error(`Ukládání ${ext} selhalo:`, error);
            alert(`Uložení selhalo: ${error?.message ?? error}`);
        }
    }

    const renderOpts = { backgroundColor: '#ffffff', pixelRatio: 2 };

    $('download-json').addEventListener('click', () =>
        saveWith('json', 'rozvrh_table.json', (p) => writeTextFile(p, $('json-output').textContent)));
    $('download-rozvrh').addEventListener('click', () =>
        saveWith('png', 'fjfi_rozvrh.png', async (p) => writeFile(p, await toBytes(await toPng(container, renderOpts)))));
    $('download-rozvrh-svg').addEventListener('click', () =>
        saveWith('svg', 'fjfi_rozvrh.svg', async (p) => writeFile(p, await toBytes(await toSvg(container, renderOpts)))));

    updateLayout();
});

// ---------------------------------------------------------------- update check (GitHub releases, no Rust needed)
const versionParts = (v) => v.replace(/^v/, '').split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
function isNewer(latest, current) {
    const a = versionParts(latest), b = versionParts(current);
    for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
    return false;
}

async function checkForUpdates() {
    try {
        const current = await window.__TAURI__?.app?.getVersion?.();
        if (!current) return;
        const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) return;
        const { tag_name: tag } = await res.json();
        if (!tag || !isNewer(tag, current)) return;

        const url = `https://github.com/${REPO}/releases/latest`;
        const link = document.createElement('a');
        link.href = url;
        link.textContent = `Nová verze ${tag} je k dispozici – stáhnout`;
        link.style.cssText = 'display:block;padding:6px;text-align:center;background:#fff3cd;color:#000';
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const opener = window.__TAURI__?.opener;
            if (opener?.openUrl) void opener.openUrl(url); else window.open(url, '_blank');
        });
        document.body.prepend(link);
    } catch (error) {
        console.debug('Update check failed:', error);
    }
}
