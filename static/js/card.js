const MIN_FONT_SIZE = 2.5;
const START_FONT_SIZE = 11;
const MIN_GAP = 0.5;
const START_GAP = 2;
const OVERFLOW_SPLIT_THRESHOLD = 120;

const DENSITY_PRESETS = {
    more: {
        startFontSize: 11,
        minFontSize: 2.5,
        keepRatio: 0.85,
        page2StartScale: 0.75,
    },
    balanced: {
        startFontSize: 12.5,
        minFontSize: 4,
        keepRatio: 0.7,
        page2StartScale: 0.78,
    },
    larger: {
        startFontSize: 15.5,
        minFontSize: 6,
        keepRatio: 0.5,
        page2StartScale: 0.82,
    },
};

let activeCardData = null;
let renderGeneration = 0;

// Shared with presenter.js so it can tell whether a render already finished
// before the CardViewer was constructed (avoids hiding the loader mid-render).
window.cardRenderState = { done: false, showPage2: false };

/** Wait for the browser to actually paint before continuing the render. */
function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

/** Update the loading overlay's progress bar + status message. */
function setLoadProgress(pct, text) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const fill = document.getElementById('card-loading-bar-fill');
    const bar = document.getElementById('card-loading-bar');
    const status = document.getElementById('card-loading-status');
    if (fill) fill.style.width = `${clamped}%`;
    if (bar) bar.setAttribute('aria-valuenow', String(clamped));
    if (status && typeof text === 'string') status.textContent = text;
}

document.addEventListener('DOMContentLoaded', () => {
    const dataEl = document.getElementById('card-data');
    if (!dataEl) return;

    try {
        activeCardData = JSON.parse(dataEl.textContent);
    } catch (err) {
        console.error('Card data parse failed', err);
        setLoadProgress(100, 'Something went wrong loading your card.');
        window.dispatchEvent(new CustomEvent('card-render-complete', {
            detail: { showPage2: false, error: true },
        }));
        return;
    }

    setLoadProgress(6, 'Reading your messages…');
    renderCard(activeCardData).catch((err) => {
        console.error('Card render failed', err);
        setLoadProgress(100, 'Something went wrong building your card.');
        window.dispatchEvent(new CustomEvent('card-render-complete', {
            detail: { showPage2: false, error: true },
        }));
    });
});

function getDensityPreset(cardData) {
    const id = cardData?.bubble_density || 'balanced';
    return DENSITY_PRESETS[id] || DENSITY_PRESETS.balanced;
}

const LOVE_YOU_PLACEMENTS = ['second_page', 'mixed', 'hidden'];

function getLoveYouPlacement(cardData) {
    const p = cardData?.love_you_placement;
    return LOVE_YOU_PLACEMENTS.includes(p) ? p : 'second_page';
}

function balancePageSplit(page1Messages, page2Messages) {
    if (page2Messages.length <= page1Messages.length + 10) return page2Messages;
    const target = Math.max(page1Messages.length, Math.ceil(page2Messages.length * 0.85));
    return page2Messages.slice(0, target);
}

/** Keep the highest-scoring messages, preserving chronological order. */
function keepTopByScore(messages, count) {
    if (count >= messages.length) return messages.slice();
    if (count <= 0) return [];
    const ranked = messages
        .map((msg, index) => ({
            index,
            score: typeof msg.score === 'number' ? msg.score : 0,
        }))
        .sort((a, b) => (b.score - a.score) || (a.index - b.index));
    const keep = new Set(ranked.slice(0, count).map((r) => r.index));
    return messages.filter((_, i) => keep.has(i));
}

/**
 * Fit messages into a collage page. Uses binary search on message count
 * (instead of dropping one-by-one) so large chats don't freeze the UI.
 */
