/* maumdaero 한국여행 - 1단계 앱 로직 (필터, 지도, 티맵 복사·연결, 예약·홍보관, 댓글) */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { SEASONS, TARGETS, SPOTS, DAY_TOURS, MUNICIPAL_PORTALS } = window.TRAVEL_DATA;

  const COMMENT_KEY = 'maumdaero.travel.comments.v1';
  const FONT_KEY = 'maumdaero.travel.largefont.v1';

  const state = {
    region: 'all',
    season: 'all',
    target: 'all',
    query: '',
  };

  /* -------------------- 토스트 & 복사 -------------------- */
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (__) {}
      ta.remove();
    }
    toast(`📋 ${label || '복사 완료'}: ${text}`);
  }

  function openTmap(query) {
    copyText(query, '티맵 검색어 복사됨');
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = `tmap://search?name=${encodeURIComponent(query)}`;
    } else {
      toast(`📋 "${query}" 복사됨! 모바일에서는 티맵 앱이 바로 열립니다.`);
    }
  }

  function naverMapUrl(q) {
    return `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
  }

  function kakaoMapUrl(spot) {
    return `https://map.kakao.com/link/to/${encodeURIComponent(spot.name)},${spot.lat},${spot.lng}`;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[m]));
  }

  /* -------------------- 큰 글씨 모드 -------------------- */
  const fontBtn = $('#fontSizeBtn');
  function applyFont(on) {
    document.body.classList.toggle('large-font', on);
    fontBtn.setAttribute('aria-pressed', String(on));
    fontBtn.textContent = on ? '🔍 기본 글씨' : '🔍 큰 글씨';
    try { localStorage.setItem(FONT_KEY, on ? '1' : '0'); } catch (_) {}
  }
  fontBtn.addEventListener('click', () => applyFont(!document.body.classList.contains('large-font')));
  try { if (localStorage.getItem(FONT_KEY) === '1') applyFont(true); } catch (_) {}

  /* -------------------- 필터링 -------------------- */
  function filteredSpots() {
    const q = state.query.trim().toLowerCase();
    return SPOTS.filter((s) => {
      if (state.region !== 'all' && s.region !== state.region) return false;
      if (state.season !== 'all' && !s.seasons.includes(state.season)) return false;
      if (state.target === 'train' && !s.train) return false;
      if (state.target === 'bookable' && !s.bookingUrl) return false;
      if (['senior', 'kids', 'family'].includes(state.target) && !s.targets.includes(state.target)) return false;
      if (q) {
        const hay = `${s.name} ${s.area} ${s.oneLine} ${s.tmapQuery} ${s.address} ${s.transit} ${s.trainStation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  /* -------------------- 관광지 카드 렌더링 -------------------- */
  function renderSpots() {
    const list = filteredSpots();
    const grid = $('#spotGrid');
    $('#resultCount').textContent = `${list.length}곳`;
    $('#emptyMsg').hidden = list.length > 0;
    grid.innerHTML = '';

    list.forEach((s) => {
      const mainSeason = s.seasons[0];
      const card = document.createElement('article');
      card.className = 'card spot-card';
      card.innerHTML = `
        <div class="spot-banner ${mainSeason}">
          <div class="spot-title-wrap">
            <div class="spot-area">${escapeHtml(s.area)} · ${s.seasons.map((k) => SEASONS[k].label).join(' ')}</div>
            <h3 class="spot-title">${escapeHtml(s.name)}</h3>
            <p class="spot-one">${escapeHtml(s.oneLine)}</p>
          </div>
          <div class="spot-ico" aria-hidden="true">${s.emoji}</div>
        </div>
        <div class="spot-body">
          <div class="tag-row">
            ${s.targets.map((t) => `<span class="tag">${TARGETS[t]}</span>`).join('')}
            ${s.train ? '<span class="tag train">🚆 기차여행</span>' : ''}
            ${s.bookingUrl ? '<span class="tag book">🎟️ 웹 예약</span>' : ''}
          </div>
          <div class="info-mini">
            <div><b>티맵:</b> ${escapeHtml(s.tmapQuery)}</div>
            <div><b>교통:</b> ${escapeHtml(s.trainStation || s.transit)}</div>
          </div>
          <div class="quick-actions">
            <button type="button" class="btn tmap" data-act="tmap">📋 티맵 복사</button>
            <a class="btn ghost-solid" href="${escapeHtml(s.portalUrl)}" target="_blank" rel="noopener noreferrer">🏛️ 지자체 안내 ↗</a>
            ${s.bookingUrl
              ? `<a class="btn accent" href="${escapeHtml(s.bookingUrl)}" target="_blank" rel="noopener noreferrer">🎟️ 웹 예약 ↗</a>`
              : `<button type="button" class="btn" data-act="portalCopy">🔗 홍보관 복사</button>`}
            <button type="button" class="btn primary" data-act="detail">상세 · 지도 · 댓글</button>
          </div>
        </div>
      `;

      card.querySelector('[data-act="tmap"]').addEventListener('click', () => copyText(s.tmapQuery, '티맵 검색어 복사됨'));
      const pc = card.querySelector('[data-act="portalCopy"]');
      if (pc) pc.addEventListener('click', () => copyText(s.portalUrl, `${s.portalName} 주소 복사됨`));
      card.querySelector('[data-act="detail"]').addEventListener('click', () => openDetail(s.id));
      grid.appendChild(card);
    });

    updateMapMarkers(list);
  }

  /* -------------------- 인터랙티브 지도 (Leaflet) -------------------- */
  let map = null;
  let markerLayer = null;
  function initMap() {
    if (!window.L) return;
    map = L.map('travelMap', { scrollWheelZoom: false }).setView([37.56, 127.05], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    markerLayer = L.layerGroup().addTo(map);
  }

  function updateMapMarkers(list) {
    if (!map || !markerLayer) return;
    markerLayer.clearLayers();
    const bounds = [];
    list.forEach((s) => {
      const m = L.marker([s.lat, s.lng]).addTo(markerLayer);
      bounds.push([s.lat, s.lng]);
      const popup = document.createElement('div');
      popup.style.minWidth = '180px';
      popup.innerHTML = `
        <b>${s.emoji} ${escapeHtml(s.name)}</b><br/>
        <small style="color:#5c6b77">${escapeHtml(s.area)}</small><br/>
        <div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap">
          <button type="button" data-pop="detail" style="padding:4px 8px;border-radius:8px;border:none;background:#1f7a63;color:#fff;cursor:pointer">상세·예약</button>
          <button type="button" data-pop="copy" style="padding:4px 8px;border-radius:8px;border:none;background:#1a6dff;color:#fff;cursor:pointer">티맵 복사</button>
        </div>
      `;
      popup.querySelector('[data-pop="detail"]').addEventListener('click', () => openDetail(s.id));
      popup.querySelector('[data-pop="copy"]').addEventListener('click', () => copyText(s.tmapQuery, '티맵 검색어 복사됨'));
      m.bindPopup(popup);
    });
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [26, 26], maxZoom: 11 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 12);
    }
  }

  /* -------------------- 여행사 하루여행 & 지자체 홍보관 -------------------- */
  function renderDayTours() {
    const grid = $('#daytourGrid');
    grid.innerHTML = '';
    DAY_TOURS.forEach((d) => {
      const el = document.createElement('article');
      el.className = 'card link-card';
      el.innerHTML = `
        <div class="link-card-top">
          <div class="link-ico" aria-hidden="true">${d.ico}</div>
          <div>
            <span class="tag">${escapeHtml(d.tag)}</span>
            <h3>${escapeHtml(d.name)}</h3>
          </div>
        </div>
        <p>${escapeHtml(d.desc)}</p>
        <div class="link-actions">
          <a class="btn primary small" href="${escapeHtml(d.url)}" target="_blank" rel="noopener noreferrer">바로가기 ↗</a>
          <button type="button" class="btn small" data-copy>🔗 링크 복사</button>
        </div>
      `;
      el.querySelector('[data-copy]').addEventListener('click', () => copyText(d.url, `${d.name} 주소 복사됨`));
      grid.appendChild(el);
    });
  }

  function renderPortals() {
    const grid = $('#portalGrid');
    grid.innerHTML = '';
    MUNICIPAL_PORTALS.forEach((p) => {
      const el = document.createElement('article');
      el.className = 'card portal-card';
      el.innerHTML = `
        <div>
          <span class="tag">${escapeHtml(p.area)}</span>
          <h3>🏛️ ${escapeHtml(p.name)}</h3>
        </div>
        <small>${escapeHtml(p.url)}</small>
        <div class="link-actions">
          <a class="btn ghost-solid small" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">홍보관 열기 ↗</a>
          <button type="button" class="btn small" data-copy>📋 주소 복사</button>
        </div>
      `;
      el.querySelector('[data-copy]').addEventListener('click', () => copyText(p.url, `${p.name} 주소 복사됨`));
      grid.appendChild(el);
    });
  }

  /* -------------------- 댓글 저장 (1단계: localStorage) -------------------- */
  function loadComments() {
    try { return JSON.parse(localStorage.getItem(COMMENT_KEY)) || {}; }
    catch (_) { return {}; }
  }
  function saveComments(all) {
    try { localStorage.setItem(COMMENT_KEY, JSON.stringify(all)); } catch (_) {}
  }

  /* -------------------- 상세 모달 -------------------- */
  let currentSpotId = null;
  function openDetail(id) {
    const s = SPOTS.find((x) => x.id === id);
    if (!s) return;
    currentSpotId = id;

    $('#modalBadges').innerHTML = `
      <span class="tag">${escapeHtml(s.area)}</span>
      ${s.seasons.map((k) => `<span class="tag">${SEASONS[k].label}</span>`).join('')}
      ${s.targets.map((t) => `<span class="tag">${TARGETS[t]}</span>`).join('')}
      ${s.train ? '<span class="tag train">🚆 기차여행</span>' : ''}
    `;
    $('#modalTitle').textContent = `${s.emoji} ${s.name}`;

    const body = $('#modalBody');
    body.innerHTML = `
      <p style="margin:0;font-size:1.02em">${escapeHtml(s.oneLine)}</p>

      <div class="box">
        <h4>🚗 티맵 검색 · 길찾기 · 위치 복사</h4>
        <div class="copy-line">
          <span>티맵 검색어: ${escapeHtml(s.tmapQuery)}</span>
          <button type="button" class="btn tmap small" id="mCopyTmap">📋 복사</button>
        </div>
        <div class="copy-line">
          <span>${escapeHtml(s.address)}</span>
          <button type="button" class="btn small" id="mCopyAddr">📋 주소 복사</button>
        </div>
        <div class="btn-row">
          <button type="button" class="btn tmap" id="mOpenTmap">🚗 티맵 실행</button>
          <a class="btn naver" href="${naverMapUrl(s.tmapQuery)}" target="_blank" rel="noopener noreferrer">네이버 지도 ↗</a>
          <a class="btn kakao" href="${kakaoMapUrl(s)}" target="_blank" rel="noopener noreferrer">카카오맵 ↗</a>
        </div>
      </div>

      <div class="box">
        <h4>🏛️ 지자체 공식 상세안내 & 웹 예약</h4>
        <p>입장료·운영시간·행사·사진·상세 코스는 지자체 공식 홍보관에서 가장 정확하게 확인할 수 있습니다.</p>
        <div class="copy-line">
          <span>${escapeHtml(s.portalName)}</span>
          <button type="button" class="btn small" id="mCopyPortal">🔗 주소 복사</button>
        </div>
        <div class="btn-row">
          <a class="btn ghost-solid" href="${escapeHtml(s.portalUrl)}" target="_blank" rel="noopener noreferrer">🏛️ 공식 홍보관 열기 ↗</a>
          ${s.bookingUrl
            ? `<a class="btn accent" href="${escapeHtml(s.bookingUrl)}" target="_blank" rel="noopener noreferrer">🎟️ ${escapeHtml(s.bookingName)} ↗</a>`
            : ''}
        </div>
      </div>

      <div class="box">
        <h4>🚆 교통편 · 어르신/가족 이동 편의</h4>
        ${s.trainStation ? `<p><b>기차역 연계:</b> ${escapeHtml(s.trainStation)}</p>` : ''}
        <p><b>대중교통:</b> ${escapeHtml(s.transit)}</p>
        <p><b>편의·주차:</b> ${escapeHtml(s.accessibility)}</p>
        ${s.train ? `
          <div class="btn-row">
            <a class="btn train" href="https://www.letskorail.com" target="_blank" rel="noopener noreferrer">🚆 코레일 기차표 예매 ↗</a>
            <a class="btn small" href="https://www.korailtravel.com" target="_blank" rel="noopener noreferrer">코레일 하루여행 ↗</a>
          </div>
        ` : ''}
      </div>

      <div class="box">
        <h4>💬 방문 후기 댓글 <small style="color:var(--muted);font-family:var(--body)">(현재 내 기기에 저장 · 추후 공유 댓글 연동 예정)</small></h4>
        <form id="commentForm" class="comment-form">
          <div class="comment-form-top">
            <input id="cAuthor" type="text" placeholder="닉네임 (예: 서울가족)" maxlength="20" required />
            <select id="cRating" aria-label="별점">
              <option value="5">⭐⭐⭐⭐⭐ 최고예요</option>
              <option value="4">⭐⭐⭐⭐ 좋아요</option>
              <option value="3">⭐⭐⭐ 보통이에요</option>
              <option value="2">⭐⭐ 아쉬워요</option>
              <option value="1">⭐ 별로예요</option>
            </select>
          </div>
          <textarea id="cText" rows="2" placeholder="주차, 어르신 걷기 편한지, 아이 반응 등 한줄 팁을 남겨주세요." maxlength="300" required></textarea>
          <button type="submit" class="btn primary small">댓글 남기기</button>
        </form>
        <ul id="commentList" class="comment-list"></ul>
      </div>
    `;

    $('#mCopyTmap').addEventListener('click', () => copyText(s.tmapQuery, '티맵 검색어 복사됨'));
    $('#mCopyAddr').addEventListener('click', () => copyText(s.address, '주소 복사됨'));
    $('#mOpenTmap').addEventListener('click', () => openTmap(s.tmapQuery));
    $('#mCopyPortal').addEventListener('click', () => copyText(s.portalUrl, `${s.portalName} 주소 복사됨`));

    $('#commentForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const author = $('#cAuthor').value.trim();
      const rating = Number($('#cRating').value) || 5;
      const text = $('#cText').value.trim();
      if (!author || !text) return;
      const all = loadComments();
      all[id] = all[id] || [];
      all[id].unshift({
        cid: Date.now(),
        author,
        rating,
        text,
        date: new Date().toLocaleDateString('ko-KR'),
      });
      saveComments(all);
      $('#cText').value = '';
      renderComments(id);
      toast('💬 댓글이 등록되었습니다.');
    });

    renderComments(id);
    $('#detailModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function renderComments(id) {
    const list = loadComments()[id] || [];
    const ul = $('#commentList');
    if (!ul) return;
    if (!list.length) {
      ul.innerHTML = '<li class="comment-item" style="color:var(--muted);text-align:center">아직 등록된 후기가 없어요. 첫 후기를 남겨보세요!</li>';
      return;
    }
    ul.innerHTML = '';
    list.forEach((c) => {
      const li = document.createElement('li');
      li.className = 'comment-item';
      li.innerHTML = `
        <div class="comment-meta">
          <span><b>${escapeHtml(c.author)}</b> · ${'⭐'.repeat(c.rating)}</span>
          <span>${escapeHtml(c.date)} <button type="button" data-del style="border:none;background:none;color:#d64545;margin-left:6px">삭제</button></span>
        </div>
        <p class="comment-text">${escapeHtml(c.text)}</p>
      `;
      li.querySelector('[data-del]').addEventListener('click', () => {
        const all = loadComments();
        all[id] = (all[id] || []).filter((x) => x.cid !== c.cid);
        saveComments(all);
        renderComments(id);
      });
      ul.appendChild(li);
    });
  }

  function closeDetail() {
    $('#detailModal').hidden = true;
    document.body.style.overflow = '';
    currentSpotId = null;
  }
  $('#modalCloseBtn').addEventListener('click', closeDetail);
  $('#detailModal').addEventListener('click', (e) => {
    if (e.target.dataset.close === 'true') closeDetail();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentSpotId) closeDetail();
  });

  /* -------------------- 이벤트 바인딩 -------------------- */
  function bindChipGroup(selector, key) {
    $$(selector + ' .chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$(selector + ' .chip').forEach((b) => b.classList.toggle('active', b === btn));
        state[key] = btn.dataset[key];
        renderSpots();
      });
    });
  }
  bindChipGroup('#regionChips', 'region');
  bindChipGroup('#seasonChips', 'season');
  bindChipGroup('#targetChips', 'target');

  $('#searchInput').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderSpots();
  });

  $('#resetFilterBtn').addEventListener('click', () => {
    state.region = 'all';
    state.season = 'all';
    state.target = 'all';
    state.query = '';
    $('#searchInput').value = '';
    $$('.chips').forEach((group) => {
      $$('.chip', group).forEach((b, i) => b.classList.toggle('active', i === 0));
    });
    renderSpots();
  });

  $('#quickChungcheongBtn').addEventListener('click', () => {
    state.region = 'chungcheong';
    state.target = 'all';
    $$('#regionChips .chip').forEach((b) => b.classList.toggle('active', b.dataset.region === 'chungcheong'));
    $$('#targetChips .chip').forEach((b, i) => b.classList.toggle('active', i === 0));
    renderSpots();
    $('#spotsSection').scrollIntoView({ behavior: 'smooth' });
  });

  $('#quickJejuBtn').addEventListener('click', () => {
    state.region = 'jeju';
    state.target = 'all';
    $$('#regionChips .chip').forEach((b) => b.classList.toggle('active', b.dataset.region === 'jeju'));
    $$('#targetChips .chip').forEach((b, i) => b.classList.toggle('active', i === 0));
    renderSpots();
    $('#spotsSection').scrollIntoView({ behavior: 'smooth' });
  });

  $('#quickTrainBtn').addEventListener('click', () => {
    state.region = 'all';
    state.target = 'train';
    $$('#regionChips .chip').forEach((b, i) => b.classList.toggle('active', i === 0));
    $$('#targetChips .chip').forEach((b) => b.classList.toggle('active', b.dataset.target === 'train'));
    renderSpots();
    $('#spotsSection').scrollIntoView({ behavior: 'smooth' });
  });

  /* -------------------- 초기화 -------------------- */
  initMap();
  renderSpots();
  renderDayTours();
  renderPortals();
})();
