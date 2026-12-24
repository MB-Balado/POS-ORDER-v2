(function () {
  const S = window.POS_STORE;
  const UI = window.POS_UI;

  let isUnlocked = false;
  let activeTab = 'overview';
  let dateRange = 'all';
  let txSearch = '';
  let txFilter = 'all';
  let invSearch = '';

  function renderSubtabs() {
    const tabs = [
      { id: 'overview', label: S.t('bossTabOverview') },
      { id: 'staff', label: S.t('bossTabStaff') },
      { id: 'transactions', label: S.t('bossTabTransactions') },
      { id: 'inventory', label: S.t('bossTabInventory') },
      { id: 'expenses', label: S.t('bossTabExpenses') },
      { id: 'settings', label: S.t('bossTabSettings') }
    ];
    document.getElementById('boss-subtabs').innerHTML = tabs.map(tb => `
      <button type="button" class="boss-tab-btn ${activeTab === tb.id ? 'active' : ''}" data-boss-tab="${tb.id}">
        ${S.escapeHtml(tb.label)}
      </button>
    `).join('');
  }

  function renderSvgTrendChart(dailyTrend) {
    if (!dailyTrend || dailyTrend.length === 0) {
      return `<div class="cart-empty">Tiada rekod jualan dalam julat tarikh ini.</div>`;
    }
    const maxVal = Math.max(10, ...dailyTrend.map(d => d.sales));
    const width = Math.max(420, dailyTrend.length * 90);
    const height = 195;
    const padL = 46;
    const padB = 34;
    const padT = 18;
    const chartH = height - padB - padT;
    const groupW = (width - padL - 20) / dailyTrend.length;

    const bars = dailyTrend.map((d, i) => {
      const cx = padL + i * groupW + groupW / 2;
      const bw = Math.min(24, Math.max(12, groupW * 0.28));
      const hSales = (d.sales / maxVal) * chartH;
      const hProfit = Math.max(0, (d.profit / maxVal) * chartH);
      const ySales = padT + chartH - hSales;
      const yProfit = padT + chartH - hProfit;
      const shortDate = d.date.slice(5);
      return `
        <g>
          <rect x="${cx - bw - 2}" y="${ySales}" width="${bw}" height="${hSales}" rx="4" fill="#0f766e">
            <title>Jualan ${d.date}: ${S.formatMoney(d.sales)}</title>
          </rect>
          <rect x="${cx + 2}" y="${yProfit}" width="${bw}" height="${hProfit}" rx="4" fill="#10b981">
            <title>Untung Kasar ${d.date}: ${S.formatMoney(d.profit)}</title>
          </rect>
          <text x="${cx}" y="${ySales - 4}" text-anchor="middle" font-size="10" fill="#0f172a" font-weight="600">${d.sales.toFixed(0)}</text>
          <text x="${cx}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#64748b">${S.escapeHtml(shortDate)}</text>
        </g>
      `;
    }).join('');

    return `
      <div style="display:flex; gap:14px; font-size:12px; margin-bottom:4px;">
        <span><span style="display:inline-block;width:10px;height:10px;background:#0f766e;border-radius:2px;margin-right:4px;"></span>Jualan (RM)</span>
        <span><span style="display:inline-block;width:10px;height:10px;background:#10b981;border-radius:2px;margin-right:4px;"></span>Untung Kasar (RM)</span>
      </div>
      <div class="chart-canvas-wrap">
        <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" style="min-width:340px;">
          <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" stroke="#cbd5e1" />
          <line x1="${padL}" y1="${padT + chartH}" x2="${width - 10}" y2="${padT + chartH}" stroke="#cbd5e1" />
          <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" font-size="10" fill="#64748b">${maxVal.toFixed(0)}</text>
          <text x="${padL - 6}" y="${padT + chartH}" text-anchor="end" font-size="10" fill="#64748b">0</text>
          ${bars}
        </svg>
      </div>
    `;
  }

  function renderPeakHoursSvg(hourly) {
    const activeHours = hourly.slice(7, 23);
    const maxCount = Math.max(1, ...activeHours.map(h => h.count));
    const width = 520;
    const height = 140;
    const padL = 24;
    const padB = 24;
    const padT = 14;
    const chartH = height - padB - padT;
    const step = (width - padL - 10) / activeHours.length;

    const bars = activeHours.map((h, idx) => {
      const x = padL + idx * step + 3;
      const bw = Math.max(10, step - 6);
      const bh = (h.count / maxCount) * chartH;
      const y = padT + chartH - bh;
      return `
        <g>
          <rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="3" fill="${h.count === maxCount && h.count > 0 ? '#1d4ed8' : '#93c5fd'}">
            <title>Jam ${String(h.hour).padStart(2, '0')}:00 — ${h.count} order (${S.formatMoney(h.sales)})</title>
          </rect>
          ${h.count > 0 ? `<text x="${x + bw / 2}" y="${y - 3}" text-anchor="middle" font-size="9.5" fill="#1e293b" font-weight="700">${h.count}</text>` : ''}
          <text x="${x + bw / 2}" y="${height - 7}" text-anchor="middle" font-size="9.5" fill="#64748b">${String(h.hour).padStart(2, '0')}</text>
        </g>
      `;
    }).join('');

    return `
      <div class="chart-canvas-wrap">
        <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}">
          <line x1="${padL}" y1="${padT + chartH}" x2="${width - 10}" y2="${padT + chartH}" stroke="#cbd5e1" />
          ${bars}
        </svg>
      </div>
    `;
  }

  function renderPaymentMixBars(paymentMix) {
    const entries = [
      { key: 'cash', label: 'Tunai', color: '#059669' },
      { key: 'qr', label: 'QR DuitNow', color: '#0f766e' },
      { key: 'card', label: 'Kad Debit/Kredit', color: '#1d4ed8' },
      { key: 'ewallet', label: 'E-Wallet', color: '#7c3aed' },
      { key: 'pending', label: 'Belum Bayar / COD', color: '#dc2626' }
    ];
    const total = entries.reduce((s, e) => s + Number(paymentMix[e.key] || 0), 0);
    if (total <= 0) return `<div class="cart-empty">Belum ada data bayaran.</div>`;

    return entries.map(e => {
      const val = Number(paymentMix[e.key] || 0);
      const pct = Math.round((val / total) * 100);
      return `
        <div class="bar-row">
          <div class="bar-row-head">
            <span>${e.label}</span>
            <span class="num">${S.formatMoney(val)} (${pct}%)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${pct}%; background:${e.color};"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderOverviewTab(a) {
    const openShift = S.getOpenShift();
    const liveShift = openShift ? S.computeLiveShiftNumbers(openShift) : null;
    const alerts = [];
    if (a.lowStockProducts.length > 0) {
      alerts.push(`
        <div class="alert-banner amber">
          <span><strong>Amaran Stok:</strong> ${a.lowStockProducts.length} produk stok rendah atau habis (${S.escapeHtml(a.lowStockProducts.slice(0, 3).map(p => p.name).join(', '))}${a.lowStockProducts.length > 3 ? '...' : ''}).</span>
          <button type="button" class="btn btn-xs btn-secondary" data-jump-tab="inventory">Semak Stok</button>
        </div>
      `);
    }
    if (a.unpaidCount > 0) {
      alerts.push(`
        <div class="alert-banner danger">
          <span><strong>Belum Bayar / COD:</strong> ${a.unpaidCount} order berjumlah <strong>${S.formatMoney(a.unpaidReceivables)}</strong> masih belum dikutip bayaran.</span>
          <button type="button" class="btn btn-xs btn-danger" data-jump-tab="transactions">Lihat Order</button>
        </div>
      `);
    }

    return `
      ${alerts.length > 0 ? `<div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">${alerts.join('')}</div>` : ''}

      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">${S.escapeHtml(S.t('kpiNetSales'))}</span>
          <span class="kpi-value" style="color:var(--primary);">${S.formatMoney(a.netSales)}</span>
          <span class="kpi-sub">Dikutip: ${S.formatMoney(a.collectedSales)} • Diskaun: ${S.formatMoney(a.totalDiscounts)}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">${S.escapeHtml(S.t('kpiGrossProfit'))}</span>
          <span class="kpi-value text-success">${S.formatMoney(a.grossProfit)}</span>
          <span class="kpi-sub">Margin: ${a.grossMarginPct.toFixed(1)}% • Kos Modal: ${S.formatMoney(a.totalCost)}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">${S.escapeHtml(S.t('kpiExpenses'))}</span>
          <span class="kpi-value text-amber">${S.formatMoney(a.totalExpenses)}</span>
          <span class="kpi-sub">${a.expensesInRange.length} rekod perbelanjaan</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">${S.escapeHtml(S.t('kpiNetProfit'))}</span>
          <span class="kpi-value ${a.netProfit >= 0 ? 'text-success' : 'text-danger'}">${S.formatMoney(a.netProfit)}</span>
          <span class="kpi-sub">Untung Kasar − Perbelanjaan</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">${S.escapeHtml(S.t('kpiOrders'))}</span>
          <span class="kpi-value">${a.validCount}</span>
          <span class="kpi-sub">Purata Bil: ${S.formatMoney(a.avgTicket)} • Void: <strong class="${a.voidCount > 0 ? 'text-danger' : ''}">${a.voidCount}</strong></span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Tunai Dijangka Di Laci</span>
          <span class="kpi-value">${openShift ? S.formatMoney(liveShift.expectedCash) : 'Tutup'}</span>
          <span class="kpi-sub">${openShift ? `Shift: ${S.escapeHtml(openShift.staffName)}` : 'Tiada shift aktif sekarang'}</span>
        </div>
      </div>

      <div class="boss-charts-grid">
        <div class="card panel-card">
          <div class="panel-head"><h3 class="section-title">${S.escapeHtml(S.t('salesTrendTitle'))}</h3></div>
          ${renderSvgTrendChart(a.dailyTrend)}
        </div>
        <div class="card panel-card">
          <div class="panel-head"><h3 class="section-title">${S.escapeHtml(S.t('paymentMixTitle'))}</h3></div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${renderPaymentMixBars(a.paymentMix)}
          </div>
        </div>
      </div>

      <div class="boss-two-col">
        <div class="card panel-card">
          <div class="panel-head"><h3 class="section-title">${S.escapeHtml(S.t('topProductsTitle'))}</h3></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Produk</th><th class="text-right">Qty</th><th class="text-right">Jualan</th><th class="text-right">Untung</th></tr></thead>
              <tbody>
                ${a.topProducts.length === 0 ? `<tr><td colspan="4" class="muted">Tiada data jualan.</td></tr>` : a.topProducts.map(p => `
                  <tr>
                    <td><strong>${S.escapeHtml(p.name)}</strong></td>
                    <td class="text-right num">${p.qty}</td>
                    <td class="text-right num">${S.formatMoney(p.sales)}</td>
                    <td class="text-right num text-success">${S.formatMoney(p.profit)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card panel-card">
          <div class="panel-head"><h3 class="section-title">${S.escapeHtml(S.t('peakHoursTitle'))}</h3></div>
          ${renderPeakHoursSvg(a.hourly)}
        </div>
      </div>

      <div class="card panel-card">
        <div class="panel-head">
          <h3 class="section-title">${S.escapeHtml(S.t('lowStockTitle'))}</h3>
          <button type="button" class="btn btn-xs btn-ghost" data-jump-tab="inventory">Urus Semua Stok</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>SKU</th><th>Produk</th><th class="text-right">Baki Stok</th><th class="text-right">Tahap Minimum</th><th class="text-right">Tindakan Pantas</th></tr></thead>
            <tbody>
              ${a.lowStockProducts.length === 0 ? `<tr><td colspan="5" class="text-success">Semua stok produk berada pada paras mencukupi.</td></tr>` : a.lowStockProducts.map(p => `
                <tr>
                  <td class="mono">${S.escapeHtml(p.sku)}</td>
                  <td><strong>${S.escapeHtml(p.name)}</strong></td>
                  <td class="text-right num"><span class="pill ${p.stock <= 0 ? 'pill-danger' : 'pill-amber'}">${p.stock}</span></td>
                  <td class="text-right num">${p.minStock}</td>
                  <td class="text-right">
                    <button type="button" class="btn btn-xs btn-primary" data-quick-restock="${S.escapeHtml(p.id)}">+10 Stok</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderStaffTab(a) {
    const shifts = S.store.state.shifts;
    return `
      <div style="display:flex; flex-direction:column; gap:14px;">
        <div class="card panel-card">
          <div class="panel-head">
            <h3 class="section-title">${S.escapeHtml(S.t('staffPerformanceTitle'))}</h3>
            <button type="button" class="btn btn-sm btn-primary" id="btn-boss-add-staff">+ ${S.escapeHtml(S.t('addStaff'))}</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nama Pekerja</th>
                  <th>Peranan</th>
                  <th>Status</th>
                  <th class="text-right">Order</th>
                  <th class="text-right">Jualan</th>
                  <th class="text-right">Diskaun Diberi</th>
                  <th class="text-right">Order Void</th>
                  <th class="text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody>
                ${a.staffStats.map(st => `
                  <tr>
                    <td><strong>${S.escapeHtml(st.name)}</strong></td>
                    <td>${S.escapeHtml(st.role)}</td>
                    <td><span class="pill ${st.active ? 'pill-success' : 'pill-subtle'}">${st.active ? 'Aktif' : 'Nyahaktif'}</span></td>
                    <td class="text-right num">${st.orders}</td>
                    <td class="text-right num">${S.formatMoney(st.sales)}</td>
                    <td class="text-right num ${st.discounts > 0 ? 'text-amber' : ''}">${S.formatMoney(st.discounts)}</td>
                    <td class="text-right num">${st.voids > 0 ? `<span class="pill pill-danger">${st.voids}</span>` : '0'}</td>
                    <td class="text-right">
                      <button type="button" class="btn btn-xs btn-ghost" data-edit-staff="${S.escapeHtml(st.id)}">Edit</button>
                      <button type="button" class="btn btn-xs btn-ghost" data-toggle-staff="${S.escapeHtml(st.id)}">${st.active ? 'Nyahaktif' : 'Aktifkan'}</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card panel-card">
          <div class="panel-head"><h3 class="section-title">${S.escapeHtml(S.t('shiftReconTitle'))}</h3></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Pekerja</th>
                  <th>Masa Buka / Tutup</th>
                  <th class="text-right">Modal Awal</th>
                  <th class="text-right">Jualan Tunai</th>
                  <th class="text-right">Duit Keluar</th>
                  <th class="text-right">Sepatutnya</th>
                  <th class="text-right">Dikira</th>
                  <th class="text-right">Varians</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                ${shifts.length === 0 ? `<tr><td colspan="9" class="muted">Tiada rekod shift lagi.</td></tr>` : shifts.map(sh => {
                  const live = sh.status === 'open' ? S.computeLiveShiftNumbers(sh) : sh;
                  const varVal = sh.status === 'open' ? null : Number(sh.variance || 0);
                  let varHtml = `<span class="pill pill-blue">Aktif</span>`;
                  if (varVal !== null) {
                    if (varVal === 0) varHtml = `<span class="pill pill-success">RM 0.00 (Tepat)</span>`;
                    else if (varVal < 0) varHtml = `<span class="pill pill-danger">${S.formatMoney(varVal)}</span>`;
                    else varHtml = `<span class="pill pill-amber">+${S.formatMoney(varVal)}</span>`;
                  }
                  return `
                    <tr>
                      <td><strong>${S.escapeHtml(sh.staffName)}</strong></td>
                      <td style="font-size:12px;">${S.formatDateTime(sh.openedAt)}<br><span class="muted">${sh.closedAt ? S.formatDateTime(sh.closedAt) : 'Sedang bertugas'}</span></td>
                      <td class="text-right num">${S.formatMoney(sh.openingCash)}</td>
                      <td class="text-right num text-success">${S.formatMoney(live.cashSales)}</td>
                      <td class="text-right num text-danger">-${S.formatMoney(live.cashExpenses)}</td>
                      <td class="text-right num"><strong>${S.formatMoney(live.expectedCash)}</strong></td>
                      <td class="text-right num">${sh.countedCash != null ? S.formatMoney(sh.countedCash) : '-'}</td>
                      <td class="text-right">${varHtml}</td>
                      <td style="font-size:12px;">${S.escapeHtml(sh.notes || '-')}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderTransactionsTab(a) {
    const q = txSearch.trim().toLowerCase();
    const list = a.ordersInRange.filter(o => {
      if (txFilter === 'unpaid' && !(o.paymentStatus === 'unpaid' && o.status !== 'void' && o.status !== 'hold')) return false;
      if (txFilter === 'void' && o.status !== 'void') return false;
      if (txFilter === 'discounted' && Number(o.discountAmount || 0) <= 0) return false;
      if (q) {
        const hay = `${o.receiptNo} ${o.customerName} ${o.staffName} ${o.tableOrQueue}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    return `
      <div class="card panel-card">
        <div class="panel-head">
          <h3 class="section-title">Semua Rekod Transaksi (${list.length})</h3>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <select id="boss-tx-filter" class="select-compact">
              <option value="all" ${txFilter === 'all' ? 'selected' : ''}>Semua</option>
              <option value="unpaid" ${txFilter === 'unpaid' ? 'selected' : ''}>Belum Bayar / COD</option>
              <option value="discounted" ${txFilter === 'discounted' ? 'selected' : ''}>Ada Diskaun</option>
              <option value="void" ${txFilter === 'void' ? 'selected' : ''}>Dibatalkan (Void)</option>
            </select>
            <input id="boss-tx-search" type="search" class="input-sm" style="width:220px;" value="${S.escapeHtml(txSearch)}" placeholder="Cari resit / pelanggan / staf..." />
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>No. Resit</th>
                <th>Tarikh</th>
                <th>Pekerja</th>
                <th>Pelanggan / Meja</th>
                <th>Bayaran</th>
                <th class="text-right">Jumlah</th>
                <th class="text-right">Untung Kasar</th>
                <th>Status</th>
                <th class="text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              ${list.length === 0 ? `<tr><td colspan="9" class="muted">Tiada transaksi sepadan.</td></tr>` : list.map(o => {
                const merch = Math.max(0, Number(o.subtotal || 0) - Number(o.discountAmount || 0));
                const gp = o.status === 'void' || o.status === 'hold' ? 0 : S.round2(merch - Number(o.totalCost || 0));
                return `
                  <tr>
                    <td class="mono"><strong>${S.escapeHtml(o.receiptNo)}</strong></td>
                    <td style="font-size:12px;">${S.formatDateTime(o.createdAt)}</td>
                    <td>${S.escapeHtml(o.staffName)}</td>
                    <td>${S.escapeHtml(o.customerName || '-')}<br><span class="muted" style="font-size:11.5px;">${S.escapeHtml(o.tableOrQueue || UI.getOrderTypeLabel(o.orderType))}</span></td>
                    <td>
                      ${S.escapeHtml(UI.getPaymentLabel(o.paymentMethod))}
                      ${o.paymentStatus === 'unpaid' && o.status !== 'void' ? `<br><span class="pill pill-danger">Belum Bayar</span>` : ''}
                    </td>
                    <td class="text-right num">
                      <strong>${S.formatMoney(o.total)}</strong>
                      ${Number(o.discountAmount) > 0 ? `<br><span class="text-amber" style="font-size:11px;">Diskaun -${S.formatMoney(o.discountAmount)}</span>` : ''}
                    </td>
                    <td class="text-right num ${gp > 0 ? 'text-success' : 'muted'}">${S.formatMoney(gp)}</td>
                    <td>${UI.getStatusBadge(o.status)}</td>
                    <td class="text-right" style="white-space:nowrap;">
                      <button type="button" class="btn btn-xs btn-ghost" data-boss-receipt="${S.escapeHtml(o.id)}">Resit</button>
                      ${o.paymentStatus === 'unpaid' && o.status !== 'void' && o.status !== 'hold' ? `<button type="button" class="btn btn-xs btn-outline-success" data-boss-settle="${S.escapeHtml(o.id)}">Bayar</button>` : ''}
                      ${o.status !== 'void' ? `<button type="button" class="btn btn-xs btn-ghost-danger" data-boss-void="${S.escapeHtml(o.id)}">Void</button>` : ''}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderInventoryTab() {
    const q = invSearch.trim().toLowerCase();
    const list = S.store.state.products.filter(p =>
      !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
    return `
      <div class="card panel-card">
        <div class="panel-head">
          <h3 class="section-title">Pengurusan Produk, Stok & Kos Modal (${list.length})</h3>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <input id="boss-inv-search" type="search" class="input-sm" style="width:220px;" value="${S.escapeHtml(invSearch)}" placeholder="Cari nama / SKU / kategori..." />
            <button type="button" class="btn btn-sm btn-primary" id="btn-boss-add-product">+ ${S.escapeHtml(S.t('addProduct'))}</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Nama Produk</th>
                <th>Kategori</th>
                <th class="text-right">Harga Jual</th>
                <th class="text-right">Kos Modal</th>
                <th class="text-right">Untung / Margin</th>
                <th class="text-right">Stok</th>
                <th>Status</th>
                <th class="text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(p => {
                const unitProfit = S.round2(p.price - p.cost);
                const margin = p.price > 0 ? Math.round((unitProfit / p.price) * 100) : 0;
                const stockCls = p.stock <= 0 ? 'pill-danger' : (p.stock <= p.minStock ? 'pill-amber' : 'pill-success');
                return `
                  <tr>
                    <td class="mono">${S.escapeHtml(p.sku)}</td>
                    <td><strong>${S.escapeHtml(p.name)}</strong></td>
                    <td>${S.escapeHtml(p.category)}</td>
                    <td class="text-right num">${S.formatMoney(p.price)}</td>
                    <td class="text-right num muted">${S.formatMoney(p.cost)}</td>
                    <td class="text-right num text-success">${S.formatMoney(unitProfit)} (${margin}%)</td>
                    <td class="text-right num"><span class="pill ${stockCls}">${p.stock}</span></td>
                    <td><span class="pill ${p.active ? 'pill-blue' : 'pill-subtle'}">${p.active ? 'Aktif' : 'Tersembunyi'}</span></td>
                    <td class="text-right" style="white-space:nowrap;">
                      <button type="button" class="btn btn-xs btn-secondary" data-restock-prod="${S.escapeHtml(p.id)}">+ Stok</button>
                      <button type="button" class="btn btn-xs btn-ghost" data-edit-prod="${S.escapeHtml(p.id)}">Edit</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderExpensesAuditTab(a) {
    const logs = S.store.state.auditLogs;
    return `
      <div class="boss-two-col">
        <div class="card panel-card">
          <div class="panel-head">
            <h3 class="section-title">${S.escapeHtml(S.t('expensesTitle'))}</h3>
            <button type="button" class="btn btn-sm btn-primary" id="btn-boss-add-expense">+ ${S.escapeHtml(S.t('addExpense'))}</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Tarikh</th><th>Kategori & Butiran</th><th>Sumber</th><th class="text-right">Jumlah</th></tr></thead>
              <tbody>
                ${a.expensesInRange.length === 0 ? `<tr><td colspan="4" class="muted">Tiada rekod perbelanjaan.</td></tr>` : a.expensesInRange.map(ex => `
                  <tr>
                    <td style="font-size:12px;">${S.formatDateTime(ex.createdAt)}<br><span class="muted">${S.escapeHtml(ex.staffName)}</span></td>
                    <td><strong>${S.escapeHtml(ex.category)}</strong><br><span class="muted">${S.escapeHtml(ex.description)}</span></td>
                    <td><span class="pill ${ex.paidFromDrawer ? 'pill-amber' : 'pill-subtle'}">${ex.paidFromDrawer ? 'Laci Tunai' : 'Akaun Lain'}</span></td>
                    <td class="text-right num text-danger">-${S.formatMoney(ex.amount)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card panel-card">
          <div class="panel-head">
            <h3 class="section-title">${S.escapeHtml(S.t('auditLogTitle'))}</h3>
            <span class="muted" style="font-size:12px;">Rekod kekal anti-ketirisan</span>
          </div>
          <div class="table-wrap" style="max-height:460px; overflow-y:auto;">
            <table class="data-table">
              <thead><tr><th>Masa</th><th>Pelaku</th><th>Aktiviti & Butiran</th></tr></thead>
              <tbody>
                ${logs.map(lg => {
                  const isRed = lg.action === 'ORDER_VOID' || lg.action === 'SYSTEM_RESET';
                  const isAmber = lg.action === 'DISCOUNT_APPLIED' || lg.action === 'SHIFT_CLOSE' || lg.action === 'UNPAID_ORDER';
                  const badgeCls = isRed ? 'pill-danger' : (isAmber ? 'pill-amber' : 'pill-blue');
                  return `
                    <tr>
                      <td style="font-size:11.5px; white-space:nowrap;">${S.formatDateTime(lg.createdAt)}</td>
                      <td><strong>${S.escapeHtml(lg.actor)}</strong></td>
                      <td>
                        <span class="pill ${badgeCls}" style="margin-bottom:2px;">${S.escapeHtml(lg.action)}</span>
                        <div style="font-size:12.5px;">${S.escapeHtml(lg.detail)}</div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderSettingsTab() {
    const s = S.store.state.settings;
    return `
      <div class="settings-grid">
        <div class="card panel-card">
          <h3 class="section-title">Maklumat Kedai & Resit</h3>
          <form id="settings-biz-form" style="display:flex; flex-direction:column; gap:10px;">
            <div class="field">
              <label for="set-biz-name">Nama Perniagaan</label>
              <input id="set-biz-name" type="text" value="${S.escapeHtml(s.businessName)}" required />
            </div>
            <div class="field">
              <label for="set-biz-addr">Alamat Kedai</label>
              <input id="set-biz-addr" type="text" value="${S.escapeHtml(s.businessAddress)}" />
            </div>
            <div class="field">
              <label for="set-biz-phone">No. Telefon Kedai</label>
              <input id="set-biz-phone" type="text" value="${S.escapeHtml(s.businessPhone)}" />
            </div>
            <div class="field">
              <label for="set-biz-footer">Mesej Bawah Resit</label>
              <input id="set-biz-footer" type="text" value="${S.escapeHtml(s.receiptFooter)}" />
            </div>
            <button type="submit" class="btn btn-primary">Simpan Maklumat Kedai</button>
          </form>
        </div>

        <div class="card panel-card">
          <h3 class="section-title">Cukai, Caj & Keselamatan PIN</h3>
          <form id="settings-tax-form" style="display:flex; flex-direction:column; gap:10px;">
            <label style="display:flex; align-items:center; gap:8px; font-size:13px;">
              <input type="checkbox" id="set-sst-enabled" ${s.sstEnabled ? 'checked' : ''} />
              <span>Aktifkan Cukai SST pada setiap order</span>
            </label>
            <div class="meta-grid">
              <div class="field">
                <label for="set-sst-rate">Kadar SST (%)</label>
                <input id="set-sst-rate" type="number" min="0" max="30" step="0.5" value="${Number(s.sstRate || 6)}" />
              </div>
              <div class="field">
                <label for="set-svc-rate">Caj Servis Dine-in (%)</label>
                <input id="set-svc-rate" type="number" min="0" max="30" step="0.5" value="${Number(s.serviceChargeRate || 0)}" />
              </div>
            </div>
            <div class="meta-grid">
              <div class="field">
                <label for="set-deliv-fee">Caj Hantar Lalai (RM)</label>
                <input id="set-deliv-fee" type="number" min="0" step="0.5" value="${Number(s.defaultDeliveryFee || 5)}" />
              </div>
              <div class="field">
                <label for="set-boss-pin">PIN Majikan Baharu</label>
                <input id="set-boss-pin" type="password" maxlength="10" value="${S.escapeHtml(s.bossPin)}" required />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Simpan Cukai & PIN</button>
          </form>
        </div>

        <div class="card panel-card">
          <h3 class="section-title">Eksport Laporan, Backup & Reset</h3>
          <p class="muted" style="margin:0; font-size:12.5px;">Muat turun laporan jualan dalam format CSV (mesra Excel) atau simpan salinan JSON penuh.</p>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <button type="button" class="btn btn-secondary" id="btn-exp-sales-csv">${S.escapeHtml(S.t('exportSalesCsv'))}</button>
            <button type="button" class="btn btn-secondary" id="btn-exp-prod-csv">${S.escapeHtml(S.t('exportProductsCsv'))}</button>
            <button type="button" class="btn btn-ghost" id="btn-backup-json">${S.escapeHtml(S.t('backupJson'))}</button>
            <label class="btn btn-ghost" style="cursor:pointer;">
              <span>${S.escapeHtml(S.t('restoreJson'))}</span>
              <input type="file" id="input-restore-json" accept=".json,application/json" style="display:none;" />
            </label>
            <hr class="receipt-hr" />
            <button type="button" class="btn btn-amber-soft" id="btn-reset-demo">${S.escapeHtml(S.t('resetDemo'))}</button>
            <button type="button" class="btn btn-ghost-danger" id="btn-start-fresh">${S.escapeHtml(S.t('startFresh'))}</button>
          </div>
        </div>
      </div>
    `;
  }

  function openProductModal(productId) {
    const prod = productId ? S.store.state.products.find(p => p.id === productId) : null;
    UI.openModal(`
      <div class="modal-header">
        <h3>${prod ? S.escapeHtml(S.t('editProduct')) : S.escapeHtml(S.t('addProduct'))}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <form id="boss-product-form" style="display:flex; flex-direction:column; gap:10px;">
        <div class="meta-grid">
          <div class="field">
            <label for="prd-sku">Kod SKU</label>
            <input id="prd-sku" type="text" value="${S.escapeHtml(prod ? prod.sku : '')}" placeholder="cth: MKN-08" />
          </div>
          <div class="field">
            <label for="prd-cat">Kategori</label>
            <input id="prd-cat" type="text" value="${S.escapeHtml(prod ? prod.category : 'Makanan')}" required />
          </div>
        </div>
        <div class="field">
          <label for="prd-name">Nama Produk / Menu</label>
          <input id="prd-name" type="text" value="${S.escapeHtml(prod ? prod.name : '')}" required />
        </div>
        <div class="meta-grid">
          <div class="field">
            <label for="prd-price">Harga Jual (RM)</label>
            <input id="prd-price" type="number" min="0" step="0.10" value="${prod ? Number(prod.price).toFixed(2) : '0.00'}" required />
          </div>
          <div class="field">
            <label for="prd-cost">Kos Modal (RM)</label>
            <input id="prd-cost" type="number" min="0" step="0.10" value="${prod ? Number(prod.cost).toFixed(2) : '0.00'}" required />
          </div>
        </div>
        <div class="meta-grid">
          <div class="field">
            <label for="prd-stock">Stok Semasa</label>
            <input id="prd-stock" type="number" min="0" step="1" value="${prod ? prod.stock : 20}" required />
          </div>
          <div class="field">
            <label for="prd-min">Amaran Stok Min.</label>
            <input id="prd-min" type="number" min="0" step="1" value="${prod ? prod.minStock : 5}" required />
          </div>
        </div>
        <label style="display:flex; align-items:center; gap:8px; font-size:13px;">
          <input type="checkbox" id="prd-active" ${!prod || prod.active ? 'checked' : ''} />
          <span>Papar dalam kaunter POS pekerja</span>
        </label>
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" id="prd-cancel">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Produk</button>
        </div>
      </form>
    `);
    document.getElementById('modal-close-btn').onclick = UI.closeModal;
    document.getElementById('prd-cancel').onclick = UI.closeModal;
    document.getElementById('boss-product-form').onsubmit = e => {
      e.preventDefault();
      const res = S.saveProduct({
        id: prod ? prod.id : null,
        sku: document.getElementById('prd-sku').value,
        category: document.getElementById('prd-cat').value,
        name: document.getElementById('prd-name').value,
        price: document.getElementById('prd-price').value,
        cost: document.getElementById('prd-cost').value,
        stock: document.getElementById('prd-stock').value,
        minStock: document.getElementById('prd-min').value,
        active: document.getElementById('prd-active').checked
      });
      if (!res.ok) {
        UI.showToast(res.error, 'danger');
        return;
      }
      UI.closeModal();
      UI.showToast('Produk berjaya disimpan!', 'success');
    };
  }

  function openRestockModal(productId) {
    const prod = S.store.state.products.find(p => p.id === productId);
    if (!prod) return;
    UI.openModal(`
      <div class="modal-header">
        <h3>Tambah Stok — ${S.escapeHtml(prod.name)}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <p class="muted" style="margin:0;">Baki stok semasa: <strong>${prod.stock}</strong></p>
      <div class="field">
        <label for="restock-qty">Kuantiti Tambahan (+)</label>
        <input id="restock-qty" type="number" step="1" value="20" />
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" id="rs-cancel">Batal</button>
        <button type="button" class="btn btn-primary" id="rs-save">Kemaskini Stok</button>
      </div>
    `);
    document.getElementById('modal-close-btn').onclick = UI.closeModal;
    document.getElementById('rs-cancel').onclick = UI.closeModal;
    document.getElementById('rs-save').onclick = () => {
      S.restockProduct(productId, document.getElementById('restock-qty').value);
      UI.closeModal();
      UI.showToast(`Stok "${prod.name}" dikemaskini.`, 'success');
    };
  }

  function openStaffModal(staffId) {
    const st = staffId ? S.store.state.staff.find(s => s.id === staffId) : null;
    UI.openModal(`
      <div class="modal-header">
        <h3>${st ? 'Kemaskini Pekerja' : S.escapeHtml(S.t('addStaff'))}</h3>
        <button type="button" class="btn btn-xs btn-ghost" id="modal-close-btn">✕</button>
      </div>
      <form id="boss-staff-form" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="stf-name">Nama Penuh</label>
          <input id="stf-name" type="text" value="${S.escapeHtml(st ? st.name : '')}" required />
        </div>
        <div class="field">
          <label for="stf-role">Peranan / Jawatan</label>
          <input id="stf-role" type="text" value="${S.escapeHtml(st ? st.role : 'Pekerja Kaunter')}" required />
        </div>
        <div class="field">
          <label for="stf-phone">No. Telefon</label>
          <input id="stf-phone" type="tel" value="${S.escapeHtml(st ? st.phone : '')}" />
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" id="stf-cancel">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Pekerja</button>
        </div>
      </form>
    `);
    document.getElementById('modal-close-btn').onclick = UI.closeModal;
    document.getElementById('stf-cancel').onclick = UI.closeModal;
    document.getElementById('boss-staff-form').onsubmit = e => {
      e.preventDefault();
      const res = S.saveStaff({
        id: st ? st.id : null,
        name: document.getElementById('stf-name').value,
        role: document.getElementById('stf-role').value,
        phone: document.getElementById('stf-phone').value
      });
      if (!res.ok) {
        UI.showToast(res.error, 'danger');
        return;
      }
      UI.closeModal();
      UI.showToast('Maklumat pekerja disimpan.', 'success');
    };
  }

  function renderBossView() {
    document.getElementById('boss-lock-screen').classList.toggle('hidden', isUnlocked);
    document.getElementById('boss-unlocked').classList.toggle('hidden', !isUnlocked);
    if (!isUnlocked) return;

    renderSubtabs();
    const analytics = S.getBossAnalytics(dateRange);
    const contentEl = document.getElementById('boss-tab-content');

    if (activeTab === 'overview') contentEl.innerHTML = renderOverviewTab(analytics);
    else if (activeTab === 'staff') contentEl.innerHTML = renderStaffTab(analytics);
    else if (activeTab === 'transactions') contentEl.innerHTML = renderTransactionsTab(analytics);
    else if (activeTab === 'inventory') contentEl.innerHTML = renderInventoryTab();
    else if (activeTab === 'expenses') contentEl.innerHTML = renderExpensesAuditTab(analytics);
    else if (activeTab === 'settings') contentEl.innerHTML = renderSettingsTab();

    bindDynamicTabEvents();
  }

  function bindDynamicTabEvents() {
    const contentEl = document.getElementById('boss-tab-content');

    contentEl.querySelectorAll('[data-jump-tab]').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.jumpTab;
        renderBossView();
      };
    });

    contentEl.querySelectorAll('[data-quick-restock]').forEach(btn => {
      btn.onclick = () => {
        S.restockProduct(btn.dataset.quickRestock, 10);
        UI.showToast('Stok ditambah +10.', 'success');
      };
    });

    const addStaffBtn = document.getElementById('btn-boss-add-staff');
    if (addStaffBtn) addStaffBtn.onclick = () => openStaffModal(null);

    contentEl.querySelectorAll('[data-edit-staff]').forEach(btn => {
      btn.onclick = () => openStaffModal(btn.dataset.editStaff);
    });
    contentEl.querySelectorAll('[data-toggle-staff]').forEach(btn => {
      btn.onclick = () => S.toggleStaffActive(btn.dataset.toggleStaff);
    });

    const txFilterEl = document.getElementById('boss-tx-filter');
    if (txFilterEl) txFilterEl.onchange = e => { txFilter = e.target.value; renderBossView(); };
    const txSearchEl = document.getElementById('boss-tx-search');
    if (txSearchEl) {
      txSearchEl.oninput = e => {
        txSearch = e.target.value;
        renderBossView();
        const f = document.getElementById('boss-tx-search');
        if (f) { f.focus(); f.setSelectionRange(txSearch.length, txSearch.length); }
      };
    }

    contentEl.querySelectorAll('[data-boss-receipt]').forEach(btn => {
      btn.onclick = () => {
        const order = S.store.state.orders.find(o => o.id === btn.dataset.bossReceipt);
        if (order) UI.openReceiptModal(order);
      };
    });
    contentEl.querySelectorAll('[data-boss-settle]').forEach(btn => {
      btn.onclick = () => UI.openSettlePaymentModal(btn.dataset.bossSettle);
    });
    contentEl.querySelectorAll('[data-boss-void]').forEach(btn => {
      btn.onclick = () => UI.openVoidModal(btn.dataset.bossVoid);
    });

    const invSearchEl = document.getElementById('boss-inv-search');
    if (invSearchEl) {
      invSearchEl.oninput = e => {
        invSearch = e.target.value;
        renderBossView();
        const f = document.getElementById('boss-inv-search');
        if (f) { f.focus(); f.setSelectionRange(invSearch.length, invSearch.length); }
      };
    }
    const addProdBtn = document.getElementById('btn-boss-add-product');
    if (addProdBtn) addProdBtn.onclick = () => openProductModal(null);
    contentEl.querySelectorAll('[data-edit-prod]').forEach(btn => {
      btn.onclick = () => openProductModal(btn.dataset.editProd);
    });
    contentEl.querySelectorAll('[data-restock-prod]').forEach(btn => {
      btn.onclick = () => openRestockModal(btn.dataset.restockProd);
    });

    const addExpBtn = document.getElementById('btn-boss-add-expense');
    if (addExpBtn) {
      addExpBtn.onclick = () => document.getElementById('btn-quick-expense').click();
    }

    const bizForm = document.getElementById('settings-biz-form');
    if (bizForm) {
      bizForm.onsubmit = e => {
        e.preventDefault();
        S.updateSettings({
          businessName: document.getElementById('set-biz-name').value.trim(),
          businessAddress: document.getElementById('set-biz-addr').value.trim(),
          businessPhone: document.getElementById('set-biz-phone').value.trim(),
          receiptFooter: document.getElementById('set-biz-footer').value.trim()
        });
        UI.showToast('Maklumat kedai disimpan!', 'success');
      };
    }

    const taxForm = document.getElementById('settings-tax-form');
    if (taxForm) {
      taxForm.onsubmit = e => {
        e.preventDefault();
        const newPin = document.getElementById('set-boss-pin').value.trim();
        if (newPin.length < 4) {
          UI.showToast('PIN sekurang-kurangnya 4 aksara.', 'danger');
          return;
        }
        S.updateSettings({
          sstEnabled: document.getElementById('set-sst-enabled').checked,
          sstRate: Number(document.getElementById('set-sst-rate').value) || 0,
          serviceChargeRate: Number(document.getElementById('set-svc-rate').value) || 0,
          defaultDeliveryFee: Number(document.getElementById('set-deliv-fee').value) || 0,
          bossPin: newPin
        });
        UI.showToast('Tetapan cukai & PIN dikemaskini!', 'success');
      };
    }

    const expSalesBtn = document.getElementById('btn-exp-sales-csv');
    if (expSalesBtn) expSalesBtn.onclick = () => S.exportCsv('sales');
    const expProdBtn = document.getElementById('btn-exp-prod-csv');
    if (expProdBtn) expProdBtn.onclick = () => S.exportCsv('products');
    const backupBtn = document.getElementById('btn-backup-json');
    if (backupBtn) backupBtn.onclick = () => S.exportBackupJson();
    const restoreInp = document.getElementById('input-restore-json');
    if (restoreInp) {
      restoreInp.onchange = e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
          const res = S.importBackupJson(ev.target.result);
          UI.showToast(res.ok ? 'Backup JSON berjaya dipulihkan!' : res.error, res.ok ? 'success' : 'danger');
        };
        reader.readAsText(file);
      };
    }
    const resetDemoBtn = document.getElementById('btn-reset-demo');
    if (resetDemoBtn) {
      resetDemoBtn.onclick = () => {
        S.resetDemoData();
        UI.showToast('Data demo dimuat semula.', 'amber');
      };
    }
    const freshBtn = document.getElementById('btn-start-fresh');
    if (freshBtn) {
      freshBtn.onclick = () => {
        S.startFreshStore();
        UI.showToast('Semua transaksi dikosongkan. Sedia untuk rekod baharu!', 'success');
      };
    }
  }

  function bindBossEvents() {
    document.getElementById('boss-pin-form').addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('boss-pin-input');
      const err = document.getElementById('boss-pin-error');
      const expected = String(S.store.state.settings.bossPin || '1234');
      if (input.value.trim() === expected) {
        isUnlocked = true;
        input.value = '';
        err.classList.add('hidden');
        renderBossView();
      } else {
        err.textContent = S.t('wrongPin');
        err.classList.remove('hidden');
      }
    });

    document.getElementById('btn-lock-boss').addEventListener('click', () => {
      isUnlocked = false;
      renderBossView();
    });

    document.getElementById('boss-subtabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-boss-tab]');
      if (!btn) return;
      activeTab = btn.dataset.bossTab;
      renderBossView();
    });

    document.getElementById('boss-range-select').addEventListener('change', e => {
      dateRange = e.target.value;
      renderBossView();
    });
  }

  window.BOSS_UI = {
    bindBossEvents,
    renderBossView
  };
})();
