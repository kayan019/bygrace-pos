/**
 * Bygrace Electronics Shop - POS Database & State Layer
 * Multi-location inventory (shops & stores), stock transfers,
 * cartons/packets/pieces conversions, cashbook, role-based users, backups.
 */

const STORAGE_KEYS = {
    ITEMS: 'bygrace_items',
    LOCATIONS: 'bygrace_locations',
    TRANSFERS: 'bygrace_transfers',
    ACTIVE_LOCATION: 'bygrace_active_location',
    SALES: 'bygrace_sales',
    RETURNS: 'bygrace_returns',
    CUSTOMERS: 'bygrace_customers',
    USERS: 'bygrace_users',
    CASHBOOK: 'bygrace_cashbook',
    STOCK_AUDITS: 'bygrace_stock_audits',
    SUPPLIERS: 'bygrace_suppliers',
    PURCHASES: 'bygrace_purchases',
    DAMAGED_STOCK: 'bygrace_damaged_stock',
    RECONCILIATIONS: 'bygrace_reconciliations',
    APPROVAL_REQUESTS: 'bygrace_approval_requests',
    PROFORMAS: 'bygrace_proformas',
    DELIVERY_NOTES: 'bygrace_delivery_notes',
    SYNC_QUEUE: 'bygrace_sync_queue',
    SYNC_AUDIT_LOG: 'bygrace_sync_audit_log',
    PENDING_ORDERS: 'bygrace_pending_orders',
    OFFLINE_MODE: 'bygrace_offline_mode',
    OFFLINE_DEVICE_ID: 'bygrace_device_id',
    SMS_LOG: 'bygrace_sms_log',
    SETTINGS: 'bygrace_settings',
    CURRENT_USER: 'bygrace_current_user'
};

const DEFAULT_SUPPLIERS = [
    {
        id: 'sup-1',
        name: 'Master Electronics Imports Ltd',
        contactPerson: 'Mr. Chen / Kevin Kamau',
        phone: '0722100200',
        email: 'sales@masterelectronics.co.ke',
        location: 'Industrial Area, Commercial Street, Nairobi',
        paymentTerms: '30 Days Net',
        currentBalance: 85000,
        notes: 'Main importer for LED bulbs, globes and heavy switches.'
    },
    {
        id: 'sup-2',
        name: 'Crown Lighting & Cables Kenya',
        contactPerson: 'Peter Ouma',
        phone: '0733500600',
        email: 'orders@crownlighting.co.ke',
        location: 'Enterprise Road, Shed 14',
        paymentTerms: '14 Days Net',
        currentBalance: 42000,
        notes: 'Supplies wiring cables, 4-way extensions, and 13A double sockets.'
    },
    {
        id: 'sup-3',
        name: 'SoundWave Audio & Radios Distributors',
        contactPerson: 'Hassan Mohamed',
        phone: '0711800900',
        email: 'hassan@soundwave.co.ke',
        location: 'Eastleigh Section 1, Plaza B',
        paymentTerms: 'Cash on Delivery (7 Days)',
        currentBalance: 0,
        notes: 'Bluetooth boomboxes, portable radios, and trolley party speakers.'
    }
];

const DEFAULT_DAMAGED_STOCK = [
    {
        id: 'DMG-001',
        date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
        time: '02:15 PM',
        locationId: 'loc-1',
        locationName: 'Main Store / Central Warehouse',
        itemId: 'item-002',
        itemCode: 'BLB-09W',
        itemName: 'LED Bulb 9W Pin/Screw (E27/B22)',
        unit: 'pcs',
        qty: 4,
        costPrice: 65,
        totalLoss: 260,
        reasonType: 'Transit Damage',
        explanation: 'Crushed cartons on shipment from Mombasa port',
        recordedBy: 'David Mwangi',
        status: 'quarantined'
    },
    {
        id: 'DMG-002',
        date: new Date().toISOString().split('T')[0],
        time: '10:45 AM',
        locationId: 'loc-2',
        locationName: 'Main Shop (Stall G-14)',
        itemId: 'item-010',
        itemCode: 'SPK-BT10W',
        itemName: 'Waterproof Portable BT Speaker 10W (TG-113)',
        unit: 'pcs',
        qty: 1,
        costPrice: 550,
        totalLoss: 550,
        reasonType: 'Manufacturer Faulty / Defective',
        explanation: 'Faulty USB charging port straight out of the sealed box',
        recordedBy: 'John Otieno',
        status: 'quarantined'
    }
];

const DEFAULT_RECONCILIATIONS = [
    {
        id: 'REC-SH-001',
        date: new Date().toISOString().split('T')[0],
        time: '08:00 AM',
        locationId: 'loc-2',
        locationName: 'Main Shop (Stall G-14)',
        shift: 'Morning Opening',
        cashierId: 'usr-3',
        cashierName: 'John Otieno',
        openingCash: 25000,
        expectedClosingCash: 25000,
        actualCountedCash: 25000,
        variance: 0,
        mpesaExpected: 0,
        mpesaActual: 0,
        mpesaVariance: 0,
        explanation: 'Shift opening float verified accurate in drawer',
        status: 'verified'
    }
];

const DEFAULT_SETTINGS = {
    shopName: 'Bygrace Electronics Shop',
    tagline: 'Wholesale & Retail Dealers in Quality Electronics & Electrical Accessories',
    phone: '+254 712 345 678 / +254 798 765 432',
    address: 'Electronics Plaza, Stall G-14, Commercial Street',
    currency: 'KES',
    receiptFooter: 'Thank you for choosing Bygrace Electronics! Warranty claims must be accompanied by this receipt within 7 days. Sealed goods returned within 3 days in original condition.',
    cashBalance: 25000,
    bankBalance: 185000,
    inactivityMinutes: 15,
    printerName: 'Thermal 80mm Receipt Printer',
    paperWidth: '80mm'
};

const DEFAULT_LOCATIONS = [
    {
        id: 'loc-1',
        name: 'Main Store',
        type: 'store', // 'store' | 'shop'
        code: 'STORE-01',
        address: 'Warehouse Hub G-02, Industrial Wing',
        phone: '0712345678',
        printerName: 'Store Dispatch Thermal 80mm',
        active: true
    },
    {
        id: 'loc-2',
        name: 'Main Shop (Stall G-14)',
        type: 'shop',
        code: 'SHOP-01',
        address: 'Electronics Plaza, Stall G-14, Commercial Street',
        phone: '0722114455',
        printerName: 'Counter 1 POS Thermal 80mm',
        active: true
    },
    {
        id: 'loc-3',
        name: 'second store',
        type: 'store',
        code: 'SHOP-02',
        address: 'City Center Mall, 2nd Floor, Room 204',
        phone: '0733998877',
        printerName: 'CBD Branch Thermal 80mm',
        active: true
    }
];

const DEFAULT_USERS = [
    {
        id: 'usr-1',
        name: 'Willy Njogu (Administrator)',
        username: 'admin',
        pin: '1234',
        role: 'admin', // admin | manager | supervisor | salesperson | storekeeper | cashier
        phone: '0712345678',
        active: true,
        createdAt: '2026-01-01T08:00:00Z'
    },
    {
        id: 'usr-6',
        name: 'Sarah Njeri (Manager)',
        username: 'sarah',
        pin: '6789',
        role: 'manager',
        phone: '0711223344',
        active: true,
        createdAt: '2026-01-10T08:00:00Z'
    },
    {
        id: 'usr-2',
        name: 'David Mwangi',
        username: 'david',
        pin: '2345',
        role: 'supervisor',
        phone: '0722114455',
        active: true,
        createdAt: '2026-01-15T08:00:00Z'
    },
    {
        id: 'usr-3',
        name: 'John Otieno',
        username: 'john',
        pin: '3456',
        role: 'salesperson',
        phone: '0733998877',
        active: true,
        createdAt: '2026-02-01T08:00:00Z'
    },
    {
        id: 'usr-4',
        name: 'Mary Achieng',
        username: 'mary',
        pin: '4567',
        role: 'cashier',
        phone: '0755443322',
        active: true,
        createdAt: '2026-02-10T08:00:00Z'
    },
    {
        id: 'usr-5',
        name: 'Peter Kamau',
        username: 'peter',
        pin: '5678',
        role: 'storekeeper',
        phone: '0766554433',
        active: true,
        createdAt: '2026-02-12T08:00:00Z'
    }
];

