
'use strict';

const $ = id => document.getElementById(id);

const video = $('video');
const status = $('status');
const slots = document.querySelector('.slots');

let activeId = null;
let album = [];
let saving = Promise.resolve();
let db = null;
let albumReady = false;
let exporting = false;

let stream = null;
let facing = 'user';
let frame = 'red';
let filter = 'none';
let photos = [];
let busy = false;
let opening = false;
let session = 0;


// FILTERS AND FRAME COLOURS

const filters = {
    none: 'none',
    warm: 'sepia(0.28) saturate(1.25) brightness(1.08)',
    mono: 'grayscale(1) contrast(1.12)'
};

const palettes = {
    red: ['#831b2d', '#f4d89d'],
    gold: ['#f3dfb6', '#661925'],
    dark: ['#310c16', '#e7c78b']
};


// BUTTON STATES

function buttons() {

    $('enable').disabled = busy || opening || !!stream;
    $('start').disabled = busy || opening || !stream;
    $('switch').disabled = busy || opening || !stream;
    $('stop').disabled = opening || !stream;
    $('download').disabled = busy || photos.length !== 3;
    $('reset').disabled = busy || !photos.length;

    document.querySelectorAll('#filters button')
        .forEach(b => b.disabled = busy);
}


// FRAME AND FILTER SELECTION

function choose(group, key, fn) {

    document.querySelectorAll(`#${group} button`)
        .forEach(b => b.addEventListener('click', () => {

            document.querySelectorAll(`#${group} button`)
                .forEach(x => {

                    x.classList.toggle('active', x === b);

                    x.setAttribute(
                        'aria-pressed',
                        String(x === b)
                    );

                });

            fn(b.dataset[key]);

        }));

}

choose('frames', 'frame', v => {

    frame = v;

    $('strip').className =
        'strip ' + (v === 'gold' ? 'gold-frame' : v);

    updateMemory();

});

choose('filters', 'filter', v => {

    filter = v;

    video.style.filter = filters[v];

    // Apply the selected filter to existing photos.

    render();

    updateMemory();

});


// CAMERA

function release() {

    if (stream) {
        stream.getTracks().forEach(t => t.stop());
    }

    stream = null;

    video.srcObject = null;

    video.classList.remove('live');

    $('placeholder').hidden = false;

}


async function openCamera() {

    if (opening || busy) return;

    opening = true;

    buttons();

    release();

    try {

        if (!navigator.mediaDevices?.getUserMedia) {

            throw Error(
                'Camera requires HTTPS or localhost.'
            );

        }

        stream = await navigator.mediaDevices.getUserMedia({

            video: {
                facingMode: { ideal: facing },
                width: { ideal: 1280 },
                height: { ideal: 960 }
            },

            audio: false

        });

        video.srcObject = stream;

        await video.play();

        video.classList.add('live');

        video.classList.toggle(
            'rear',
            (
                stream.getVideoTracks()[0]
                    .getSettings().facingMode || facing
            ) === 'environment'
        );

        $('placeholder').hidden = true;

        video.style.filter = filters[filter];

        status.textContent =
            'Ready! Get everyone in the frame.';

        stream.getVideoTracks()[0]
            .addEventListener('ended', stopCamera);

    } catch (e) {

        release();

        status.textContent =
            'Camera unavailable. Allow camera access and try again. '
            + e.message;

    } finally {

        opening = false;

        buttons();

    }

}


function stopCamera() {

    session++;

    busy = false;

    release();

    $('count').textContent = '';

    status.textContent =
        'Camera off. Captured photos remain on this page.';

    buttons();

}


$('enable').onclick = openCamera;

$('switch').onclick = () => {

    facing = facing === 'user'
        ? 'environment'
        : 'user';

    openCamera();

};

$('stop').onclick = stopCamera;


// LIVE PHOTO STRIP PREVIEW

function render() {

    slots.replaceChildren();

    for (let i = 0; i < 3; i++) {

        if (photos[i]) {

            const im = new Image();

            im.src = photos[i];

            im.alt = `Christmas photo ${i + 1}`;

            // Filters now appear in the preview.

            im.style.filter = filters[filter];

            slots.append(im);

        } else {

            const d = document.createElement('div');

            d.textContent = `0${i + 1} · ✧`;

            slots.append(d);

        }

    }

    buttons();

}


const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));


// CAPTURE ORIGINAL PHOTOS

function capture() {

    if (!video.videoWidth) {

        throw Error('Camera is not ready');

    }

    const c = document.createElement('canvas');

    c.width = 960;
    c.height = 720;

    const x = c.getContext('2d');

    const w = video.videoWidth;
    const h = video.videoHeight;

    const r = Math.min(w / 4, h / 3);

    const sw = r * 4;
    const sh = r * 3;

    if (!video.classList.contains('rear')) {

        x.translate(c.width, 0);

        x.scale(-1, 1);

    }

    // Store the original photo so filters can be
    // changed even after the photo has been captured.

    x.drawImage(
        video,
        (w - sw) / 2,
        (h - sh) / 2,
        sw,
        sh,
        0,
        0,
        c.width,
        c.height
    );

    return c.toDataURL('image/jpeg', .94);

}


