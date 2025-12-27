// --- 1. إعدادات قاعدة البيانات والمتغيرات العامة ---
let editingProductIndex = null; // لمتابعة المنتج الذي يتم تعديله
let editingGroupIndex = null;   // لمتابعة المجموعة التي يتم تعديلها
let editingExpenseIndex = null; // لمتابعة المصروف الذي يتم تعديله
let activeTable = null;        // لمتابعة الطاولة النشطة في الكاشير
let cart = [];                 // سلة المشتريات

// تحميل البيانات من LocalStorage
let db = JSON.parse(localStorage.getItem('elite_final_db')) || {
    settings: { name: "كافيه النخبة", logo: "", phone: "" },
    groups: ["مشروبات"], products: [{"group": "مشروبات", "name": "قهوة أحمد's", "price": 100}], sales: [], expenses: [],
    tables: [], tableOrders: {},
    deliveryCart: [], invoiceCounter: 1, archives: []
};

// التأكد من وجود الخصائص الجديدة
if (!db.archives) db.archives = [];

// إضافة بيانات تجريبية للاختبار
if (db.expenses.length === 0) {
    db.expenses.push({
        name: "مصروف تجريبي",
        amount: 50,
        date: new Date().toISOString().split('T')[0]
    });
}

// Polyfills for older browsers
if (!Array.prototype.map) {
    Array.prototype.map = function(callback, thisArg) {
        var result = [];
        for (var i = 0; i < this.length; i++) {
            result.push(callback.call(thisArg, this[i], i, this));
        }
        return result;
    };
}
if (!Array.prototype.filter) {
    Array.prototype.filter = function(callback, thisArg) {
        var result = [];
        for (var i = 0; i < this.length; i++) {
            if (callback.call(thisArg, this[i], i, this)) {
                result.push(this[i]);
            }
        }
        return result;
    };
}
if (!Array.prototype.reduce) {
    Array.prototype.reduce = function(callback, initialValue) {
        var accumulator = initialValue;
        for (var i = 0; i < this.length; i++) {
            accumulator = callback(accumulator, this[i], i, this);
        }
        return accumulator;
    };
}
if (!Array.prototype.forEach) {
    Array.prototype.forEach = function(callback, thisArg) {
        for (var i = 0; i < this.length; i++) {
            callback.call(thisArg, this[i], i, this);
        }
    };
}

// دالة التنسيق بالأرقام (إضافة فوارز)
function formatNum(n) {
    return Number(n).toLocaleString('en-US');
}

// دالة التزامن وحفظ البيانات
function sync() {
    localStorage.setItem('elite_final_db', JSON.stringify(db));
    updateDashboard();
}

// دالة تنسيق الأرقام أثناء الكتابة في الحقول
function formatInputNumber(el) {
    var val = el.value.replace(/,/g, '');
    if (!isNaN(val) && val !== "") {
        el.value = Number(val).toLocaleString('en-US');
    }
}

// --- 2. نظام الملاحة والواجهة ---
function showView(id) {
    var viewSections = document.querySelectorAll('.view-section');
    for (var i = 0; i < viewSections.length; i++) {
        viewSections[i].classList.remove('active');
    }
    var navItems = document.querySelectorAll('.nav-item');
    for (var j = 0; j < navItems.length; j++) {
        navItems[j].classList.remove('active');
    }

    var targetView = document.getElementById('view-' + id);
    if(targetView) targetView.classList.add('active');

    // تحديث البيانات عند فتح كل قسم
    if(id === 'pos') renderPosUI();
    if(id === 'menu') renderMenuAdmin();
    if(id === 'reports') renderReports();
    if(id === 'expenses') renderExpensesLog();
    if(id === 'settings') renderSettingsPage();
    if(id === 'tables') renderTablesPage();
    if(id === 'delivery') renderDeliveryUI();
}

function toggleSidebar() { document.getElementById('sidebar').classList.toggle('closed'); }
function toggleMode() { document.body.classList.toggle('light-mode'); }

function toggleColorTheme() {
    if (document.body.classList.contains('gray-theme')) {
        document.body.classList.remove('gray-theme');
        document.body.classList.add('blue-theme');
    } else if (document.body.classList.contains('blue-theme')) {
        document.body.classList.remove('blue-theme');
        document.body.classList.add('red-theme');
    } else if (document.body.classList.contains('red-theme')) {
        document.body.classList.remove('red-theme');
        document.body.classList.add('green-theme');
    } else if (document.body.classList.contains('green-theme')) {
        document.body.classList.remove('green-theme');
    } else {
        document.body.classList.add('gray-theme');
    }
}

// --- 3. نظام الكاشير (POS) ---
function prepareCashier() {
    activeTable = null; cart = []; showView('pos');
    document.getElementById('pos-title').innerText = "فاتورة بيع مباشرة";
    document.getElementById('table-select-wrap').style.display = "block";
    document.getElementById('btn-save-order').style.display = "block"; // Show save button for direct sales

    var sel = document.getElementById('pos-table-sel');
    sel.innerHTML = '<option value="">-- بيع مباشر --</option>';
    for (var k = 0; k < db.tables.length; k++) {
        sel.innerHTML += '<option value="' + db.tables[k].num + '">طاولة ' + db.tables[k].num + '</option>';
    }
    updateCartUI();
}

function openTable(num) {
    activeTable = num;
    cart = db.tableOrders[num] || []; showView('pos');
    document.getElementById('pos-title').innerText = `طلب الطاولة: ${num}`;
    document.getElementById('table-select-wrap').style.display = "none";
    document.getElementById('btn-save-order').style.display = "block";
    updateCartUI();
}

function assignTable(val) {
    activeTable = val || null;
    document.getElementById('pos-title').innerText = val ? `طاولة: ${val}` : "بيع مباشر";
    document.getElementById('btn-save-order').style.display = "block";
}

function addToCart(name, price) {
    const idx = cart.findIndex(i => i.name === name);
    if(idx > -1) cart[idx].qty += 1;
    else cart.push({ name, price: parseInt(price), qty: 1 });
    updateCartUI();
}

function updateCartUI() {
    const list = document.getElementById('cart-items');
    let total = 0;
    list.innerHTML = cart.map((item, idx) => {
        const sub = item.price * item.qty;
        total += sub;
        return `<div class="cart-row">
            <div style="flex:1"><b>${item.name}</b><br><small>${formatNum(item.price)} × ${item.qty}</small></div>
            <b>${formatNum(sub)}</b>
            <i class="fas fa-trash" style="color:red; cursor:pointer; margin-right:10px" onclick="removeFromCart(${idx})"></i>
        </div>`;
    }).join('');
    document.getElementById('cart-total').innerText = formatNum(total) + " د.ع";
}

function removeFromCart(i) {
    if(cart[i].qty > 1) cart[i].qty -= 1;
    else cart.splice(i,1);
    updateCartUI();
}