const DEFAULT_ITEMS = [
    // Bulbs with different watts
    {
        id: 'item-001',
        code: 'BLB-05W',
        name: 'LED Bulb 5W Pin/Screw (E27/B22)',
        category: 'Bulbs & Globes',
        wattage: '5W',
        piecesPerCtn: 100,
        piecesPerPkt: 10,
        costPricePcs: 45,
        retailPricePcs: 80,
        wholesalePricePcs: 60,
        retailPricePkt: 750,
        wholesalePricePkt: 580,
        retailPriceCtn: 7000,
        wholesalePriceCtn: 5500,
        stocks: { 'loc-1': 250, 'loc-2': 100, 'loc-3': 30 },
        stockPieces: 380,
        minStockAlert: 50
    },
    {
        id: 'item-002',
        code: 'BLB-09W',
        name: 'LED Bulb 9W Pin/Screw (E27/B22)',
        category: 'Bulbs & Globes',
        wattage: '9W',
        piecesPerCtn: 100,
        piecesPerPkt: 10,
        costPricePcs: 65,
        retailPricePcs: 120,
        wholesalePricePcs: 90,
        retailPricePkt: 1100,
        wholesalePricePkt: 850,
        retailPriceCtn: 10500,
        wholesalePriceCtn: 8000,
        stocks: { 'loc-1': 350, 'loc-2': 120, 'loc-3': 50 },
        stockPieces: 520,
        minStockAlert: 50
    },
    {
        id: 'item-003',
        code: 'BLB-12W',
        name: 'LED Bulb 12W Energy Saver',
        category: 'Bulbs & Globes',
        wattage: '12W',
        piecesPerCtn: 100,
        piecesPerPkt: 10,
        costPricePcs: 90,
        retailPricePcs: 160,
        wholesalePricePcs: 125,
        retailPricePkt: 1500,
        wholesalePricePkt: 1200,
        retailPriceCtn: 14000,
        wholesalePriceCtn: 11500,
        stocks: { 'loc-1': 160, 'loc-2': 60, 'loc-3': 20 },
        stockPieces: 240,
        minStockAlert: 40
    },
    {
        id: 'item-004',
        code: 'BLB-18W',
        name: 'LED Bulb 18W High Output',
        category: 'Bulbs & Globes',
        wattage: '18W',
        piecesPerCtn: 50,
        piecesPerPkt: 5,
        costPricePcs: 140,
        retailPricePcs: 250,
        wholesalePricePcs: 190,
        retailPricePkt: 1200,
        wholesalePricePkt: 900,
        retailPriceCtn: 11500,
        wholesalePriceCtn: 9000,
        stocks: { 'loc-1': 75, 'loc-2': 30, 'loc-3': 10 },
        stockPieces: 115,
        minStockAlert: 25
    },
    {
        id: 'item-005',
        code: 'GLB-50W',
        name: 'Heavy Industrial LED Globe 50W',
        category: 'Bulbs & Globes',
        wattage: '50W',
        piecesPerCtn: 24,
        piecesPerPkt: 1,
        costPricePcs: 450,
        retailPricePcs: 750,
        wholesalePricePcs: 580,
        retailPricePkt: 750,
        wholesalePricePkt: 580,
        retailPriceCtn: 16800,
        wholesalePriceCtn: 13500,
        stocks: { 'loc-1': 32, 'loc-2': 12, 'loc-3': 4 },
        stockPieces: 48,
        minStockAlert: 12
    },
    {
        id: 'item-006',
        code: 'GLB-100W',
        name: 'Super High Power LED Globe 100W',
        category: 'Bulbs & Globes',
        wattage: '100W',
        piecesPerCtn: 12,
        piecesPerPkt: 1,
        costPricePcs: 900,
        retailPricePcs: 1500,
        wholesalePricePcs: 1200,
        retailPricePkt: 1500,
        wholesalePricePkt: 1200,
        retailPriceCtn: 17000,
        wholesalePriceCtn: 14000,
        stocks: { 'loc-1': 12, 'loc-2': 4, 'loc-3': 2 },
        stockPieces: 18,
        minStockAlert: 6
    },
    // Radios
    {
        id: 'item-007',
        code: 'RAD-SOLAR01',
        name: 'G-Tide Solar 4-Band FM/AM/SW Radio + Flashlight',
        category: 'Radios',
        wattage: '-',
        piecesPerCtn: 30,
        piecesPerPkt: 1,
        costPricePcs: 850,
        retailPricePcs: 1400,
        wholesalePricePcs: 1100,
        retailPricePkt: 1400,
        wholesalePricePkt: 1100,
        retailPriceCtn: 39000,
        wholesalePriceCtn: 32000,
        stocks: { 'loc-1': 45, 'loc-2': 15, 'loc-3': 5 },
        stockPieces: 65,
        minStockAlert: 10
    },
    {
        id: 'item-008',
        code: 'RAD-POCK02',
        name: 'Mini Pocket FM/AM Portable Radio with Earphone',
        category: 'Radios',
        wattage: '-',
        piecesPerCtn: 100,
        piecesPerPkt: 10,
        costPricePcs: 280,
        retailPricePcs: 500,
        wholesalePricePcs: 380,
        retailPricePkt: 4800,
        wholesalePricePkt: 3600,
        retailPriceCtn: 45000,
        wholesalePriceCtn: 35000,
        stocks: { 'loc-1': 90, 'loc-2': 35, 'loc-3': 15 },
        stockPieces: 140,
        minStockAlert: 20
    },
    {
        id: 'item-009',
        code: 'RAD-VINT03',
        name: 'Classic Vintage Wooden Bluetooth & USB Radio',
        category: 'Radios',
        wattage: '-',
        piecesPerCtn: 20,
        piecesPerPkt: 1,
        costPricePcs: 1600,
        retailPricePcs: 2600,
        wholesalePricePcs: 2100,
        retailPricePkt: 2600,
        wholesalePricePkt: 2100,
        retailPriceCtn: 48000,
        wholesalePriceCtn: 40000,
        stocks: { 'loc-1': 22, 'loc-2': 8, 'loc-3': 2 },
        stockPieces: 32,
        minStockAlert: 5
    },
    // BT Speakers
    {
        id: 'item-010',
        code: 'SPK-BT10W',
        name: 'Waterproof Portable BT Speaker 10W (TG-113)',
        category: 'BT Speakers',
        wattage: '10W',
        piecesPerCtn: 50,
        piecesPerPkt: 1,
        costPricePcs: 550,
        retailPricePcs: 950,
        wholesalePricePcs: 750,
        retailPricePkt: 950,
        wholesalePricePkt: 750,
        retailPriceCtn: 44000,
        wholesalePriceCtn: 36000,
        stocks: { 'loc-1': 55, 'loc-2': 22, 'loc-3': 8 },
        stockPieces: 85,
        minStockAlert: 15
    },
    {
        id: 'item-011',
        code: 'SPK-BT30W',
        name: 'Heavy Bass Wireless BT Boombox 30W with RGB Lights',
        category: 'BT Speakers',
        wattage: '30W',
        piecesPerCtn: 20,
        piecesPerPkt: 1,
        costPricePcs: 1450,
        retailPricePcs: 2400,
        wholesalePricePcs: 1950,
        retailPricePkt: 2400,
        wholesalePricePkt: 1950,
        retailPriceCtn: 45000,
        wholesalePriceCtn: 37500,
        stocks: { 'loc-1': 18, 'loc-2': 8, 'loc-3': 2 },
        stockPieces: 28,
        minStockAlert: 6
    },
    {
        id: 'item-012',
        code: 'SPK-PARTY60W',
        name: 'Outdoor Trolley Party BT Speaker 60W + Mic',
        category: 'BT Speakers',
        wattage: '60W',
        piecesPerCtn: 4,
        piecesPerPkt: 1,
        costPricePcs: 4500,
        retailPricePcs: 7200,
        wholesalePricePcs: 5900,
        retailPricePkt: 7200,
        wholesalePricePkt: 5900,
        retailPriceCtn: 27000,
        wholesalePriceCtn: 23000,
        stocks: { 'loc-1': 6, 'loc-2': 2, 'loc-3': 1 },
        stockPieces: 9,
        minStockAlert: 2
    },
    // Switches and Sockets
    {
        id: 'item-013',
        code: 'SW-1G1W',
        name: '1-Gang 1-Way Flush Wall Switch White',
        category: 'Switches & Sockets',
        wattage: '-',
        piecesPerCtn: 100,
        piecesPerPkt: 10,
        costPricePcs: 80,
        retailPricePcs: 140,
        wholesalePricePcs: 105,
        retailPricePkt: 1350,
        wholesalePricePkt: 1000,
        retailPriceCtn: 13000,
        wholesalePriceCtn: 9800,
        stocks: { 'loc-1': 300, 'loc-2': 110, 'loc-3': 40 },
        stockPieces: 450,
        minStockAlert: 50
    },
    {
        id: 'item-014',
        code: 'SW-2G2W',
        name: '2-Gang 2-Way Flush Wall Switch White',
        category: 'Switches & Sockets',
        wattage: '-',
        piecesPerCtn: 100,
        piecesPerPkt: 10,
        costPricePcs: 120,
        retailPricePcs: 200,
        wholesalePricePcs: 155,
        retailPricePkt: 1900,
        wholesalePricePkt: 1500,
        retailPriceCtn: 18000,
        wholesalePriceCtn: 14500,
        stocks: { 'loc-1': 220, 'loc-2': 70, 'loc-3': 30 },
        stockPieces: 320,
        minStockAlert: 40
    },
    {
        id: 'item-015',
        code: 'SKT-13ASGL',
        name: '13A Single Switched Socket with Neon Indicator',
        category: 'Switches & Sockets',
        wattage: '-',
        piecesPerCtn: 100,
        piecesPerPkt: 10,
        costPricePcs: 130,
        retailPricePcs: 220,
        wholesalePricePcs: 170,
        retailPricePkt: 2100,
        wholesalePricePkt: 1650,
        retailPriceCtn: 20000,
        wholesalePriceCtn: 16000,
        stocks: { 'loc-1': 190, 'loc-2': 75, 'loc-3': 25 },
        stockPieces: 290,
        minStockAlert: 30
    },
    {
        id: 'item-016',
        code: 'SKT-13ADBL-USB',
        name: '13A Twin/Double Switched Socket with 2x Fast USB',
        category: 'Switches & Sockets',
        wattage: '-',
        piecesPerCtn: 50,
        piecesPerPkt: 5,
        costPricePcs: 380,
        retailPricePcs: 650,
        wholesalePricePcs: 500,
        retailPricePkt: 3100,
        wholesalePricePkt: 2400,
        retailPriceCtn: 30000,
        wholesalePriceCtn: 23500,
        stocks: { 'loc-1': 60, 'loc-2': 25, 'loc-3': 10 },
        stockPieces: 95,
        minStockAlert: 15
    },
    {
        id: 'item-017',
        code: 'SW-WH45A',
        name: '45A DP Water Heater / Cooker Switch with Neon',
        category: 'Switches & Sockets',
        wattage: '-',
        piecesPerCtn: 50,
        piecesPerPkt: 5,
        costPricePcs: 320,
        retailPricePcs: 550,
        wholesalePricePcs: 420,
        retailPricePkt: 2600,
        wholesalePricePkt: 2000,
        retailPriceCtn: 25000,
        wholesalePriceCtn: 19500,
        stocks: { 'loc-1': 40, 'loc-2': 15, 'loc-3': 5 },
        stockPieces: 60,
        minStockAlert: 10
    },
    // Other Items & Accessories
    {
        id: 'item-018',
        code: 'EXT-4WAY-3M',
        name: '4-Way Heavy Duty Extension Socket 3 Metres',
        category: 'Other Items',
        wattage: '-',
        piecesPerCtn: 40,
        piecesPerPkt: 1,
        costPricePcs: 420,
        retailPricePcs: 750,
        wholesalePricePcs: 560,
        retailPricePkt: 750,
        wholesalePricePkt: 560,
        retailPriceCtn: 28000,
        wholesalePriceCtn: 21500,
        stocks: { 'loc-1': 48, 'loc-2': 18, 'loc-3': 6 },
        stockPieces: 72,
        minStockAlert: 10
    },
    {
        id: 'item-019',
        code: 'TAPE-INSUL',
        name: 'Black PVC Electrical Insulation Tape (Pack of 10)',
        category: 'Other Items',
        wattage: '-',
        piecesPerCtn: 50,
        piecesPerPkt: 1,
        costPricePcs: 220,
        retailPricePcs: 350,
        wholesalePricePcs: 280,
        retailPricePkt: 350,
        wholesalePricePkt: 280,
        retailPriceCtn: 16000,
        wholesalePriceCtn: 13500,
        stocks: { 'loc-1': 55, 'loc-2': 22, 'loc-3': 8 },
        stockPieces: 85,
        minStockAlert: 15
    },
    {
        id: 'item-020',
        code: 'DMM-DIGITAL',
        name: 'Digital Multimeter AC/DC Voltmeter Tester with Probes',
        category: 'Other Items',
        wattage: '-',
        piecesPerCtn: 50,
        piecesPerPkt: 1,
        costPricePcs: 450,
        retailPricePcs: 850,
        wholesalePricePcs: 650,
        retailPricePkt: 850,
        wholesalePricePkt: 650,
        retailPriceCtn: 38000,
        wholesalePriceCtn: 31000,
        stocks: { 'loc-1': 22, 'loc-2': 9, 'loc-3': 3 },
        stockPieces: 34,
        minStockAlert: 8
    }
];

const DEFAULT_CUSTOMERS = [
    {
        id: 'cust-1',
        name: 'Kariuki Electrical Contractors',
        phone: '0722334455',
        location: 'Industrial Area Phase 2',
        creditLimit: 150000,
        currentBalance: 42500,
        notes: 'Wholesale client. Usually pays at end of month.',
        itemsWishlist: [
            { id: 'ci-1', itemId: 'item-002', itemCode: 'BLB-09W', name: 'LED Bulb 9W Pin/Screw', unit: 'ctn', qty: 2, price: 8000, total: 16000, addedDate: new Date(Date.now() - 172800000).toISOString().split('T')[0], status: 'Supplied (On Credit)', addedBy: 'Grace Wambui' },
            { id: 'ci-2', itemId: 'item-015', itemCode: 'SKT-13ASGL', name: '13A Single Switched Socket', unit: 'ctn', qty: 1, price: 16000, total: 16000, addedDate: new Date(Date.now() - 86400000).toISOString().split('T')[0], status: 'Pending', addedBy: 'David Mwangi' },
            { id: 'ci-3', itemId: 'item-013', itemCode: 'SW-1G1W', name: '1-Gang 1-Way Flush Wall Switch', unit: 'pkt', qty: 5, price: 1000, total: 5000, addedDate: new Date().toISOString().split('T')[0], status: 'Ready for Collection', addedBy: 'John Otieno' },
            { id: 'ci-4', itemId: 'item-018', itemCode: 'EXT-4WAY-3M', name: '4-Way Extension Socket 3M', unit: 'pcs', qty: 10, price: 550, total: 5500, addedDate: new Date().toISOString().split('T')[0], status: 'Pending', addedBy: 'John Otieno' }
        ],
        createdAt: '2026-02-01T10:00:00Z'
    },
    {
        id: 'cust-2',
        name: 'Apex Hardware & Lighting',
        phone: '0711998877',
        location: 'Kasarani Stage',
        creditLimit: 100000,
        currentBalance: 18000,
        notes: 'Regular customer. Pays via M-Pesa / Bank transfer.',
        itemsWishlist: [
            { id: 'ci-5', itemId: 'item-005', itemCode: 'GLB-50W', name: 'Heavy Industrial LED Globe 50W', unit: 'ctn', qty: 1, price: 13500, total: 13500, addedDate: new Date(Date.now() - 86400000).toISOString().split('T')[0], status: 'Supplied (On Credit)', addedBy: 'Grace Wambui' },
            { id: 'ci-6', itemId: 'item-004', itemCode: 'BLB-18W', name: 'LED Bulb 18W High Output', unit: 'pkt', qty: 5, price: 900, total: 4500, addedDate: new Date().toISOString().split('T')[0], status: 'Reserved', addedBy: 'David Mwangi' }
        ],
        createdAt: '2026-02-15T14:30:00Z'
    },
    {
        id: 'cust-3',
        name: 'Mama Faith Audio & Electronics',
        phone: '0733445566',
        location: 'Eastleigh Section 3',
        creditLimit: 80000,
        currentBalance: 0,
        notes: 'Pays promptly within 7 days.',
        itemsWishlist: [],
        createdAt: '2026-02-20T09:15:00Z'
    }
];

