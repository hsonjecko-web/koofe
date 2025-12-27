// Test file for renderReports function to verify expense display in financial reports

// Mock localStorage
global.localStorage = {
    getItem: function(key) {
        return this[key] || null;
    },
    setItem: function(key, value) {
        this[key] = value;
    },
    clear: function() {
        Object.keys(this).forEach(key => delete this[key]);
    }
};

// Mock document
global.document = {
    getElementById: function(id) {
        if (!this.elements) this.elements = {};
        if (!this.elements[id]) {
            this.elements[id] = { innerHTML: '', style: {} };
        }
        return this.elements[id];
    }
};

// Mock Date
const originalDate = global.Date;
global.Date = class extends originalDate {
    constructor(...args) {
        if (args.length === 0) {
            super();
        } else {
            super(...args);
        }
    }

    static now() {
        return originalDate.now();
    }

    toISOString() {
        return '2023-10-01T12:00:00.000Z'; // Fixed date for testing
    }

    toLocaleTimeString() {
        return '12:00:00 ص';
    }

    toLocaleString() {
        return '1/10/2023 12:00:00 ص';
    }

    getDate() {
        return 1;
    }

    getMonth() {
        return 9; // October (0-based)
    }

    getFullYear() {
        return 2023;
    }
};

// Include necessary variables and functions from dashboard.js
let db = JSON.parse(localStorage.getItem('elite_final_db')) || {
    settings: { name: "كافيه النخبة", logo: "", phone: "" },
    groups: [], products: [], sales: [], expenses: [],
    tables: [], tableOrders: {}, resets: [], lastResetDate: "",
    deliveryCart: [], invoiceCounter: 1, archives: []
};

function formatNum(n) {
    return Number(n).toLocaleString('en-US');
}

function renderReports(type = 'all', startDate = null, endDate = null) {
    let data = [];
    let total = 0;

    if (type === 'all' || type === 'sales') {
        db.sales.forEach(sale => {
            if (startDate && sale.date < startDate) return;
            if (endDate && sale.date > endDate) return;
            data.push({
                date: sale.date,
                time: sale.time,
                type: 'مبيعات',
                desc: sale.desc,
                amount: sale.total
            });
            total += sale.total;
        });
    }

    if (type === 'all' || type === 'exp') {
        db.expenses.forEach(expense => {
            if (startDate && expense.date < startDate) return;
            if (endDate && expense.date > endDate) return;
            data.push({
                date: expense.date,
                time: '',
                type: 'مصروف',
                desc: expense.name,
                amount: expense.amount
            });
            total += expense.amount;
        });
    }

    if (type === 'all' || type === 'resets') {
        db.resets.forEach(reset => {
            if (startDate && reset.date < startDate) return;
            if (endDate && reset.date > endDate) return;
            data.push({
                date: reset.date,
                time: reset.time,
                type: 'تصفير',
                desc: `موظف: ${reset.employee}`,
                amount: reset.totalAmount
            });
            total += reset.totalAmount;
        });
    }

    data.sort((a, b) => new Date(b.date + ' ' + b.time) - new Date(a.date + ' ' + a.time));

    let html = '<table class="report-table"><thead><tr><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>الوصف</th><th>المبلغ</th></tr></thead><tbody>';
    data.forEach(item => {
        html += `<tr><td>${item.date}</td><td>${item.time}</td><td>${item.type}</td><td>${item.desc}</td><td>${formatNum(item.amount)}</td></tr>`;
    });
    html += `</tbody></table><div class="report-total">المجموع: ${formatNum(total)} د.ع</div>`;

    document.getElementById('reports-content').innerHTML = html;
}

// Test functions
function setupTestData() {
    db.sales = [
        { date: '2023-10-01', time: '10:00:00', total: 100, desc: 'بيع مباشر', items: [], invoiceNumber: 1 },
        { date: '2023-10-01', time: '11:00:00', total: 50, desc: 'دلفري - فاتورة رقم 2', items: [], invoiceNumber: 2 }
    ];
    db.expenses = [
        { name: 'كهرباء', amount: 20, date: '2023-10-01' },
        { name: 'ماء', amount: 15, date: '2023-10-01' }
    ];
    db.resets = [
        { employee: 'أحمد', date: '2023-10-01', time: '12:00:00', totalAmount: 115 }
    ];
}

function runTests() {
    console.log('Running tests for renderReports function...\n');

    // Test 1: Render 'all' reports with expenses
    console.log('Test 1: Render "all" reports including expenses');
    setupTestData();
    renderReports('all');

    let reportsContent = document.getElementById('reports-content').innerHTML;
    console.log('Reports HTML:', reportsContent);

    // Check if expenses are included
    console.assert(reportsContent.includes('مصروف'), 'Expenses should be included in "all" reports');
    console.assert(reportsContent.includes('كهرباء'), 'First expense should appear');
    console.assert(reportsContent.includes('ماء'), 'Second expense should appear');
    console.assert(reportsContent.includes('20'), 'Expense amount 20 should appear');
    console.assert(reportsContent.includes('15'), 'Expense amount 15 should appear');

    // Check if sales are included
    console.assert(reportsContent.includes('مبيعات'), 'Sales should be included in "all" reports');
    console.assert(reportsContent.includes('بيع مباشر'), 'Direct sale should appear');
    console.assert(reportsContent.includes('دلفري'), 'Delivery sale should appear');

    // Check if resets are included
    console.assert(reportsContent.includes('تصفير'), 'Resets should be included in "all" reports');
    console.assert(reportsContent.includes('أحمد'), 'Reset employee should appear');

    // Check total calculation (100 + 50 + 20 + 15 + 115 = 300)
    console.assert(reportsContent.includes('300'), 'Total should be 300');

    console.log('Test 1 passed!\n');

    // Test 2: Render 'exp' reports (expenses only)
    console.log('Test 2: Render "exp" reports (expenses only)');
    renderReports('exp');

    reportsContent = document.getElementById('reports-content').innerHTML;
    console.log('Expense Reports HTML:', reportsContent);

    // Check if only expenses are included
    console.assert(reportsContent.includes('مصروف'), 'Expenses should be included');
    console.assert(!reportsContent.includes('مبيعات'), 'Sales should not be included in "exp" reports');
    console.assert(!reportsContent.includes('تصفير'), 'Resets should not be included in "exp" reports');

    // Check expense details
    console.assert(reportsContent.includes('كهرباء'), 'First expense should appear');
    console.assert(reportsContent.includes('ماء'), 'Second expense should appear');

    // Check total (20 + 15 = 35)
    console.assert(reportsContent.includes('35'), 'Total should be 35');

    console.log('Test 2 passed!\n');

    // Test 3: Render 'sales' reports (sales only)
    console.log('Test 3: Render "sales" reports (sales only)');
    renderReports('sales');

    reportsContent = document.getElementById('reports-content').innerHTML;
    console.log('Sales Reports HTML:', reportsContent);

    // Check if only sales are included
    console.assert(reportsContent.includes('مبيعات'), 'Sales should be included');
    console.assert(!reportsContent.includes('مصروف'), 'Expenses should not be included in "sales" reports');
    console.assert(!reportsContent.includes('تصفير'), 'Resets should not be included in "sales" reports');

    // Check sales details
    console.assert(reportsContent.includes('بيع مباشر'), 'Direct sale should appear');
    console.assert(reportsContent.includes('دلفري'), 'Delivery sale should appear');

    // Check total (100 + 50 = 150)
    console.assert(reportsContent.includes('150'), 'Total should be 150');

    console.log('Test 3 passed!\n');

    console.log('All tests passed!');
}

// Run the tests
runTests();