function checkout(print) {
    if(cart.length === 0) return;
    var total = 0;
    for (var i = 0; i < cart.length; i++) {
        total += cart[i].price * cart[i].qty;
    }

    if(print) {
        var invoiceNum = db.invoiceCounter;
        var pDiv = document.getElementById('print-container');
        var phoneHtml = db.settings.phone ? '<p>هاتف: ' + db.settings.phone + '</p>' : '';
        var tableInfo = activeTable ? 'طاولة: ' + activeTable : 'بيع مباشر';
        var cartHtml = '';
        for (var j = 0; j < cart.length; j++) {
            var item = cart[j];
            cartHtml += '<tr><td style="border:1px solid #000; padding:5px;">' + item.name + '</td><td style="border:1px solid #000; padding:5px;">' + item.qty + '</td><td style="border:1px solid #000; padding:5px;">' + formatNum(item.price * item.qty) + '</td></tr>';
        }
        pDiv.innerHTML = '<div style="text-align:center; padding:20px; font-family:Cairo; color:#000; max-width:300px; margin:0 auto; border:2px solid #000; border-radius:10px;"><h2>' + db.settings.name + '</h2>' + phoneHtml + '<p>فاتورة رقم: ' + invoiceNum + '</p><p>' + new Date().toLocaleString() + '</p><hr><p>' + tableInfo + '</p><table style="width:100%; border-collapse:collapse; text-align:right; margin:10px 0;"><tr><th style="border:1px solid #000; padding:5px;">المنتج</th><th style="border:1px solid #000; padding:5px;">الكمية</th><th style="border:1px solid #000; padding:5px;">السعر</th></tr>' + cartHtml + '</table><hr><h3>المجموع: ' + formatNum(total) + ' د.ع</h3></div>';
        window.print();
    }

    db.sales.push({
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('ar-EG'),
        total: total,
        desc: activeTable ? `طاولة ${activeTable}` : "بيع مباشر",
        items: JSON.parse(JSON.stringify(cart)),
        invoiceNumber: db.invoiceCounter
    });
    db.invoiceCounter++;
    if(activeTable) delete db.tableOrders[activeTable];
    cart = [];
    updateCartUI();
    sync();
    if(activeTable) showView('home'); // Only exit for table orders
}

function saveOrder() {
    if(cart.length === 0) return;
    var total = 0;
    for (var i = 0; i < cart.length; i++) {
        total += cart[i].price * cart[i].qty;
    }

    if(activeTable) {
        // For tables, save the order without adding to sales and keep cart for further additions
        db.tableOrders[activeTable] = JSON.parse(JSON.stringify(cart));
        // Do not clear cart for tables
        sync(); updateCartUI();
        showView('home'); // Go to home view to show occupied table
    } else {
        // For direct sales, add to sales
        db.sales.push({
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleTimeString('ar-EG'),
            total: total,
            desc: "بيع مباشر - محفوظ",
            items: JSON.parse(JSON.stringify(cart)),
            invoiceNumber: db.invoiceCounter
        });
        db.invoiceCounter++;
        cart = []; // Clear cart after saving
        sync(); updateCartUI();
        alert("تم حفظ الطلب بنجاح!");
    }
}

// --- 4. إدارة المنيو والمجموعات ---
function renderMenuAdmin() {
    document.getElementById('prod-group-sel').innerHTML = db.groups.map(g => `<option value="${g}">${g}</option>`).join('');
    document.getElementById('admin-groups-list').innerHTML = db.groups.map((g,i) => `
        <div style="display:flex; justify-content:space-between; padding:10px; background:var(--card-bg); margin-top:5px; border-radius:10px;">
            ${g}
            <div>
                <i class="fas fa-edit" style="color:#3498db; cursor:pointer; margin-left:15px;" onclick="editGroup(${i})"></i>
                <i class="fas fa-trash" style="color:red; cursor:pointer" onclick="db.groups.splice(${i},1); sync(); renderMenuAdmin();"></i>
            </div>
        </div>`).join('');
    renderProductsList();
}

function saveGroup() {
    let groupEl = document.getElementById('new-group');
    if (!groupEl.reportValidity()) return;

    if (editingGroupIndex !== null) {
        db.groups[editingGroupIndex] = groupEl.value;
        editingGroupIndex = null;
        document.getElementById('btn-save-group').innerText = "إضافة";
        document.getElementById('btn-cancel-group-edit').style.display = "none";
    } else {
        db.groups.push(groupEl.value);
    }
    sync(); renderMenuAdmin();
    groupEl.value = "";
}

function editGroup(index) {
    const group = db.groups[index];
    editingGroupIndex = index;
    document.getElementById('new-group').value = group;
    document.getElementById('btn-save-group').innerText = "تحديث";
    document.getElementById('btn-cancel-group-edit').style.display = "block";
}

function cancelGroupEdit() {
    editingGroupIndex = null;
    document.getElementById('new-group').value = "";
    document.getElementById('btn-save-group').innerText = "إضافة";
    document.getElementById('btn-cancel-group-edit').style.display = "none";
}

function renderProductsList() {
    const list = document.getElementById('admin-products-list');
    list.innerHTML = db.products.map((p, i) => `
        <div style="background:rgba(255,255,255,0.05); padding:10px; border-radius:12px; margin-bottom:10px; border-right:4px solid var(--gold); display:flex; justify-content:space-between; align-items:center;">
            <div><strong>${p.name}</strong> <br><small style="color:var(--gold)">${p.group} | ${formatNum(p.price)} د.ع</small></div>
            <div>
                <i class="fas fa-edit" style="color:#3498db; cursor:pointer; margin-left:15px;" onclick="editProduct(${i})"></i>
                <i class="fas fa-trash" style="color:#e74c3c; cursor:pointer;" onclick="deleteProduct(${i})"></i>
            </div>
        </div>`).join('');
}

function saveProduct() {
    let nameEl = document.getElementById('new-prod-name');
    let priceEl = document.getElementById('new-prod-price');
    let groupEl = document.getElementById('prod-group-sel');
    if (!nameEl.reportValidity() || !priceEl.reportValidity()) return;

    let pData = {
        group: groupEl.value,
        name: nameEl.value,
        price: parseInt(priceEl.value.replace(/,/g, ''))
    };

    if (editingProductIndex !== null) {
        db.products[editingProductIndex] = pData;
        editingProductIndex = null;
        document.getElementById('prod-form-title').innerText = "إضافة منتج جديد";
        document.getElementById('btn-save-prod').innerText = "حفظ المنتج";
        document.getElementById('btn-cancel-edit').style.display = "none";
    } else {
        db.products.push(pData);
    }
    sync(); renderProductsList();
    nameEl.value = ""; priceEl.value = "";
}

function editProduct(index) {
    const p = db.products[index];
    editingProductIndex = index;
    document.getElementById('new-prod-name').value = p.name;
    document.getElementById('new-prod-price').value = formatNum(p.price);
    document.getElementById('prod-group-sel').value = p.group;
    document.getElementById('prod-form-title').innerText = "تعديل: " + p.name;
    document.getElementById('btn-save-prod').innerText = "تحديث البيانات";
    document.getElementById('btn-cancel-edit').style.display = "block";
    document.getElementById('prod-form-title').scrollIntoView({behavior: 'smooth'});
}

function deleteProduct(i) {
    if(confirm("حذف المنتج نهائياً؟")) { db.products.splice(i,1); sync(); renderProductsList(); }
}

function cancelProductEdit() {
    editingProductIndex = null;
    document.getElementById('new-prod-name').value = "";
    document.getElementById('new-prod-price').value = "";
    document.getElementById('prod-form-title').innerText = "إضافة منتج جديد";
    document.getElementById('btn-save-prod').innerText = "حفظ المنتج";
    document.getElementById('btn-cancel-edit').style.display = "none";
}

