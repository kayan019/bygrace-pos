# Bygrace Electronics Shop - Sales POS & Inventory System

A comprehensive, production-ready Point of Sale (POS) and inventory management web application built specifically for **Bygrace Electronics Shop**.

---

## ⚡ Key Highlights & Core Features

### 1. Electronic Products & Multi-Unit Packaging (Ctn, Pkt, Pcs)
- **Item Codes / Barcodes**: Every electronic item has a unique item code (e.g., `BLB-09W`, `RAD-SOLAR01`, `SPK-BT10W`, `SW-1G1W`, `SKT-13ADBL-USB`).
- **Flexible Packaging Conversion**:
  - Different items have different numbers of pieces in a carton (`ctn`) and packet (`pkt`).
  - Example: `BLB-09W` LED Bulb has 100 pcs per carton and 10 pcs per packet; `SPK-PARTY60W` has 4 pcs per carton.
  - Selling units supported: **Carton (`ctn`)**, **Packet (`pkt`)**, and **Pieces (`pcs`)**.
  - Stock is tracked down to base pieces with clear breakdown display (e.g. `3 Ctns + 2 Pkts + 4 Pcs`).
- **Pre-Loaded Electronic Categories**:
  - **Bulbs & Globes with Different Watts**: 5W, 9W, 12W, 18W, 24W, 50W Industrial Globe, 100W High Power Globe.
  - **Radios**: Solar Multi-band Radio with Flashlight, Mini Pocket FM/AM Radio, Classic Vintage Bluetooth/USB Radio.
  - **Bluetooth Speakers**: Waterproof 10W BT Speaker, Heavy Bass 30W Boombox with RGB, Outdoor 60W Trolley Party Speaker.
  - **Switches & Sockets**: 1-Gang 1-Way Switch, 2-Gang 2-Way Switch, 13A Single Socket with Neon, 13A Twin Socket with Dual USB, 45A DP Cooker/Heater Switch.
  - **Other Items**: 4-Way 3M Extension Socket, Insulation Tape (10-packs), Digital Multimeter AC/DC Tester.

### 2. Multi-Location System & All-Location Access
- **All registered shops and stores accessible by employees**: Employees can switch and work from any shop or store location via the top bar location selector.
- **Role-based permissions are strictly maintained**: While any employee can access all locations, their role permissions (salesperson vs supervisor vs manager) govern what actions they can perform.
- **Separate per-location stock tracking**: Stock is tracked individually at every store (e.g. `Main Store / Central Warehouse`, `Main Shop - Stall G-14`, `CBD Branch Shop`).
- **Direct Sales from Any Location**: Cashiers can sell directly from a central store or warehouse (including full carton sales) or from retail shops.
- **Manage Locations**: Managers can add new shops and stores as ByGrace Electronics expands.

### 3. Stock Transfer Workflow & Compulsory Physical Receiving
- **No Approval Stage Required**: Any authorized employee can create and dispatch stock transfers immediately without waiting for an approval step.
- **Compulsory Physical Receiving Confirmation**: The receiving employee at the destination location physically inspects items and confirms receipt before destination stock is credited.
- **Full Traceable Audit Trail**:
  - Employee who created the transfer (name, username, timestamp)
  - Employee who dispatched the goods (name, username, timestamp)
  - Employee who received and confirmed the goods (name, username, timestamp)
  - Sending location (From) & Receiving location (To)
  - Product quantities in **Cartons (`ctn`)**, **Packets (`pkt`)**, and **Pieces (`pcs`)**, plus total equivalent pieces
  - Full logging of any discrepancies (shortages, excess, or transit damage) without silent adjustments
- **Thermal Stock Transfer Receipt**:
  - Automatically formats and prints an official 80mm thermal transfer receipt matching the exact store specification.
  - Lists items, Carton, Packet, and Piece counts, total equivalent pieces, dispatch and receiving signatures/confirmation lines.
  - Printable at dispatch time and again after receiving confirmation (reprints marked as copy).

### 4. Multi-Tier Pricing (Wholesale & Retail)
- Instant toggle between **Retail Pricing** and **Wholesale Pricing** at invoice level or item level.
- Unit prices automatically adjust for Cartons, Packets, and Pieces based on the chosen pricing tier.

### 3. Fast Sales POS Terminal & Receipt Printing
- Instant barcode/code search (`F2` shortcut or scanner input).
- Interactive cart with quantity counter and unit pills (`Pcs`, `Pkt`, `Ctn`).
- Payment methods: **Cash**, **Bank / Mobile Money**, **Split (Cash + Bank)**, or **On Credit**.
- Automatic change calculation.
- **Thermal Receipt Printing**: High-contrast, clean 80mm thermal receipt generator displaying store info, receipt #, cashier, date/time, customer name, itemized products, units, quantities, prices, payment details, and barcode.