// THREE-PHOTO COUNTDOWN

$('start').onclick = async () => {

    if (busy || !stream) return;

    busy = true;

    const token = ++session;

    activeId = null;

    photos = [];

    render();

    try {

        for (let i = 0; i < 3; i++) {

            status.textContent =
                `Photo ${i + 1} of 3 — strike a pose!`;

            for (let n = 3; n > 0; n--) {

                if (token !== session) return;

                $('count').textContent = n;

                await sleep(1000);

            }

            if (token !== session) return;

            $('count').textContent = '';

            photos.push(capture());

            $('flash').classList.remove('on');

            void $('flash').offsetWidth;

            $('flash').classList.add('on');

            render();

            await sleep(650);

        }

        if (token !== session) return;

        activeId = crypto.randomUUID
            ? crypto.randomUUID()
            : String(Date.now()) + '-' + Math.random();

        // Automatically save the completed strip.

        updateMemory();

        status.textContent =
            'Beautiful! Choose a frame and download your keepsake.';

    } catch (e) {

        status.textContent = e.message;

    } finally {

        if (token === session) {

            busy = false;

            $('count').textContent = '';

            buttons();

        }

    }

};


$('reset').onclick = () => {

    activeId = null;

    photos = [];

    render();

    status.textContent = 'Ready for another round!';

};


// FIXED FILTER PROCESSING

function applyPixels(ctx, w, h, mode) {

    if (mode === 'none') return;

    const im = ctx.getImageData(0, 0, w, h);

    const d = im.data;

    for (let i = 0; i < d.length; i += 4) {

        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];

        if (mode === 'mono') {

            // Vintage black and white with contrast.

            const y = (
                .2126 * r +
                .7152 * g +
                .0722 * b -
                127.5
            ) * 1.12 + 127.5;

            d[i] = y;
            d[i + 1] = y;
            d[i + 2] = y;

        } else if (mode === 'warm') {

            // Cozy warm sepia tones.

            const R = .72 * r + .28 * (
                .393 * r + .769 * g + .189 * b
            );

            const G = .72 * g + .28 * (
                .349 * r + .686 * g + .168 * b
            );

            const B = .72 * b + .28 * (
                .272 * r + .534 * g + .131 * b
            );

            const y =
                .213 * R +
                .715 * G +
                .072 * B;

            d[i] =
                (y + 1.25 * (R - y)) * 1.08;

            d[i + 1] =
                (y + 1.25 * (G - y)) * 1.08;

            d[i + 2] =
                (y + 1.25 * (B - y)) * 1.08;

        }

    }

    ctx.putImageData(im, 0, 0);

}


// IMAGE EXPORT HELPERS

function blobOf(c, type = 'image/png') {

    return new Promise((resolve, reject) => {

        c.toBlob(
            b => b
                ? resolve(b)
                : reject(Error('Image export failed')),
            type,
            .94
        );

    });

}


async function photoCanvas(src, mode) {

    const im = new Image();

    im.src = src;

    await im.decode();

    const c = document.createElement('canvas');

    c.width = 960;
    c.height = 720;

    const x = c.getContext('2d');

    x.drawImage(im, 0, 0, 960, 720);

    // Apply filters directly to the exported pixels.

    applyPixels(x, 960, 720, mode);

    return c;

}


// GENERATE PERSONALISED PHOTO STRIP

async function stripBlob(item) {

    const c = document.createElement('canvas');

    c.width = 1080;
    c.height = 2820;

    const x = c.getContext('2d');

    const [bg, fg] = palettes[item.frame];

    // Background

    x.fillStyle = bg;

    x.fillRect(0, 0, 1080, 2820);

    // Decorative gold border

    x.strokeStyle = fg;

    x.lineWidth = 4;

    x.strokeRect(22, 22, 1036, 2776);

    // Header

    x.fillStyle = fg;

    x.textAlign = 'center';

    x.font = 'bold 32px Georgia';

    x.fillText(
        '✦ UNDER THE MISTLETOE ✦',
        540,
        84
    );

    // Three filtered photographs

    for (let i = 0; i < 3; i++) {

        const image = await photoCanvas(
            item.photos[i],
            item.filter
        );

        x.drawImage(
            image,
            60,
            120 + i * 750
        );

    }

    // Personalised footer

    x.font = 'italic 70px Georgia';

    x.fillText('Fariha’s Fabulous', 540, 2445);

    x.fillText('Christmas Bash', 540, 2530);

    x.font = '29px Arial';

    x.fillText('25 DECEMBER 2026', 540, 2620);

    x.font = '44px Georgia';

    x.fillText('✧  ✦  ✧', 540, 2720);

    return blobOf(c);

}