// --- 5. نظام المصاريف ---
function saveExpense() {
    let nEl = document.getElementById('exp-name');
    let aEl = document.getElementById('exp-amount');
    if (!nEl.reportValidity() || !aEl.reportValidity()) return;

    let expData = {
        name: nEl.value,
        amount: parseInt(aEl.value.replace(/,/g, '')),
        date: document.getElementById('exp-date').value || new Date().toISOString().split('T')[0]
    };

    if (editingExpenseIndex !== null) {
        db.expenses[editingExpenseIndex] = expData;
        editingExpenseIndex = null;
        document.getElementById('exp-form-title').innerText = "تسجيل مصروف جديد";
        document.getElementById('btn-save-exp').innerText = "حفظ المصروف";
        document.getElementById('btn-cancel-exp-edit').style.display = "none";
    } else {
        db.expenses.push(expData);
    }
    sync(); renderExpensesLog();
    if(document.getElementById('view-reports').classList.contains('active')) renderReports();
    nEl.value = ""; aEl.value = ""; document.getElementById('exp-date').value = "";
}

function renderExpensesLog() {
    const log = document.getElementById('expenses-log');
    if(log) {
        log.innerHTML = db.expenses.slice(-10).reverse().map((e, i) => `
            <tr>
                <td>${e.date}</td>
                <td>${e.name}</td>
                <td>${formatNum(e.amount)}</td>
                <td>
                    <i class="fas fa-edit" style="color:#3498db; cursor:pointer; margin-left:15px;" onclick="editExpense(${db.expenses.length - 1 - i})"></i>
                    <i class="fas fa-trash" style="color:#e74c3c; cursor:pointer;" onclick="deleteExpense(${db.expenses.length - 1 - i})"></i>
                </td>
            </tr>
        `).join('');
    }
}

function editExpense(index) {
    const expense = db.expenses[index];
    editingExpenseIndex = index;
    document.getElementById('exp-name').value = expense.name;
    document.getElementById('exp-amount').value = formatNum(expense.amount);
    document.getElementById('exp-date').value = expense.date;
    document.getElementById('exp-form-title').innerText = "تعديل المصروف";
    document.getElementById('btn-save-exp').innerText = "تحديث البيانات";
    document.getElementById('btn-cancel-exp-edit').style.display = "block";
    document.getElementById('exp-form-title').scrollIntoView({behavior: 'smooth'});
}

function deleteExpense(index) {
    if(confirm("حذف المصروف نهائياً؟")) {
        db.expenses.splice(index, 1);
        sync();
        renderExpensesLog();
    }
}

function cancelExpenseEdit() {
    editingExpenseIndex = null;
    document.getElementById('exp-name').value = "";
    document.getElementById('exp-amount').value = "";
    document.getElementById('exp-date').value = "";
    document.getElementById('exp-form-title').innerText = "تسجيل مصروف جديد";
    document.getElementById('btn-save-exp').innerText = "حفظ المصروف";
    document.getElementById('btn-cancel-exp-edit').style.display = "none";
}

// --- 6. التقارير والطباعة ---
function renderReports() {
    let type = document.getElementById('rep-type').value;
    let from = document.getElementById('rep-from').value;
    let to = document.getElementById('rep-to').value;
    let employee = document.getElementById('rep-employee').value.toLowerCase();
    let data = [];
    if(type==='all' || type==='sales' || type==='delivery') {
        db.sales.forEach(s => {
            let t = s.desc.includes('دلفري') ? 'دلفري' : 'مبيعات';
            if(type === 'all' || (type === 'sales' && t === 'مبيعات') || (type === 'delivery' && t === 'دلفري')) {
                data.push({d:s.date, time:s.time || '', t:t, desc:s.desc, a:s.total, emp:''});
            }
        });
    }
    if(type==='all' || type==='exp') db.expenses.forEach(e => data.push({d:e.date, time:'', t:'مصروف', desc:e.name, a:e.amount, emp:''}));

    if(from) data = data.filter(x => x.d >= from);
    if(to) data = data.filter(x => x.d <= to);
    if(employee && employee !== 'all') data = data.filter(x => x.emp === '' || x.emp.toLowerCase().includes(employee) || x.t === 'مصروف');

    data = data.sort((a,b)=> b.d.localeCompare(a.d) || b.time.localeCompare(a.time));

    // حساب المجاميع الفرعية
    let salesTotal = data.filter(x => x.t === 'مبيعات').reduce((sum, x) => sum + x.a, 0);
    let deliveryTotal = data.filter(x => x.t === 'دلفري').reduce((sum, x) => sum + x.a, 0);
    let expTotal = data.filter(x => x.t === 'مصروف').reduce((sum, x) => sum + x.a, 0);
    let grandTotal = (salesTotal + deliveryTotal) - expTotal; // مبيعات + دلفري - مصاريف

    let tableRows = data.map((x, index) => `
        <tr><td><input type="checkbox" class="row-checkbox" data-index="${index}"></td><td>${x.d}</td><td>${x.time}</td><td style="color:${x.t==='مبيعات'?'#2ecc71':x.t==='دلفري'?'#3498db':x.t==='مصروف'?'#e74c3c':'#f39c12'}">${x.t}</td><td>${x.desc}</td><td>${formatNum(x.a)}</td><td>${x.emp}</td></tr>
    `).join('');

    // إضافة صفوف المجاميع
    if(type === 'all' || type === 'sales') tableRows += `<tr style="background:#2ecc71; color:#fff;"><td colspan="6"><strong>مجموع المبيعات</strong></td><td><strong>${formatNum(salesTotal)}</strong></td></tr>`;
    if(type === 'all' || type === 'delivery') tableRows += `<tr style="background:#3498db; color:#fff;"><td colspan="6"><strong>مجموع الدلفري</strong></td><td><strong>${formatNum(deliveryTotal)}</strong></td></tr>`;
    if(type === 'all' || type === 'exp') tableRows += `<tr style="background:#e74c3c; color:#fff;"><td colspan="6"><strong>مجموع المصاريف</strong></td><td><strong>${formatNum(expTotal)}</strong></td></tr>`;
    if(type === 'all') tableRows += `<tr style="background:#9b59b6; color:#fff;"><td colspan="6"><strong>المجموع الكلي</strong></td><td><strong>${formatNum(grandTotal)}</strong></td></tr>`;

    document.getElementById('report-body').innerHTML = tableRows;
    renderArchives();
}

function printReport() {
    const content = document.getElementById('view-reports').innerHTML;
    const pDiv = document.getElementById('print-container');
    pDiv.innerHTML = `<center><h2>تقرير الحسابات</h2></center>${content}`;
    pDiv.querySelectorAll('button, select, input').forEach(el => el.style.display = 'none');
    window.print();
}