const DEFAULT_SALES = [
    {
        id: 'REC-20260226-001',
        locationId: 'loc-2',
        locationName: 'Main Shop (Stall G-14)',
        date: new Date().toISOString().split('T')[0],
        time: '09:24 AM',
        timestamp: new Date().getTime() - 25000000,
        cashierId: 'usr-3',
        cashierName: 'John Otieno',
        customerType: 'walk-in',
        customerName: 'Cash Customer',
        pricingTier: 'retail',
        items: [
            { itemId: 'item-002', code: 'BLB-09W', name: 'LED Bulb 9W Pin/Screw', unit: 'pcs', qty: 5, unitPrice: 120, total: 600 },
            { itemId: 'item-010', code: 'SPK-BT10W', name: 'Waterproof Portable BT Speaker 10W', unit: 'pcs', qty: 1, unitPrice: 950, total: 950 }
        ],
        subtotal: 1550,
        discount: 50,
        grandTotal: 1500,
        paymentMethod: 'cash',
        amountPaidCash: 1500,
        amountPaidBank: 0,
        changeGiven: 0,
        status: 'completed'
    },
    {
        id: 'REC-20260226-002',
        locationId: 'loc-1', // Sold directly from Store/Warehouse
        locationName: 'Main Store / Central Warehouse',
        date: new Date().toISOString().split('T')[0],
        time: '11:15 AM',
        timestamp: new Date().getTime() - 18000000,
        cashierId: 'usr-3',
        cashierName: 'John Otieno',
        customerType: 'walk-in',
        customerName: 'Eng. Peterson',
        pricingTier: 'wholesale',
        items: [
            { itemId: 'item-002', code: 'BLB-09W', name: 'LED Bulb 9W Pin/Screw', unit: 'ctn', qty: 1, unitPrice: 8000, total: 8000 },
            { itemId: 'item-013', code: 'SW-1G1W', name: '1-Gang 1-Way Flush Wall Switch', unit: 'pkt', qty: 3, unitPrice: 1000, total: 3000 }
        ],
        subtotal: 11000,
        discount: 0,
        grandTotal: 11000,
        paymentMethod: 'bank',
        amountPaidCash: 0,
        amountPaidBank: 11000,
        bankReference: 'KCB-TRX-88912',
        changeGiven: 0,
        status: 'completed'
    }
];

const DEFAULT_TRANSFERS = [
    {
        id: 'TR-000124',
        transferNo: 'TR-000124',
        fromLocationId: 'loc-1',
        fromLocationName: 'Main Store / Central Warehouse',
        toLocationId: 'loc-2',
        toLocationName: 'Main Shop (Stall G-14)',
        createdById: 'usr-3',
        createdByName: 'John Otieno',
        createdByUsername: 'john',
        dispatchedById: 'usr-3',
        dispatchedByName: 'John Otieno',
        dispatchedAt: new Date(Date.now() - 86400000).toISOString(),
        dispatchDate: new Date(Date.now() - 86400000).toISOString().split('T')[0],
        dispatchTime: '08:30 AM',
        status: 'received', // 'dispatched' | 'received' | 'partially_received' | 'cancelled'
        items: [
            {
                itemId: 'item-002',
                code: 'BLB-09W',
                name: 'LED Bulb 9W Pin/Screw (E27/B22)',
                piecesPerCtn: 100,
                piecesPerPkt: 10,
                ctn: 1,
                pkt: 2,
                pcs: 0,
                totalEquivalentPieces: 120
            },
            {
                itemId: 'item-007',
                code: 'RAD-SOLAR01',
                name: 'G-Tide Solar 4-Band FM/AM/SW Radio + Flashlight',
                piecesPerCtn: 30,
                piecesPerPkt: 1,
                ctn: 0,
                pkt: 0,
                pcs: 10,
                totalEquivalentPieces: 10
            }
        ],
        receivedById: 'usr-2',
        receivedByName: 'David Mwangi',
        receivedAt: new Date(Date.now() - 80000000).toISOString(),
        receiveDate: new Date(Date.now() - 80000000).toISOString().split('T')[0],
        receiveTime: '10:15 AM',
        receivedItems: [
            {
                itemId: 'item-002',
                code: 'BLB-09W',
                name: 'LED Bulb 9W Pin/Screw (E27/B22)',
                ctn: 1,
                pkt: 2,
                pcs: 0,
                totalEquivalentPieces: 120
            },
            {
                itemId: 'item-007',
                code: 'RAD-SOLAR01',
                name: 'G-Tide Solar 4-Band FM/AM/SW Radio + Flashlight',
                ctn: 0,
                pkt: 0,
                pcs: 10,
                totalEquivalentPieces: 10
            }
        ],
        discrepancies: [],
        notes: 'Morning replenishment for Main Shop'
    },
    {
        id: 'TR-000125',
        transferNo: 'TR-000125',
        fromLocationId: 'loc-1',
        fromLocationName: 'Main Store / Central Warehouse',
        toLocationId: 'loc-3',
        toLocationName: 'CBD Branch Shop',
        createdById: 'usr-2',
        createdByName: 'David Mwangi',
        createdByUsername: 'david',
        dispatchedById: 'usr-2',
        dispatchedByName: 'David Mwangi',
        dispatchedAt: new Date(Date.now() - 7200000).toISOString(),
        dispatchDate: new Date().toISOString().split('T')[0],
        dispatchTime: '11:00 AM',
        status: 'dispatched', // Awaiting receiving confirmation!
        items: [
            {
                itemId: 'item-003',
                code: 'BLB-12W',
                name: 'LED Bulb 12W Energy Saver',
                piecesPerCtn: 100,
                piecesPerPkt: 10,
                ctn: 1,
                pkt: 0,
                pcs: 0,
                totalEquivalentPieces: 100
            },
            {
                itemId: 'item-010',
                code: 'SPK-BT10W',
                name: 'Waterproof Portable BT Speaker 10W (TG-113)',
                piecesPerCtn: 50,
                piecesPerPkt: 1,
                ctn: 0,
                pkt: 0,
                pcs: 10,
                totalEquivalentPieces: 10
            }
        ],
        receivedById: null,
        receivedByName: null,
        receivedAt: null,
        receivedItems: [],
        discrepancies: [],
        notes: 'Dispatch for CBD opening inventory. Awaiting physical count at CBD branch.'
    }
];

const DEFAULT_CASHBOOK = [
    {
        id: 'CB-001',
        locationId: 'loc-2',
        date: new Date().toISOString().split('T')[0],
        time: '08:00 AM',
        timestamp: new Date().getTime() - 36000000,
        type: 'inflow',
        category: 'Opening Balance',
        account: 'both',
        cashAmount: 25000,
        bankAmount: 185000,
        description: 'Store opening float and bank balance',
        recordedBy: 'admin'
    },
    {
        id: 'CB-002',
        locationId: 'loc-2',
        date: new Date().toISOString().split('T')[0],
        time: '09:24 AM',
        timestamp: new Date().getTime() - 25000000,
        type: 'inflow',
        category: 'Sales',
        account: 'cash',
        cashAmount: 1500,
        bankAmount: 0,
        description: 'Cash Sale #REC-20260226-001 (Main Shop)',
        recordedBy: 'john'
    },
    {
        id: 'CB-003',
        locationId: 'loc-1',
        date: new Date().toISOString().split('T')[0],
        time: '11:15 AM',
        timestamp: new Date().getTime() - 18000000,
        type: 'inflow',
        category: 'Sales',
        account: 'bank',
        cashAmount: 0,
        bankAmount: 11000,
        description: 'Bank Sale #REC-20260226-002 (Main Store)',
        recordedBy: 'john'
    },
    {
        id: 'CB-004',
        locationId: 'loc-2',
        date: new Date().toISOString().split('T')[0],
        time: '01:00 PM',
        timestamp: new Date().getTime() - 12000000,
        type: 'outflow',
        category: 'Expense',
        account: 'cash',
        cashAmount: 850,
        bankAmount: 0,
        description: 'Shop lunch & drinking water refill',
        recordedBy: 'david'
    }
];

class Database {
    constructor() {
        this.init();
    }