function fitMessagesToPage(containerId, messages, receiverName, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return { messages: [], overflow: false };

    const density = options.density || DENSITY_PRESETS.balanced;
    const fitOpts = {
        startFontSize: options.startFontSize ?? density.startFontSize,
        minFontSize: options.minFontSize ?? density.minFontSize,
        isPage2: !!options.isPage2,
    };
    const minKeep = Math.max(
        1,
        Math.floor(messages.length * (options.keepRatio ?? density.keepRatio)),
    );

    renderMessages(containerId, messages, receiverName);
    let overflow = shrinkToFit(container, fitOpts);
    if (!overflow) {
        return { messages: messages.slice(), overflow: false };
    }

    let lo = minKeep;
    let hi = messages.length;
    let best = keepTopByScore(messages, minKeep);

    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const candidate = keepTopByScore(messages, mid);
        renderMessages(containerId, candidate, receiverName);
        overflow = shrinkToFit(container, fitOpts);
        if (overflow) {
            hi = mid - 1;
        } else {
            best = candidate;
            lo = mid;
        }
    }

    renderMessages(containerId, best, receiverName);
    overflow = shrinkToFit(container, fitOpts);
    // If even minKeep overflows, keep shrinking font only (already at min in shrinkToFit).
    return { messages: best, overflow };
}

async function renderCard(cardData) {
    // Cancellation token: if a newer render starts (e.g. rapid bubble-size
    // changes), this one bails at its next yield instead of stacking work.
    const myToken = ++renderGeneration;
    activeCardData = cardData;
    window.cardRenderState = { done: false, showPage2: false };
    const receiverName = cardData.receiver_name;
    const placement = getLoveYouPlacement(cardData);
    const things = cardData.things || [];
    const eachOther = cardData.each_other || [];
    const allMessages = cardData.messages || [];
    const density = getDensityPreset(cardData);

    // "things" (I love the cinema/the moon…) carry the front page; fall back to
    // everything non-"I love you" if the extractor didn't tag categories.
    const thingsList = things.length > 0
        ? things.slice()
        : allMessages.filter((m) => m.category !== 'each_other');
    const eachOtherList = eachOther.length > 0
        ? eachOther.slice()
        : allMessages.filter((m) => m.category === 'each_other');

    // Re-show the overlay so re-renders (e.g. changing bubble density) also
    // report progress instead of freezing the finished card.
    const overlay = document.getElementById('card-loading-overlay');
    if (overlay && overlay.classList.contains('is-hidden')) {
        overlay.classList.remove('is-hidden');
        setLoadProgress(8, 'Rebuilding your card…');
    }

    let page1Messages;
    let page2Messages = [];
    let showPage2 = false;

    // Decide page composition from the creator's "I love you" placement choice.
    if (placement === 'hidden') {
        page1Messages = thingsList.length > 0 ? thingsList.slice() : allMessages.slice();
    } else if (placement === 'second_page' && thingsList.length > 0 && eachOtherList.length > 0) {
        page1Messages = thingsList.slice();
        page2Messages = eachOtherList.slice();
        showPage2 = true;
    } else {
        // "mixed", or a bucket is empty so a split makes no sense: one blended page.
        page1Messages = allMessages.slice();
    }

    try {
        setLoadProgress(20, `Sorting through ${allMessages.length} message${allMessages.length === 1 ? '' : 's'}…`);
        await nextFrame();
        if (myToken !== renderGeneration) return;

        setLoadProgress(40, showPage2 ? 'Arranging the things they love…' : 'Arranging your first page…');
        await nextFrame();
        if (myToken !== renderGeneration) return;
        let page1Result = fitMessagesToPage('chat-page-1', page1Messages, receiverName, { density });
        page1Messages = page1Result.messages;
        let page1Overflow = page1Result.overflow;

        // For "mixed", if the single page overflows, fall back to splitting the
        // "I love you" lines onto their own page. "hidden" never spawns that page.
        if (!showPage2 && placement !== 'hidden'
            && (page1Overflow || allMessages.length > OVERFLOW_SPLIT_THRESHOLD)
            && eachOtherList.length > 0 && thingsList.length > 0) {
            setLoadProgress(58, 'Lots to fit — giving “I love you” its own page…');
            await nextFrame();
            if (myToken !== renderGeneration) return;
            page1Messages = thingsList.slice();
            page2Messages = eachOtherList.slice();
            showPage2 = true;
            page1Result = fitMessagesToPage('chat-page-1', page1Messages, receiverName, { density });
            page1Messages = page1Result.messages;
        }

        if (showPage2) {
            setLoadProgress(72, 'Balancing the messages across both pages…');
            await nextFrame();
            if (myToken !== renderGeneration) return;
            page2Messages = balancePageSplit(page1Messages, page2Messages);
            if (page2Messages.length > page1Messages.length + 5) {
                page2Messages = page2Messages.slice(0, page1Messages.length + 5);
            }

            const slidePage2 = document.getElementById('carousel-slide-2');
            const page2El = document.getElementById('chat-page-2');

            if (slidePage2) {
                slidePage2.classList.add('is-visible');
            }

            if (page2El) {
                prepareHiddenLayout(page2El);
                fitMessagesToPage('chat-page-2', page2Messages, receiverName, {
                    density,
                    startFontSize: density.startFontSize * density.page2StartScale,
                    minFontSize: Math.max(density.minFontSize * 0.9, MIN_FONT_SIZE),
                    isPage2: true,
                });
                clearHiddenLayout(page2El);
            }
        } else {
            document.getElementById('carousel-slide-2')?.classList.remove('is-visible');
        }

        setLoadProgress(92, 'Adding the finishing touches…');
        await nextFrame();
    } finally {
        // Only the newest render reports completion — a superseded one stays quiet
        // so it can't hide the loader or clobber the current card state.
        if (myToken === renderGeneration) {
            setLoadProgress(100, 'Your card is ready.');
            window.cardRenderState = { done: true, showPage2 };
            window.dispatchEvent(new CustomEvent('card-render-complete', {
                detail: { showPage2 },
            }));
        }
    }
}