function exportToExcel() {
    let table = document.getElementById("report-main-table");

    // التأكد من وجود بيانات في الجدول
    if (!table || table.rows.length <= 1) {
        alert("لا توجد بيانات حالياً. يرجى الضغط على زر 'تحديث' في التقارير أولاً.");
        return;
    }

    // تجهيز الهيدر الخاص بالملف ليفهمه إكسل كجدول بيانات حقيقي
    let excelFile = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
            <meta charset="UTF-8">
            <!--[if gte mso 9]>
            <xml>
                <x:ExcelWorkbook>
                    <x:ExcelWorkbook>
                        <x:ExcelWorksheets>
                            <x:ExcelWorksheet>
                                <x:Name>التقارير الحسابية</x:Name>
                                <x:WorksheetOptions>
                                    <x:DisplayRightToLeft/> <!-- جعل الإكسل يبدأ من اليمين -->
                                </x:WorksheetOptions>
                            </x:ExcelWorksheet>
                        </x:ExcelWorksheets>
                    </x:ExcelWorkbook>
                </x:ExcelWorkbook>
            </xml>
            <![endif]-->
            <style>
                td, th { border: 0.5pt solid #000; text-align: right; }
                .date { mso-number-format:"Short Date"; } /* تنسيق خاص للتاريخ */
                .number { mso-number-format:"\#\,\#\#0"; } /* تنسيق خاص للأرقام */
            </style>
        </head>
        <body dir="rtl">
            <table>
                ${table.innerHTML}
            </table>
        </body>
        </html>`;

    // تحويل النص إلى Blob مع ترميز UTF-8
    let blob = new Blob([excelFile], {
        type: 'application/vnd.ms-excel;charset=utf-8'
    });

    // استخدام اسم ملف يحتوي على تاريخ اليوم
    let fileName = "تقرير_سند_" + new Date().toISOString().split('T')[0] + ".xls";

    // عملية التحميل
    if (navigator.msSaveBlob) { // للتوافق مع متصفح Internet Explorer
        navigator.msSaveBlob(blob, fileName);
    } else {
        let link = document.createElement("a");
        let url = URL.createObjectURL(blob);
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    }
}

// --- 7. الإعدادات والطاولات ---
function saveTable() {
    let n = document.getElementById('t-num').value;
    let name = document.getElementById('t-name').value;
    let loc = document.getElementById('t-loc').value;
    if(n && name) {
        db.tables.push({ num: n, name: name, loc: loc });
        sync(); renderSettingsPage();
        document.getElementById('t-num').value = ""; document.getElementById('t-name').value = ""; document.getElementById('t-loc').value = "";
        showView('home'); // Switch to home view to show the added table
        updateDashboard(); // Ensure the home view is updated with the new table
    }
}

function renderSettingsPage() {
    document.getElementById('set-cafe').value = db.settings.name;
    const list = document.getElementById('admin-tables-list');
    if(list) {
        list.innerHTML = db.tables.map((t, i) => `
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border); padding:8px;">
                <span>${t.name} (طاولة ${t.num})</span>
                <div>
                    <button onclick="editTable('${t.num}')" style="padding:5px 8px; font-size:0.8rem; background:#3498db; color:#fff; border:none; border-radius:3px; cursor:pointer; margin-left:5px;">تعديل</button>
                    <button onclick="deleteTable('${t.num}')" style="padding:5px 8px; font-size:0.8rem; background:#e74c3c; color:#fff; border:none; border-radius:3px; cursor:pointer;">حذف</button>
                </div>
            </div>`).join('');
    }
}

function renderTablesPage() {
    const list = document.getElementById('tables-management-list');
    if(list) {
        list.innerHTML = db.tables.map((t, i) => {
            const busy = db.tableOrders[t.num] && db.tableOrders[t.num].length > 0;
            return `<div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border); padding:8px; background:${busy ? 'rgba(243, 156, 18, 0.1)' : 'transparent'};">
                <span>${t.name} (طاولة ${t.num}) - ${busy ? 'مشغولة' : 'فارغة'}</span>
                <div>
                    <button onclick="editTable('${t.num}')" style="padding:5px 8px; font-size:0.8rem; background:#3498db; color:#fff; border:none; border-radius:3px; cursor:pointer; margin-left:5px;">تعديل</button>
                    <button onclick="deleteTable('${t.num}')" style="padding:5px 8px; font-size:0.8rem; background:#e74c3c; color:#fff; border:none; border-radius:3px; cursor:pointer;">حذف</button>
                </div>
            </div>`;
        }).join('');
    }
}

function uploadLogo(e) {
    const reader = new FileReader();
    reader.onload = () => {
        db.settings.logo = reader.result;
        document.getElementById('logo-preview').src = reader.result;
        document.getElementById('logo-preview').style.display = 'block';
    };
    if(e.target.files[0]) reader.readAsDataURL(e.target.files[0]);
}

function applySettings() {
    db.settings.name = document.getElementById('set-cafe').value;
    db.settings.phone = document.getElementById('set-phone').value;
    document.getElementById('side-name').innerText = db.settings.name;
    sync(); alert("تم حفظ الإعدادات");
}



function resetAll() { if(confirm("حذف كل البيانات نهائياً؟")) { localStorage.clear(); location.reload(); } }

function handleExit() {
    sync();
    const blob = new Blob([JSON.stringify(db)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `نسخة_سند_${new Date().toLocaleDateString()}.json`;
    a.click();
}

// --- 8. تحديث لوحة التحكم وساعة النظام ---
function updateDashboard() {
    let today = new Date().toISOString().split('T')[0];
    let salesAfterReset = db.sales;
    let expensesAfterReset = db.expenses;

    let dSales = salesAfterReset.filter(s => s.date === today && !s.desc.includes('دلفري')).reduce((a,b)=> a+b.total, 0);
    let dExp = expensesAfterReset.filter(e => e.date === today).reduce((a,b)=> a+b.amount, 0);
    let dOrders = salesAfterReset.filter(s => s.date === today && !s.desc.includes('دلفري')).length;

    // Delivery orders: filter sales where desc includes 'دلفري'
    let deliverySales = salesAfterReset.filter(s => s.date === today && s.desc.includes('دلفري'));
    let deliveryAmount = deliverySales.reduce((a,b)=> a+b.total, 0);
    let deliveryCount = deliverySales.length;

    let netProfit = dSales + deliveryAmount - dExp;

    console.log('Dashboard update:', { dSales, dExp, dOrders, deliveryAmount, deliveryCount, netProfit });

    document.getElementById('stat-s-day').innerText = formatNum(dSales);
    document.getElementById('stat-e-day').innerText = formatNum(dExp);
    document.getElementById('stat-net-profit').innerText = formatNum(netProfit);
    document.getElementById('stat-o-day').innerText = dOrders;
    document.getElementById('stat-delivery-amount').innerText = formatNum(deliveryAmount);
    document.getElementById('stat-delivery-count').innerText = deliveryCount;



    const list = document.getElementById('tables-list');
    if(list) {
        list.innerHTML = db.tables.map(t => {
            const busy = db.tableOrders[t.num] && db.tableOrders[t.num].length > 0;
            const locText = t.loc ? `<br><small>${t.loc}</small>` : '';
            return `<div class="table-btn ${busy?'busy':'empty'}" onclick="openTable('${t.num}')">
                <i class="fas fa-couch"></i><br>${t.name}<br><small>رقم ${t.num}</small>${locText}<br><small>${busy?'مشغولة':'فارغة'}</small>
            </div>`;
        }).join('');
    }
}

function renderPosUI() {
    document.getElementById('pos-tabs').innerHTML = db.groups.map(g => `
        <button class="btn-gold group-btn"
                style="width:100%; padding:20px 10px; font-size:1.1rem; min-height:70px; display:flex; align-items:center; justify-content:center; text-align:center; box-shadow: 0 4px 6px rgba(0,0,0,0.2);"
                onclick="selectGroup(this, '${g.replace(/'/g, '\\\'')}')">
            ${g}
        </button>
    `).join('');
    if(db.groups.length > 0) filterPos(db.groups[0]);
}

function selectGroup(btn, g) {
    document.querySelectorAll('.group-btn').forEach(b => b.classList.remove('btn-active-group'));
    btn.classList.add('btn-active-group');
    filterPos(g);
}

function filterPos(g) {
    document.getElementById('pos-items-grid').innerHTML = db.products.filter(p => p.group === g).map(p => `
        <div class="pos-item-card" onclick="addToCart('${p.name.replace(/'/g, '\\\'')}', ${p.price})"><b>${p.name}</b><br><small>${formatNum(p.price)}</small></div>
    `).join('');
}

function renderDeliveryUI() {
    document.getElementById('delivery-tabs').innerHTML = db.groups.map(g => `
        <button class="btn-gold delivery-group-btn" style="padding:20px 20px; font-size:1.1rem; min-height:70px; display:flex; align-items:center; justify-content:center; text-align:center; box-shadow: 0 4px 6px rgba(0,0,0,0.2);" onclick="selectDeliveryGroup(this, '${g}')">${g}</button>
    `).join('');
    if(db.groups.length > 0) {
        const firstBtn = document.querySelector('.delivery-group-btn');
        if(firstBtn) selectDeliveryGroup(firstBtn, db.groups[0]);
    }
    updateDeliveryCart();
}

function selectDeliveryGroup(btn, g) {
    document.querySelectorAll('.delivery-group-btn').forEach(b => b.classList.remove('btn-active-group'));
    btn.classList.add('btn-active-group');
    filterDelivery(g);
}

function filterDelivery(g) {
    document.getElementById('delivery-items-grid').innerHTML = db.products.filter(p => p.group === g).map((p, i) => `
        <div class="pos-item-card" onclick="addToDeliveryCart('${p.name.replace(/'/g, '\\\'')}', ${p.price})"><b>${p.name}</b><br><small>${formatNum(p.price)}</small></div>
    `).join('');
}

function addToDeliveryCart(name, price) {
    console.log('Adding to delivery cart:', name, price);
    const idx = db.deliveryCart.findIndex(i => i.name === name);
    if(idx > -1) db.deliveryCart[idx].qty += 1;
    else db.deliveryCart.push({ name, price: parseInt(price), qty: 1 });
    updateDeliveryCart();
}

function updateDeliveryCart() {
    const list = document.getElementById('delivery-cart');
    const totalEl = document.getElementById('delivery-total');
    let total = 0;
    list.innerHTML = db.deliveryCart.map((item, idx) => {
        const sub = item.price * item.qty;
        total += sub;
        return `<div class="cart-row">
            <div style="flex:1"><b>${item.name}</b><br><small>${formatNum(item.price)} × ${item.qty}</small></div>
            <b>${formatNum(sub)}</b>
            <i class="fas fa-trash" style="color:red; cursor:pointer; margin-right:10px" onclick="removeFromDeliveryCart(${idx})"></i>
        </div>`;
    }).join('');
    totalEl.innerText = formatNum(total);
}

function removeFromDeliveryCart(i) {
    if(db.deliveryCart[i].qty > 1) db.deliveryCart[i].qty -= 1;
    else db.deliveryCart.splice(i,1);
    updateDeliveryCart();
}

function saveDeliveryOrder() {
    if(db.deliveryCart.length === 0) return;
    const total = db.deliveryCart.reduce((a,b) => a + (b.price * b.qty), 0);
    db.sales.push({
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('ar-EG'),
        total: total,
        desc: `دلفري - فاتورة رقم ${db.invoiceCounter}`,
        items: JSON.parse(JSON.stringify(db.deliveryCart)),
        invoiceNumber: db.invoiceCounter
    });
    db.invoiceCounter++;
    db.deliveryCart = [];
    sync(); updateDeliveryCart();
    alert("تم حفظ الطلب بنجاح!");
}

function printDeliveryInvoice() {
    if(db.deliveryCart.length === 0) return;
    const total = db.deliveryCart.reduce((a,b) => a + (b.price * b.qty), 0);
    db.sales.push({
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('ar-EG'),
        total: total,
        desc: `دلفري - فاتورة رقم ${db.invoiceCounter}`,
        items: JSON.parse(JSON.stringify(db.deliveryCart)),
        invoiceNumber: db.invoiceCounter
    });
    db.invoiceCounter++;
    const invoiceNum = db.invoiceCounter - 1; // Use the incremented counter for display
    const pDiv = document.getElementById('print-container');
    const phoneHtml = db.settings.phone ? '<p>هاتف: ' + db.settings.phone + '</p>' : '';
    const cartHtml = db.deliveryCart.map(i => '<tr><td style="border:1px solid #000; padding:5px;">' + i.name + '</td><td style="border:1px solid #000; padding:5px;">' + i.qty + '</td><td style="border:1px solid #000; padding:5px;">' + formatNum(i.price * i.qty) + '</td></tr>').join('');
    pDiv.innerHTML = '<div style="text-align:center; padding:20px; font-family:Cairo; color:#000; max-width:300px; margin:0 auto; border:2px solid #000; border-radius:10px;"><h2>' + db.settings.name + '</h2>' + phoneHtml + '<p>فاتورة دلفري رقم: ' + invoiceNum + '</p><p>' + new Date().toLocaleString() + '</p><hr><p>دلفري</p><table style="width:100%; border-collapse:collapse; text-align:right; margin:10px 0;"><tr><th style="border:1px solid #000; padding:5px;">المنتج</th><th style="border:1px solid #000; padding:5px;">الكمية</th><th style="border:1px solid #000; padding:5px;">السعر</th></tr>' + cartHtml + '</table><hr><h3>المجموع: ' + formatNum(total) + ' د.ع</h3></div>';
    window.print();
    db.deliveryCart = [];
    sync(); updateDeliveryCart();
}

// --- 9. وظائف الطباعة المحددة والأرشفة ---
function toggleSelectAll() {
    const selectAllCheckbox = document.getElementById('select-all-checkbox');
    const checkboxes = document.querySelectorAll('.row-checkbox');
    checkboxes.forEach(cb => cb.checked = selectAllCheckbox.checked);
}

function printSelected() {
    const selectedRows = document.querySelectorAll('.row-checkbox:checked');
    if (selectedRows.length === 0) {
        alert('يرجى اختيار صفوف للطباعة');
        return;
    }

    const table = document.getElementById('report-main-table');
    const pDiv = document.getElementById('print-container');
    let selectedData = '<table style="width:100%; border-collapse:collapse;">';
    selectedData += '<tr><th style="border:1px solid #000; padding:5px;">التاريخ</th><th style="border:1px solid #000; padding:5px;">الوقت</th><th style="border:1px solid #000; padding:5px;">النوع</th><th style="border:1px solid #000; padding:5px;">التفاصيل</th><th style="border:1px solid #000; padding:5px;">المبلغ</th><th style="border:1px solid #000; padding:5px;">الموظف</th></tr>';

    selectedRows.forEach(cb => {
        const row = cb.closest('tr');
        const cells = row.querySelectorAll('td');
        selectedData += '<tr>';
        for (let i = 1; i < cells.length; i++) { // Skip the checkbox cell
            selectedData += `<td style="border:1px solid #000; padding:5px;">${cells[i].innerText}</td>`;
        }
        selectedData += '</tr>';
    });
    selectedData += '</table>';

    pDiv.innerHTML = `<center><h2>التقرير المحدد</h2></center>${selectedData}`;
    window.print();
}

function archiveReport() {
    const selectedRows = document.querySelectorAll('.row-checkbox:checked');
    if (selectedRows.length === 0) {
        alert('يرجى اختيار صفوف للأرشفة');
        return;
    }

    // جمع البيانات من الصفوف المحددة
    let data = [];
    selectedRows.forEach(cb => {
        const row = cb.closest('tr');
        const cells = row.querySelectorAll('td');
        const rowData = {
            d: cells[1].innerText,
            time: cells[2].innerText,
            t: cells[3].innerText,
            desc: cells[4].innerText,
            a: parseInt(cells[5].innerText.replace(/,/g, '')),
            emp: cells[6].innerText
        };
        data.push(rowData);
    });

    // حساب المجاميع للبيانات المحددة
    let salesTotal = data.filter(x => x.t === 'مبيعات').reduce((sum, x) => sum + x.a, 0);
    let deliveryTotal = data.filter(x => x.t === 'دلفري').reduce((sum, x) => sum + x.a, 0);
    let expTotal = data.filter(x => x.t === 'مصروف').reduce((sum, x) => sum + x.a, 0);
    let grandTotal = (salesTotal + deliveryTotal) - expTotal;

    const now = new Date();
    const archive = {
        id: Date.now(), // معرف فريد
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString('ar-EG'),
        data: data,
        totals: { salesTotal, deliveryTotal, expTotal, grandTotal }
    };

    db.archives.push(archive);
    sync();
    renderArchives();
    alert('تم أرشفة العناصر المحددة بنجاح');
}

function showDailyArchivesModal() {
    const today = new Date().toISOString().split('T')[0];
    const dailyArchives = db.archives.filter(a => a.date === today).slice(-10).reverse();

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:1000; display:flex; align-items:center; justify-content:center;';
    modal.innerHTML = `
        <div style="background:var(--card-bg); padding:20px; border-radius:20px; max-width:90%; max-height:90%; overflow:auto; width:90%;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3>الأرشيفات اليومية</h3>
                <button onclick="this.parentElement.parentElement.parentElement.remove()" style="background:#e74c3c; color:#fff; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">إغلاق</button>
            </div>
            <div style="margin-bottom:20px; text-align:center;">
                <button class="btn-gold" style="padding:8px 15px; margin:0 5px;" onclick="viewAllOperations()">عرض جميع العمليات الحسابية</button>
            </div>
            ${dailyArchives.length > 0 ? dailyArchives.map((archive, index) => {
                const actualIndex = db.archives.findIndex(a => a === archive);
                return `
                    <div style="background:var(--card-bg); padding:15px; border-radius:10px; margin-bottom:10px; border:1px solid var(--border);">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <strong>تاريخ الأرشفة: ${archive.date} - ${archive.time}</strong><br>
                                <small>عدد العناصر: ${archive.data.length}</small><br>
                                <small>المجموع الكلي: ${formatNum(archive.totals.grandTotal)} د.ع</small>
                            </div>
                            <div>
                                <button class="btn-gold" style="padding:5px 10px; font-size:0.8rem;" onclick="viewArchive(${actualIndex})"><i class="fas fa-eye"></i> عرض</button>
                                <button class="btn-gold" style="padding:5px 10px; font-size:0.8rem;" onclick="printArchive(${actualIndex})"><i class="fas fa-print"></i> طباعة</button>
                                <button class="btn-gold" style="padding:5px 10px; font-size:0.8rem; background:#e74c3c;" onclick="deleteArchive(${actualIndex})"><i class="fas fa-trash"></i> حذف</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('') : '<p style="text-align:center;">لا توجد أرشيفات يومية اليوم.</p>'}
        </div>
    `;
    document.body.appendChild(modal);
}

function renderArchives() {
    const archivesList = document.getElementById('archives-list');
    if (!archivesList) return;

    const totalArchives = db.archives.length;
    const totalItems = db.archives.reduce((sum, a) => sum + a.data.length, 0);
    const totalAmount = db.archives.reduce((sum, a) => sum + a.totals.grandTotal, 0);

    archivesList.innerHTML = `
        <div style="background:var(--card-bg); padding:20px; border-radius:15px; border:1px solid var(--border); cursor:pointer; text-align:center;" onclick="showAllArchivesModal()">
            <h3>الأرشيفات</h3>
            <p>إجمالي الأرشيفات: ${totalArchives}</p>
            <p>إجمالي العناصر: ${totalItems}</p>
            <p>إجمالي المبلغ: ${formatNum(totalAmount)} د.ع</p>
            <small>اضغط لعرض جميع الأرشيفات</small>
        </div>
    `;
}

function viewArchive(index) {
    const archive = db.archives[index];
    if (!archive) return;

    // إنشاء نافذة منبثقة أو قسم لعرض الأرشيف
    const archiveView = document.createElement('div');
    archiveView.id = 'archive-modal-' + index;
    archiveView.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,1); z-index:1000; display:flex; align-items:center; justify-content:center;';
    archiveView.innerHTML = `
        <div style="background:var(--card-bg); padding:20px; border-radius:20px; max-width:90%; max-height:90%; overflow:auto;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3>أرشيف التقرير - ${archive.date}</h3>
                <div>
                    <button onclick="printArchive(${index})" style="background:#3498db; color:#fff; border:none; padding:5px 10px; border-radius:5px; cursor:pointer; margin-left:10px;"><i class="fas fa-print"></i> طباعة</button>
                    <button onclick="closeArchiveModal(${index})" style="background:#e74c3c; color:#fff; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">إغلاق</button>
                </div>
            </div>
            <table class="report-table" style="width:100%;">
                <thead><tr><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>التفاصيل</th><th>المبلغ</th><th>الموظف</th></tr></thead>
                <tbody>${archive.data.map(x => `<tr><td>${x.d}</td><td>${x.time}</td><td style="color:${x.t==='مبيعات'?'#2ecc71':x.t==='دلفري'?'#3498db':x.t==='مصروف'?'#e74c3c':'#f39c12'}">${x.t}</td><td>${x.desc}</td><td>${formatNum(x.a)}</td><td>${x.emp}</td></tr>`).join('')}</tbody>
            </table>
            <div style="margin-top:20px; text-align:center;">
                <strong>المجاميع:</strong> مبيعات: ${formatNum(archive.totals.salesTotal)} | دلفري: ${formatNum(archive.totals.deliveryTotal)} | مصاريف: ${formatNum(archive.totals.expTotal)} | المجموع الكلي: ${formatNum(archive.totals.grandTotal)}
            </div>
        </div>
    `;
    document.body.appendChild(archiveView);
}

function closeArchiveModal(index) {
    const modal = document.getElementById('archive-modal-' + index);
    if (modal) {
        modal.style.display = 'none';
    }
}

function printArchive(index) {
    const archive = db.archives[index];
    if (!archive) return;

    const pDiv = document.getElementById('print-container');
    const phoneHtml = db.settings.phone ? '<p>هاتف: ' + db.settings.phone + '</p>' : '';
    const archiveTable = `
        <table style="width:100%; border-collapse:collapse; text-align:right;">
            <thead><tr><th style="border:1px solid #000; padding:5px;">التاريخ</th><th style="border:1px solid #000; padding:5px;">الوقت</th><th style="border:1px solid #000; padding:5px;">النوع</th><th style="border:1px solid #000; padding:5px;">التفاصيل</th><th style="border:1px solid #000; padding:5px;">المبلغ</th><th style="border:1px solid #000; padding:5px;">الموظف</th></tr></thead>
            <tbody>${archive.data.map(x => `<tr><td style="border:1px solid #000; padding:5px;">${x.d}</td><td style="border:1px solid #000; padding:5px;">${x.time}</td><td style="border:1px solid #000; padding:5px; color:${x.t==='مبيعات'?'#2ecc71':x.t==='دلفري'?'#3498db':x.t==='مصروف'?'#e74c3c':'#f39c12'}">${x.t}</td><td style="border:1px solid #000; padding:5px;">${x.desc}</td><td style="border:1px solid #000; padding:5px;">${formatNum(x.a)}</td><td style="border:1px solid #000; padding:5px;">${x.emp}</td></tr>`).join('')}</tbody>
        </table>
    `;
    const totals = `<div style="margin-top:20px; text-align:center;"><strong>المجاميع:</strong> مبيعات: ${formatNum(archive.totals.salesTotal)} | دلفري: ${formatNum(archive.totals.deliveryTotal)} | مصاريف: ${formatNum(archive.totals.expTotal)} | المجموع الكلي: ${formatNum(archive.totals.grandTotal)}</div>`;

    pDiv.innerHTML = '<div style="text-align:center; padding:20px; font-family:Cairo; color:#000; max-width:100%; margin:0 auto; border:2px solid #000; border-radius:10px;"><h2>' + db.settings.name + '</h2>' + phoneHtml + '<p>أرشيف التقرير - ' + archive.date + '</p><p>' + new Date().toLocaleString() + '</p><hr>' + archiveTable + totals + '</div>';
    window.print();
}

function deleteArchive(index) {
    if (confirm('هل أنت متأكد من حذف هذا الأرشيف؟')) {
        db.archives.splice(index, 1);
        sync();
        renderArchives();
    }
}

function viewAllOperations() {
    // جمع جميع العمليات الحسابية
    let data = [];
    db.sales.forEach(s => {
        let t = s.desc.includes('دلفري') ? 'دلفري' : 'مبيعات';
        data.push({d:s.date, time:s.time || '', t:t, desc:s.desc, a:s.total, emp:''});
    });
    db.expenses.forEach(e => data.push({d:e.date, time:'', t:'مصروف', desc:e.name, a:e.amount, emp:''}));
    db.resets.forEach(r => data.push({d:r.date, time:r.time, t:'تصفير', desc:`مبيعات اليوم: ${formatNum(r.operations.salesToday)}, إجمالي المبيعات: ${formatNum(r.operations.salesTotal)}, مصاريف اليوم: ${formatNum(r.operations.expensesToday)}`, a:r.totalAmount, emp:r.employee}));

    data = data.sort((a,b)=> b.d.localeCompare(a.d) || b.time.localeCompare(a.time));

    // إنشاء نافذة منبثقة لعرض جميع العمليات مع الفلاتر
    const operationsView = document.createElement('div');
    operationsView.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:1000; display:flex; align-items:center; justify-content:center;';
    operationsView.innerHTML = `
        <div style="background:var(--card-bg); padding:20px; border-radius:20px; max-width:95%; max-height:95%; overflow:auto; width:90%;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3>جميع العمليات الحسابية</h3>
                <button onclick="this.parentElement.parentElement.parentElement.remove()" style="background:#e74c3c; color:#fff; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">إغلاق</button>
            </div>
            <div style="margin-bottom:20px; display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
                <label>من تاريخ: <input type="date" id="ops-from" style="padding:5px; border-radius:5px;"></label>
                <label>إلى تاريخ: <input type="date" id="ops-to" style="padding:5px; border-radius:5px;"></label>
                <label>الموظف: <input type="text" id="ops-employee" placeholder="اسم الموظف" style="padding:5px; border-radius:5px;"></label>
                <button onclick="filterOperations()" class="btn-gold" style="padding:5px 10px;">فلترة</button>
                <button onclick="printOperations()" class="btn-gold" style="padding:5px 10px;"><i class="fas fa-print"></i> طباعة الكل</button>
                <button onclick="printSelectedOperations()" class="btn-gold" style="padding:5px 10px;"><i class="fas fa-print"></i> طباعة المحدد</button>
            </div>
            <div id="operations-content">
                ${generateOperationsTable(data)}
            </div>
        </div>
    `;
    document.body.appendChild(operationsView);

    // دالة لتوليد الجدول
    function generateOperationsTable(filteredData) {
        let salesTotal = filteredData.filter(x => x.t === 'مبيعات').reduce((sum, x) => sum + x.a, 0);
        let deliveryTotal = filteredData.filter(x => x.t === 'دلفري').reduce((sum, x) => sum + x.a, 0);
        let expTotal = filteredData.filter(x => x.t === 'مصروف').reduce((sum, x) => sum + x.a, 0);
        let resetsTotal = filteredData.filter(x => x.t === 'تصفير').reduce((sum, x) => sum + x.a, 0);
        let grandTotal = (salesTotal + deliveryTotal) - expTotal + resetsTotal;

        let tableRows = filteredData.map((x, index) => `
            <tr><td><input type="checkbox" class="ops-row-checkbox" data-index="${index}"></td><td>${x.d}</td><td>${x.time}</td><td style="color:${x.t==='مبيعات'?'#2ecc71':x.t==='دلفري'?'#3498db':x.t==='مصروف'?'#e74c3c':'#f39c12'}">${x.t}</td><td>${x.desc}</td><td>${formatNum(x.a)}</td><td>${x.emp}</td></tr>
        `).join('');

        if(salesTotal > 0) tableRows += `<tr style="background:#2ecc71; color:#fff;"><td colspan="6"><strong>مجموع المبيعات</strong></td><td><strong>${formatNum(salesTotal)}</strong></td></tr>`;
        if(deliveryTotal > 0) tableRows += `<tr style="background:#3498db; color:#fff;"><td colspan="6"><strong>مجموع الدلفري</strong></td><td><strong>${formatNum(deliveryTotal)}</strong></td></tr>`;
        if(expTotal > 0) tableRows += `<tr style="background:#e74c3c; color:#fff;"><td colspan="6"><strong>مجموع المصاريف</strong></td><td><strong>${formatNum(expTotal)}</strong></td></tr>`;
        if(resetsTotal > 0) tableRows += `<tr style="background:#f39c12; color:#fff;"><td colspan="6"><strong>مجموع التصفير</strong></td><td><strong>${formatNum(resetsTotal)}</strong></td></tr>`;
        tableRows += `<tr style="background:#9b59b6; color:#fff;"><td colspan="6"><strong>المجموع الكلي</strong></td><td><strong>${formatNum(grandTotal)}</strong></td></tr>`;

        return `<table class="report-table" style="width:100%;"><thead><tr><th><input type="checkbox" id="ops-select-all-checkbox" onclick="toggleOpsSelectAll()"></th><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>التفاصيل</th><th>المبلغ</th><th>الموظف</th></tr></thead><tbody>${tableRows}</tbody></table>`;
    }

    // دالة الفلترة
    window.filterOperations = function() {
        let from = document.getElementById('ops-from').value;
        let to = document.getElementById('ops-to').value;
        let employee = document.getElementById('ops-employee').value.toLowerCase();
        let filtered = data.slice();
        if(from) filtered = filtered.filter(x => x.d >= from);
        if(to) filtered = filtered.filter(x => x.d <= to);
        if(employee) filtered = filtered.filter(x => x.emp.toLowerCase().includes(employee));
        document.getElementById('operations-content').innerHTML = generateOperationsTable(filtered);
    };

    // دالة الطباعة الكل
    window.printOperations = function() {
        const content = document.getElementById('operations-content').innerHTML;
        const pDiv = document.getElementById('print-container');
        pDiv.innerHTML = `<center><h2>جميع العمليات الحسابية</h2></center>${content}`;
        pDiv.querySelectorAll('button, select, input').forEach(el => el.style.display = 'none');
        window.print();
    };

    // دالة الطباعة المحدد
    window.printSelectedOperations = function() {
        const selectedRows = document.querySelectorAll('.ops-row-checkbox:checked');
        if (selectedRows.length === 0) {
            alert('يرجى اختيار صفوف للطباعة');
            return;
        }

        const table = document.getElementById('operations-content').querySelector('table');
        const pDiv = document.getElementById('print-container');
        let selectedData = '<table style="width:100%; border-collapse:collapse;">';
        selectedData += '<tr><th style="border:1px solid #000; padding:5px;">التاريخ</th><th style="border:1px solid #000; padding:5px;">الوقت</th><th style="border:1px solid #000; padding:5px;">النوع</th><th style="border:1px solid #000; padding:5px;">التفاصيل</th><th style="border:1px solid #000; padding:5px;">المبلغ</th><th style="border:1px solid #000; padding:5px;">الموظف</th></tr>';

        selectedRows.forEach(cb => {
            const row = cb.closest('tr');
            const cells = row.querySelectorAll('td');
            selectedData += '<tr>';
            for (let i = 1; i < cells.length; i++) { // Skip the checkbox cell
                selectedData += `<td style="border:1px solid #000; padding:5px;">${cells[i].innerText}</td>`;
            }
            selectedData += '</tr>';
        });
        selectedData += '</table>';

        pDiv.innerHTML = `<center><h2>العمليات المحددة</h2></center>${selectedData}`;
        window.print();
    };

    // دالة تحديد الكل
    window.toggleOpsSelectAll = function() {
        const selectAllCheckbox = document.getElementById('ops-select-all-checkbox');
        const checkboxes = document.querySelectorAll('.ops-row-checkbox');
        checkboxes.forEach(cb => cb.checked = selectAllCheckbox.checked);
    };
}

function refreshArchives() {
    const archivesContent = document.getElementById('archives-content');
    archivesContent.style.display = 'block';
    renderArchives();
}

function toggleArchivesView() {
    const archivesContent = document.getElementById('archives-content');
    if (archivesContent.style.display === 'none' || archivesContent.style.display === '') {
        archivesContent.style.display = 'block';
        renderArchives();
    } else {
        archivesContent.style.display = 'none';
    }
}

function toggleArchivesList() {
    const archivesList = document.getElementById('archives-list');
    if (archivesList.style.display === 'none' || archivesList.style.display === '') {
        archivesList.style.display = 'block';
        renderArchives();
    } else {
        archivesList.style.display = 'none';
    }
}

function showAllArchivesModal() {
    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:1000; display:flex; align-items:center; justify-content:center;';
    modal.innerHTML = `
        <div style="background:var(--card-bg); padding:20px; border-radius:20px; max-width:90%; max-height:90%; overflow:auto; width:90%;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3>جميع الأرشيفات</h3>
                <button onclick="this.parentElement.parentElement.parentElement.remove()" style="background:#e74c3c; color:#fff; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">إغلاق</button>
            </div>
            ${db.archives.length > 0 ? db.archives.slice().reverse().map((archive, index) => {
                const actualIndex = db.archives.findIndex(a => a === archive);
                return `
                    <div style="background:var(--card-bg); padding:15px; border-radius:10px; margin-bottom:10px; border:1px solid var(--border);">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <strong>تاريخ الأرشفة: ${archive.date} - ${archive.time}</strong><br>
                                <small>عدد العناصر: ${archive.data.length}</small><br>
                                <small>المجموع الكلي: ${formatNum(archive.totals.grandTotal)} د.ع</small>
                            </div>
                            <div>
                                <button class="btn-gold" style="padding:5px 10px; font-size:0.8rem;" onclick="viewArchive(${actualIndex})"><i class="fas fa-eye"></i> عرض</button>
                                <button class="btn-gold" style="padding:5px 10px; font-size:0.8rem;" onclick="printArchive(${actualIndex})"><i class="fas fa-print"></i> طباعة</button>
                                <button class="btn-gold" style="padding:5px 10px; font-size:0.8rem; background:#e74c3c;" onclick="deleteArchive(${actualIndex})"><i class="fas fa-trash"></i> حذف</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('') : '<p style="text-align:center;">لا توجد أرشيفات.</p>'}
        </div>
    `;
    document.body.appendChild(modal);
}

function showTablesModal() {
    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:1000; display:flex; align-items:center; justify-content:center;';
    modal.innerHTML = `
        <div style="background:var(--card-bg); padding:20px; border-radius:20px; max-width:90%; max-height:90%; overflow:auto; width:90%;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3>إدارة الطاولات</h3>
                <button onclick="this.parentElement.parentElement.parentElement.remove()" style="background:#e74c3c; color:#fff; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">إغلاق</button>
            </div>
            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:15px;">
                ${db.tables.length > 0 ? db.tables.map(t => {
                    const busy = db.tableOrders[t.num] && db.tableOrders[t.num].length > 0;
                    return `
                        <div style="background:${busy ? '#f39c12' : '#2ecc71'}; color:#fff; padding:15px; border-radius:10px; text-align:center; box-shadow:0 4px 6px rgba(0,0,0,0.1); position:relative;">
                            <i class="fas fa-couch" style="font-size:2rem; margin-bottom:10px;"></i><br>
                            <strong>${t.name}</strong><br>
                            <small>رقم الطاولة: ${t.num}</small><br>
                            <small>${busy ? 'مشغولة' : 'فارغة'}</small>
                            <div style="margin-top:15px; display:flex; gap:5px; justify-content:center;">
                                <button onclick="editTable('${t.num}'); event.stopPropagation();" style="padding:5px 8px; font-size:0.8rem; background:#3498db; color:#fff; border:none; border-radius:3px; cursor:pointer;">تعديل</button>
                                <button onclick="deleteTable('${t.num}'); event.stopPropagation();" style="padding:5px 8px; font-size:0.8rem; background:#e74c3c; color:#fff; border:none; border-radius:3px; cursor:pointer;">حذف</button>
                            </div>
                        </div>
                    `;
                }).join('') : '<p style="text-align:center; grid-column:1/-1;">لا توجد طاولات مضافة.</p>'}
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function editTable(num) {
    const table = db.tables.find(t => t.num === num);
    if (!table) return;
    const newName = prompt('أدخل الاسم الجديد للطاولة:', table.name);
    if (newName && newName.trim()) {
        table.name = newName.trim();
        sync();
        // Refresh the modal if open
        const modal = document.querySelector('[style*="position:fixed"]');
        if (modal) modal.remove();
        showTablesModal();
    }
}

function deleteTable(num) {
    if (confirm('هل أنت متأكد من حذف هذه الطاولة؟ سيتم حذف جميع الطلبات المرتبطة بها.')) {
        db.tables = db.tables.filter(t => t.num !== num);
        delete db.tableOrders[num];
        sync();
        // Refresh the modal if open
        const modal = document.querySelector('[style*="position:fixed"]');
        if (modal) modal.remove();
        showTablesModal();
        // Also refresh the tables page if active
        if (document.getElementById('view-tables').classList.contains('active')) {
            renderTablesPage();
        }
        // Refresh settings page if active
        if (document.getElementById('view-settings').classList.contains('active')) {
            renderSettingsPage();
        }
    }
}

// التشغيل عند التحميل
setInterval(() => { document.getElementById('digital-clock').innerText = new Date().toLocaleTimeString('ar-EG'); }, 1000);
document.getElementById('side-name').innerText = db.settings.name;
if(db.settings.logo) { document.getElementById('logo-preview').src = db.settings.logo; document.getElementById('logo-preview').style.display = 'block'; }
// حذف جميع الأرشيفات
db.archives = [];
sync();
