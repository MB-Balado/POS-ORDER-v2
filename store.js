(function () {
  const LOCAL_KEY = 'niagapos_pro_state_v1';

  const store = {
    state: null,
    storageMode: 'local', // 'server' | 'local'
    listeners: [],
    saveTimer: null
  };

  function subscribe(fn) {
    store.listeners.push(fn);
    return () => {
      store.listeners = store.listeners.filter(l => l !== fn);
    };
  }

  function notify() {
    store.listeners.forEach(fn => {
      try { fn(store.state); } catch (e) { console.error(e); }
    });
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function formatMoney(amount, currency) {
    const cur = currency || (store.state && store.state.settings && store.state.settings.currency) || 'RM';
    const num = Number(amount || 0);
    const sign = num < 0 ? '-' : '';
    return `${sign}${cur} ${Math.abs(num).toFixed(2)}`;
  }

  function formatDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  }

  function formatTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function uid(prefix) {
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
  }

  function t(key) {
    const lang = (store.state && store.state.settings && store.state.settings.language) || 'ms';
    const dict = window.POS_I18N[lang] || window.POS_I18N.ms;
    return dict[key] || window.POS_I18N.ms[key] || key;
  }

  function saveLocal(stateObj) {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(stateObj));
    } catch (e) {
      console.warn('localStorage write failed:', e);
    }
  }

  async function persistState(immediate) {
    if (!store.state) return;
    saveLocal(store.state);

    const doServerSave = async () => {
      if (store.storageMode !== 'server') return;
      try {
        await fetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(store.state)
        });
      } catch (err) {
        console.warn('Server save failed, keeping localStorage copy:', err);
      }
    };

    if (immediate) {
      clearTimeout(store.saveTimer);
      await doServerSave();
    } else {
      clearTimeout(store.saveTimer);
      store.saveTimer = setTimeout(doServerSave, 120);
    }
  }

  async function init() {
    let loaded = null;
    if (window.location.protocol.startsWith('http')) {
      try {
        const healthRes = await fetch('/api/health', { cache: 'no-store' });
        if (healthRes.ok) {
          store.storageMode = 'server';
          const stateRes = await fetch('/api/state', { cache: 'no-store' });
          if (stateRes.ok) {
            const parsed = await stateRes.json();
            if (parsed && parsed.initialized && Array.isArray(parsed.products)) {
              loaded = parsed;
            }
          }
        }
      } catch (e) {
        store.storageMode = 'local';
      }
    }

    if (!loaded) {
      try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.initialized && Array.isArray(parsed.products)) {
            loaded = parsed;
          }
        }
      } catch (e) {
        console.warn('Failed reading localStorage:', e);
      }
    }

    if (!loaded) {
      loaded = window.POS_SEED.buildSeedState();
      store.state = loaded;
      await persistState(true);
    } else {
      store.state = loaded;
      saveLocal(loaded);
      if (store.storageMode === 'server') {
        await persistState(true);
      }
    }

    notify();
    return store.state;
  }

  function addAudit(actor, action, detail) {
    store.state.auditLogs.unshift({
      id: uid('AUD'),
      createdAt: new Date().toISOString(),
      actor: actor || 'Sistem',
      action,
      detail
    });
    if (store.state.auditLogs.length > 500) {
      store.state.auditLogs.length = 500;
    }
  }

  function getStaffById(id) {
    return store.state.staff.find(s => s.id === id) || null;
  }

  function getActiveStaff() {
    return getStaffById(store.state.activeStaffId) || store.state.staff.find(s => s.active) || store.state.staff[0] || { id: 'STF-00', name: 'Pekerja', role: 'Kaunter' };
  }

  function setActiveStaff(staffId) {
    const st = getStaffById(staffId);
    if (!st) return;
    store.state.activeStaffId = staffId;
    persistState();
    notify();
  }

  function getOpenShift() {
    return store.state.shifts.find(s => s.status === 'open') || null;
  }

  function computeLiveShiftNumbers(shift) {
    if (!shift) return null;
    const openMs = new Date(shift.openedAt).getTime();
    const closeMs = shift.closedAt ? new Date(shift.closedAt).getTime() : Date.now();

    const cashSales = round2(
      store.state.orders
        .filter(o => {
          if (o.status === 'void' || o.status === 'hold') return false;
          if (o.paymentMethod !== 'cash' || o.paymentStatus !== 'paid') return false;
          const tMs = new Date(o.paidAt || o.createdAt).getTime();
          return tMs >= openMs && tMs <= closeMs;
        })
        .reduce((sum, o) => sum + Number(o.total || 0), 0)
    );

    const cashExpenses = round2(
      store.state.expenses
        .filter(ex => {
          if (!ex.paidFromDrawer) return false;
          const tMs = new Date(ex.createdAt).getTime();
          return tMs >= openMs && tMs <= closeMs;
        })
        .reduce((sum, ex) => sum + Number(ex.amount || 0), 0)
    );

    const expectedCash = round2(Number(shift.openingCash || 0) + cashSales - cashExpenses);
    return {
      cashSales,
      cashExpenses,
      expectedCash
    };
  }

  function openShift(staffId, openingCash, notes) {
    if (getOpenShift()) return { ok: false, error: 'Shift masih terbuka.' };
    const st = getStaffById(staffId) || getActiveStaff();
    const cash = round2(Math.max(0, Number(openingCash) || 0));
    const shift = {
      id: uid('SHF'),
      staffId: st.id,
      staffName: st.name,
      openedAt: new Date().toISOString(),
      closedAt: null,
      openingCash: cash,
      cashSales: 0,
      cashExpenses: 0,
      expectedCash: cash,
      countedCash: null,
      variance: null,
      notes: (notes || '').trim(),
      status: 'open'
    };
    store.state.shifts.unshift(shift);
    store.state.activeStaffId = st.id;
    addAudit(st.name, 'SHIFT_OPEN', `Buka shift dengan modal laci ${formatMoney(cash)}`);
    persistState(true);
    notify();
    return { ok: true, shift };
  }

  function closeShift(countedCash, notes) {
    const shift = getOpenShift();
    if (!shift) return { ok: false, error: 'Tiada shift aktif.' };
    const closedAt = new Date().toISOString();
    shift.closedAt = closedAt;
    const live = computeLiveShiftNumbers(shift);
    const counted = round2(Math.max(0, Number(countedCash) || 0));
    const variance = round2(counted - live.expectedCash);

    shift.cashSales = live.cashSales;
    shift.cashExpenses = live.cashExpenses;
    shift.expectedCash = live.expectedCash;
    shift.countedCash = counted;
    shift.variance = variance;
    if (notes && notes.trim()) {
      shift.notes = notes.trim();
    }
    shift.status = 'closed';

    const actor = getActiveStaff().name;
    addAudit(
      actor,
      'SHIFT_CLOSE',
      `Tutup shift (${shift.staffName}): Dijangka ${formatMoney(live.expectedCash)}, Dikira ${formatMoney(counted)}, Varians ${formatMoney(variance)}`
    );
    persistState(true);
    notify();
    return { ok: true, shift };
  }

  function calculateCartTotals(cart) {
    const settings = store.state.settings;
    let subtotal = 0;
    let totalCost = 0;

    const computedItems = (cart.items || []).map(item => {
      const qty = Math.max(1, Number(item.qty) || 1);
      const lineGross = round2(Number(item.price) * qty);
      const itemDisc = round2(Math.min(lineGross, Math.max(0, Number(item.itemDiscount) || 0)));
      const lineNet = round2(lineGross - itemDisc);
      subtotal = round2(subtotal + lineNet);
      totalCost = round2(totalCost + Number(item.cost || 0) * qty);
      return Object.assign({}, item, { qty, itemDiscount: itemDisc, lineNet });
    });

    let discountAmount = 0;
    const dVal = Math.max(0, Number(cart.discountValue) || 0);
    if (cart.discountType === 'percent') {
      discountAmount = round2(subtotal * Math.min(100, dVal) / 100);
    } else {
      discountAmount = round2(Math.min(subtotal, dVal));
    }

    const afterDiscount = round2(Math.max(0, subtotal - discountAmount));
    const serviceRate = Math.max(0, Number(settings.serviceChargeRate) || 0);
    const serviceCharge = cart.orderType === 'dine_in' && serviceRate > 0
      ? round2(afterDiscount * serviceRate / 100)
      : 0;

    const sstAmount = settings.sstEnabled && Number(settings.sstRate) > 0
      ? round2((afterDiscount + serviceCharge) * Number(settings.sstRate) / 100)
      : 0;

    const deliveryFee = cart.orderType === 'delivery'
      ? round2(Math.max(0, Number(cart.deliveryFee != null ? cart.deliveryFee : settings.defaultDeliveryFee) || 0))
      : 0;

    const total = round2(afterDiscount + serviceCharge + sstAmount + deliveryFee);

    return {
      items: computedItems,
      subtotal,
      discountAmount,
      serviceCharge,
      sstAmount,
      deliveryFee,
      total,
      totalCost
    };
  }

  function nextReceiptNo() {
    const todayPrefix = window.POS_SEED.localDateKey(new Date()).replace(/-/g, '');
    const prefix = `INV-${todayPrefix}-`;
    let maxSeq = 0;
    store.state.orders.forEach(o => {
      if (o.receiptNo && o.receiptNo.startsWith(prefix)) {
        const tail = parseInt(o.receiptNo.slice(prefix.length), 10);
        if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
      }
    });
    return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
  }

  function createOrFinalizeOrder(cart, options) {
    if (!cart || !cart.items || cart.items.length === 0) {
      return { ok: false, error: 'Tiada item dalam pesanan.' };
    }

    // Stock check for non-hold or when creating order
    const isHold = options.status === 'hold';
    const existingHeld = cart.resumedOrderId
      ? store.state.orders.find(o => o.id === cart.resumedOrderId && o.status === 'hold')
      : null;

    if (!isHold) {
      for (const item of cart.items) {
        const prod = store.state.products.find(p => p.id === item.productId);
        if (prod) {
          // If resuming a held order that hadn't deducted stock yet, check current stock
          if (prod.stock < item.qty) {
            return {
              ok: false,
              error: `Stok "${prod.name}" tidak mencukupi (Baki: ${prod.stock}, Diminta: ${item.qty}).`
            };
          }
        }
      }
    }

    const totals = calculateCartTotals(cart);
    const staff = getActiveStaff();
    const nowIso = new Date().toISOString();
    const paymentMethod = options.paymentMethod || 'cash';
    const isPending = paymentMethod === 'pending';
    const paymentStatus = isHold ? 'unpaid' : (isPending ? 'unpaid' : 'paid');
    const amountPaid = isHold || isPending ? 0 : round2(Math.max(totals.total, Number(options.amountPaid) || totals.total));
    const changeDue = isHold || isPending ? 0 : round2(Math.max(0, amountPaid - totals.total));

    let order;
    if (existingHeld) {
      order = Object.assign(existingHeld, {
        createdAt: nowIso,
        staffId: staff.id,
        staffName: staff.name,
        orderType: cart.orderType || 'dine_in',
        tableOrQueue: (cart.tableOrQueue || '').trim(),
        customerName: (cart.customerName || '').trim(),
        customerPhone: (cart.customerPhone || '').trim(),
        notes: (cart.notes || '').trim(),
        items: totals.items,
        subtotal: totals.subtotal,
        discountType: cart.discountType || 'rm',
        discountValue: Number(cart.discountValue) || 0,
        discountAmount: totals.discountAmount,
        discountReason: (cart.discountReason || '').trim(),
        sstAmount: totals.sstAmount,
        serviceCharge: totals.serviceCharge,
        deliveryFee: totals.deliveryFee,
        total: totals.total,
        totalCost: totals.totalCost,
        paymentMethod: isHold ? 'pending' : paymentMethod,
        paymentStatus,
        amountPaid,
        changeDue,
        paidAt: paymentStatus === 'paid' ? nowIso : null,
        status: isHold ? 'hold' : (options.status || 'new')
      });
    } else {
      order = {
        id: uid('ORD'),
        receiptNo: nextReceiptNo(),
        createdAt: nowIso,
        staffId: staff.id,
        staffName: staff.name,
        orderType: cart.orderType || 'dine_in',
        tableOrQueue: (cart.tableOrQueue || '').trim(),
        customerName: (cart.customerName || '').trim(),
        customerPhone: (cart.customerPhone || '').trim(),
        notes: (cart.notes || '').trim(),
        items: totals.items,
        subtotal: totals.subtotal,
        discountType: cart.discountType || 'rm',
        discountValue: Number(cart.discountValue) || 0,
        discountAmount: totals.discountAmount,
        discountReason: (cart.discountReason || '').trim(),
        sstAmount: totals.sstAmount,
        serviceCharge: totals.serviceCharge,
        deliveryFee: totals.deliveryFee,
        total: totals.total,
        totalCost: totals.totalCost,
        paymentMethod: isHold ? 'pending' : paymentMethod,
        paymentStatus,
        amountPaid,
        changeDue,
        paidAt: paymentStatus === 'paid' ? nowIso : null,
        status: isHold ? 'hold' : (options.status || 'new'),
        voidReason: ''
      };
      store.state.orders.unshift(order);
    }

    if (!isHold) {
      // Deduct stock
      totals.items.forEach(item => {
        const prod = store.state.products.find(p => p.id === item.productId);
        if (prod) {
          prod.stock = Math.max(0, Number(prod.stock) - Number(item.qty));
        }
      });

      if (totals.discountAmount > 0) {
        addAudit(
          staff.name,
          'DISCOUNT_APPLIED',
          `Diskaun ${formatMoney(totals.discountAmount)} pada ${order.receiptNo}${order.discountReason ? ` (Sebab: ${order.discountReason})` : ''}`
        );
      }

      if (paymentMethod === 'pending') {
        addAudit(
          staff.name,
          'UNPAID_ORDER',
          `Order belum bayar ${order.receiptNo} (${formatMoney(order.total)}) untuk ${order.customerName || order.tableOrQueue || 'Pelanggan'}`
        );
      }
    } else {
      addAudit(staff.name, 'ORDER_HOLD', `Order ${order.receiptNo} ditahan (${formatMoney(order.total)})`);
    }

    persistState(true);
    notify();
    return { ok: true, order };
  }

  function updateOrderStatus(orderId, newStatus) {
    const order = store.state.orders.find(o => o.id === orderId);
    if (!order || order.status === 'void') return;
    order.status = newStatus;
    persistState();
    notify();
  }

  function markOrderPaid(orderId, paymentMethod, amountPaid) {
    const order = store.state.orders.find(o => o.id === orderId);
    if (!order || order.status === 'void') return;
    const paid = round2(Math.max(order.total, Number(amountPaid) || order.total));
    order.paymentMethod = paymentMethod || 'cash';
    order.paymentStatus = 'paid';
    order.amountPaid = paid;
    order.changeDue = round2(Math.max(0, paid - order.total));
    order.paidAt = new Date().toISOString();
    if (order.status === 'hold') {
      order.status = 'completed';
    }
    const actor = getActiveStaff().name;
    addAudit(actor, 'PAYMENT_SETTLED', `Terima bayaran ${order.receiptNo} (${formatMoney(order.total)} - ${order.paymentMethod.toUpperCase()})`);
    persistState(true);
    notify();
    return order;
  }

  function voidOrder(orderId, reason) {
    const cleanReason = (reason || '').trim();
    if (!cleanReason) {
      return { ok: false, error: 'Sebab pembatalan wajib diisi.' };
    }
    const order = store.state.orders.find(o => o.id === orderId);
    if (!order || order.status === 'void') {
      return { ok: false, error: 'Order tidak dijumpai atau sudah dibatalkan.' };
    }
    const wasHold = order.status === 'hold';
    order.status = 'void';
    order.paymentStatus = 'void';
    order.voidReason = cleanReason;

    if (!wasHold) {
      // Restore stock
      (order.items || []).forEach(item => {
        const prod = store.state.products.find(p => p.id === item.productId);
        if (prod) {
          prod.stock = Number(prod.stock || 0) + Number(item.qty || 0);
        }
      });
    }

    const actor = getActiveStaff().name;
    addAudit(actor, 'ORDER_VOID', `Batalkan ${order.receiptNo} (${formatMoney(order.total)}) — Sebab: ${cleanReason}`);
    persistState(true);
    notify();
    return { ok: true, order };
  }

  function saveProduct(data) {
    const clean = {
      sku: (data.sku || '').trim() || `SKU-${Math.floor(100 + Math.random() * 900)}`,
      name: (data.name || '').trim(),
      category: (data.category || 'Lain-lain').trim(),
      price: round2(Math.max(0, Number(data.price) || 0)),
      cost: round2(Math.max(0, Number(data.cost) || 0)),
      stock: Math.max(0, parseInt(data.stock, 10) || 0),
      minStock: Math.max(0, parseInt(data.minStock, 10) || 5),
      active: data.active !== false
    };
    if (!clean.name) return { ok: false, error: 'Nama produk diperlukan.' };

    if (data.id) {
      const existing = store.state.products.find(p => p.id === data.id);
      if (!existing) return { ok: false, error: 'Produk tidak dijumpai.' };
      const priceChanged = existing.price !== clean.price || existing.cost !== clean.cost;
      Object.assign(existing, clean);
      if (priceChanged) {
        addAudit('Majikan', 'PRODUCT_PRICE_EDIT', `Ubah harga/kos "${clean.name}" -> Jual ${formatMoney(clean.price)}, Modal ${formatMoney(clean.cost)}`);
      }
    } else {
      store.state.products.push(Object.assign({ id: uid('PRD') }, clean));
      addAudit('Majikan', 'PRODUCT_ADD', `Tambah produk baharu: ${clean.name} (${formatMoney(clean.price)})`);
    }
    persistState(true);
    notify();
    return { ok: true };
  }

  function restockProduct(productId, qtyToAdd) {
    const prod = store.state.products.find(p => p.id === productId);
    const add = parseInt(qtyToAdd, 10) || 0;
    if (!prod || add === 0) return;
    prod.stock = Math.max(0, Number(prod.stock || 0) + add);
    addAudit('Majikan', 'STOCK_ADJUST', `Stok "${prod.name}" ${add > 0 ? '+' : ''}${add} (Baki baharu: ${prod.stock})`);
    persistState(true);
    notify();
  }

  function saveStaff(data) {
    const name = (data.name || '').trim();
    if (!name) return { ok: false, error: 'Nama pekerja diperlukan.' };
    if (data.id) {
      const existing = store.state.staff.find(s => s.id === data.id);
      if (existing) {
        existing.name = name;
        existing.role = (data.role || 'Pekerja Kaunter').trim();
        existing.phone = (data.phone || '').trim();
        existing.active = data.active !== false;
      }
    } else {
      store.state.staff.push({
        id: uid('STF'),
        name,
        role: (data.role || 'Pekerja Kaunter').trim(),
        phone: (data.phone || '').trim(),
        active: true
      });
      addAudit('Majikan', 'STAFF_ADD', `Tambah pekerja baharu: ${name}`);
    }
    persistState(true);
    notify();
    return { ok: true };
  }

  function toggleStaffActive(staffId) {
    const st = getStaffById(staffId);
    if (!st) return;
    st.active = !st.active;
    if (!st.active && store.state.activeStaffId === staffId) {
      const fallback = store.state.staff.find(s => s.active);
      if (fallback) store.state.activeStaffId = fallback.id;
    }
    addAudit('Majikan', 'STAFF_STATUS', `${st.name} ditukar kepada ${st.active ? 'Aktif' : 'Tidak Aktif'}`);
    persistState(true);
    notify();
  }

  function addExpense(data) {
    const desc = (data.description || '').trim();
    const amount = round2(Math.max(0, Number(data.amount) || 0));
    if (!desc || amount <= 0) return { ok: false, error: 'Penerangan dan jumlah sah diperlukan.' };
    const staff = getActiveStaff();
    store.state.expenses.unshift({
      id: uid('EXP'),
      createdAt: new Date().toISOString(),
      category: (data.category || 'Operasi').trim(),
      description: desc,
      amount,
      paidFromDrawer: Boolean(data.paidFromDrawer),
      staffId: staff.id,
      staffName: staff.name
    });
    addAudit(
      staff.name,
      'EXPENSE_ADD',
      `Perbelanjaan ${formatMoney(amount)} (${desc})${data.paidFromDrawer ? ' [Dari Laci Tunai]' : ''}`
    );
    persistState(true);
    notify();
    return { ok: true };
  }

  function updateSettings(patch) {
    const prevPin = store.state.settings.bossPin;
    Object.assign(store.state.settings, patch);
    if (patch.bossPin && patch.bossPin !== prevPin) {
      addAudit('Majikan', 'PIN_CHANGE', 'PIN keselamatan Panel Majikan dikemaskini');
    } else {
      addAudit('Majikan', 'SETTINGS_UPDATE', 'Tetapan kedai dan cukai dikemaskini');
    }
    persistState(true);
    notify();
  }

  function isInRange(iso, rangeKey) {
    if (rangeKey === 'all') return true;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 86400000;
    const tMs = d.getTime();

    if (rangeKey === 'today') return tMs >= startToday;
    if (rangeKey === 'yesterday') return tMs >= startToday - dayMs && tMs < startToday;
    if (rangeKey === '7d') return tMs >= startToday - 6 * dayMs;
    if (rangeKey === '30d') return tMs >= startToday - 29 * dayMs;
    return true;
  }

  function getBossAnalytics(rangeKey) {
    const ordersInRange = store.state.orders.filter(o => isInRange(o.createdAt, rangeKey));
    const expensesInRange = store.state.expenses.filter(ex => isInRange(ex.createdAt, rangeKey));

    const validOrders = ordersInRange.filter(o => o.status !== 'void' && o.status !== 'hold');
    const paidOrders = validOrders.filter(o => o.paymentStatus === 'paid');
    const unpaidOrders = validOrders.filter(o => o.paymentStatus === 'unpaid');
    const voidOrders = ordersInRange.filter(o => o.status === 'void');

    const grossSubtotal = round2(validOrders.reduce((s, o) => s + Number(o.subtotal || 0), 0));
    const totalDiscounts = round2(validOrders.reduce((s, o) => s + Number(o.discountAmount || 0), 0));
    const netSales = round2(validOrders.reduce((s, o) => s + Number(o.total || 0), 0));
    const collectedSales = round2(paidOrders.reduce((s, o) => s + Number(o.total || 0), 0));
    const unpaidReceivables = round2(unpaidOrders.reduce((s, o) => s + Number(o.total || 0), 0));
    const totalCost = round2(validOrders.reduce((s, o) => s + Number(o.totalCost || 0), 0));
    const merchRevenue = round2(validOrders.reduce((s, o) => s + Math.max(0, Number(o.subtotal || 0) - Number(o.discountAmount || 0)), 0));
    const grossProfit = round2(merchRevenue - totalCost);
    const grossMarginPct = merchRevenue > 0 ? round2((grossProfit / merchRevenue) * 100) : 0;

    const totalExpenses = round2(expensesInRange.reduce((s, ex) => s + Number(ex.amount || 0), 0));
    const netProfit = round2(grossProfit - totalExpenses);
    const avgTicket = validOrders.length > 0 ? round2(netSales / validOrders.length) : 0;

    // Payment mix
    const paymentMix = { cash: 0, qr: 0, card: 0, ewallet: 0, pending: 0 };
    validOrders.forEach(o => {
      if (o.paymentStatus === 'unpaid') {
        paymentMix.pending = round2(paymentMix.pending + Number(o.total || 0));
      } else {
        const key = paymentMix[o.paymentMethod] != null ? o.paymentMethod : 'cash';
        paymentMix[key] = round2(paymentMix[key] + Number(o.total || 0));
      }
    });

    // Daily trend
    const dailyMap = {};
    validOrders.forEach(o => {
      const k = window.POS_SEED.localDateKey(new Date(o.createdAt));
      if (!dailyMap[k]) dailyMap[k] = { date: k, sales: 0, profit: 0, orders: 0 };
      const orderMerch = Math.max(0, Number(o.subtotal || 0) - Number(o.discountAmount || 0));
      dailyMap[k].sales = round2(dailyMap[k].sales + Number(o.total || 0));
      dailyMap[k].profit = round2(dailyMap[k].profit + (orderMerch - Number(o.totalCost || 0)));
      dailyMap[k].orders += 1;
    });
    const dailyTrend = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

    // Peak hours (8am - 10pm plus edge)
    const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0, sales: 0 }));
    validOrders.forEach(o => {
      const h = new Date(o.createdAt).getHours();
      hourly[h].count += 1;
      hourly[h].sales = round2(hourly[h].sales + Number(o.total || 0));
    });

    // Top products
    const prodMap = {};
    validOrders.forEach(o => {
      (o.items || []).forEach(it => {
        if (!prodMap[it.productId]) {
          prodMap[it.productId] = {
            productId: it.productId,
            name: it.name,
            qty: 0,
            sales: 0,
            profit: 0
          };
        }
        const netLine = it.lineNet != null ? Number(it.lineNet) : Number(it.price) * Number(it.qty);
        const lineCost = Number(it.cost || 0) * Number(it.qty || 0);
        prodMap[it.productId].qty += Number(it.qty || 0);
        prodMap[it.productId].sales = round2(prodMap[it.productId].sales + netLine);
        prodMap[it.productId].profit = round2(prodMap[it.productId].profit + (netLine - lineCost));
      });
    });
    const topProducts = Object.values(prodMap).sort((a, b) => b.sales - a.sales).slice(0, 6);

    // Staff performance
    const staffMap = {};
    store.state.staff.forEach(st => {
      staffMap[st.id] = {
        id: st.id,
        name: st.name,
        role: st.role,
        active: st.active,
        orders: 0,
        sales: 0,
        discounts: 0,
        voids: 0
      };
    });
    ordersInRange.forEach(o => {
      if (o.status === 'hold') return;
      if (!staffMap[o.staffId]) {
        staffMap[o.staffId] = {
          id: o.staffId,
          name: o.staffName || o.staffId,
          role: 'Pekerja',
          active: true,
          orders: 0,
          sales: 0,
          discounts: 0,
          voids: 0
        };
      }
      if (o.status === 'void') {
        staffMap[o.staffId].voids += 1;
      } else {
        staffMap[o.staffId].orders += 1;
        staffMap[o.staffId].sales = round2(staffMap[o.staffId].sales + Number(o.total || 0));
        staffMap[o.staffId].discounts = round2(staffMap[o.staffId].discounts + Number(o.discountAmount || 0));
      }
    });

    const lowStockProducts = store.state.products
      .filter(p => p.active && Number(p.stock) <= Number(p.minStock))
      .sort((a, b) => a.stock - b.stock);

    const closedShiftShortages = store.state.shifts.filter(s => s.status === 'closed' && Number(s.variance) < 0);

    return {
      grossSubtotal,
      totalDiscounts,
      netSales,
      collectedSales,
      unpaidReceivables,
      totalCost,
      grossProfit,
      grossMarginPct,
      totalExpenses,
      netProfit,
      avgTicket,
      validCount: validOrders.length,
      unpaidCount: unpaidOrders.length,
      voidCount: voidOrders.length,
      paymentMix,
      dailyTrend,
      hourly,
      topProducts,
      staffStats: Object.values(staffMap),
      lowStockProducts,
      closedShiftShortages,
      ordersInRange,
      expensesInRange
    };
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v).replace(/"/g, '""');
    return `"${s}"`;
  }

  function exportCsv(kind) {
    const stamp = window.POS_SEED.localDateKey(new Date());
    const BOM = '\uFEFF';
    if (kind === 'sales') {
      const headers = ['No Resit', 'Tarikh Masa', 'Pekerja', 'Jenis', 'Meja/Giliran', 'Pelanggan', 'Telefon', 'Status', 'Kaedah Bayaran', 'Status Bayaran', 'Subtotal', 'Diskaun', 'Cukai SST', 'Caj Hantar', 'Jumlah Besar', 'Kos Modal', 'Untung Kasar', 'Nota', 'Sebab Void'];
      const rows = store.state.orders.map(o => {
        const merch = Math.max(0, Number(o.subtotal || 0) - Number(o.discountAmount || 0));
        const gp = o.status === 'void' || o.status === 'hold' ? 0 : round2(merch - Number(o.totalCost || 0));
        return [
          o.receiptNo, formatDateTime(o.createdAt), o.staffName, o.orderType, o.tableOrQueue,
          o.customerName, o.customerPhone, o.status, o.paymentMethod, o.paymentStatus,
          Number(o.subtotal || 0).toFixed(2), Number(o.discountAmount || 0).toFixed(2),
          Number(o.sstAmount || 0).toFixed(2), Number(o.deliveryFee || 0).toFixed(2),
          Number(o.total || 0).toFixed(2), Number(o.totalCost || 0).toFixed(2),
          gp.toFixed(2), o.notes, o.voidReason
        ].map(csvCell).join(',');
      });
      downloadFile(`jualan-niagapos-${stamp}.csv`, BOM + headers.map(csvCell).join(',') + '\r\n' + rows.join('\r\n'), 'text/csv;charset=utf-8;');
    } else if (kind === 'products') {
      const headers = ['ID', 'SKU', 'Nama Produk', 'Kategori', 'Harga Jual (RM)', 'Kos Modal (RM)', 'Untung Seunit (RM)', 'Stok Semasa', 'Stok Minimum', 'Aktif'];
      const rows = store.state.products.map(p => [
        p.id, p.sku, p.name, p.category, Number(p.price).toFixed(2), Number(p.cost).toFixed(2),
        round2(p.price - p.cost).toFixed(2), p.stock, p.minStock, p.active ? 'Ya' : 'Tidak'
      ].map(csvCell).join(','));
      downloadFile(`stok-produk-${stamp}.csv`, BOM + headers.map(csvCell).join(',') + '\r\n' + rows.join('\r\n'), 'text/csv;charset=utf-8;');
    }
  }

  function exportBackupJson() {
    const stamp = window.POS_SEED.localDateKey(new Date());
    downloadFile(`backup-niagapos-${stamp}.json`, JSON.stringify(store.state, null, 2), 'application/json;charset=utf-8;');
  }

  function importBackupJson(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) {
        return { ok: false, error: 'Format fail backup JSON tidak sah.' };
      }
      parsed.initialized = true;
      store.state = parsed;
      addAudit('Majikan', 'BACKUP_RESTORE', 'Data kedai dipulihkan daripada fail backup JSON');
      persistState(true);
      notify();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: 'Gagal membaca JSON: ' + e.message };
    }
  }

  function resetDemoData() {
    store.state = window.POS_SEED.buildSeedState();
    persistState(true);
    notify();
  }

  function startFreshStore() {
    store.state = window.POS_SEED.buildBlankState(store.state && store.state.settings);
    persistState(true);
    notify();
  }

  window.POS_STORE = {
    store,
    init,
    subscribe,
    t,
    escapeHtml,
    round2,
    formatMoney,
    formatDateTime,
    formatTime,
    getActiveStaff,
    setActiveStaff,
    getOpenShift,
    computeLiveShiftNumbers,
    openShift,
    closeShift,
    calculateCartTotals,
    createOrFinalizeOrder,
    updateOrderStatus,
    markOrderPaid,
    voidOrder,
    saveProduct,
    restockProduct,
    saveStaff,
    toggleStaffActive,
    addExpense,
    updateSettings,
    getBossAnalytics,
    exportCsv,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    startFreshStore,
    persistState,
    notify
  };
})();