function prepareHiddenLayout(chatBody) {
    if (!chatBody) return;
    chatBody.style.visibility = 'hidden';
    chatBody.style.position = 'absolute';
    chatBody.style.left = '0';
    chatBody.style.right = '0';
    chatBody.style.top = '0';
    chatBody.style.height = chatBody.parentElement?.clientHeight
        ? `${chatBody.parentElement.clientHeight - 94}px`
        : '100%';
}

function clearHiddenLayout(chatBody) {
    if (!chatBody) return;
    chatBody.style.visibility = '';
    chatBody.style.position = '';
    chatBody.style.left = '';
    chatBody.style.right = '';
    chatBody.style.top = '';
    chatBody.style.height = '';
}

function renderMessages(containerId, messages, receiverName) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    messages.forEach((msg) => {
        const bubble = document.createElement('div');
        const isSent = msg.sender === receiverName;
        bubble.className = `message ${isSent ? 'sent' : 'received'}`;
        bubble.innerHTML = `
            <span class="message-text">${escapeHtml(msg.message)}</span><span class="timestamp">${escapeHtml(msg.time_display)}</span>
        `;
        container.appendChild(bubble);
    });
}

/**
 * Shrink the chat text/gap until the page stops overflowing.
 *
 * Reading scrollHeight/clientHeight forces a synchronous reflow, so instead of
 * stepping the font down pixel-by-pixel (hundreds of reflows) we estimate the
 * fitting size from a single measurement and binary-search a handful of times.
 * Returns true if it still overflows at the minimum size (caller should trim).
 */