    init() {
        if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.LOCATIONS)) {
            localStorage.setItem(STORAGE_KEYS.LOCATIONS, JSON.stringify(DEFAULT_LOCATIONS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.TRANSFERS)) {
            localStorage.setItem(STORAGE_KEYS.TRANSFERS, JSON.stringify(DEFAULT_TRANSFERS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ITEMS)) {
            localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(DEFAULT_ITEMS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.CUSTOMERS)) {
            localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(DEFAULT_CUSTOMERS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SALES)) {
            localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(DEFAULT_SALES));
        }
        if (!localStorage.getItem(STORAGE_KEYS.RETURNS)) {
            localStorage.setItem(STORAGE_KEYS.RETURNS, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.CASHBOOK)) {
            localStorage.setItem(STORAGE_KEYS.CASHBOOK, JSON.stringify(DEFAULT_CASHBOOK));
        }
        if (!localStorage.getItem(STORAGE_KEYS.STOCK_AUDITS)) {
            localStorage.setItem(STORAGE_KEYS.STOCK_AUDITS, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SUPPLIERS)) {
            localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(DEFAULT_SUPPLIERS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.PURCHASES)) {
            localStorage.setItem(STORAGE_KEYS.PURCHASES, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.DAMAGED_STOCK)) {
            localStorage.setItem(STORAGE_KEYS.DAMAGED_STOCK, JSON.stringify(DEFAULT_DAMAGED_STOCK));
        }
        if (!localStorage.getItem(STORAGE_KEYS.RECONCILIATIONS)) {
            localStorage.setItem(STORAGE_KEYS.RECONCILIATIONS, JSON.stringify(DEFAULT_RECONCILIATIONS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.APPROVAL_REQUESTS)) {
            localStorage.setItem(STORAGE_KEYS.APPROVAL_REQUESTS, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.PENDING_ORDERS)) {
            localStorage.setItem(STORAGE_KEYS.PENDING_ORDERS, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.PROFORMAS)) {
            localStorage.setItem(STORAGE_KEYS.PROFORMAS, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.DELIVERY_NOTES)) {
            localStorage.setItem(STORAGE_KEYS.DELIVERY_NOTES, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SYNC_QUEUE)) {
            localStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SYNC_AUDIT_LOG)) {
            localStorage.setItem(STORAGE_KEYS.SYNC_AUDIT_LOG, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SMS_LOG)) {
            localStorage.setItem(STORAGE_KEYS.SMS_LOG, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.OFFLINE_MODE)) {
            localStorage.setItem(STORAGE_KEYS.OFFLINE_MODE, 'false');
        }
        if (!localStorage.getItem(STORAGE_KEYS.OFFLINE_DEVICE_ID)) {
            localStorage.setItem(STORAGE_KEYS.OFFLINE_DEVICE_ID, 'DEV-' + Math.random().toString(36).substring(2, 6).toUpperCase());
        }
        // Active location defaults to Main Shop (loc-2)
        if (!localStorage.getItem(STORAGE_KEYS.ACTIVE_LOCATION)) {
            localStorage.setItem(STORAGE_KEYS.ACTIVE_LOCATION, 'loc-2');
        }
        try {
            const locations = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOCATIONS) || '[]');
            const mainStore = locations.find(l => l.id === 'loc-1');
            if (mainStore && mainStore.name === 'Main Store / Central Warehouse') mainStore.name = 'Main Store';
            const second = locations.find(l => l.id === 'loc-3');
            if (second && second.name === 'CBD Branch Shop') { second.name = 'second store'; second.type = 'store'; }
            localStorage.setItem(STORAGE_KEYS.LOCATIONS, JSON.stringify(locations));
        } catch (_) {}
        // Migrate legacy admin user (username 'admin' role 'manager' -> 'admin')
        try {
            const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
            let changed = false;
            const adminUser = users.find(u => u.username === 'admin');
            if (adminUser && adminUser.role !== 'admin') {
                adminUser.role = 'admin';
                changed = true;
            }
            if (changed) {
                localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
            }
        } catch (e) {}
        // No automatic login: a person must sign in before any session exists.
        // Fresh login required every time the POS is opened (page load/reload).
        sessionStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        if (sessionStorage.getItem(STORAGE_KEYS.CURRENT_USER)) {
            // Sync role migration on current session if it is usr-1
            try {
                const cur = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.CURRENT_USER));
                if (cur && cur.username === 'admin' && cur.role !== 'admin') {
                    cur.role = 'admin';
                    sessionStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(cur));
                }
            } catch (e) {}
        }
    }

    getDeviceId() {
        return localStorage.getItem(STORAGE_KEYS.OFFLINE_DEVICE_ID) || 'DEV-LOCAL';
    }

    // Backend / Data-Layer Authorization Guards
    isAdmin() {
        const user = this.getCurrentUser();
        return !!(user && user.role === 'admin');
    }

    assertAdmin(actionName = 'perform administrative action') {
        if (!this.isAdmin()) {
            throw new Error(`403 Forbidden: Administrator access only. Current user cannot ${actionName}.`);
        }
    }

    assertRole(allowedRoles, actionName = 'perform this action') {
        const user = this.getCurrentUser();
        if (!user || !allowedRoles.includes(user.role)) {
            throw new Error(`403 Forbidden: Insufficient permissions to ${actionName}.`);
        }
    }

    get(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error reading key:', key, e);
            return [];
        }
    }

    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            if (window.sync) window.sync.queue(key);   // push to the central database
            return true;
        } catch (e) {
            console.error('Error writing key:', key, e);
            return false;
        }
    }

    // ================= Settings =================
    getSettings() {
        try {
            const s = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            return s ? JSON.parse(s) : DEFAULT_SETTINGS;
        } catch (e) {
            return DEFAULT_SETTINGS;
        }
    }

    saveSettings(settings) {
        this.assertAdmin('modify Store Settings');
        return this.set(STORAGE_KEYS.SETTINGS, settings);
    }

    // ================= Current User Session =================
    getCurrentUser() {
        try {
            const u = sessionStorage.getItem(STORAGE_KEYS.CURRENT_USER);
            if (!u) return null;
            const sess = JSON.parse(u);
            // Always resolve against the saved staff list so deleted/deactivated
            // accounts and role changes take effect immediately.
            const live = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]').find(x => x.id === sess.id);
            if (!live || live.active === false) return null;
            return live;
        } catch (e) {
            return null;
        }
    }

    setCurrentUser(user) {
        sessionStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    }

    logout() {
        sessionStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }

    // ================= Locations (Shops & Stores) =================
    getLocations() {
        return this.get(STORAGE_KEYS.LOCATIONS);
    }

    getLocationById(id) {
        return this.getLocations().find(l => l.id === id);
    }

    getLocationName(id) {
        const loc = this.getLocationById(id);
        if (loc) return loc.name;
        try {
            const archived = JSON.parse(localStorage.getItem('bygrace_deleted_locations') || '[]');
            const old = archived.find(location => location.id === id);
            if (old) return old.name;
        } catch (_) {}
        return 'Unknown Location';
    }

    saveLocation(location) {
        this.assertAdmin('add or edit shops and stores');
        const locations = this.getLocations();
        const index = locations.findIndex(l => l.id === location.id);
        if (index >= 0) {
            locations[index] = location;
        } else {
            location.id = 'loc-' + Date.now();
            locations.push(location);
        }
        this.set(STORAGE_KEYS.LOCATIONS, locations);
        return location;
    }

    deleteLocation(id) {
        this.assertAdmin('delete shops and stores');
        if (id === 'loc-1' || id === 'loc-2') throw new Error('Main Store and Main Shop cannot be deleted.');
        const stockRemains = this.getItems().some(item => item.stocks && Number(item.stocks[id]) > 0);
        if (stockRemains) throw new Error('Transfer all stock out of this location before deleting it.');
        const currentLocations = this.getLocations();
        const location = currentLocations.find(row => row.id === id);
        if (this.getTransfers().some(t => t.status === 'dispatched' && (t.fromLocationId === id || t.toLocationId === id))) throw new Error('Resolve pending transfers before deleting this location.');
        if (this.getApprovalRequests().some(r => r.status === 'pending' && r.locationId === id)) throw new Error('Resolve pending requests before deleting this location.');
        const archived = JSON.parse(localStorage.getItem('bygrace_deleted_locations') || '[]');
        archived.unshift(location);
        localStorage.setItem('bygrace_deleted_locations', JSON.stringify(archived));
        const locations = currentLocations.filter(row => row.id !== id);
        if (locations.length === this.getLocations().length) throw new Error('Location not found.');
        this.set(STORAGE_KEYS.LOCATIONS, locations);
        if (this.getActiveLocationId() === id) this.setActiveLocationId('loc-2');
        return true;
    }

    getActiveLocationId() {
        return localStorage.getItem(STORAGE_KEYS.ACTIVE_LOCATION) || 'loc-2';
    }

    setActiveLocationId(id) {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_LOCATION, id);
    }

    getActiveLocation() {
        const id = this.getActiveLocationId();
        return this.getLocationById(id) || this.getLocations()[0];
    }

    // ================= Users / Staff =================
    getUsers() {
        return this.get(STORAGE_KEYS.USERS);
    }

    getUserById(id) {
        return this.getUsers().find(u => u.id === id);
    }

    saveUser(user) {
        this.assertAdmin('add or edit employees');
        const serverMode = !!(window.sync && window.sync.enabled);
        const pin = user.pin;
        if (serverMode) delete user.pin;   // PINs live only on the server (stored hashed)
        const users = this.getUsers();
        const index = users.findIndex(u => u.id === user.id);
        if (index >= 0) {
            users[index] = Object.assign({}, users[index], user);
        } else {
            user.id = user.id || ('usr-' + Date.now());
            user.createdAt = new Date().toISOString();
            users.push(user);
        }
        this.set(STORAGE_KEYS.USERS, users);
        if (serverMode) window.sync.saveUser(user, pin);
        return user;
    }

    deleteUser(id) {
        this.assertAdmin('delete employees');
        const users = this.getUsers().filter(u => u.id !== id);
        const ok = this.set(STORAGE_KEYS.USERS, users);
        if (window.sync && window.sync.enabled) window.sync.deleteUser(id);
        return ok;
    }

    // ================= Items / Inventory =================
    getItems() {
        return this.get(STORAGE_KEYS.ITEMS);
    }

    getItemById(id) {
        return this.getItems().find(i => i.id === id);
    }

    getItemByCode(code) {
        if (!code) return null;
        const normalized = code.trim().toLowerCase();
        return this.getItems().find(i => i.code.toLowerCase() === normalized);
    }

    saveItem(item) {
        const items = this.getItems();
        const index = items.findIndex(i => i.id === item.id);
        if (index >= 0) {
            items[index] = item;
        } else {
            item.id = 'item-' + Date.now();
            // Ensure location stocks structure
            if (!item.stocks) {
                const activeLocId = this.getActiveLocationId();
                item.stocks = { [activeLocId]: item.stockPieces || 0 };
            }
            items.push(item);
        }
        this.set(STORAGE_KEYS.ITEMS, items);
        return item;
    }

    deleteItem(id) {
        const items = this.getItems().filter(i => i.id !== id);
        return this.set(STORAGE_KEYS.ITEMS, items);
    }

    // Get stock at specific location in base pieces
    getItemStockAt(itemId, locationId) {
        const item = this.getItemById(itemId);
        if (!item) return 0;
        if (item.stocks && item.stocks[locationId] !== undefined) {
            return Number(item.stocks[locationId]) || 0;
        }
        // Fallback: if only global stockPieces is set
        return Number(item.stockPieces) || 0;
    }

    // Update stock at a specific location
    updateItemStockAt(itemId, locationId, deltaPieces) {
        const items = this.getItems();
        const item = items.find(i => i.id === itemId);
        if (item) {
            item.stocks = item.stocks || {};
            const currentLocStock = Number(item.stocks[locationId]) || 0;
            item.stocks[locationId] = Math.max(0, currentLocStock + deltaPieces);

            // Synchronize global total
            item.stockPieces = Object.values(item.stocks).reduce((sum, val) => sum + (Number(val) || 0), 0);

            this.set(STORAGE_KEYS.ITEMS, items);
            return item;
        }
        return null;
    }

    // Helper: convert any unit quantity to equivalent pieces
    unitToPieces(item, unit, qty) {
        const q = Number(qty) || 0;
        if (unit === 'ctn') {
            return q * (Number(item.piecesPerCtn) || 1);
        }
        if (unit === 'pkt') {
            return q * (Number(item.piecesPerPkt) || 1);
        }
        return q; // 'pcs'
    }

    // Helper: decompose pieces into carton, packet, and piece display
    breakdownStock(totalPieces, ctnSize, pktSize) {
        const total = Math.max(0, Number(totalPieces) || 0);
        const ctn = Number(ctnSize) || 1;
        const pkt = Number(pktSize) || 1;

        const cartons = Math.floor(total / ctn);
        let remAfterCtn = total % ctn;

        let packets = 0;
        let pieces = remAfterCtn;

        if (pkt > 1 && pkt < ctn) {
            packets = Math.floor(remAfterCtn / pkt);
            pieces = remAfterCtn % pkt;
        }

        let label = [];
        if (cartons > 0) label.push(`${cartons} Ctn${cartons > 1 ? 's' : ''}`);
        if (packets > 0) label.push(`${packets} Pkt${packets > 1 ? 's' : ''}`);
        if (pieces > 0 || label.length === 0) label.push(`${pieces} Pcs`);

        return {
            totalPieces: total,
            cartons,
            packets,
            pieces,
            displayText: label.join(' + ')
        };
    }

    // Helper: get standard price based on unit & tier
    getPrice(item, unit, tier) {
        if (tier === 'special') {
            if (unit === 'ctn') {
                return item.specialPriceCtn || Math.round((item.wholesalePriceCtn || (item.wholesalePricePcs * item.piecesPerCtn)) * 0.95);
            }
            if (unit === 'pkt') {
                return item.specialPricePkt || Math.round((item.wholesalePricePkt || (item.wholesalePricePcs * (item.piecesPerPkt || 1))) * 0.95);
            }
            return item.specialPricePcs || Math.round(item.wholesalePricePcs * 0.95);
        }
        const isWholesale = (tier === 'wholesale');
        if (unit === 'ctn') {
            return isWholesale ? (item.wholesalePriceCtn || (item.wholesalePricePcs * item.piecesPerCtn))
                               : (item.retailPriceCtn || (item.retailPricePcs * item.piecesPerCtn));
        }
        if (unit === 'pkt') {
            return isWholesale ? (item.wholesalePricePkt || (item.wholesalePricePcs * (item.piecesPerPkt || 1)))
                               : (item.retailPricePkt || (item.retailPricePcs * (item.piecesPerPkt || 1)));
        }
        return isWholesale ? item.wholesalePricePcs : item.retailPricePcs;
    }

    // ================= Stock Transfers =================
    getTransfers() {
        return this.get(STORAGE_KEYS.TRANSFERS);
    }

    getTransferById(id) {
        return this.getTransfers().find(t => t.id === id || t.transferNo === id);
    }

    getNextTransferNumber() {
        return this.generateReceiptNumber('SKT');
    }

    // Step 1 & 2: Create and Dispatch stock transfer (NO approval needed!)
    dispatchStockTransfer(transferData) {
        const transfers = this.getTransfers();
        const transferNo = this.getNextTransferNumber();
        const now = new Date();

        const transfer = {
            id: transferNo,
            transferNo: transferNo,
            fromLocationId: transferData.fromLocationId,
            fromLocationName: this.getLocationName(transferData.fromLocationId),
            toLocationId: transferData.toLocationId,
            toLocationName: this.getLocationName(transferData.toLocationId),
            createdById: transferData.userId,
            createdByName: transferData.userName,
            createdByUsername: transferData.username || 'staff',
            dispatchedById: transferData.userId,
            dispatchedByName: transferData.userName,
            dispatchedAt: now.toISOString(),
            dispatchDate: now.toISOString().split('T')[0],
            dispatchTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'dispatched', // Immediately Dispatched, awaiting receiving confirmation
            items: transferData.items.map(it => ({
                itemId: it.itemId,
                code: it.code,
                name: it.name,
                piecesPerCtn: it.piecesPerCtn,
                piecesPerPkt: it.piecesPerPkt,
                ctn: Number(it.ctn) || 0,
                pkt: Number(it.pkt) || 0,
                pcs: Number(it.pcs) || 0,
                totalEquivalentPieces: (Number(it.ctn) || 0) * it.piecesPerCtn + (Number(it.pkt) || 0) * (it.piecesPerPkt || 1) + (Number(it.pcs) || 0)
            })),
            receivedById: null,
            receivedByName: null,
            receivedAt: null,
            receiveDate: null,
            receiveTime: null,
            receivedItems: [],
            discrepancies: [],
            notes: transferData.notes || ''
        };

        // Deduct inventory from the sending location
        transfer.items.forEach(it => {
            this.updateItemStockAt(it.itemId, transfer.fromLocationId, -it.totalEquivalentPieces);
        });

        // Record stock audit for dispatch
        this.addStockAudit({
            date: transfer.dispatchDate,
            time: transfer.dispatchTime,
            itemId: 'TRANSFERS',
            itemCode: transfer.transferNo,
            itemName: `Transfer dispatched: ${transfer.fromLocationName} ➔ ${transfer.toLocationName}`,
            systemStockPieces: 0,
            countedPieces: 0,
            variancePieces: 0,
            reason: `Transfer #${transfer.transferNo} dispatched (${transfer.items.length} product lines)`,
            auditedBy: transfer.dispatchedByName
        });

        transfers.unshift(transfer);
        this.set(STORAGE_KEYS.TRANSFERS, transfers);
        return transfer;
    }

    // Step 3 & 4: Confirm Physical Receipt at Destination (with Discrepancy Recording)
    confirmStockTransferReceipt(transferId, receivedItems, discrepancies, receivingUser, notes) {
        const transfers = this.getTransfers();
        const transfer = transfers.find(t => t.id === transferId || t.transferNo === transferId);
        if (!transfer) return null;

        const now = new Date();
        transfer.receivedById = receivingUser.id;
        transfer.receivedByName = receivingUser.name;
        transfer.receivedAt = now.toISOString();
        transfer.receiveDate = now.toISOString().split('T')[0];
        transfer.receiveTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        transfer.receivedItems = receivedItems;
        transfer.discrepancies = discrepancies || [];
        if (notes) {
            transfer.notes = (transfer.notes ? transfer.notes + ' | ' : '') + `Receipt note: ${notes}`;
        }

        // Determine if partially received or fully received
        const hasDiscrepancy = transfer.discrepancies.length > 0;
        transfer.status = hasDiscrepancy ? 'partially_received' : 'received';

        // Credit the physically received quantities to destination location
        transfer.receivedItems.forEach(it => {
            this.updateItemStockAt(it.itemId, transfer.toLocationId, it.totalEquivalentPieces);
        });

        // Record audit
        this.addStockAudit({
            date: transfer.receiveDate,
            time: transfer.receiveTime,
            itemId: 'TRANSFERS',
            itemCode: transfer.transferNo,
            itemName: `Transfer received at ${transfer.toLocationName} from ${transfer.fromLocationName}`,
            systemStockPieces: 0,
            countedPieces: 0,
            variancePieces: 0,
            reason: hasDiscrepancy 
                ? `Received with discrepancy: ${transfer.discrepancies.map(d => `${d.name} (${d.type}: ${d.diffPieces} pcs)`).join(', ')}`
                : `Transfer #${transfer.transferNo} fully received in good order`,
            auditedBy: transfer.receivedByName
        });

        this.set(STORAGE_KEYS.TRANSFERS, transfers);
        return transfer;
    }

    // ================= Sales =================
    getSales() {
        return this.get(STORAGE_KEYS.SALES);
    }

    generateReceiptNumber(prefix) {
        const all = [
            ...this.getSales().map(row => row.id),
            ...this.getReturns().map(row => row.id),
            ...this.getTransfers().map(row => row.id || row.transferNo),
            ...this.getCashBook().map(row => row.receiptNo),
            ...this.getPendingOrders().map(row => row.id)
        ];
        let receipt;
        do { receipt = `${prefix}-${Date.now() * 1000 + Math.floor(Math.random() * 1000)}`; }
        while (all.includes(receipt));
        return receipt;
    }

    addSale(sale) {
        const sales = this.getSales();
        const isOffline = this.isOfflineMode() || (typeof navigator !== 'undefined' && navigator.onLine === false);
        const deviceId = this.getDeviceId();

        // Assign unique transaction ID (prevents duplicate offline sync)
        if (!sale.id) {
            sale.id = this.generateReceiptNumber(sale.paymentMethod === 'credit' ? 'CDT' : 'SLR');
        }

        // Prevent duplicate sale ID submission
        if (sales.some(existing => existing.id === sale.id)) {
            throw new Error(`Duplicate transaction ID detected: ${sale.id}`);
        }

        sale.timestamp = sale.timestamp || Date.now();
        sale.locationId = sale.locationId || this.getActiveLocationId();
        sale.locationName = this.getLocationName(sale.locationId);
        sale.deviceId = deviceId;
        sale.locked = true;
        sale.status = sale.status || 'completed';
        sale.isOffline = isOffline;
        sale.syncStatus = isOffline ? 'pending' : 'synced';

        // Check stock conflicts & deduct inventory stock from active location
        const stockConflicts = [];
        sale.items.forEach(cartItem => {
            const item = this.getItemById(cartItem.itemId);
            if (item) {
                const beforeStock = this.getItemStockAt(item.id, sale.locationId);
                const piecesToDeduct = this.unitToPieces(item, cartItem.unit, cartItem.qty);
                if (piecesToDeduct > beforeStock) {
                    stockConflicts.push({
                        itemId: item.id,
                        itemCode: item.code,
                        itemName: item.name,
                        locationId: sale.locationId,
                        availableBefore: beforeStock,
                        requested: piecesToDeduct
                    });
                }
                this.updateItemStockAt(item.id, sale.locationId, -piecesToDeduct);
            }
        });
        if (stockConflicts.length > 0) {
            sale.stockConflicts = stockConflicts;
        }

        // Special offline M-Pesa / Bank verification handling
        const hasBankPart = (Number(sale.amountPaidBank) || 0) > 0;
        if (isOffline && (sale.paymentMethod === 'bank' || (sale.paymentMethod === 'split' && hasBankPart))) {
            sale.mpesaVerificationStatus = 'pending_verification';
        } else if (hasBankPart) {
            sale.mpesaVerificationStatus = 'verified';
        }

        sales.unshift(sale);
        this.set(STORAGE_KEYS.SALES, sales);

        // Record into Cash Book (if offline M-Pesa, hold bank inflow until verified)
        if (sale.paymentMethod === 'cash' || sale.paymentMethod === 'bank' || sale.paymentMethod === 'split') {
            const cash = Number(sale.amountPaidCash) || 0;
            const bankConfirmed = (sale.mpesaVerificationStatus === 'pending_verification') ? 0 : (Number(sale.amountPaidBank) || 0);
            if (cash > 0 || bankConfirmed > 0) {
                this.addCashBookEntry({
                    locationId: sale.locationId,
                    date: sale.date,
                    time: sale.time,
                    type: 'inflow',
                    category: 'Sales',
                    account: (cash > 0 && bankConfirmed > 0) ? 'both' : (cash > 0 ? 'cash' : 'bank'),
                    cashAmount: cash,
                    bankAmount: bankConfirmed,
                    description: `Sale #${sale.id} (${sale.customerName}) [${sale.locationName}]`,
                    recordedBy: sale.cashierName
                });
            }
        }

        // If sold on credit, update customer credit balance
        if (sale.paymentMethod === 'credit' && sale.customerId) {
            const customer = this.getCustomerById(sale.customerId);
            if (customer) {
                customer.currentBalance = (customer.currentBalance || 0) + Number(sale.grandTotal);
                this.saveCustomer(customer);
            }
        }

        // Queue for synchronization if offline
        if (isOffline) {
            this.queueOfflineSale(sale);
        }

        return sale;
    }

    authorizeSaleAdjustment(saleId, actionType, reason, authUser) {
        if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'manager')) {
            throw new Error('Only an Administrator or Manager can authorize edits or voiding of completed sales.');
        }
        if (!reason || !reason.trim()) {
            throw new Error('A written authorization reason is mandatory.');
        }

        const sales = this.getSales();
        const sale = sales.find(s => s.id === saleId);
        if (!sale) throw new Error('Sale record not found.');
        if (sale.status === 'voided') throw new Error('This sale is already voided.');

        if (actionType === 'void') {
            sale.status = 'voided';
            sale.voidedAt = new Date().toISOString();
            sale.voidedBy = authUser.name;
            sale.voidReason = reason.trim();

            // Restore deducted stock to the original branch location
            sale.items.forEach(it => {
                const item = this.getItemById(it.itemId);
                if (item) {
                    const pieces = this.unitToPieces(item, it.unit, it.qty);
                    this.updateItemStockAt(item.id, sale.locationId, pieces);
                }
            });

            // Reverse Cash Book inflow if cash or confirmed bank
            const cash = Number(sale.amountPaidCash) || 0;
            const bank = (sale.mpesaVerificationStatus === 'pending_verification') ? 0 : (Number(sale.amountPaidBank) || 0);
            if (cash > 0 || bank > 0) {
                this.addCashBookEntry({
                    locationId: sale.locationId,
                    date: new Date().toISOString().split('T')[0],
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    type: 'outflow',
                    category: 'Voided Sale Reversal',
                    account: (cash > 0 && bank > 0) ? 'both' : (cash > 0 ? 'cash' : 'bank'),
                    cashAmount: cash,
                    bankAmount: bank,
                    description: `VOID #${sale.id} authorized by ${authUser.name}: ${reason}`,
                    recordedBy: authUser.name
                });
            }

            // Reverse customer credit balance if credit sale
            if (sale.paymentMethod === 'credit' && sale.customerId) {
                const customer = this.getCustomerById(sale.customerId);
                if (customer) {
                    customer.currentBalance = Math.max(0, (customer.currentBalance || 0) - Number(sale.grandTotal));
                    this.saveCustomer(customer);
                }
            }
        }

        this.set(STORAGE_KEYS.SALES, sales);
        return sale;
    }

    verifyMpesaPayment(saleId, mpesaRef, user) {
        const sales = this.getSales();
        const sale = sales.find(s => s.id === saleId);
        if (!sale) return null;
        if (sale.mpesaVerificationStatus !== 'pending_verification') return sale;

        sale.mpesaVerificationStatus = 'verified';
        sale.verifiedBy = user ? user.name : 'Manager';
        sale.verifiedAt = new Date().toISOString();
        if (mpesaRef) sale.bankReference = mpesaRef;

        const bank = Number(sale.amountPaidBank) || 0;
        if (bank > 0) {
            this.addCashBookEntry({
                locationId: sale.locationId,
                date: new Date().toISOString().split('T')[0],
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                type: 'inflow',
                category: 'Verified M-Pesa / Bank Sale',
                account: 'bank',
                cashAmount: 0,
                bankAmount: bank,
                description: `Verified M-Pesa for Offline Sale #${sale.id}${sale.bankReference ? ' Ref: ' + sale.bankReference : ''}`,
                recordedBy: sale.verifiedBy
            });
        }

        this.set(STORAGE_KEYS.SALES, sales);
        return sale;
    }

    // ================= Returns =================
    getReturns() {
        return this.get(STORAGE_KEYS.RETURNS);
    }

    addReturn(returnEntry) {
        const returns = this.getReturns();
        returnEntry.id = this.generateReceiptNumber('GDR');
        returnEntry.timestamp = Date.now();
        returnEntry.locationId = returnEntry.locationId || this.getActiveLocationId();
        returnEntry.locationName = this.getLocationName(returnEntry.locationId);
        returns.unshift(returnEntry);
        this.set(STORAGE_KEYS.RETURNS, returns);

        // Put stock back to the active location
        const item = this.getItemById(returnEntry.itemId);
        if (item && returnEntry.restockItem) {
            const piecesToAdd = this.unitToPieces(item, returnEntry.unit, returnEntry.qty);
            this.updateItemStockAt(item.id, returnEntry.locationId, piecesToAdd);
        }

        // Deduct from cash book or credit balance
        const refundAmt = Number(returnEntry.refundAmount) || 0;
        if (refundAmt > 0) {
            if (returnEntry.refundMethod === 'cash') {
                this.addCashBookEntry({
                    locationId: returnEntry.locationId,
                    date: returnEntry.date,
                    time: returnEntry.time,
                    type: 'outflow',
                    category: 'Customer Refund',
                    account: 'cash',
                    cashAmount: refundAmt,
                    bankAmount: 0,
                    description: `Return #${returnEntry.id} - ${returnEntry.itemName} (${returnEntry.reason})`,
                    recordedBy: returnEntry.processedBy
                });
            } else if (returnEntry.refundMethod === 'bank') {
                this.addCashBookEntry({
                    locationId: returnEntry.locationId,
                    date: returnEntry.date,
                    time: returnEntry.time,
                    type: 'outflow',
                    category: 'Customer Refund',
                    account: 'bank',
                    cashAmount: 0,
                    bankAmount: refundAmt,
                    description: `Return #${returnEntry.id} - ${returnEntry.itemName} (${returnEntry.reason})`,
                    recordedBy: returnEntry.processedBy
                });
            } else if (returnEntry.refundMethod === 'credit' && returnEntry.customerId) {
                const customer = this.getCustomerById(returnEntry.customerId);
                if (customer) {
                    customer.currentBalance = Math.max(0, (customer.currentBalance || 0) - refundAmt);
                    if (returnEntry.savedItemId && Array.isArray(customer.itemsWishlist)) {
                        const saved = customer.itemsWishlist.find(row => row.id === returnEntry.savedItemId);
                        if (saved) {
                            saved.qty = Math.max(0, (Number(saved.qty) || 0) - (Number(returnEntry.qty) || 0));
                            saved.total = saved.qty * (Number(saved.price) || 0);
                            if (saved.qty === 0) customer.itemsWishlist = customer.itemsWishlist.filter(row => row.id !== returnEntry.savedItemId);
                        }
                    }
                    if (customer.currentBalance === 0 && Array.isArray(customer.itemsWishlist)) {
                        customer.itemsWishlist = customer.itemsWishlist.filter(item => item.status !== 'Supplied (On Credit)');
                    }
                    this.saveCustomer(customer);
                }
            }
        }

        return returnEntry;
    }

    getApprovalRequests() { return this.get(STORAGE_KEYS.APPROVAL_REQUESTS); }

    createApprovalRequest(request) {
        const user = this.getCurrentUser();
        if (!user) throw new Error('Sign in before submitting a request.');
        const requests = this.getApprovalRequests();
        request.id = 'REQ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
        request.status = 'pending';
        request.createdAt = new Date().toISOString();
        request.createdById = user.id;
        request.createdByName = user.name;
        requests.unshift(request);
        this.set(STORAGE_KEYS.APPROVAL_REQUESTS, requests);
        return request;
    }

    resolveApprovalRequest(id, decision, reviewNotes = '') {
        this.assertRole(['admin', 'manager'], 'approve or decline requests');
        const requests = this.getApprovalRequests();
        const request = requests.find(row => row.id === id);
        if (!request || request.status !== 'pending') throw new Error('This request is no longer pending.');
        if (decision !== 'approved' && decision !== 'declined') throw new Error('Invalid request decision.');
        if (decision === 'declined' && !String(reviewNotes).trim()) throw new Error('A reason is required to decline a request.');
        if (decision === 'approved') {
            if (request.type === 'stock_count') {
                this.updateItemStockAt(request.itemId, request.locationId, Number(request.variancePieces) || 0);
                this.addStockAudit({
                    locationId: request.locationId, date: request.date, time: request.time,
                    itemId: request.itemId, itemCode: request.itemCode, itemName: request.itemName,
                    systemStockPieces: request.systemStockPieces, countedPieces: request.countedPieces,
                    variancePieces: request.variancePieces, reason: request.reason || 'Stock count approved',
                    auditedBy: request.createdByName, approvedBy: this.getCurrentUser().name
                });
            } else if (request.type === 'customer_return') {
                request.returnEntry.approvalRequestId = request.id;
                const approvedReturn = this.addReturn(request.returnEntry);
                request.returnId = approvedReturn.id;
            } else if (request.type === 'saved_item_return') {
                const customer = this.getCustomerById(request.customerId);
                if (customer && Array.isArray(customer.itemsWishlist)) {
                    customer.itemsWishlist = customer.itemsWishlist.filter(item => item.id !== request.savedItemId);
                    this.saveCustomer(customer);
                }
            }
        }
        request.status = decision;
        request.reviewedAt = new Date().toISOString();
        request.reviewedBy = this.getCurrentUser().name;
        request.reviewNotes = String(reviewNotes || '').trim();
        this.set(STORAGE_KEYS.APPROVAL_REQUESTS, requests);
        return request;
    }

    // ================= Credit Customers =================
    getCustomers() {
        return this.get(STORAGE_KEYS.CUSTOMERS);
    }

    getCustomerById(id) {
        return this.getCustomers().find(c => c.id === id);
    }

    saveCustomer(customer) {
        const customers = this.getCustomers();
        const index = customers.findIndex(c => c.id === customer.id);
        if (index >= 0) {
            customers[index] = customer;
        } else {
            customer.id = 'cust-' + Date.now();
            customer.createdAt = new Date().toISOString();
            customer.currentBalance = Number(customer.currentBalance) || 0;
            customer.itemsWishlist = customer.itemsWishlist || [];
            customers.push(customer);
        }
        this.set(STORAGE_KEYS.CUSTOMERS, customers);
        return customer;
    }

    deleteCustomer(id) {
        const customers = this.getCustomers().filter(c => c.id !== id);
        return this.set(STORAGE_KEYS.CUSTOMERS, customers);
    }

    recordDebtPayment(customerId, amount, paymentMethod, reference, note, cashierName) {
        const customer = this.getCustomerById(customerId);
        if (!customer) return false;

        const payAmt = Number(amount) || 0;
        customer.currentBalance = Math.max(0, (customer.currentBalance || 0) - payAmt);
        if (customer.currentBalance === 0 && Array.isArray(customer.itemsWishlist)) {
            customer.itemsWishlist = customer.itemsWishlist.filter(item => item.status !== 'Supplied (On Credit)');
        }
        this.saveCustomer(customer);

        // Record in cash book
        const today = new Date().toISOString().split('T')[0];
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const receiptNo = this.generateReceiptNumber('CDP');
        this.addCashBookEntry({
            locationId: this.getActiveLocationId(),
            date: today,
            time: time,
            type: 'inflow',
            category: 'Debt Payment',
            account: paymentMethod,
            cashAmount: paymentMethod === 'cash' ? payAmt : 0,
            bankAmount: paymentMethod === 'bank' ? payAmt : 0,
            receiptNo,
            description: `Debt payment by ${customer.name}${reference ? ' (Ref: ' + reference + ')' : ''}${note ? ' - ' + note : ''}`,
            recordedBy: cashierName || 'Cashier'
        });

        return receiptNo;
    }

    getPendingOrders() { return this.get(STORAGE_KEYS.PENDING_ORDERS); }
    savePendingOrder(order) {
        const orders = this.getPendingOrders();
        order.id = order.id || this.generateReceiptNumber('ORD');
        order.status = 'pending';
        order.createdAt = order.createdAt || new Date().toISOString();
        const index = orders.findIndex(row => row.id === order.id);
        if (index >= 0) orders[index] = order;
        else orders.unshift(order);
        this.set(STORAGE_KEYS.PENDING_ORDERS, orders);
        return order;
    }
    removePendingOrder(id) {
        return this.set(STORAGE_KEYS.PENDING_ORDERS, this.getPendingOrders().filter(order => order.id !== id));
    }

    // ================= Cash Book =================
    getCashBook() {
        return this.get(STORAGE_KEYS.CASHBOOK);
    }

    addCashBookEntry(entry) {
        const entries = this.getCashBook();
        entry.id = 'CB-' + Date.now();
        entry.timestamp = Date.now();
        entry.locationId = entry.locationId || this.getActiveLocationId();
        entries.unshift(entry);
        this.set(STORAGE_KEYS.CASHBOOK, entries);
        return entry;
    }

    calculateBalances(locationId = null) {
        let entries = this.getCashBook();
        if (locationId) {
            entries = entries.filter(e => e.locationId === locationId);
        }

        let totalCash = 0;
        let totalBank = 0;

        entries.forEach(e => {
            const cash = Number(e.cashAmount) || 0;
            const bank = Number(e.bankAmount) || 0;
            if (e.type === 'inflow') {
                totalCash += cash;
                totalBank += bank;
            } else if (e.type === 'outflow') {
                totalCash -= cash;
                totalBank -= bank;
            }
        });

        return {
            cash: totalCash,
            bank: totalBank,
            total: totalCash + totalBank
        };
    }

    // ================= Stock Audits & Taking =================
    getStockAudits() {
        return this.get(STORAGE_KEYS.STOCK_AUDITS);
    }

    addStockAudit(audit) {
        const audits = this.getStockAudits();
        audit.id = 'AUDIT-' + Date.now();
        audit.timestamp = Date.now();
        audit.locationId = audit.locationId || this.getActiveLocationId();
        audits.unshift(audit);
        this.set(STORAGE_KEYS.STOCK_AUDITS, audits);
        return audit;
    }

    // Mandatory Stock Adjustment with enforced reasons
    addStockAdjustment(itemId, locationId, deltaPieces, reasonType, explanation, user) {
        this.assertRole(['admin', 'manager', 'supervisor', 'storekeeper'], 'adjust inventory counts');
        if (!reasonType || !explanation) {
            throw new Error('A valid stock adjustment reason and explanation are mandatory.');
        }

        const item = this.getItemById(itemId);
        if (!item) return null;

        const currentStock = this.getItemStockAt(itemId, locationId);
        const newStock = Math.max(0, currentStock + deltaPieces);
        this.updateItemStockAt(itemId, locationId, deltaPieces);

        const audit = {
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            itemId: item.id,
            itemCode: item.code,
            itemName: item.name,
            locationId: locationId,
            locationName: this.getLocationName(locationId),
            systemStockPieces: currentStock,
            countedPieces: newStock,
            variancePieces: deltaPieces,
            reason: `[${reasonType.toUpperCase()}] ${explanation}`,
            auditedBy: user ? user.name : 'Supervisor'
        };

        this.addStockAudit(audit);
        return { item, audit };
    }

    // ================= Suppliers & Purchasing =================
    getSuppliers() {
        return this.get(STORAGE_KEYS.SUPPLIERS);
    }

    getSupplierById(id) {
        return this.getSuppliers().find(s => s.id === id);
    }

    saveSupplier(supplier) {
        const suppliers = this.getSuppliers();
        const index = suppliers.findIndex(s => s.id === supplier.id);
        if (index >= 0) {
            suppliers[index] = supplier;
        } else {
            supplier.id = 'sup-' + Date.now();
            supplier.currentBalance = Number(supplier.currentBalance) || 0;
            suppliers.push(supplier);
        }
        this.set(STORAGE_KEYS.SUPPLIERS, suppliers);
        return supplier;
    }

    deleteSupplier(id) {
        const suppliers = this.getSuppliers().filter(s => s.id !== id);
        return this.set(STORAGE_KEYS.SUPPLIERS, suppliers);
    }

    getPurchases() {
        return this.get(STORAGE_KEYS.PURCHASES);
    }

    addPurchaseOrder(po) {
        const purchases = this.getPurchases();
        po.id = 'PO-' + Date.now().toString().slice(-6);
        po.date = po.date || new Date().toISOString().split('T')[0];
        po.time = po.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        po.timestamp = Date.now();

        // Increase inventory stock at the receiving location
        po.items.forEach(it => {
            const item = this.getItemById(it.itemId);
            if (item) {
                const totalPieces = this.unitToPieces(item, it.unit, it.qty);
                this.updateItemStockAt(item.id, po.locationId, totalPieces);
            }
        });

        // Update supplier balance if on credit or cashbook if paid
        if (po.paymentStatus === 'credit' && po.supplierId) {
            const supplier = this.getSupplierById(po.supplierId);
            if (supplier) {
                supplier.currentBalance = (supplier.currentBalance || 0) + Number(po.totalAmount);
                this.saveSupplier(supplier);
            }
        } else if (po.paymentStatus === 'paid') {
            this.addCashBookEntry({
                locationId: po.locationId,
                date: po.date,
                time: po.time,
                type: 'outflow',
                category: 'Supplier Payment',
                account: po.paymentMethod || 'bank',
                cashAmount: po.paymentMethod === 'cash' ? Number(po.totalAmount) : 0,
                bankAmount: po.paymentMethod !== 'cash' ? Number(po.totalAmount) : 0,
                description: `PO #${po.id} payment to ${po.supplierName}`,
                recordedBy: po.recordedBy
            });
        }

        purchases.unshift(po);
        this.set(STORAGE_KEYS.PURCHASES, purchases);
        return po;
    }

    // ================= Damaged, Faulty & Expired Stock =================
    getDamagedStock() {
        return this.get(STORAGE_KEYS.DAMAGED_STOCK);
    }

    addDamagedStock(entry) {
        this.assertRole(['admin', 'manager', 'supervisor', 'storekeeper'], 'log damaged or faulty stock');
        const list = this.getDamagedStock();
        entry.id = 'DMG-' + Date.now().toString().slice(-6);
        entry.date = entry.date || new Date().toISOString().split('T')[0];
        entry.time = entry.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        entry.timestamp = Date.now();
        entry.status = 'quarantined';

        const item = this.getItemById(entry.itemId);
        if (item) {
            const pieces = this.unitToPieces(item, entry.unit, entry.qty);
            entry.costPrice = item.costPricePcs || 0;
            entry.totalLoss = pieces * (item.costPricePcs || 0);

            // Deduct from regular sellable stock at this location
            this.updateItemStockAt(item.id, entry.locationId, -pieces);

            // Record stock audit
            this.addStockAudit({
                locationId: entry.locationId,
                date: entry.date,
                time: entry.time,
                itemId: item.id,
                itemCode: item.code,
                itemName: item.name,
                systemStockPieces: this.getItemStockAt(item.id, entry.locationId) + pieces,
                countedPieces: this.getItemStockAt(item.id, entry.locationId),
                variancePieces: -pieces,
                reason: `[DAMAGED/FAULTY: ${entry.reasonType}] ${entry.explanation}`,
                auditedBy: entry.recordedBy
            });
        }

        list.unshift(entry);
        this.set(STORAGE_KEYS.DAMAGED_STOCK, list);
        return entry;
    }

    updateDamagedStockStatus(id, status, notes, user) {
        const list = this.getDamagedStock();
        const entry = list.find(d => d.id === id);
        if (!entry) return null;

        const prevStatus = entry.status;
        entry.status = status;
        if (notes) entry.resolutionNotes = notes;
        entry.resolvedBy = user ? user.name : 'Supervisor';
        entry.resolvedAt = new Date().toISOString();

        // If repaired & restored back to sellable stock from quarantine
        if (prevStatus === 'quarantined' && status === 'restocked') {
            const item = this.getItemById(entry.itemId);
            if (item) {
                const pieces = this.unitToPieces(item, entry.unit, entry.qty);
                this.updateItemStockAt(item.id, entry.locationId, pieces);
                this.addStockAudit({
                    locationId: entry.locationId,
                    date: new Date().toISOString().split('T')[0],
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    itemId: item.id,
                    itemCode: item.code,
                    itemName: item.name,
                    systemStockPieces: this.getItemStockAt(item.id, entry.locationId) - pieces,
                    countedPieces: this.getItemStockAt(item.id, entry.locationId),
                    variancePieces: pieces,
                    reason: `[DAMAGED STOCK REPAIRED/RESTOCKED] ${notes || 'Returned to sellable stock'}`,
                    auditedBy: entry.resolvedBy
                });
            }
        }

        this.set(STORAGE_KEYS.DAMAGED_STOCK, list);
        return entry;
    }

    // ================= Daily Cash & M-Pesa Reconciliations =================
    getReconciliations() {
        return this.get(STORAGE_KEYS.RECONCILIATIONS);
    }

    addReconciliation(rec) {
        const list = this.getReconciliations();
        rec.id = 'REC-SH-' + Date.now().toString().slice(-6);
        rec.date = rec.date || new Date().toISOString().split('T')[0];
        rec.time = rec.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        rec.timestamp = Date.now();

        // Calculate variances
        rec.variance = (Number(rec.actualCountedCash) || 0) - (Number(rec.expectedClosingCash) || 0);
        rec.mpesaVariance = (Number(rec.mpesaActual) || 0) - (Number(rec.mpesaExpected) || 0);

        list.unshift(rec);
        this.set(STORAGE_KEYS.RECONCILIATIONS, list);
        return rec;
    }

    // ================= Proforma Invoices & Delivery Notes =================
    getProformas() {
        return this.get(STORAGE_KEYS.PROFORMAS);
    }

    saveProforma(proforma) {
        const list = this.getProformas();
        const existingIdx = proforma.id ? list.findIndex(p => p.id === proforma.id) : -1;
        if (existingIdx >= 0) {
            list[existingIdx] = { ...list[existingIdx], ...proforma };
            this.set(STORAGE_KEYS.PROFORMAS, list);
            return list[existingIdx];
        }
        proforma.id = proforma.id || 'PRO-' + Date.now().toString().slice(-6);
        proforma.date = proforma.date || new Date().toISOString().split('T')[0];
        proforma.time = proforma.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        proforma.timestamp = Date.now();
        list.unshift(proforma);
        this.set(STORAGE_KEYS.PROFORMAS, list);
        return proforma;
    }

    deleteProforma(id) {
        const list = this.getProformas().filter(p => p.id !== id);
        return this.set(STORAGE_KEYS.PROFORMAS, list);
    }

    getDeliveryNotes() {
        return this.get(STORAGE_KEYS.DELIVERY_NOTES);
    }

    saveDeliveryNote(dn) {
        const list = this.getDeliveryNotes();
        dn.id = dn.id || 'DN-' + Date.now().toString().slice(-6);
        dn.date = dn.date || new Date().toISOString().split('T')[0];
        dn.time = dn.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        dn.timestamp = Date.now();
        list.unshift(dn);
        this.set(STORAGE_KEYS.DELIVERY_NOTES, list);
        return dn;
    }

    // ================= Offline Sales & Sync Queue =================
    isOfflineMode() {
        return localStorage.getItem(STORAGE_KEYS.OFFLINE_MODE) === 'true';
    }

    toggleOfflineMode(enable) {
        localStorage.setItem(STORAGE_KEYS.OFFLINE_MODE, enable ? 'true' : 'false');
        return enable;
    }

    getSyncQueue() {
        return this.get(STORAGE_KEYS.SYNC_QUEUE);
    }

    getSyncAuditLog() {
        return this.get(STORAGE_KEYS.SYNC_AUDIT_LOG);
    }

    addSyncAuditEntry(entry) {
        const logs = this.getSyncAuditLog();
        logs.unshift({
            id: 'SYNC-' + Date.now().toString().slice(-6),
            timestamp: new Date().toISOString(),
            ...entry
        });
        this.set(STORAGE_KEYS.SYNC_AUDIT_LOG, logs.slice(0, 100));
    }

    queueOfflineSale(sale) {
        const queue = this.getSyncQueue();
        // Prevent duplicate offline queue IDs
        if (queue.some(q => q.id === sale.id)) {
            return sale;
        }
        sale.offlineQueuedAt = new Date().toISOString();
        sale.syncStatus = 'pending';
        queue.push(sale);
        this.set(STORAGE_KEYS.SYNC_QUEUE, queue);
        return sale;
    }

    processSyncQueue() {
        const queue = this.getSyncQueue();
        if (queue.length === 0) return { syncedCount: 0, conflicts: [] };

        const sales = this.getSales();
        const conflicts = [];
        let syncedCount = 0;

        queue.forEach(queued => {
            const saleInDb = sales.find(s => s.id === queued.id);
            const hasStockConflict = (queued.stockConflicts && queued.stockConflicts.length > 0);
            if (hasStockConflict) {
                conflicts.push({
                    saleId: queued.id,
                    locationName: queued.locationName,
                    cashierName: queued.cashierName,
                    conflicts: queued.stockConflicts
                });
                this.addSyncAuditEntry({
                    saleId: queued.id,
                    status: 'conflict_flagged',
                    deviceId: queued.deviceId || this.getDeviceId(),
                    locationName: queued.locationName,
                    employeeName: queued.cashierName,
                    message: `Stock conflict flagged on sync: ${queued.stockConflicts.map(c => `${c.itemCode} (Avail ${c.availableBefore} vs Sold ${c.requested})`).join(', ')}`
                });
            } else {
                this.addSyncAuditEntry({
                    saleId: queued.id,
                    status: 'synced',
                    deviceId: queued.deviceId || this.getDeviceId(),
                    locationName: queued.locationName,
                    employeeName: queued.cashierName,
                    message: `Offline sale ${queued.id} (${queued.grandTotal} KES) synchronised cleanly.`
                });
            }
            if (saleInDb) {
                saleInDb.syncStatus = hasStockConflict ? 'conflict' : 'synced';
                saleInDb.syncedAt = new Date().toISOString();
            }
            syncedCount++;
        });

        this.set(STORAGE_KEYS.SALES, sales);
        this.set(STORAGE_KEYS.SYNC_QUEUE, []);
        return { syncedCount, conflicts };
    }

    getSmsLog() {
        return this.get(STORAGE_KEYS.SMS_LOG);
    }

    logSmsNotification(entry) {
        const logs = this.getSmsLog();
        logs.unshift({
            id: 'SMS-' + Date.now().toString().slice(-6),
            timestamp: new Date().toISOString(),
            ...entry
        });
        this.set(STORAGE_KEYS.SMS_LOG, logs.slice(0, 100));
    }

    // ================= Comprehensive Profit & Business Analytics =================
    calculateProfitReport(startDate, endDate, locationId = 'all', employeeId = 'all') {
        let sales = this.getSales().filter(s => s.status !== 'voided');
        let cashbook = this.getCashBook();

        // Date filter
        if (startDate) sales = sales.filter(s => s.date >= startDate);
        if (endDate) sales = sales.filter(s => s.date <= endDate);
        if (locationId !== 'all') sales = sales.filter(s => s.locationId === locationId);
        if (employeeId !== 'all') sales = sales.filter(s => s.cashierId === employeeId);

        let totalGrossSales = 0;
        let totalCOGS = 0;
        const productProfitMap = {};
        const employeeProfitMap = {};
        const locationProfitMap = {};

        sales.forEach(sale => {
            const saleTotal = Number(sale.grandTotal) || 0;
            totalGrossSales += saleTotal;

            // Track employee performance
            const empKey = sale.cashierName || 'Staff';
            if (!employeeProfitMap[empKey]) {
                employeeProfitMap[empKey] = { name: empKey, sales: 0, cogs: 0, grossProfit: 0, txCount: 0 };
            }
            employeeProfitMap[empKey].sales += saleTotal;
            employeeProfitMap[empKey].txCount += 1;

            // Track location performance
            const locKey = sale.locationName || 'Main Store';
            if (!locationProfitMap[locKey]) {
                locationProfitMap[locKey] = { name: locKey, sales: 0, cogs: 0, grossProfit: 0, expenses: 0 };
            }
            locationProfitMap[locKey].sales += saleTotal;

            // Calculate cost of goods sold per item
            sale.items.forEach(it => {
                const item = this.getItemById(it.itemId);
                const pieces = item ? this.unitToPieces(item, it.unit, it.qty) : (Number(it.qty) || 1);
                const cost = pieces * (item ? (item.costPricePcs || 0) : 0);
                const lineRevenue = Number(it.total) || 0;
                const lineProfit = lineRevenue - cost;

                totalCOGS += cost;
                employeeProfitMap[empKey].cogs += cost;
                employeeProfitMap[empKey].grossProfit += lineProfit;
                locationProfitMap[locKey].cogs += cost;
                locationProfitMap[locKey].grossProfit += lineProfit;

                // Product profitability
                const prodKey = it.name || it.code;
                if (!productProfitMap[prodKey]) {
                    productProfitMap[prodKey] = {
                        name: it.name,
                        code: it.code,
                        unitsSold: 0,
                        piecesSold: 0,
                        revenue: 0,
                        cogs: 0,
                        grossProfit: 0
                    };
                }
                productProfitMap[prodKey].unitsSold += Number(it.qty) || 1;
                productProfitMap[prodKey].piecesSold += pieces;
                productProfitMap[prodKey].revenue += lineRevenue;
                productProfitMap[prodKey].cogs += cost;
                productProfitMap[prodKey].grossProfit += lineProfit;
            });
        });

        // Deduct customer returns in date range
        let returns = this.getReturns();
        if (startDate) returns = returns.filter(r => r.date >= startDate);
        if (endDate) returns = returns.filter(r => r.date <= endDate);
        if (locationId !== 'all') returns = returns.filter(r => r.locationId === locationId);
        const totalReturns = returns.reduce((sum, r) => sum + (Number(r.refundAmount) || 0), 0);

        const netSales = Math.max(0, totalGrossSales - totalReturns);
        const grossProfit = netSales - totalCOGS;
        const grossMarginPercent = netSales > 0 ? ((grossProfit / netSales) * 100).toFixed(1) : 0;

        // Operating Expenses breakdown from Cash Book (exclude transfers, refunds, supplier stock purchases, void reversals)
        let expenses = cashbook.filter(e =>
            e.type === 'outflow' &&
            e.category !== 'Customer Refund' &&
            e.category !== 'Internal Transfer' &&
            e.category !== 'Voided Sale Reversal' &&
            e.category !== 'Supplier Payment'
        );
        if (startDate) expenses = expenses.filter(e => e.date >= startDate);
        if (endDate) expenses = expenses.filter(e => e.date <= endDate);
        if (locationId !== 'all') expenses = expenses.filter(e => e.locationId === locationId);

        const expensesByCategory = {};
        let totalExpenses = 0;
        expenses.forEach(e => {
            const amt = (Number(e.cashAmount) || 0) + (Number(e.bankAmount) || 0);
            totalExpenses += amt;
            const cat = e.category || 'Other Expense';
            expensesByCategory[cat] = (expensesByCategory[cat] || 0) + amt;

            const expLocName = e.locationId ? this.getLocationName(e.locationId) : 'Main Store';
            if (!locationProfitMap[expLocName]) {
                locationProfitMap[expLocName] = { name: expLocName, sales: 0, cogs: 0, grossProfit: 0, expenses: 0 };
            }
            locationProfitMap[expLocName].expenses += amt;
        });

        const netProfit = grossProfit - totalExpenses;

        return {
            totalGrossSales,
            totalReturns,
            netSales,
            totalCOGS,
            grossProfit,
            grossMarginPercent,
            totalExpenses,
            netProfit,
            expensesByCategory,
            productProfits: Object.values(productProfitMap).sort((a, b) => b.grossProfit - a.grossProfit),
            employeeProfits: Object.values(employeeProfitMap).sort((a, b) => b.sales - a.sales),
            locationProfits: Object.values(locationProfitMap).sort((a, b) => b.sales - a.sales)
        };
    }

    // ================= Executive Management Dashboard Metrics =================
    calculateDashboardMetrics() {
        const today = new Date().toISOString().split('T')[0];
        const sales = this.getSales().filter(s => s.date === today && s.status !== 'voided');
        const cashbook = this.getCashBook().filter(e =>
            e.date === today &&
            e.type === 'outflow' &&
            e.category !== 'Internal Transfer' &&
            e.category !== 'Customer Refund' &&
            e.category !== 'Voided Sale Reversal'
        );
        const customers = this.getCustomers();
        const suppliers = this.getSuppliers();
        const transfers = this.getTransfers();
        const items = this.getItems();

        const todayReport = this.calculateProfitReport(today, today);

        // 1. Today's Sales
        const todaySales = sales.reduce((sum, s) => sum + (Number(s.grandTotal) || 0), 0);

        // 2. Today's Expenses
        const todayExpenses = cashbook.reduce((sum, e) => sum + (Number(e.cashAmount) || 0) + (Number(e.bankAmount) || 0), 0);

        // 3. Outstanding Customer Credit & Supplier Balances
        const totalCustomerDebts = customers.reduce((sum, c) => sum + (Number(c.currentBalance) || 0), 0);
        const totalSupplierBalances = suppliers.reduce((sum, s) => sum + (Number(s.currentBalance) || 0), 0);

        // 4. Low Stock Products
        const lowStockItems = items.filter(i => (Number(i.stockPieces) || 0) <= (Number(i.minStockAlert) || 10));

        // 5. Total Stock Valuation
        const currentStockValuation = items.reduce((sum, i) => sum + ((Number(i.stockPieces) || 0) * (Number(i.costPricePcs) || Number(i.wholesalePricePcs) || 0)), 0);

        // 6. Sales from Every Cashier in Real Time (Today)
        const cashierSalesMap = {};
        sales.forEach(s => {
            const name = s.cashierName || 'Cashier';
            cashierSalesMap[name] = (cashierSalesMap[name] || 0) + Number(s.grandTotal);
        });

        // 7. Sales by Shop and Store in Real Time (Today)
        const locationSalesMap = {};
        sales.forEach(s => {
            const loc = s.locationName || 'Main Store';
            locationSalesMap[loc] = (locationSalesMap[loc] || 0) + Number(s.grandTotal);
        });

        // 8. Collections by payment method today (only confirmed M-Pesa counts as confirmed bank)
        let cashCollected = 0;
        let bankMpesaCollected = 0;
        let creditSalesToday = 0;
        let pendingMpesaCount = 0;
        sales.forEach(s => {
            cashCollected += Number(s.amountPaidCash) || 0;
            if (s.mpesaVerificationStatus === 'pending_verification') {
                pendingMpesaCount++;
            } else {
                bankMpesaCollected += Number(s.amountPaidBank) || 0;
            }
            if (s.paymentMethod === 'credit') creditSalesToday += Number(s.grandTotal) || 0;
        });

        // 9. Fast-moving products (last 30 days)
        const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
        const fastMoving = this.calculateProfitReport(monthAgo, today).productProfits.slice(0, 5);

        return {
            todaySales,
            todayExpenses,
            todayGrossProfit: todayReport.grossProfit,
            todayProfit: todayReport.netProfit,
            totalCustomerDebts,
            totalSupplierBalances,
            lowStockCount: lowStockItems.length,
            currentStockValuation,
            cashierSales: cashierSalesMap,
            locationSales: locationSalesMap,
            cashCollected,
            bankMpesaCollected,
            creditSalesToday,
            pendingMpesaCount,
            pendingTransfersCount: transfers.filter(t => t.status === 'dispatched').length,
            pendingSyncCount: this.getSyncQueue().length,
            fastMovingProducts: fastMoving
        };
    }

    // ================= Backups & Reset =================
    exportBackup() {
        this.assertAdmin('export system backup');
        const payload = {
            version: '3.0.0',
            exportedAt: new Date().toISOString(),
            settings: this.getSettings(),
            locations: this.getLocations(),
            deletedLocations: JSON.parse(localStorage.getItem('bygrace_deleted_locations') || '[]'),
            transfers: this.getTransfers(),
            users: this.getUsers(),
            items: this.getItems(),
            customers: this.getCustomers(),
            sales: this.getSales(),
            returns: this.getReturns(),
            cashbook: this.getCashBook(),
            stockAudits: this.getStockAudits(),
            suppliers: this.getSuppliers(),
            purchases: this.getPurchases(),
            damagedStock: this.getDamagedStock(),
            reconciliations: this.getReconciliations(),
            approvalRequests: this.getApprovalRequests(),
            pendingOrders: this.getPendingOrders(),
            proformas: this.getProformas(),
            deliveryNotes: this.getDeliveryNotes(),
            syncAuditLog: this.getSyncAuditLog(),
            smsLog: this.getSmsLog()
        };
        return JSON.stringify(payload, null, 2);
    }

    importBackup(jsonString) {
        this.assertAdmin('restore system backup');
        try {
            const data = JSON.parse(jsonString);
            if (data.settings) this.set(STORAGE_KEYS.SETTINGS, data.settings);
            if (data.locations) this.set(STORAGE_KEYS.LOCATIONS, data.locations);
            if (data.deletedLocations) localStorage.setItem('bygrace_deleted_locations', JSON.stringify(data.deletedLocations));
            if (data.transfers) this.set(STORAGE_KEYS.TRANSFERS, data.transfers);
            if (data.users && !(window.sync && window.sync.enabled)) this.set(STORAGE_KEYS.USERS, data.users);   // staff/PINs are managed on the server
            if (data.items) this.set(STORAGE_KEYS.ITEMS, data.items);
            if (data.customers) this.set(STORAGE_KEYS.CUSTOMERS, data.customers);
            if (data.sales) this.set(STORAGE_KEYS.SALES, data.sales);
            if (data.returns) this.set(STORAGE_KEYS.RETURNS, data.returns);
            if (data.cashbook) this.set(STORAGE_KEYS.CASHBOOK, data.cashbook);
            if (data.stockAudits) this.set(STORAGE_KEYS.STOCK_AUDITS, data.stockAudits);
            if (data.suppliers) this.set(STORAGE_KEYS.SUPPLIERS, data.suppliers);
            if (data.purchases) this.set(STORAGE_KEYS.PURCHASES, data.purchases);
            if (data.damagedStock) this.set(STORAGE_KEYS.DAMAGED_STOCK, data.damagedStock);
            if (data.reconciliations) this.set(STORAGE_KEYS.RECONCILIATIONS, data.reconciliations);
            if (data.approvalRequests) this.set(STORAGE_KEYS.APPROVAL_REQUESTS, data.approvalRequests);
            if (data.pendingOrders) this.set(STORAGE_KEYS.PENDING_ORDERS, data.pendingOrders);
            if (data.proformas) this.set(STORAGE_KEYS.PROFORMAS, data.proformas);
            if (data.deliveryNotes) this.set(STORAGE_KEYS.DELIVERY_NOTES, data.deliveryNotes);
            if (data.syncAuditLog) this.set(STORAGE_KEYS.SYNC_AUDIT_LOG, data.syncAuditLog);
            if (data.smsLog) this.set(STORAGE_KEYS.SMS_LOG, data.smsLog);
            if (window.sync && window.sync.enabled) {
                // A restore replaces what is on the server (Administrator only)
                Object.keys(localStorage).forEach(k => { if (window.sync.isShared(k)) window.sync.queue(k, true); });
            }
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }

    resetToDefault() {
        this.assertAdmin('reset database to factory demo');
        const serverMode = !!(window.sync && window.sync.enabled);
        const keepVersions = localStorage.getItem('bygrace_versions');
        const keepDevice = localStorage.getItem(STORAGE_KEYS.OFFLINE_DEVICE_ID);
        localStorage.clear();
        if (keepDevice) localStorage.setItem(STORAGE_KEYS.OFFLINE_DEVICE_ID, keepDevice);
        this.init();
        if (serverMode) {
            if (keepVersions) localStorage.setItem('bygrace_versions', keepVersions);
            window.sync.scrubLocalPins();
            Object.keys(localStorage).forEach(k => { if (window.sync.isShared(k)) window.sync.queue(k, true); });
            window.sync.pullAll();   // restores the staff list from the server
        }
        return true;
    }
}

// Global database instance
window.db = new Database();
