(function () {
  function isoAtOffset(daysOffset, hour, minute) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  }

  function localDateKey(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function buildSeedState() {
    const todayKey = localDateKey(new Date());
    const products = [
      { id: 'P001', sku: 'MKN-01', name: 'Nasi Lemak Ayam Berempah', category: 'Makanan', price: 12.90, cost: 5.80, stock: 34, minStock: 10, active: true },
      { id: 'P002', sku: 'MKN-02', name: 'Mee Goreng Mamak Special', category: 'Makanan', price: 10.50, cost: 4.30, stock: 26, minStock: 8, active: true },
      { id: 'P003', sku: 'MKN-03', name: 'Nasi Ayam Hainan Panggang', category: 'Makanan', price: 13.50, cost: 6.20, stock: 4, minStock: 8, active: true },
      { id: 'P004', sku: 'MKN-04', name: 'Roti Bakar Kaya Butter', category: 'Snek', price: 5.50, cost: 1.90, stock: 42, minStock: 10, active: true },
      { id: 'P005', sku: 'MKN-05', name: 'Karipap Pusing (3 pcs)', category: 'Snek', price: 4.80, cost: 1.80, stock: 3, minStock: 10, active: true },
      { id: 'P006', sku: 'MIN-01', name: 'Kopi O Kaw Ais', category: 'Minuman', price: 4.20, cost: 1.10, stock: 68, minStock: 15, active: true },
      { id: 'P007', sku: 'MIN-02', name: 'Teh Tarik Madu', category: 'Minuman', price: 4.80, cost: 1.35, stock: 54, minStock: 15, active: true },
      { id: 'P008', sku: 'MIN-03', name: 'Matcha Latte Sejuk', category: 'Minuman', price: 9.90, cost: 3.40, stock: 19, minStock: 6, active: true },
      { id: 'P009', sku: 'MIN-04', name: 'Air Mineral 500ml', category: 'Minuman', price: 2.50, cost: 0.85, stock: 0, minStock: 12, active: true },
      { id: 'P010', sku: 'CMB-01', name: 'Set Kombo Tengahari (Nasi + Teh)', category: 'Kombo', price: 15.90, cost: 6.90, stock: 22, minStock: 8, active: true },
      { id: 'P011', sku: 'ADD-01', name: 'Telur Mata / Dadar', category: 'Tambahan', price: 2.00, cost: 0.65, stock: 48, minStock: 15, active: true },
      { id: 'P012', sku: 'ADD-02', name: 'Sambal Extra Pack', category: 'Tambahan', price: 1.50, cost: 0.45, stock: 30, minStock: 10, active: true }
    ];

    const staff = [
      { id: 'STF-01', name: 'Aiman Hakim', role: 'Juruwang Utama', phone: '012-3456789', active: true },
      { id: 'STF-02', name: 'Siti Nurhaliza', role: 'Pekerja Kaunter', phone: '013-8871234', active: true },
      { id: 'STF-03', name: 'Farid Kamil', role: 'Penyelia Shift', phone: '019-2239876', active: true }
    ];

    const orders = [
      {
        id: 'ORD-1001',
        receiptNo: `INV-${todayKey.replace(/-/g, '')}-001`,
        createdAt: isoAtOffset(0, 9, 15),
        staffId: 'STF-01',
        staffName: 'Aiman Hakim',
        orderType: 'dine_in',
        tableOrQueue: 'Meja 02',
        customerName: 'En. Razak',
        customerPhone: '012-9981122',
        notes: 'Kopi kurang manis',
        items: [
          { productId: 'P001', sku: 'MKN-01', name: 'Nasi Lemak Ayam Berempah', qty: 2, price: 12.90, cost: 5.80, itemDiscount: 0, note: '' },
          { productId: 'P006', sku: 'MIN-01', name: 'Kopi O Kaw Ais', qty: 2, price: 4.20, cost: 1.10, itemDiscount: 0, note: 'Kurang manis' }
        ],
        subtotal: 34.20,
        discountType: 'rm',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 0,
        total: 34.20,
        totalCost: 13.80,
        paymentMethod: 'qr',
        paymentStatus: 'paid',
        amountPaid: 34.20,
        changeDue: 0,
        status: 'completed',
        voidReason: ''
      },
      {
        id: 'ORD-1002',
        receiptNo: `INV-${todayKey.replace(/-/g, '')}-002`,
        createdAt: isoAtOffset(0, 11, 40),
        staffId: 'STF-02',
        staffName: 'Siti Nurhaliza',
        orderType: 'takeaway',
        tableOrQueue: 'Q-08',
        customerName: 'Pn. Liyana',
        customerPhone: '017-4458899',
        notes: 'Asingkan sambal',
        items: [
          { productId: 'P010', sku: 'CMB-01', name: 'Set Kombo Tengahari (Nasi + Teh)', qty: 3, price: 15.90, cost: 6.90, itemDiscount: 0, note: 'Asing kuah' },
          { productId: 'P005', sku: 'MKN-05', name: 'Karipap Pusing (3 pcs)', qty: 1, price: 4.80, cost: 1.80, itemDiscount: 0, note: '' }
        ],
        subtotal: 52.50,
        discountType: 'rm',
        discountValue: 2.50,
        discountAmount: 2.50,
        discountReason: 'Pelanggan tetap kombo',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 0,
        total: 50.00,
        totalCost: 22.50,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        amountPaid: 100.00,
        changeDue: 50.00,
        status: 'completed',
        voidReason: ''
      },
      {
        id: 'ORD-1003',
        receiptNo: `INV-${todayKey.replace(/-/g, '')}-003`,
        createdAt: isoAtOffset(0, 12, 55),
        staffId: 'STF-01',
        staffName: 'Aiman Hakim',
        orderType: 'delivery',
        tableOrQueue: 'COD-01',
        customerName: 'Klinik Harmoni',
        customerPhone: '019-7712345',
        notes: 'Hantar ke kaunter klinik depan',
        items: [
          { productId: 'P003', sku: 'MKN-03', name: 'Nasi Ayam Hainan Panggang', qty: 4, price: 13.50, cost: 6.20, itemDiscount: 0, note: '' },
          { productId: 'P008', sku: 'MIN-03', name: 'Matcha Latte Sejuk', qty: 2, price: 9.90, cost: 3.40, itemDiscount: 0, note: '' }
        ],
        subtotal: 73.80,
        discountType: 'rm',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 5.00,
        total: 78.80,
        totalCost: 31.60,
        paymentMethod: 'pending',
        paymentStatus: 'unpaid',
        amountPaid: 0,
        changeDue: 0,
        status: 'ready',
        voidReason: ''
      },
      {
        id: 'ORD-1004',
        receiptNo: `INV-${todayKey.replace(/-/g, '')}-004`,
        createdAt: isoAtOffset(0, 13, 20),
        staffId: 'STF-02',
        staffName: 'Siti Nurhaliza',
        orderType: 'dine_in',
        tableOrQueue: 'Meja 07',
        customerName: 'Pelanggan Meja 7',
        customerPhone: '',
        notes: 'Tersalah key-in menu',
        items: [
          { productId: 'P002', sku: 'MKN-02', name: 'Mee Goreng Mamak Special', qty: 1, price: 10.50, cost: 4.30, itemDiscount: 0, note: '' }
        ],
        subtotal: 10.50,
        discountType: 'rm',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 0,
        total: 10.50,
        totalCost: 4.30,
        paymentMethod: 'cash',
        paymentStatus: 'void',
        amountPaid: 0,
        changeDue: 0,
        status: 'void',
        voidReason: 'Pelanggan tukar kepada Nasi Lemak sebelum masak'
      },
      {
        id: 'ORD-1005',
        receiptNo: `INV-${todayKey.replace(/-/g, '')}-005`,
        createdAt: isoAtOffset(0, 14, 10),
        staffId: 'STF-01',
        staffName: 'Aiman Hakim',
        orderType: 'dine_in',
        tableOrQueue: 'Meja 05',
        customerName: 'Keluarga Pn. Nora',
        customerPhone: '011-3344556',
        notes: 'Sedang makan, bayar selepas selesai',
        items: [
          { productId: 'P001', sku: 'MKN-01', name: 'Nasi Lemak Ayam Berempah', qty: 2, price: 12.90, cost: 5.80, itemDiscount: 0, note: '' },
          { productId: 'P007', sku: 'MIN-02', name: 'Teh Tarik Madu', qty: 2, price: 4.80, cost: 1.35, itemDiscount: 0, note: '' }
        ],
        subtotal: 35.40,
        discountType: 'rm',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 0,
        total: 35.40,
        totalCost: 14.30,
        paymentMethod: 'pending',
        paymentStatus: 'unpaid',
        amountPaid: 0,
        changeDue: 0,
        status: 'hold',
        voidReason: ''
      },
      {
        id: 'ORD-0998',
        receiptNo: 'INV-SEMALAM-018',
        createdAt: isoAtOffset(-1, 13, 15),
        staffId: 'STF-03',
        staffName: 'Farid Kamil',
        orderType: 'dine_in',
        tableOrQueue: 'Meja 01',
        customerName: 'En. Daniel',
        customerPhone: '',
        notes: '',
        items: [
          { productId: 'P001', sku: 'MKN-01', name: 'Nasi Lemak Ayam Berempah', qty: 3, price: 12.90, cost: 5.80, itemDiscount: 0, note: '' },
          { productId: 'P008', sku: 'MIN-03', name: 'Matcha Latte Sejuk', qty: 3, price: 9.90, cost: 3.40, itemDiscount: 0, note: '' }
        ],
        subtotal: 68.40,
        discountType: 'rm',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 0,
        total: 68.40,
        totalCost: 27.60,
        paymentMethod: 'card',
        paymentStatus: 'paid',
        amountPaid: 68.40,
        changeDue: 0,
        status: 'completed',
        voidReason: ''
      },
      {
        id: 'ORD-0999',
        receiptNo: 'INV-SEMALAM-019',
        createdAt: isoAtOffset(-1, 17, 45),
        staffId: 'STF-02',
        staffName: 'Siti Nurhaliza',
        orderType: 'takeaway',
        tableOrQueue: 'Q-14',
        customerName: 'Cik Hana',
        customerPhone: '018-6654321',
        notes: '',
        items: [
          { productId: 'P004', sku: 'MKN-04', name: 'Roti Bakar Kaya Butter', qty: 4, price: 5.50, cost: 1.90, itemDiscount: 0, note: '' },
          { productId: 'P007', sku: 'MIN-02', name: 'Teh Tarik Madu', qty: 4, price: 4.80, cost: 1.35, itemDiscount: 0, note: '' }
        ],
        subtotal: 41.20,
        discountType: 'rm',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 0,
        total: 41.20,
        totalCost: 13.00,
        paymentMethod: 'ewallet',
        paymentStatus: 'paid',
        amountPaid: 41.20,
        changeDue: 0,
        status: 'completed',
        voidReason: ''
      },
      {
        id: 'ORD-0995',
        receiptNo: 'INV-LALU-011',
        createdAt: isoAtOffset(-2, 12, 30),
        staffId: 'STF-01',
        staffName: 'Aiman Hakim',
        orderType: 'dine_in',
        tableOrQueue: 'Meja 03',
        customerName: 'Tetamu Korporat',
        customerPhone: '',
        notes: '',
        items: [
          { productId: 'P010', sku: 'CMB-01', name: 'Set Kombo Tengahari (Nasi + Teh)', qty: 5, price: 15.90, cost: 6.90, itemDiscount: 0, note: '' }
        ],
        subtotal: 79.50,
        discountType: 'rm',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        sstAmount: 0,
        serviceCharge: 0,
        deliveryFee: 0,
        total: 79.50,
        totalCost: 34.50,
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        amountPaid: 80.00,
        changeDue: 0.50,
        status: 'completed',
        voidReason: ''
      }
    ];

    const shifts = [
      {
        id: 'SHF-100',
        staffId: 'STF-03',
        staffName: 'Farid Kamil',
        openedAt: isoAtOffset(-1, 8, 30),
        closedAt: isoAtOffset(-1, 20, 0),
        openingCash: 200.00,
        cashSales: 145.00,
        cashExpenses: 25.00,
        expectedCash: 320.00,
        countedCash: 318.00,
        variance: -2.00,
        notes: 'Kurang RM2 baki syiling',
        status: 'closed'
      },
      {
        id: 'SHF-101',
        staffId: 'STF-01',
        staffName: 'Aiman Hakim',
        openedAt: isoAtOffset(0, 8, 30),
        closedAt: null,
        openingCash: 250.00,
        cashSales: 50.00,
        cashExpenses: 18.00,
        expectedCash: 282.00,
        countedCash: null,
        variance: null,
        notes: 'Shift pagi aktif',
        status: 'open'
      }
    ];

    const expenses = [
      {
        id: 'EXP-201',
        createdAt: isoAtOffset(0, 10, 5),
        category: 'Bahan Mentah',
        description: 'Beli ais kiub 3 beg & limau nipis',
        amount: 18.00,
        paidFromDrawer: true,
        staffId: 'STF-01',
        staffName: 'Aiman Hakim'
      },
      {
        id: 'EXP-200',
        createdAt: isoAtOffset(-1, 16, 20),
        category: 'Pembungkusan',
        description: 'Bekas plastik & sudu bungkus',
        amount: 25.00,
        paidFromDrawer: true,
        staffId: 'STF-03',
        staffName: 'Farid Kamil'
      }
    ];

    const auditLogs = [
      {
        id: 'AUD-301',
        createdAt: isoAtOffset(0, 8, 30),
        actor: 'Aiman Hakim',
        action: 'SHIFT_OPEN',
        detail: 'Buka shift kaunter dengan modal tunai RM 250.00'
      },
      {
        id: 'AUD-302',
        createdAt: isoAtOffset(0, 11, 40),
        actor: 'Siti Nurhaliza',
        action: 'DISCOUNT_APPLIED',
        detail: 'Diskaun RM 2.50 pada INV-...-002 (Sebab: Pelanggan tetap kombo)'
      },
      {
        id: 'AUD-303',
        createdAt: isoAtOffset(0, 13, 22),
        actor: 'Siti Nurhaliza',
        action: 'ORDER_VOID',
        detail: 'Batalkan INV-...-004 (RM 10.50) — Sebab: Pelanggan tukar kepada Nasi Lemak sebelum masak'
      },
      {
        id: 'AUD-304',
        createdAt: isoAtOffset(-1, 20, 0),
        actor: 'Farid Kamil',
        action: 'SHIFT_CLOSE',
        detail: 'Tutup shift: Dijangka RM 320.00, Dikira RM 318.00 (Varians: -RM 2.00)'
      }
    ];

    const settings = {
      businessName: 'Warung & Kopitiam Harmoni',
      businessAddress: 'No. 18, Jalan Niaga 2, 43000 Kajang, Selangor',
      businessPhone: '03-8733 4455',
      receiptFooter: 'Terima kasih kerana menyokong perniagaan kami! Simpan resit ini sebagai rujukan.',
      sstEnabled: false,
      sstRate: 6,
      serviceChargeRate: 0,
      defaultDeliveryFee: 5.00,
      bossPin: '1234',
      currency: 'RM',
      language: 'ms'
    };

    return {
      version: 1,
      initialized: true,
      activeStaffId: 'STF-01',
      products,
      staff,
      orders,
      shifts,
      expenses,
      auditLogs,
      settings
    };
  }

  function buildBlankState(prevSettings) {
    const s = prevSettings ? Object.assign({}, prevSettings) : buildSeedState().settings;
    return {
      version: 1,
      initialized: true,
      activeStaffId: 'STF-01',
      products: buildSeedState().products.map(p => Object.assign({}, p)),
      staff: buildSeedState().staff.map(st => Object.assign({}, st)),
      orders: [],
      shifts: [],
      expenses: [],
      auditLogs: [{
        id: 'AUD-INIT',
        createdAt: new Date().toISOString(),
        actor: 'Majikan',
        action: 'SYSTEM_RESET',
        detail: 'Rekod transaksi dikosongkan untuk mula kedai baharu'
      }],
      settings: s
    };
  }

  window.POS_SEED = {
    buildSeedState,
    buildBlankState,
    localDateKey
  };
})();
