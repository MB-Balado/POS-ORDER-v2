(function () {
  const S = window.POS_STORE;
  const POS = window.POS_UI;
  const BOSS = window.BOSS_UI;

  let currentView = 'pos';

  function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      el.textContent = S.t(key);
    });
    document.getElementById('pos-search-input').placeholder = S.t('searchPlaceholder');
    document.getElementById('order-table-input').placeholder = S.t('tablePlaceholder');
    document.getElementById('order-customer-input').placeholder = S.t('customerPlaceholder');
    document.getElementById('order-phone-input').placeholder = S.t('phonePlaceholder');
    document.getElementById('order-notes-input').placeholder = S.t('orderNotesPlaceholder');
    document.getElementById('cart-discount-reason').placeholder = S.t('discountReasonPlaceholder');
  }

  function renderHeader() {
    const state = S.store.state;
    document.getElementById('header-biz-name').textContent = state.settings.businessName || S.t('appTitle');
    document.getElementById('header-subtitle').textContent = S.t('appSubtitle');

    const storageBadge = document.getElementById('storage-badge');
    if (S.store.storageMode === 'server') {
      storageBadge.textContent = S.t('storageServer');
      storageBadge.className = 'pill pill-success';
    } else {
      storageBadge.textContent = S.t('storageLocal');
      storageBadge.className = 'pill pill-subtle';
    }

    const staffSelect = document.getElementById('active-staff-select');
    const activeStaff = S.getActiveStaff();
    const activeList = state.staff.filter(st => st.active);
    staffSelect.innerHTML = activeList.map(st => `
      <option value="${S.escapeHtml(st.id)}" ${st.id === activeStaff.id ? 'selected' : ''}>
        ${S.escapeHtml(st.name)}
      </option>
    `).join('');

    const openShift = S.getOpenShift();
    const shiftBtn = document.getElementById('shift-status-btn');
    const shiftText = document.getElementById('shift-status-text');
    if (openShift) {
      shiftBtn.className = 'btn btn-sm btn-outline-success';
      shiftText.textContent = `${S.t('shiftOpen')} (${openShift.staffName.split(' ')[0]})`;
    } else {
      shiftBtn.className = 'btn btn-sm btn-outline-danger';
      shiftText.textContent = S.t('shiftClosed');
    }

    const langBtn = document.getElementById('lang-toggle-btn');
    langBtn.textContent = (state.settings.language || 'ms').toUpperCase() === 'EN' ? 'EN' : 'BM';
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view').forEach(sec => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    renderAll();
  }

  function renderAll() {
    applyTranslations();
    renderHeader();
    POS.renderAll();
    BOSS.renderBossView();
  }

  async function boot() {
    await S.init();

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('active-staff-select').addEventListener('change', e => {
      S.setActiveStaff(e.target.value);
      POS.showToast(`Pekerja aktif ditukar kepada ${S.getActiveStaff().name}`, 'success');
    });

    document.getElementById('lang-toggle-btn').addEventListener('click', () => {
      const next = S.store.state.settings.language === 'en' ? 'ms' : 'en';
      S.updateSettings({ language: next });
    });

    document.getElementById('modal-root').addEventListener('click', e => {
      if (e.target.id === 'modal-root') POS.closeModal();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') POS.closeModal();
    });

    POS.bindPosEvents();
    BOSS.bindBossEvents();

    S.subscribe(() => {
      renderAll();
    });

    renderAll();
  }

  window.POS_APP = {
    switchView
  };

  document.addEventListener('DOMContentLoaded', boot);
})();