### 4. Customer Returns & Restocking
- Process returned electronics with receipt lookup or direct item selection.
- Choose whether to restock back to the shelf or flag as defective/scrapped.
- Refund via **Cash**, **Bank**, or **Credit Account Balance Reduction**.
- Automatically logs cash outflow in the store Cash Book and prints an official **Return Voucher / Slip**.

### 5. Credit Customers & Debtors Management
- Register wholesale or credit clients with name, phone, shop location, credit limit, and notes.
- **Customer Requested Items / Credit Cart**: Save items the customer wants or took on credit with unit, quantity, and amounts.
- **Print Credit Receipts / Invoices**: Generates official itemized credit invoice showing previously owed balance, new items list, and total outstanding debt with customer signature line.
- **Record Debt Payments**: Record cash or bank payments from debtors, update customer balance, update Cash Book, and print payment receipt.
- **Dispatch to Sale**: Option to immediately dispatch saved credit items into an official sale that deducts stock and posts to ledger.

### 6. Role-Based Access Control (RBAC) & Employee Moves
- **Role Permissions**:
  - **Sales Person**: Can make sales, process returns, view receipts. **STRICTLY RESTRICTED** from stock taking, store cash book, staff management, and system settings.
  - **Supervisor**: Can make sales, process returns, perform stock taking & reconciliation, view daily sales reports. Restricted from employee modifications and cash book adjustments.
  - **Manager / Owner**: Full unrestricted master access to all financial, employee, and inventory operations.
- Dedicated page to add/edit employees, assign roles, set 4-digit PINs, and view active restrictions.
- Instant user switching via the user card in the bottom sidebar.

### 7. Physical Stock Taking & Count Reconciliation
- Restricted from sales persons (accessible by supervisor and manager).
- Enter counted physical Cartons, Packets, and Pieces.
- System calculates total pieces, compares against system records, and shows **Surplus / Shortage / Exact Match**.
- Reconcile & save audit with timestamp, staff name, and notes.
- Restock shipment tool to quickly add new cartons/packets received from suppliers.

### 8. Store Cash Book (Cash in Drawer vs Bank)
- Real-time balances:
  - **Cash in Drawer (Petty Cash)**
  - **Bank / Mobile Money Account**
  - **Total Liquid Balance**
- Chronological inflow and outflow log (sales, expenses, debt collections, customer refunds).
- Record shop expenses (rent, electricity, generator fuel, lunch, transport, packaging).
- Internal transfer tool: Cash Drawer ➔ Bank Account deposit or Bank ➔ Cash Drawer withdrawal.

### 9. Daily Sales & Date-Suggested Reports
- View sales for **Today** or **Any Suggested / Custom Selected Date** (`input type="date"`).
- Key Performance Indicators:
  - Gross Sales Revenue
  - Cash Sales vs Bank Sales vs Credit Sales
  - Debt Collections
  - Returns Deductions
  - Net Sales Revenue
  - Estimated Gross Margin / Profit
  - Total Invoices Issued
- Filter sales by cashier, payment method, or wholesale/retail tier.
- View and reprint any past receipt.
- Top selling electronic products ranking by units and revenue.
- Export daily report to Excel-compatible CSV.

### 10. Offline-First & Data Backup
- Works 100% locally in any browser with zero internet or server dependencies.
- One-click **Export Database JSON** and **Import Database JSON** for daily backups to flash drives or cloud storage.
- Factory reset to demo data option.

---

## 👥 Default Login Credentials

| Role | Name | Username | PIN | System Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Manager** | Grace Wambui (Owner) | `admin` | `1234` | Full Master Access (POS, Stock, Cashbook, Staff, Reports, Settings) |
| **Supervisor** | David Mwangi | `david` | `2345` | Sales POS, Returns, Stock Taking, Daily Reports |
| **Salesperson 1** | John Otieno | `john` | `3456` | Sales POS & Receipts Only (**NO Stock Taking**, NO Cashbook) |
| **Salesperson 2** | Mary Achieng | `mary` | `4567` | Sales POS & Receipts Only (**NO Stock Taking**, NO Cashbook) |

---

## 🚀 How to Launch the Web App

1. Double-click `START_BYGRACE_POS.bat` in this folder, **OR**
2. Double-click or open `index.html` in Google Chrome, Microsoft Edge, or any modern web browser.

---

## ⌨️ Helpful Keyboard Shortcuts

- **`F2`**: Jump directly to Barcode Scanner / Product Search box
- **`F4`**: Quick Checkout & Open Payment Modal from Sales POS
- **`ESC`**: Close any open modal / popup window