function shrinkToFit(chatBody, options = {}) {
    if (!chatBody) return false;

    const startFontSize = options.startFontSize ?? START_FONT_SIZE;
    const minFontSize = options.minFontSize ?? MIN_FONT_SIZE;
    const startGap = options.isPage2 ? START_GAP * 0.85 : START_GAP;

    chatBody.style.padding = '4px 6px 6px 5px';

    // If layout isn't measurable yet, don't treat as overflow (avoids endless trim).
    if (chatBody.clientHeight < 8) {
        chatBody.style.fontSize = startFontSize + 'px';
        chatBody.style.gap = startGap + 'px';
        return false;
    }

    // Each call applies a config and measures once (one reflow).
    const fits = (font, gap) => {
        chatBody.style.fontSize = font + 'px';
        chatBody.style.gap = gap + 'px';
        return chatBody.scrollHeight <= chatBody.clientHeight;
    };

    if (fits(startFontSize, startGap)) return false;

    // Height is ~linear in font size, so estimate a starting guess, then refine.
    const overflowScroll = chatBody.scrollHeight;
    const target = chatBody.clientHeight;
    let guess = startFontSize * (target / Math.max(overflowScroll, 1));
    guess = Math.min(startFontSize, Math.max(minFontSize, guess));

    let lo = minFontSize; // largest font known to fit (seeded pessimistically)
    let hi = startFontSize; // smallest font known to overflow
    if (fits(guess, startGap)) {
        lo = guess;
    } else {
        hi = guess;
    }
    for (let i = 0; i < 8 && hi - lo > 0.15; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid, startGap)) {
            lo = mid;
        } else {
            hi = mid;
        }
    }

    if (fits(lo, startGap)) return false;

    // Still overflowing even at the smallest font: tighten the gap as a last resort.
    let gap = startGap;
    while (gap - 0.3 >= MIN_GAP) {
        gap -= 0.3;
        if (fits(lo, gap)) return false;
    }

    return !fits(minFontSize, MIN_GAP);
}

function fitChatPage(chatBody, options = {}) {
    const density = getDensityPreset(activeCardData);
    const isPage2 = chatBody?.closest('[data-slide-type="front2"]');
    const merged = {
        startFontSize: density.startFontSize,
        minFontSize: density.minFontSize,
        ...options,
    };
    if (isPage2 && options.startFontSize == null) {
        merged.startFontSize = density.startFontSize * density.page2StartScale;
        merged.minFontSize = Math.max(density.minFontSize * 0.9, MIN_FONT_SIZE);
        merged.isPage2 = true;
    }
    return shrinkToFit(chatBody, merged);
}

window.refitChatPage = (chatBody, options = {}) => fitChatPage(chatBody, options);

window.setBubbleDensity = (densityId) => {
    if (!activeCardData) return;
    if (!DENSITY_PRESETS[densityId]) return;
    activeCardData.bubble_density = densityId;
    const dataEl = document.getElementById('card-data');
    if (dataEl) {
        try {
            const parsed = JSON.parse(dataEl.textContent);
            parsed.bubble_density = densityId;
            dataEl.textContent = JSON.stringify(parsed);
        } catch {
            /* ignore */
        }
    }
    renderCard(activeCardData).catch((err) => {
        console.error('Card re-render failed', err);
        window.dispatchEvent(new CustomEvent('card-render-complete', {
            detail: { showPage2: !!window.cardRenderState?.showPage2, error: true },
        }));
    });
};

window.getBubbleDensity = () => activeCardData?.bubble_density || 'balanced';

window.setLoveYouPlacement = (placement) => {
    if (!activeCardData) return;
    if (!LOVE_YOU_PLACEMENTS.includes(placement)) return;
    activeCardData.love_you_placement = placement;
    const dataEl = document.getElementById('card-data');
    if (dataEl) {
        try {
            const parsed = JSON.parse(dataEl.textContent);
            parsed.love_you_placement = placement;
            dataEl.textContent = JSON.stringify(parsed);
        } catch {
            /* ignore */
        }
    }
    renderCard(activeCardData).catch((err) => {
        console.error('Card re-render failed', err);
        window.dispatchEvent(new CustomEvent('card-render-complete', {
            detail: { showPage2: !!window.cardRenderState?.showPage2, error: true },
        }));
    });
};

window.getLoveYouPlacement = () => activeCardData?.love_you_placement || 'second_page';

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
