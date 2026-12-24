(function () {
  const S = window.POS_STORE;

  function createEmptyCart() {
    const defaultDeliv = S.store.state ? Number(S.store.state.settings.defaultDeliveryFee || 0) : 5;
    return {
      resumedOrderId: null,
      orderType: 'dine_in',
      tableOrQueue: '',
      customerName: '',
      customerPhone: '',
      notes: '',
      deliveryFee: defaultDeliv,
      discountType: 'rm',
      discountValue: 0,
      discountReason: '',
      items: []
    };
  }

  let cart = createEmptyCart();
  let selectedCategory = 'ALL';
  let searchQuery = '';
  let ordersFilter = 'all';
  let ordersSearch = '';

  function showToast(msg, variant) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${variant ? 'toast-' + variant : ''}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function openModal(html, wide) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-box ${wide ? 'modal-wide' : ''}">${html}</div>`;
    root.classList.remove('hidden');
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  function getOrderTypeLabel(type) {
    if (type === 'takeaway') return S.t('typeTakeaway');
    if (type === 'delivery') return S.t('typeDelivery');
    return S.t('typeDineIn');
  }

  function getPaymentLabel(method) {
    const map = {
      cash: S.t('payCash'),
      qr: S.t('payQr'),
      card: S.t('payCard'),
      ewallet: S.t('payEwallet'),
      pending: S.t('payPending')
    };
    return map[method] || method;
  }

  function getStatusBadge(status) {
    const map = {
      new: { cls: 'pill-blue', label: S.t('statusNew') },
      preparing: { cls: 'pill-amber', label: S.t('statusPreparing') },
      ready: { cls: 'pill-success', label: S.t('statusReady') },
      completed: { cls: 'pill-subtle', label: S.t('statusCompleted') },
      hold: { cls: 'pill-amber', label: S.t('statusHold') },
      void: { cls: 'pill-danger', label: S.t('statusVoid') }
    };
    const info = map[status] || { cls: 'pill-subtle', label: status };
    return `<span class="pill ${info.cls}">${S.escapeHtml(info.label)}</span>`;
  }

  function renderCategories() {
    const container = document.getElementById('pos-category-tabs');
    const cats = ['ALL'];
    S.store.state.products.forEach(p => {
      if (p.active && p.category && !cats.includes(p.category)) {
        cats.push(p.category);
      }
    });
    container.innerHTML = cats.map(c => `
      <button type="button" class="cat-pill ${selectedCategory === c ? 'active' : ''}" data-cat="${S.escapeHtml(c)}">
        ${c === 'ALL' ? S.escapeHtml(S.t('allCategories')) : S.escapeHtml(c)}
      </button>
    `).join('');
  }

  function renderCatalog() {
    const grid = document.getElementById('pos-product-grid');
    const q = searchQuery.trim().toLowerCase();
    const list = S.store.state.products.filter(p => {
      if (!p.active) return false;
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (q) {
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      }
      return true;
    });

    if (list.length === 0) {
      grid.innerHTML = `<div class="cart-empty" style="grid-column: 1 / -1;">Tiada produk sepadan dengan carian anda.</div>`;
      return;
    }

    grid.innerHTML = list.map(p => {
      const inCart = cart.items.find(i => i.productId === p.id);
      const remaining = Number(p.stock) - (inCart ? Number(inCart.qty) : 0);
      const isOut = Number(p.stock) <= 0;
      const isLow = !isOut && Number(p.stock) <= Number(p.minStock);

      let stockPill = `<span class="pill pill-success">${S.t('stockLabel')}: ${p.stock}</span>`;
      if (isOut) stockPill = `<span class="pill pill-danger">${S.t('outOfStock')}</span>`;
      else if (isLow) stockPill = `<span class="pill pill-amber">${S.t('stockLabel')}: ${p.stock}</span>`;

      return `
        <button type="button" class="product-card ${isOut ? 'disabled' : ''}" data-product-id="${S.escapeHtml(p.id)}" ${isOut ? 'disabled' : ''}>
          <div class="product-card-top">
            <span class="product-sku">${S.escapeHtml(p.sku)}</span>
            ${stockPill}
          </div>
          <div class="product-name">${S.escapeHtml(p.name)}</div>
          <div class="product-card-bottom">
            <span class="product-price">${S.formatMoney(p.price)}</span>
            ${inCart ? `<span class="pill pill-blue">${inCart.qty} dlm bil</span>` : `<span class="muted" style="font-size:11.5px;">${S.escapeHtml(p.category)}</span>`}
          </div>
          ${!isOut && remaining <= 0 ? `<div class="muted" style="font-size:11px; color:var(--amber);">Maksimum stok dicapai</div>` : ''}
        </button>
      `;
    }).join('');
  }

  function syncFormFromCart() {
    document.querySelectorAll('[data-order-type]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.orderType === cart.orderType);
    });
    const activeId = document.activeElement ? document.activeElement.id : '';
    if (activeId !== 'order-table-input') document.getElementById('order-table-input').value = cart.tableOrQueue || '';
    if (activeId !== 'order-customer-input') document.getElementById('order-customer-input').value = cart.customerName || '';
    if (activeId !== 'order-phone-input') document.getElementById('order-phone-input').value = cart.customerPhone || '';
    if (activeId !== 'order-notes-input') document.getElementById('order-notes-input').value = cart.notes || '';
    document.getElementById('delivery-fee-field').style.display = cart.orderType === 'delivery' ? 'flex' : 'none';
    if (activeId !== 'order-delivery-input') document.getElementById('order-delivery-input').value = Number(cart.deliveryFee || 0).toFixed(2);
    document.getElementById('cart-discount-type').value = cart.discountType || 'rm';
    if (activeId !== 'cart-discount-value') document.getElementById('cart-discount-value').value = cart.discountValue || 0;
    const reasonEl = document.getElementById('cart-discount-reason');
    if (activeId !== 'cart-discount-reason') reasonEl.value = cart.discountReason || '';
    reasonEl.classList.toggle('hidden', Number(cart.discountValue || 0) <= 0);
    document.getElementById('cart-resumed-banner').classList.toggle('hidden', !cart.resumedOrderId);
  }

  function renderCart() {
    syncFormFromCart();
    const listEl = document.getElementById('pos-cart-items');
    if (cart.items.length === 0) {
      listEl.innerHTML = `<div class="cart-empty">${S.escapeHtml(S.t('emptyCart'))}</div>`;
    } else {
      listEl.innerHTML = cart.items.map((item, idx) => `
        <div class="cart-item" data-cart-idx="${idx}">
          <div class="cart-item-row">
            <div class="cart-item-info">
              <div class="cart-item-name">${S.escapeHtml(item.name)}</div>
              <div class="cart-item-unit">${S.formatMoney(item.price)} / unit</div>
            </div>
            <div class="qty-control">
              <button type="button" class="qty-btn" data-qty-act="dec" data-idx="${idx}" aria-label="Kurang">-</button>
              <span class="qty-val">${item.qty}</span>
              <button type="button" class="qty-btn" data-qty-act="inc" data-idx="${idx}" aria-label="Tambah">+</button>
            </div>
            <div class="cart-item-total">${S.formatMoney(item.price * item.qty)}</div>
            <button type="button" class="cart-item-remove" data-remove-idx="${idx}" title="Buang item">✕</button>
          </div>
          <input
            type="text"
            class="cart-item-note-input"
            data-note-idx="${idx}"
            value="${S.escapeHtml(item.note || '')}"
            placeholder="${S.escapeHtml(S.t('itemNotePlaceholder'))}"
          />
        </div>
      `).join('');
    }

    const totals = S.calculateCartTotals(cart);
    const settings = S.store.state.settings;
    const summaryEl = document.getElementById('cart-totals-summary');
    summaryEl.innerHTML = `
      <div class="total-line"><span>${S.escapeHtml(S.t('subtotal'))}</span><span class="num">${S.formatMoney(totals.subtotal)}</span></div>
      ${totals.discountAmount > 0 ? `<div class="total-line text-danger"><span>${S.escapeHtml(S.t('discount'))}</span><span class="num">-${S.formatMoney(totals.discountAmount)}</span></div>` : ''}
      ${totals.serviceCharge > 0 ? `<div class="total-line"><span>${S.escapeHtml(S.t('serviceLabel'))} (${settings.serviceChargeRate}%)</span><span class="num">${S.formatMoney(totals.serviceCharge)}</span></div>` : ''}
      ${totals.sstAmount > 0 ? `<div class="total-line"><span>${S.escapeHtml(S.t('sstLabel'))} (${settings.sstRate}%)</span><span class="num">${S.formatMoney(totals.sstAmount)}</span></div>` : ''}
      ${totals.deliveryFee > 0 ? `<div class="total-line"><span>Caj Penghantaran</span><span class="num">${S.formatMoney(totals.deliveryFee)}</span></div>` : ''}
      <div class="total-line grand"><span>${S.escapeHtml(S.t('grandTotal'))}</span><span class="num">${S.formatMoney(totals.total)}</span></div>
    `;

    const heldCount = S.store.state.orders.filter(o => o.status === 'hold').length;
    document.getElementById('held-count-pill').textContent = String(heldCount);

    const activeBadgeCount = S.store.state.orders.filter(o =>
      o.status === 'hold' || o.status === 'new' || o.status === 'preparing' || o.status === 'ready' || (o.paymentStatus === 'unpaid' && o.status !== 'void')
    ).length;
    const navBadge = document.getElementById('orders-badge');
    navBadge.textContent = String(activeBadgeCount);
    navBadge.classList.toggle('hidden', activeBadgeCount === 0);

    document.getElementById('btn-hold-order').disabled = cart.items.length === 0;
    document.getElementById('btn-checkout-order').disabled = cart.items.length === 0;
  }

  function addProductToCart(productId) {
    const prod = S.store.state.products.find(p => p.id === productId);
    if (!prod || !prod.active) return;
    if (prod.stock <= 0) {
      showToast(`Stok "${prod.name}" telah habis!`, 'danger');
      return;
    }
    const existing = cart.items.find(i => i.productId === prod.id);
    if (existing) {
      if (existing.qty >= prod.stock) {
        showToast(`Stok "${prod.name}" hanya berbaki ${prod.stock}.`, 'amber');
        return;
      }
      existing.qty += 1;
    } else {
      cart.items.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        price: Number(prod.price),
        cost: Number(prod.cost || 0),
        qty: 1,
        itemDiscount: 0,
        note: ''
      });
    }
    renderCatalog();
    renderCart();
  }

  function buildReceiptHtml(order) {
    const s = S.store.state.settings;
    return `
      <div class="receipt-preview">
        <div class="receipt-center">
          <div style="font-weight:800; font-size:14px;">${S.escapeHtml(s.businessName)}</div>
          <div>${S.escapeHtml(s.businessAddress)}</div>
          <div>Tel: ${S.escapeHtml(s.businessPhone)}</div>
        </div>
        <hr class="receipt-hr" />
        <div class="receipt-row"><span>No. Resit:</span><span>${S.escapeHtml(order.receiptNo)}</span></div>
        <div class="receipt-row"><span>Tarikh:</span><span>${S.escapeHtml(S.formatDateTime(order.createdAt))}</span></div>
        <div class="receipt-row"><span>Pekerja:</span><span>${S.escapeHtml(order.staffName)}</span></div>
        <div class="receipt-row"><span>Jenis:</span><span>${S.escapeHtml(getOrderTypeLabel(order.orderType))}${order.tableOrQueue ? ' (' + S.escapeHtml(order.tableOrQueue) + ')' : ''}</span></div>
        ${order.customerName ? `<div class="receipt-row"><span>Pelanggan:</span><span>${S.escapeHtml(order.customerName)}${order.customerPhone ? ' / ' + S.escapeHtml(order.customerPhone) : ''}</span></div>` : ''}
        ${order.notes ? `<div style="margin-top:4px;">Nota: ${S.escapeHtml(order.notes)}</div>` : ''}
        <hr class="receipt-hr" />
        ${(order.items || []).map(it => {
          const line = S.round2(Number(it.price) * Number(it.qty));
          return `
            <div class="receipt-row">
              <span>${it.qty}x ${S.escapeHtml(it.name)}</span>
              <span>${S.formatMoney(line)}</span>
            </div>
            ${it.note ? `<div style="padding-left:12px; color:#475569;">* ${S.escapeHtml(it.note)}</div>` : ''}
          `;
        }).join('')}
        <hr class="receipt-hr" />
        <div class="receipt-row"><span>Subtotal:</span><span>${S.formatMoney(order.subtotal)}</span></div>
        ${Number(order.discountAmount) > 0 ? `<div class="receipt-row"><span>Diskaun${order.discountReason ? ' (' + S.escapeHtml(order.discountReason) + ')' : ''}:</span><span>-${S.formatMoney(order.discountAmount)}</span></div>` : ''}
        ${Number(order.serviceCharge) > 0 ? `<div class="receipt-row"><span>Caj Servis:</span><span>${S.formatMoney(order.serviceCharge)}</span></div>` : ''}
        ${Number(order.sstAmount) > 0 ? `<div class="receipt-row"><span>SST:</span><span>${S.formatMoney(order.sstAmount)}</span></div>` : ''}
        ${Number(order.deliveryFee) > 0 ? `<div class="receipt-row"><span>Caj Penghantaran:</span><span>${S.formatMoney(order.deliveryFee)}</span></div>` : ''}
        <div class="receipt-row" style="font-weight:800; font-size:13.5px; margin-top:4px;"><span>JUMLAH BESAR:</span><span>${S.formatMoney(order.total)}</span></div>
        <hr class="receipt-hr" />
        <div class="receipt-row"><span>Bayaran:</span><span>${S.escapeHtml(getPaymentLabel(order.paymentMethod))} (${order.paymentStatus === 'paid' ? 'JELAS' : (order.paymentStatus === 'void' ? 'BATAL' : 'BELUM BAYAR')})</span></div>
        ${order.paymentStatus === 'paid' ? `
          <div class="receipt-row"><span>Dibayar:</span><span>${S.formatMoney(order.amountPaid)}</span></div>
          <div class="receipt-row"><span>Baki:</span><span>${S.formatMoney(order.changeDue)}</span></div>
        ` : ''}
        ${order.status === 'void' ? `<div style="margin-top:6px; color:#b91c1c; font-weight:700;">DIBATALKAN: ${S.escapeHtml(order.voidReason)}</div>` : ''}
        <hr class="receipt-hr" />
        <div class="receipt-center" style="font-size:11px;">${S.escapeHtml(s.receiptFooter)}</div>
      </div>
    `;
  }

  function buildWhatsappText(order) {
    const s = S.store.state.settings;
    const lines = [
      `*${s.businessName}*`,
      `Resit: *${order.receiptNo}*`,
      `Tarikh: ${S.formatDateTime(order.createdAt)}`,
      `Jenis: ${getOrderTypeLabel(order.orderType)}${order.tableOrQueue ? ` (${order.tableOrQueue})` : ''}`,
      order.customerName ? `Pelanggan: ${order.customerName}` : null,
      `----------------`,
      ...(order.items || []).map(it => `${it.qty}x ${it.name} — ${S.formatMoney(it.price * it.qty)}${it.note ? ` [${it.note}]` : ''}`),
      `----------------`,
      Number(order.discountAmount) > 0 ? `Diskaun: -${S.formatMoney(order.discountAmount)}` : null,
      Number(order.deliveryFee) > 0 ? `Caj Hantar: ${S.formatMoney(order.deliveryFee)}` : null,
      `*Jumlah: ${S.formatMoney(order.total)}*`,
      `Status Bayaran: ${getPaymentLabel(order.paymentMethod)} (${order.paymentStatus === 'paid' ? 'Sudah Bayar' : 'Belum Bayar'})`,
      `Terima kasih!`
    ].filter(Boolean);
    return lines.join('\n');
  }

  function openReceiptModal(order) {
    const receiptHtml = buildReceiptHtml(order);
    openModal(`
      <div class="modal-header">
        <h3>${S.escapeHtml(S.t('receiptTitle'))} — ${S.escapeHtml(order.receiptNo)}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      ${receiptHtml}
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button type="button" class="btn btn-ghost" id="btn-print-receipt">${S.escapeHtml(S.t('printReceipt'))}</button>
        <button type="button" class="btn btn-secondary" id="btn-copy-wa">${S.escapeHtml(S.t('copyWhatsapp'))}</button>
      </div>
      <button type="button" class="btn btn-primary btn-block" id="btn-receipt-done">${S.escapeHtml(S.t('nextOrder'))}</button>
    `);

    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('btn-receipt-done').onclick = closeModal;
    document.getElementById('btn-print-receipt').onclick = () => {
      document.getElementById('print-receipt-area').innerHTML = receiptHtml;
      window.print();
    };
    document.getElementById('btn-copy-wa').onclick = async () => {
      const text = buildWhatsappText(order);
      try {
        await navigator.clipboard.writeText(text);
        showToast(S.t('copiedToast'), 'success');
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast(S.t('copiedToast'), 'success');
      }
    };
  }

  function openPaymentModal() {
    const totals = S.calculateCartTotals(cart);
    if (totals.items.length === 0) return;

    let selectedMethod = 'cash';
    let cashReceived = totals.total;

    openModal(`
      <div class="modal-header">
        <h3>${S.escapeHtml(S.t('paymentTitle'))}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <div class="card" style="padding:12px; background:var(--surface-alt); display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div class="muted" style="font-size:12px;">${S.escapeHtml(getOrderTypeLabel(cart.orderType))}${cart.tableOrQueue ? ' • ' + S.escapeHtml(cart.tableOrQueue) : ''}</div>
          <div style="font-weight:700;">${cart.customerName ? S.escapeHtml(cart.customerName) : 'Pelanggan Kaunter'} (${totals.items.length} item)</div>
        </div>
        <div class="num" style="font-size:22px; font-weight:800; color:var(--primary);">${S.formatMoney(totals.total)}</div>
      </div>

      <div>
        <div class="small-label" style="margin-bottom:6px;">${S.escapeHtml(S.t('paymentMethod'))}</div>
        <div class="pay-methods-grid">
          <button type="button" class="pay-method-btn active" data-pm="cash">${S.escapeHtml(S.t('payCash'))}</button>
          <button type="button" class="pay-method-btn" data-pm="qr">${S.escapeHtml(S.t('payQr'))}</button>
          <button type="button" class="pay-method-btn" data-pm="card">${S.escapeHtml(S.t('payCard'))}</button>
          <button type="button" class="pay-method-btn" data-pm="ewallet">${S.escapeHtml(S.t('payEwallet'))}</button>
          <button type="button" class="pay-method-btn" data-pm="pending">${S.escapeHtml(S.t('payPending'))}</button>
        </div>
      </div>

      <div id="cash-tender-section">
        <div class="field">
          <label for="cash-received-input">${S.escapeHtml(S.t('cashReceived'))}</label>
          <input id="cash-received-input" type="number" min="0" step="0.10" value="${totals.total.toFixed(2)}" />
        </div>
        <div class="quick-cash-row" style="margin-top:8px;">
          <button type="button" class="btn btn-xs btn-ghost" data-quick-cash="exact">${S.escapeHtml(S.t('exactAmount'))}</button>
          <button type="button" class="btn btn-xs btn-ghost" data-quick-cash="10">RM 10</button>
          <button type="button" class="btn btn-xs btn-ghost" data-quick-cash="20">RM 20</button>
          <button type="button" class="btn btn-xs btn-ghost" data-quick-cash="50">RM 50</button>
          <button type="button" class="btn btn-xs btn-ghost" data-quick-cash="100">RM 100</button>
        </div>
        <div id="cash-change-box" class="alert-banner amber" style="margin-top:10px; background:var(--primary-soft); border-color:#99f6e4; color:#065f46;">
          <span>${S.escapeHtml(S.t('changeDue'))}:</span>
          <strong id="cash-change-val" class="num" style="font-size:17px;">RM 0.00</strong>
        </div>
      </div>

      <label style="display:flex; align-items:center; gap:8px; font-size:13px; cursor:pointer;">
        <input type="checkbox" id="mark-completed-now" checked />
        <span>Terus tanda status sebagai <strong>Selesai</strong> (nyah-tanda jika perlu dihantar ke dapur dahulu)</span>
      </label>

      <p id="pay-error-msg" class="form-error hidden"></p>

      <div style="display:grid; grid-template-columns:1fr 1.6fr; gap:8px;">
        <button type="button" class="btn btn-secondary" id="pay-cancel-btn">${S.escapeHtml(S.t('cancel'))}</button>
        <button type="button" class="btn btn-primary btn-lg" id="pay-confirm-btn">${S.escapeHtml(S.t('confirmPayment'))}</button>
      </div>
    `);

    const cashInput = document.getElementById('cash-received-input');
    const changeVal = document.getElementById('cash-change-val');
    const changeBox = document.getElementById('cash-change-box');
    const errEl = document.getElementById('pay-error-msg');
    const cashSec = document.getElementById('cash-tender-section');

    function updateCashUI() {
      cashReceived = Number(cashInput.value) || 0;
      const diff = S.round2(cashReceived - totals.total);
      if (selectedMethod === 'cash') {
        cashSec.classList.remove('hidden');
        if (diff < 0) {
          changeBox.className = 'alert-banner danger';
          changeVal.textContent = S.formatMoney(diff);
        } else {
          changeBox.className = 'alert-banner';
          changeBox.style.background = 'var(--primary-soft)';
          changeBox.style.borderColor = '#99f6e4';
          changeBox.style.color = '#065f46';
          changeVal.textContent = S.formatMoney(diff);
        }
      } else {
        cashSec.classList.add('hidden');
      }
      errEl.classList.add('hidden');
    }

    document.querySelectorAll('.pay-method-btn').forEach(btn => {
      btn.onclick = () => {
        selectedMethod = btn.dataset.pm;
        document.querySelectorAll('.pay-method-btn').forEach(b => b.classList.toggle('active', b === btn));
        updateCashUI();
      };
    });

    cashInput.addEventListener('input', updateCashUI);
    document.querySelectorAll('[data-quick-cash]').forEach(btn => {
      btn.onclick = () => {
        const v = btn.dataset.quickCash === 'exact' ? totals.total : Number(btn.dataset.quickCash);
        cashInput.value = v.toFixed(2);
        updateCashUI();
      };
    });

    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('pay-cancel-btn').onclick = closeModal;
    document.getElementById('pay-confirm-btn').onclick = () => {
      if (selectedMethod === 'cash' && Number(cashInput.value) < totals.total) {
        errEl.textContent = S.t('insufficientCash');
        errEl.classList.remove('hidden');
        return;
      }
      const markDone = document.getElementById('mark-completed-now').checked;
      const res = S.createOrFinalizeOrder(cart, {
        paymentMethod: selectedMethod,
        amountPaid: selectedMethod === 'cash' ? Number(cashInput.value) : totals.total,
        status: markDone && selectedMethod !== 'pending' ? 'completed' : 'new'
      });
      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.classList.remove('hidden');
        return;
      }
      cart = createEmptyCart();
      renderCatalog();
      renderCart();
      closeModal();
      showToast(`Order ${res.order.receiptNo} berjaya direkod!`, 'success');
      openReceiptModal(res.order);
    };
  }

  function openHeldOrdersModal() {
    const held = S.store.state.orders.filter(o => o.status === 'hold');
    openModal(`
      <div class="modal-header">
        <h3>${S.escapeHtml(S.t('holdOrdersBadge'))} (${held.length})</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      ${held.length === 0 ? `<div class="cart-empty">Tiada order yang sedang ditahan.</div>` : `
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${held.map(o => `
            <div class="card" style="padding:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <strong class="mono">${S.escapeHtml(o.receiptNo)}</strong>
                  <span class="pill pill-amber">${S.escapeHtml(getOrderTypeLabel(o.orderType))}</span>
                  <div class="muted" style="font-size:12px;">${S.escapeHtml(o.tableOrQueue || '-')} • ${S.escapeHtml(o.customerName || 'Pelanggan')} • ${S.formatTime(o.createdAt)}</div>
                </div>
                <strong class="num">${S.formatMoney(o.total)}</strong>
              </div>
              <div class="muted" style="font-size:12px; margin:6px 0;">
                ${(o.items || []).map(i => `${i.qty}x ${S.escapeHtml(i.name)}`).join(', ')}
              </div>
              <div style="display:flex; gap:8px; justify-content:flex-end;">
                <button type="button" class="btn btn-xs btn-ghost-danger" data-held-void="${S.escapeHtml(o.id)}">Batalkan</button>
                <button type="button" class="btn btn-xs btn-primary" data-held-resume="${S.escapeHtml(o.id)}">${S.escapeHtml(S.t('resumeOrder'))}</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `, true);

    document.getElementById('modal-close-btn').onclick = closeModal;
    document.querySelectorAll('[data-held-resume]').forEach(btn => {
      btn.onclick = () => {
        resumeHeldOrder(btn.dataset.heldResume);
        closeModal();
      };
    });
    document.querySelectorAll('[data-held-void]').forEach(btn => {
      btn.onclick = () => {
        openVoidModal(btn.dataset.heldVoid);
      };
    });
  }

  function resumeHeldOrder(orderId) {
    const o = S.store.state.orders.find(ord => ord.id === orderId && ord.status === 'hold');
    if (!o) return;
    cart = {
      resumedOrderId: o.id,
      orderType: o.orderType || 'dine_in',
      tableOrQueue: o.tableOrQueue || '',
      customerName: o.customerName || '',
      customerPhone: o.customerPhone || '',
      notes: o.notes || '',
      deliveryFee: Number(o.deliveryFee || 0),
      discountType: o.discountType || 'rm',
      discountValue: Number(o.discountValue || 0),
      discountReason: o.discountReason || '',
      items: (o.items || []).map(it => Object.assign({}, it))
    };
    window.POS_APP.switchView('pos');
    renderCatalog();
    renderCart();
    showToast(`Menyambung order ${o.receiptNo}`, 'amber');
  }

  function openVoidModal(orderId) {
    const order = S.store.state.orders.find(o => o.id === orderId);
    if (!order) return;
    openModal(`
      <div class="modal-header">
        <h3>${S.escapeHtml(S.t('voidOrder'))} — ${S.escapeHtml(order.receiptNo)}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <p class="muted" style="margin:0;">${S.escapeHtml(S.t('voidReasonPrompt'))}</p>
      <div class="field">
        <label for="void-reason-input">Sebab Pembatalan</label>
        <input id="void-reason-input" type="text" placeholder="cth: Pelanggan tukar menu / salah key-in" required />
      </div>
      <p id="void-error" class="form-error hidden"></p>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" id="void-cancel">Batal</button>
        <button type="button" class="btn btn-danger" id="void-confirm">Sahkan Pembatalan</button>
      </div>
    `);
    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('void-cancel').onclick = closeModal;
    document.getElementById('void-confirm').onclick = () => {
      const reason = document.getElementById('void-reason-input').value;
      const res = S.voidOrder(orderId, reason);
      if (!res.ok) {
        const err = document.getElementById('void-error');
        err.textContent = res.error;
        err.classList.remove('hidden');
        return;
      }
      closeModal();
      showToast(`Order ${order.receiptNo} dibatalkan & stok dipulihkan.`, 'amber');
    };
  }

  function openSettlePaymentModal(orderId) {
    const order = S.store.state.orders.find(o => o.id === orderId);
    if (!order) return;
    let method = 'cash';
    openModal(`
      <div class="modal-header">
        <h3>Terima Bayaran — ${S.escapeHtml(order.receiptNo)}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <div class="card" style="padding:12px; background:var(--surface-alt); display:flex; justify-content:space-between;">
        <span>${S.escapeHtml(order.customerName || order.tableOrQueue || 'Pelanggan')}</span>
        <strong class="num" style="font-size:18px; color:var(--primary);">${S.formatMoney(order.total)}</strong>
      </div>
      <div class="pay-methods-grid">
        <button type="button" class="pay-method-btn active" data-spm="cash">${S.escapeHtml(S.t('payCash'))}</button>
        <button type="button" class="pay-method-btn" data-spm="qr">${S.escapeHtml(S.t('payQr'))}</button>
        <button type="button" class="pay-method-btn" data-spm="card">${S.escapeHtml(S.t('payCard'))}</button>
        <button type="button" class="pay-method-btn" data-spm="ewallet">${S.escapeHtml(S.t('payEwallet'))}</button>
      </div>
      <div class="field" id="spm-cash-wrap">
        <label for="spm-cash-input">${S.escapeHtml(S.t('cashReceived'))}</label>
        <input id="spm-cash-input" type="number" min="0" step="0.10" value="${Number(order.total).toFixed(2)}" />
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" id="spm-cancel">Batal</button>
        <button type="button" class="btn btn-primary" id="spm-confirm">Sahkan Bayaran</button>
      </div>
    `);

    document.querySelectorAll('[data-spm]').forEach(btn => {
      btn.onclick = () => {
        method = btn.dataset.spm;
        document.querySelectorAll('[data-spm]').forEach(b => b.classList.toggle('active', b === btn));
        document.getElementById('spm-cash-wrap').classList.toggle('hidden', method !== 'cash');
      };
    });
    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('spm-cancel').onclick = closeModal;
    document.getElementById('spm-confirm').onclick = () => {
      const paid = method === 'cash' ? Number(document.getElementById('spm-cash-input').value) : order.total;
      if (method === 'cash' && paid < order.total) {
        showToast(S.t('insufficientCash'), 'danger');
        return;
      }
      const updated = S.markOrderPaid(orderId, method, paid);
      closeModal();
      showToast(`Bayaran ${updated.receiptNo} disahkan!`, 'success');
    };
  }

  function openQuickExpenseModal() {
    openModal(`
      <div class="modal-header">
        <h3>Rekod Perbelanjaan / Duit Keluar</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <div class="field">
        <label for="qexp-cat">Kategori</label>
        <select id="qexp-cat">
          <option value="Bahan Mentah">Bahan Mentah (cth: ais, sayur, susu)</option>
          <option value="Pembungkusan">Pembungkusan (plastik, bekas)</option>
          <option value="Operasi">Operasi / Utiliti</option>
          <option value="Gaji / Elaun">Gaji / Elaun</option>
          <option value="Lain-lain">Lain-lain</option>
        </select>
      </div>
      <div class="field">
        <label for="qexp-desc">Penerangan</label>
        <input id="qexp-desc" type="text" placeholder="cth: Beli ais kiub 3 beg di kedai sebelah" />
      </div>
      <div class="field">
        <label for="qexp-amt">Jumlah (RM)</label>
        <input id="qexp-amt" type="number" min="0.10" step="0.10" placeholder="0.00" />
      </div>
      <label style="display:flex; align-items:center; gap:8px; font-size:13px;">
        <input type="checkbox" id="qexp-drawer" checked />
        <span>Ambil tunai terus daripada <strong>Laci Tunai Kaunter</strong> (penting untuk kiraan tutup shift)</span>
      </label>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" id="qexp-cancel">Batal</button>
        <button type="button" class="btn btn-primary" id="qexp-save">Simpan Perbelanjaan</button>
      </div>
    `);
    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('qexp-cancel').onclick = closeModal;
    document.getElementById('qexp-save').onclick = () => {
      const res = S.addExpense({
        category: document.getElementById('qexp-cat').value,
        description: document.getElementById('qexp-desc').value,
        amount: document.getElementById('qexp-amt').value,
        paidFromDrawer: document.getElementById('qexp-drawer').checked
      });
      if (!res.ok) {
        showToast(res.error, 'danger');
        return;
      }
      closeModal();
      showToast('Perbelanjaan direkodkan untuk semakan majikan.', 'success');
    };
  }

  function openShiftModal() {
    const activeShift = S.getOpenShift();
    if (!activeShift) {
      const activeStaff = S.getActiveStaff();
      const staffOptions = S.store.state.staff.filter(s => s.active).map(s =>
        `<option value="${S.escapeHtml(s.id)}" ${s.id === activeStaff.id ? 'selected' : ''}>${S.escapeHtml(s.name)} (${S.escapeHtml(s.role)})</option>`
      ).join('');
      openModal(`
        <div class="modal-header">
          <h3>${S.escapeHtml(S.t('btnOpenShift'))}</h3>
          <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
        </div>
        <div class="field">
          <label for="shift-staff-id">Pekerja Bertugas</label>
          <select id="shift-staff-id">${staffOptions}</select>
        </div>
        <div class="field">
          <label for="shift-open-cash">Modal Awal Tunai Laci (RM)</label>
          <input id="shift-open-cash" type="number" min="0" step="1" value="200.00" />
        </div>
        <div class="field">
          <label for="shift-open-notes">Catatan</label>
          <input id="shift-open-notes" type="text" placeholder="cth: Shift pagi, duit pecah mencukupi" />
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" id="shift-cancel">Batal</button>
          <button type="button" class="btn btn-primary" id="shift-confirm-open">Buka Shift Sekarang</button>
        </div>
      `);
      document.getElementById('modal-close-btn').onclick = closeModal;
      document.getElementById('shift-cancel').onclick = closeModal;
      document.getElementById('shift-confirm-open').onclick = () => {
        const res = S.openShift(
          document.getElementById('shift-staff-id').value,
          document.getElementById('shift-open-cash').value,
          document.getElementById('shift-open-notes').value
        );
        closeModal();
        if (res.ok) showToast('Shift kaunter dibuka!', 'success');
      };
      return;
    }

    const live = S.computeLiveShiftNumbers(activeShift);
    openModal(`
      <div class="modal-header">
        <h3>${S.escapeHtml(S.t('btnCloseShift'))}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <div class="card" style="padding:12px; background:var(--surface-alt); display:flex; flex-direction:column; gap:6px; font-size:13px;">
        <div class="receipt-row"><span>Pekerja Buka Shift:</span><strong>${S.escapeHtml(activeShift.staffName)}</strong></div>
        <div class="receipt-row"><span>Masa Buka:</span><span>${S.formatDateTime(activeShift.openedAt)}</span></div>
        <hr class="receipt-hr" />
        <div class="receipt-row"><span>Modal Awal Laci:</span><span class="num">${S.formatMoney(activeShift.openingCash)}</span></div>
        <div class="receipt-row text-success"><span>(+) Jualan Tunai Shift Ini:</span><span class="num">${S.formatMoney(live.cashSales)}</span></div>
        <div class="receipt-row text-danger"><span>(-) Duit Keluar Dari Laci:</span><span class="num">-${S.formatMoney(live.cashExpenses)}</span></div>
        <div class="receipt-row" style="font-size:15px; font-weight:800; padding-top:4px; border-top:1px dashed #cbd5e1;">
          <span>Tunai Sepatutnya Dalam Laci:</span>
          <span class="num">${S.formatMoney(live.expectedCash)}</span>
        </div>
      </div>

      <div class="field">
        <label for="shift-counted-cash">Tunai Sebenar Dikira Staf (RM)</label>
        <input id="shift-counted-cash" type="number" min="0" step="0.10" value="${live.expectedCash.toFixed(2)}" />
      </div>
      <div id="shift-variance-preview" class="alert-banner" style="background:var(--success-soft); border-color:#a7f3d0; color:#065f46;">
        <span>Varians (Beza Kiraan):</span>
        <strong id="shift-var-val" class="num">RM 0.00 (Tepat)</strong>
      </div>
      <div class="field">
        <label for="shift-close-notes">Catatan Tutup Shift (jika ada lebih/kurang)</label>
        <input id="shift-close-notes" type="text" placeholder="cth: Baki tunai tepat & diserahkan kepada majikan" />
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" id="shift-cancel">Batal</button>
        <button type="button" class="btn btn-danger" id="shift-confirm-close">Tutup Shift & Simpan Log</button>
      </div>
    `);

    const countedEl = document.getElementById('shift-counted-cash');
    const varBox = document.getElementById('shift-variance-preview');
    const varVal = document.getElementById('shift-var-val');

    function updateVariance() {
      const counted = Number(countedEl.value) || 0;
      const diff = S.round2(counted - live.expectedCash);
      if (diff === 0) {
        varBox.className = 'alert-banner';
        varBox.style.background = 'var(--success-soft)';
        varBox.style.borderColor = '#a7f3d0';
        varBox.style.color = '#065f46';
        varVal.textContent = `${S.formatMoney(0)} (Tepat)`;
      } else if (diff < 0) {
        varBox.className = 'alert-banner danger';
        varVal.textContent = `${S.formatMoney(diff)} (Kurang Tunai)`;
      } else {
        varBox.className = 'alert-banner amber';
        varVal.textContent = `+${S.formatMoney(diff)} (Lebih Tunai)`;
      }
    }
    countedEl.addEventListener('input', updateVariance);
    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('shift-cancel').onclick = closeModal;
    document.getElementById('shift-confirm-close').onclick = () => {
      const res = S.closeShift(countedEl.value, document.getElementById('shift-close-notes').value);
      closeModal();
      if (res.ok) showToast('Shift ditutup dan laporan tunai disimpan untuk majikan!', 'success');
    };
  }

  function renderOrdersView() {
    const tabsEl = document.getElementById('orders-status-tabs');
    const filterDefs = [
      { id: 'all', label: S.t('filterAll') },
      { id: 'hold', label: S.t('statusHold') },
      { id: 'active', label: 'Baru / Disediakan / Siap' },
      { id: 'unpaid', label: 'Belum Bayar (COD/Hutang)' },
      { id: 'completed', label: S.t('statusCompleted') },
      { id: 'void', label: S.t('statusVoid') }
    ];
    tabsEl.innerHTML = filterDefs.map(f => `
      <button type="button" class="cat-pill ${ordersFilter === f.id ? 'active' : ''}" data-orders-filter="${f.id}">
        ${S.escapeHtml(f.label)}
      </button>
    `).join('');

    const q = ordersSearch.trim().toLowerCase();
    const orders = S.store.state.orders.filter(o => {
      if (ordersFilter === 'hold' && o.status !== 'hold') return false;
      if (ordersFilter === 'active' && !['new', 'preparing', 'ready'].includes(o.status)) return false;
      if (ordersFilter === 'unpaid' && !(o.paymentStatus === 'unpaid' && o.status !== 'void' && o.status !== 'hold')) return false;
      if (ordersFilter === 'completed' && o.status !== 'completed') return false;
      if (ordersFilter === 'void' && o.status !== 'void') return false;
      if (q) {
        const hay = `${o.receiptNo} ${o.customerName} ${o.tableOrQueue} ${o.staffName} ${o.customerPhone}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    const grid = document.getElementById('orders-list-grid');
    if (orders.length === 0) {
      grid.innerHTML = `<div class="cart-empty" style="grid-column:1 / -1;">Tiada order dalam kategori ini.</div>`;
      return;
    }

    grid.innerHTML = orders.map(o => `
      <article class="card order-card">
        <div class="order-card-head">
          <div>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <strong class="mono">${S.escapeHtml(o.receiptNo)}</strong>
              ${getStatusBadge(o.status)}
              ${o.paymentStatus === 'unpaid' && o.status !== 'void' ? `<span class="pill pill-danger">Belum Bayar</span>` : ''}
            </div>
            <div class="muted" style="font-size:12px; margin-top:2px;">
              ${S.formatDateTime(o.createdAt)} • ${S.escapeHtml(o.staffName)}
            </div>
            <div style="font-size:12.5px; font-weight:600; margin-top:3px;">
              ${S.escapeHtml(getOrderTypeLabel(o.orderType))}
              ${o.tableOrQueue ? ` • ${S.escapeHtml(o.tableOrQueue)}` : ''}
              ${o.customerName ? ` • ${S.escapeHtml(o.customerName)}` : ''}
            </div>
          </div>
          <div style="text-align:right;">
            <div class="num" style="font-size:16px; font-weight:800;">${S.formatMoney(o.total)}</div>
            <div class="muted" style="font-size:11.5px;">${S.escapeHtml(getPaymentLabel(o.paymentMethod))}</div>
          </div>
        </div>

        ${o.notes ? `<div class="pill pill-amber" style="border-radius:6px; justify-content:flex-start;">Nota: ${S.escapeHtml(o.notes)}</div>` : ''}
        ${o.status === 'void' && o.voidReason ? `<div class="pill pill-danger" style="border-radius:6px; justify-content:flex-start;">Sebab Void: ${S.escapeHtml(o.voidReason)}</div>` : ''}

        <div class="order-card-items">
          ${(o.items || []).map(it => `
            <div class="order-card-item-line">
              <span>${it.qty}x ${S.escapeHtml(it.name)}${it.note ? ` <em class="muted">(${S.escapeHtml(it.note)})</em>` : ''}</span>
              <span class="num">${S.formatMoney(it.price * it.qty)}</span>
            </div>
          `).join('')}
        </div>

        <div class="order-card-actions">
          ${o.status === 'hold' ? `<button type="button" class="btn btn-xs btn-primary" data-ord-act="resume" data-id="${S.escapeHtml(o.id)}">${S.escapeHtml(S.t('resumeOrder'))}</button>` : ''}
          ${o.status === 'new' ? `<button type="button" class="btn btn-xs btn-blue" data-ord-act="preparing" data-id="${S.escapeHtml(o.id)}">Disediakan</button>` : ''}
          ${(o.status === 'new' || o.status === 'preparing') ? `<button type="button" class="btn btn-xs btn-primary" data-ord-act="ready" data-id="${S.escapeHtml(o.id)}">Siap</button>` : ''}
          ${['new', 'preparing', 'ready'].includes(o.status) ? `<button type="button" class="btn btn-xs btn-secondary" data-ord-act="completed" data-id="${S.escapeHtml(o.id)}">Selesai</button>` : ''}
          ${o.paymentStatus === 'unpaid' && o.status !== 'void' && o.status !== 'hold' ? `<button type="button" class="btn btn-xs btn-outline-success" data-ord-act="settle" data-id="${S.escapeHtml(o.id)}">${S.escapeHtml(S.t('markPaid'))}</button>` : ''}
          <button type="button" class="btn btn-xs btn-ghost" data-ord-act="receipt" data-id="${S.escapeHtml(o.id)}">${S.escapeHtml(S.t('viewReceipt'))}</button>
          ${o.status !== 'void' ? `<button type="button" class="btn btn-xs btn-ghost-danger" data-ord-act="void" data-id="${S.escapeHtml(o.id)}">${S.escapeHtml(S.t('voidOrder'))}</button>` : ''}
        </div>
      </article>
    `).join('');
  }

  function bindPosEvents() {
    document.getElementById('pos-search-input').addEventListener('input', e => {
      searchQuery = e.target.value;
      renderCatalog();
    });

    document.getElementById('pos-search-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return;
        const exactSku = S.store.state.products.find(p => p.active && p.sku.toLowerCase() === q);
        if (exactSku) {
          addProductToCart(exactSku.id);
          searchQuery = '';
          e.target.value = '';
          renderCatalog();
        }
      }
    });

    document.getElementById('pos-category-tabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      selectedCategory = btn.dataset.cat;
      renderCategories();
      renderCatalog();
    });

    document.getElementById('pos-product-grid').addEventListener('click', e => {
      const card = e.target.closest('[data-product-id]');
      if (!card || card.disabled) return;
      addProductToCart(card.dataset.productId);
    });

    document.querySelectorAll('[data-order-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        cart.orderType = btn.dataset.orderType;
        if (cart.orderType === 'delivery' && !cart.deliveryFee) {
          cart.deliveryFee = Number(S.store.state.settings.defaultDeliveryFee || 0);
        }
        renderCart();
      });
    });

    document.getElementById('order-table-input').addEventListener('input', e => { cart.tableOrQueue = e.target.value; });
    document.getElementById('order-customer-input').addEventListener('input', e => { cart.customerName = e.target.value; });
    document.getElementById('order-phone-input').addEventListener('input', e => { cart.customerPhone = e.target.value; });
    document.getElementById('order-notes-input').addEventListener('input', e => { cart.notes = e.target.value; });
    document.getElementById('order-delivery-input').addEventListener('input', e => {
      cart.deliveryFee = Math.max(0, Number(e.target.value) || 0);
      renderCart();
    });

    document.getElementById('cart-discount-type').addEventListener('change', e => {
      cart.discountType = e.target.value;
      renderCart();
    });
    document.getElementById('cart-discount-value').addEventListener('input', e => {
      cart.discountValue = Math.max(0, Number(e.target.value) || 0);
      renderCart();
    });
    document.getElementById('cart-discount-reason').addEventListener('input', e => {
      cart.discountReason = e.target.value;
    });

    document.getElementById('pos-cart-items').addEventListener('click', e => {
      const qtyBtn = e.target.closest('[data-qty-act]');
      if (qtyBtn) {
        const idx = Number(qtyBtn.dataset.idx);
        const item = cart.items[idx];
        if (!item) return;
        if (qtyBtn.dataset.qtyAct === 'inc') {
          const prod = S.store.state.products.find(p => p.id === item.productId);
          if (prod && item.qty >= prod.stock) {
            showToast(`Stok maksimum (${prod.stock}) dicapai.`, 'amber');
            return;
          }
          item.qty += 1;
        } else {
          if (item.qty > 1) item.qty -= 1;
          else cart.items.splice(idx, 1);
        }
        renderCatalog();
        renderCart();
        return;
      }
      const remBtn = e.target.closest('[data-remove-idx]');
      if (remBtn) {
        cart.items.splice(Number(remBtn.dataset.removeIdx), 1);
        renderCatalog();
        renderCart();
      }
    });

    document.getElementById('pos-cart-items').addEventListener('input', e => {
      if (e.target.matches('[data-note-idx]')) {
        const idx = Number(e.target.dataset.noteIdx);
        if (cart.items[idx]) cart.items[idx].note = e.target.value;
      }
    });

    document.getElementById('btn-clear-cart').addEventListener('click', () => {
      cart = createEmptyCart();
      renderCatalog();
      renderCart();
    });

    document.getElementById('btn-hold-order').addEventListener('click', () => {
      const res = S.createOrFinalizeOrder(cart, { status: 'hold', paymentMethod: 'pending' });
      if (!res.ok) {
        showToast(res.error, 'danger');
        return;
      }
      cart = createEmptyCart();
      renderCatalog();
      renderCart();
      showToast(`Order ${res.order.receiptNo} ditahan (Hold).`, 'amber');
    });

    document.getElementById('btn-checkout-order').addEventListener('click', openPaymentModal);
    document.getElementById('btn-view-held').addEventListener('click', openHeldOrdersModal);
    document.getElementById('btn-quick-expense').addEventListener('click', openQuickExpenseModal);
    document.getElementById('shift-status-btn').addEventListener('click', openShiftModal);

    // Orders view events
    document.getElementById('orders-status-tabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-orders-filter]');
      if (!btn) return;
      ordersFilter = btn.dataset.ordersFilter;
      renderOrdersView();
    });

    document.getElementById('orders-search-input').addEventListener('input', e => {
      ordersSearch = e.target.value;
      renderOrdersView();
    });

    document.getElementById('orders-list-grid').addEventListener('click', e => {
      const btn = e.target.closest('[data-ord-act]');
      if (!btn) return;
      const act = btn.dataset.ordAct;
      const id = btn.dataset.id;
      if (act === 'resume') return resumeHeldOrder(id);
      if (act === 'preparing' || act === 'ready' || act === 'completed') {
        S.updateOrderStatus(id, act);
        showToast('Status order dikemaskini.', 'success');
        return;
      }
      if (act === 'settle') return openSettlePaymentModal(id);
      if (act === 'void') return openVoidModal(id);
      if (act === 'receipt') {
        const order = S.store.state.orders.find(o => o.id === id);
        if (order) openReceiptModal(order);
      }
    });
  }

  function renderAll() {
    renderCategories();
    renderCatalog();
    renderCart();
    renderOrdersView();
  }

  window.POS_UI = {
    bindPosEvents,
    renderAll,
    showToast,
    openModal,
    closeModal,
    openReceiptModal,
    openVoidModal,
    openSettlePaymentModal,
    getPaymentLabel,
    getStatusBadge,
    getOrderTypeLabel
  };
})();