// DOWNLOAD FILE

function saveFile(blob, name) {

    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');

    a.href = url;

    a.download = name;

    document.body.append(a);

    a.click();

    a.remove();

    setTimeout(
        () => URL.revokeObjectURL(url),
        30000
    );

}


function snapshot() {

    return {
        id: activeId,
        photos: [...photos],
        frame,
        filter
    };

}


$('download').onclick = async () => {

    if (photos.length !== 3) return;

    try {

        const blob = await stripBlob(snapshot());

        saveFile(
            blob,
            'farihas-christmas-bash-' +
            Date.now() +
            '.png'
        );

    } catch (e) {

        status.textContent = e.message;

    }

};


// LOCAL DATABASE

function storeAction(mode, fn) {

    return new Promise((resolve, reject) => {

        const tx = db.transaction('strips', mode);

        const req = fn(tx.objectStore('strips'));

        tx.oncomplete = () => resolve(req.result);

        tx.onerror = tx.onabort = () => reject(
            tx.error || Error('Storage failed')
        );

    });

}


// AUTOMATICALLY SAVE MEMORIES

function updateMemory() {

    if (!activeId || photos.length !== 3) return;

    const item = snapshot();

    const i = album.findIndex(
        a => a.id === item.id
    );

    if (i < 0) {

        album.push(item);

    } else {

        album[i] = item;

    }

    renderGallery();

    saving = saving.then(async () => {

        if (db) {

            await storeAction(
                'readwrite',
                s => s.put(item)
            );

        }

    }).catch(() => {

        $('albumStatus').textContent =
            'Storage failed. Download your album before closing.';

    });

}


// PARTY MEMORIES GALLERY

function renderGallery() {

    const g = $('gallery');

    g.replaceChildren();

    $('downloadAll').disabled =
        !albumReady || exporting || !album.length;

    $('clearAll').disabled =
        !albumReady || exporting || !album.length;

    $('albumStatus').textContent = album.length

        ? `${album.length} saved ${
            album.length === 1 ? 'strip' : 'strips'
        } · ${album.length * 3} photos${
            db ? '' : ' · temporary session only'
        }`

        : 'No memories yet. Take three photos to start your album.';


    album.forEach((item, i) => {

        const card = document.createElement('article');

        card.className = 'memory-card';

        const mini = document.createElement('div');

        mini.className = 'memory-mini';

        const [bg, fg] = palettes[item.frame];

        mini.style.background = bg;

        mini.style.color = fg;


        // Strip header

        const top = document.createElement('small');

        top.textContent =
            '✦ UNDER THE MISTLETOE ✦';

        mini.append(top);


        // Three photographs

        item.photos.forEach((src, j) => {

            const im = new Image();

            im.src = src;

            im.alt =
                `Memory ${i + 1}, photo ${j + 1}`;

            im.loading = 'lazy';

            im.style.filter = filters[item.filter];

            mini.append(im);

        });


        // Personalised name and date

        const foot = document.createElement('div');

        foot.textContent =
            'Fariha’s Fabulous Christmas Bash';

        mini.append(foot);

        const date = document.createElement('small');

        date.textContent = '25 DECEMBER 2026';

        mini.append(date);

        card.append(mini);


        // Individual download button

        const b = document.createElement('button');

        b.className = 'outline';

        b.textContent = `Download strip ${i + 1}`;

        b.onclick = async () => {

            try {

                saveFile(
                    await stripBlob(item),
                    `fariha-strip-${i + 1}.png`
                );

            } catch (e) {

                $('albumStatus').textContent =
                    e.message;

            }

        };

        card.append(b);

        g.append(card);

    });

}


// LOAD SAVED MEMORIES ON PAGE REFRESH

async function initAlbum() {

    try {

        db = await new Promise((resolve, reject) => {

            const req = indexedDB.open(
                'fariha-christmas-2026',
                1
            );

            req.onupgradeneeded = () => {

                req.result.createObjectStore(
                    'strips',
                    { keyPath: 'id' }
                );

            };

            req.onsuccess = () => resolve(req.result);

            req.onerror = () => reject(req.error);

        });

        const old = await storeAction(
            'readonly',
            s => s.getAll()
        );

        const current = new Map(
            album.map(a => [a.id, a])
        );

        album = [
            ...old.filter(a => !current.has(a.id)),
            ...album
        ];

        for (const item of current.values()) {

            await storeAction(
                'readwrite',
                s => s.put(item)
            );

        }

    } catch (e) {

        db = null;

    } finally {

        albumReady = true;

        renderGallery();

    }

}


// CLEAR GALLERY

$('clearAll').onclick = async () => {

    const confirmed = confirm(
        'Delete all saved party memories from this browser? ' +
        'Download them first if you want to keep them.'
    );

    if (!confirmed) return;

    try {

        await saving;

        if (db) {

            await storeAction(
                'readwrite',
                s => s.clear()
            );

        }

        album = [];

        activeId = null;

        renderGallery();

    } catch (e) {

        $('albumStatus').textContent =
            'Could not clear saved memories.';

    }

};


// ZIP FILE GENERATION
// No external library required.

const crcTable = Uint32Array.from(

    { length: 256 },

    (_, n) => {

        for (let i = 0; i < 8; i++) {

            n = n & 1
                ? 0xedb88320 ^ (n >>> 1)
                : n >>> 1;

        }

        return n >>> 0;

    }

);


function crc32(bytes) {

    let c = 0xffffffff;

    for (const b of bytes) {

        c = crcTable[(c ^ b) & 255] ^ (c >>> 8);

    }

    return (c ^ 0xffffffff) >>> 0;

}


async function zipFiles(entries) {

    const parts = [];

    const central = [];

    let offset = 0;

    let size = 0;

    for (const [name, blob] of entries) {

        const n = new TextEncoder().encode(name);

        const data = new Uint8Array(
            await blob.arrayBuffer()
        );

        const crc = crc32(data);


        // Local file header

        const l = new Uint8Array(30 + n.length);

        const v = new DataView(l.buffer);

        v.setUint32(0, 0x04034b50, true);
        v.setUint16(4, 20, true);
        v.setUint32(14, crc, true);
        v.setUint32(18, data.length, true);
        v.setUint32(22, data.length, true);
        v.setUint16(26, n.length, true);

        l.set(n, 30);


        // Central directory header

        const c = new Uint8Array(46 + n.length);

        const w = new DataView(c.buffer);

        w.setUint32(0, 0x02014b50, true);
        w.setUint16(4, 20, true);
        w.setUint16(6, 20, true);
        w.setUint32(16, crc, true);
        w.setUint32(20, data.length, true);
        w.setUint32(24, data.length, true);
        w.setUint16(28, n.length, true);
        w.setUint32(42, offset, true);

        c.set(n, 46);

        parts.push(l, data);

        central.push(c);

        offset += l.length + data.length;

        size += c.length;

    }


    // End of central directory

    const e = new Uint8Array(22);

    const v = new DataView(e.buffer);

    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, entries.length, true);
    v.setUint16(10, entries.length, true);
    v.setUint32(12, size, true);
    v.setUint32(16, offset, true);

    return new Blob(
        [...parts, ...central, e],
        { type: 'application/zip' }
    );

}


// DOWNLOAD ALL PHOTOGRAPHS AND STRIPS

$('downloadAll').onclick = async () => {

    if (exporting || !album.length) return;

    exporting = true;

    renderGallery();

    try {

        const items = [...album];

        const entries = [];

        for (let i = 0; i < items.length; i++) {

            const item = items[i];

            const folder =
                `memory-${String(i + 1).padStart(3, '0')}`;

            $('albumStatus').textContent =
                `Preparing memory ${i + 1} of ${items.length}…`;


            // Save the full photo strip.

            entries.push([

                `${folder}/strip.png`,

                await stripBlob(item)

            ]);


            // Save all three individual photos.

            for (let j = 0; j < 3; j++) {

                const image = await photoCanvas(
                    item.photos[j],
                    item.filter
                );

                const blob = await blobOf(
                    image,
                    'image/jpeg'
                );

                entries.push([

                    `${folder}/photo-${j + 1}.jpg`,

                    blob

                ]);

            }

        }

        const zip = await zipFiles(entries);

        saveFile(
            zip,
            'farihas-party-memories.zip'
        );

        $('albumStatus').textContent =
            'Your Christmas album is ready!';

    } catch (e) {

        $('albumStatus').textContent =
            'Album download failed: ' + e.message;

    } finally {

        exporting = false;

        $('downloadAll').disabled = !album.length;

        $('clearAll').disabled = !album.length;

    }

};


// CAMERA CLEANUP

window.addEventListener('pagehide', () => {

    session++;

    release();

});


// ANIMATED CHRISTMAS SNOWFALL

for (let i = 0; i < 30; i++) {

    const el = document.createElement('i');

    el.textContent = i % 3 === 0 ? '✧' : '·';

    el.style.cssText = `
        left: ${Math.random() * 100}%;
        font-size: ${8 + Math.random() * 15}px;
        animation-duration: ${9 + Math.random() * 15}s;
        animation-delay: -${Math.random() * 20}s;
    `;

    document.querySelector('.snow').append(el);

}


// INITIALISE WEBSITE

buttons();

initAlbum();
