// ==============================
// تهيئة النظام عند تحميل الصفحة
// ==============================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 نظام الاختبارات المتقدم - التشغيل');

    // إخفاء شاشة التحميل بعد ثانية واحدة
    setTimeout(() => {
        const loadingScreen = document.getElementById('loading-screen');
        if (loadingScreen) {
            loadingScreen.style.display = 'none';
        }
    }, 1000);

    // التحقق من وجود جلسة سابقة - فقط في الصفحة الرئيسية
    const isLoginPage = window.location.pathname.endsWith('index.html') || 
                        window.location.pathname === '/' || 
                        window.location.pathname === '/exam-system/';
    
    if (isLoginPage) {
        const sessionToken = sessionStorage.getItem('sessionToken');
        if (sessionToken) {
            const isValid = await auth.validateSession();
            if (isValid) {
                redirectToDashboard();
                return;
            }
        }
    }

    // طلب إذن الإشعارات إذا لم يسبق
    if (Notification.permission === 'default') {
        Notification.requestPermission();
    }

    // إعداد دليل المستخدم (اختياري)
    setupUserGuide();

    // مراقبة حالة الاتصال بالإنترنت
    window.addEventListener('online', () => {
        document.querySelector('.offline-indicator')?.remove();
        showNotification('تم استعادة الاتصال بالإنترنت', 'success');
    });

    window.addEventListener('offline', () => {
        if (!document.querySelector('.offline-indicator')) {
            const indicator = document.createElement('div');
            indicator.className = 'offline-indicator';
            indicator.innerHTML = '<i class="fas fa-wifi-slash"></i> أنت غير متصل بالإنترنت';
            document.body.appendChild(indicator);
        }
    });

    // محدد اللغة
    const langSelector = document.getElementById('language-selector');
    if (langSelector) {
        langSelector.value = i18n.currentLang;
        langSelector.addEventListener('change', (e) => i18n.setLanguage(e.target.value));
    }

    // بدء النسخ الاحتياطي التلقائي (للمشرفين فقط، لكن نبدأه بشكل عام)
    if (typeof autoBackup !== 'undefined') {
        autoBackup.startAutoBackup(24); // كل 24 ساعة
    }

    // بدء جدولة التذكيرات
    if (typeof smartNotifications !== 'undefined') {
        setInterval(() => smartNotifications.sendExamReminders(), 60 * 60 * 1000);
    }

    // تسجيل Service Worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('✅ Service Worker registered'))
            .catch(err => console.log('❌ Service Worker registration failed', err));
    }
});

// ==============================
// دوال التوجيه
// ==============================

/**
 * التوجيه إلى لوحة التحكم المناسبة بناءً على نوع المستخدم
 */
async function redirectToDashboard() {
    const type = sessionStorage.getItem('userType');
    if (type === 'student') {
        window.location.href = 'pages/student-dashboard.html';
    } else if (type === 'teacher') {
        window.location.href = 'pages/teacher-dashboard.html';
    } else if (type === 'admin') {
        window.location.href = 'pages/admin-panel.html';
    }
}

// ==============================
// دوال تسجيل الدخول (لـ index.html)
// ==============================

/**
 * تبديل علامة التبويب بين الطالب/معلم/مدير
 * @param {string} tab - اسم التبويب ('student', 'teacher', 'admin')
 */
function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.login-form').forEach(form => form.classList.remove('active'));

    document.querySelector(`[onclick="switchTab('${tab}')"]`).classList.add('active');
    document.getElementById(`${tab}-login`).classList.add('active');
}

/**
 * معالجة تسجيل دخول الطالب
 * @param {Event} e 
 */
async function handleStudentLogin(e) {
    e.preventDefault();
    const credentials = {
        name: document.getElementById('student-name').value.trim(),
        phone: document.getElementById('student-phone').value.trim(),
        code: document.getElementById('student-code').value.trim()
    };

    const result = await auth.login('student', credentials);
    if (result.success) {
        showNotification(i18n.translate('success'), 'success');
        setTimeout(() => window.location.href = 'pages/student-dashboard.html', 1500);
    } else {
        showNotification(result.error, 'error');
    }
}

/**
 * معالجة تسجيل دخول المعلم
 * @param {Event} e 
 */
async function handleTeacherLogin(e) {
    e.preventDefault();
    const credentials = {
        email: document.getElementById('teacher-email').value.trim(),
        password: document.getElementById('teacher-password').value.trim()
    };

    const result = await auth.login('teacher', credentials);
    if (result.success) {
        showNotification(i18n.translate('success'), 'success');
        setTimeout(() => window.location.href = 'pages/teacher-dashboard.html', 1500);
    } else {
        showNotification(result.error, 'error');
    }
}

/**
 * معالجة تسجيل دخول المدير
 * @param {Event} e 
 */
async function handleAdminLogin(e) {
    e.preventDefault();
    const credentials = {
        username: document.getElementById('admin-username').value.trim(),
        password: document.getElementById('admin-password').value.trim()
    };

    const result = await auth.login('admin', credentials);
    if (result.success) {
        showNotification(i18n.translate('success'), 'success');
        setTimeout(() => window.location.href = 'pages/admin-panel.html', 1500);
    } else {
        showNotification(result.error, 'error');
    }
}

// ==============================
// دوال الإشعارات (Toasts)
// ==============================

/**
 * عرض إشعار منبثق (toast) بسيط
 * @param {string} message - النص
 * @param {string} type - نوع الإشعار ('success', 'error', 'info', 'warning')
 */
function showNotification(message, type = 'info') {
    const container = document.getElementById('notification-container');
    if (!container) return;

    const notification = document.createElement('div');
    notification.className = `in-app-notification ${type}`;

    // اختيار الأيقونة حسب النوع
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    else if (type === 'error') icon = 'fa-exclamation-circle';
    else if (type === 'warning') icon = 'fa-exclamation-triangle';

    notification.innerHTML = `
        <div class="notification-icon">
            <i class="fas ${icon}"></i>
        </div>
        <div class="notification-content">
            <div class="notification-body">${message}</div>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

    container.appendChild(notification);

    // إزالة تلقائية بعد 3 ثوان
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 3000);
}

// ==============================
// دوال الدعم الفني
// ==============================

function showSupportModal() {
    document.getElementById('support-modal').style.display = 'block';
}

function closeSupportModal() {
    document.getElementById('support-modal').style.display = 'none';
}

async function sendSupportMessage(e) {
    e.preventDefault();
    const subject = document.getElementById('support-subject').value.trim();
    const message = document.getElementById('support-message').value.trim();

    if (!subject || !message) return;

    await db.add('support_tickets', {
        id: db.generateUUID(),
        userId: auth.currentUser?.id,
        userType: auth.currentUser?.type,
        subject,
        message,
        status: 'open',
        createdAt: new Date().toISOString()
    });

    alert(i18n.translate('message_sent') || 'تم إرسال رسالتك بنجاح');
    closeSupportModal();
}

// ==============================
// دوال مساعدة عامة
// ==============================

/**
 * إنشاء مسار التنقل (Breadcrumb)
 * @param {Array} pages - مصفوفة من الكائنات { name, url }
 * @returns {string} HTML
 */
function createBreadcrumb(pages) {
    let html = '<ol class="breadcrumb">';
    pages.forEach((page, index) => {
        if (index === pages.length - 1) {
            html += `<li class="active">${page.name}</li>`;
        } else {
            html += `<li><a href="${page.url}">${page.name}</a></li>`;
        }
    });
    html += '</ol>';
    return html;
}

/**
 * فلترة جدول بناءً على إدخال البحث
 * @param {string} inputId - معرف حقل الإدخال
 * @param {string} tableId - معرف الجدول
 */
function filterTable(inputId, tableId) {
    const input = document.getElementById(inputId);
    const filter = input.value.toLowerCase();
    const table = document.getElementById(tableId);
    const rows = table.getElementsByTagName('tr');

    for (let i = 1; i < rows.length; i++) {
        const cells = rows[i].getElementsByTagName('td');
        let match = false;
        for (let j = 0; j < cells.length; j++) {
            if (cells[j].textContent.toLowerCase().includes(filter)) {
                match = true;
                break;
            }
        }
        rows[i].style.display = match ? '' : 'none';
    }
}

/**
 * تهيئة دليل المستخدم السريع (يظهر في الصفحة الرئيسية)
 */
function setupUserGuide() {
    // نتأكد من عدم وجوده مسبقًا
    if (document.querySelector('.user-guide')) return;
    
    const guide = document.createElement('div');
    guide.className = 'user-guide';
    guide.innerHTML = '<i class="fas fa-question"></i>';

    const popup = document.createElement('div');
    popup.className = 'guide-popup';
    popup.innerHTML = `
        <div class="guide-header">
            <h3>${i18n.translate('help')}</h3>
            <button class="close" onclick="toggleGuide()">&times;</button>
        </div>
        <div class="guide-content">
            <div class="guide-section">
                <h4>${i18n.translate('student')}</h4>
                <p>${i18n.translate('guide_student')}</p>
            </div>
            <div class="guide-section">
                <h4>${i18n.translate('teacher')}</h4>
                <p>${i18n.translate('guide_teacher')}</p>
            </div>
            <div class="guide-section">
                <h4>${i18n.translate('admin')}</h4>
                <p>${i18n.translate('guide_admin')}</p>
            </div>
        </div>
    `;

    guide.addEventListener('click', () => {
        popup.classList.toggle('show');
    });

    popup.querySelector('.close').addEventListener('click', () => {
        popup.classList.remove('show');
    });

    document.addEventListener('click', (e) => {
        if (!guide.contains(e.target) && !popup.contains(e.target)) {
            popup.classList.remove('show');
        }
    });

    document.body.appendChild(guide);
    document.body.appendChild(popup);
}

// دالة تبديل الدليل (للاستخدام في onclick)
function toggleGuide() {
    document.getElementById('guide-popup')?.classList.toggle('show');
}

// ==============================
// دوال لتحميل Chart.js بشكل ديناميكي (للاستخدام في الصفحات)
// ==============================

/**
 * تحميل مكتبة Chart.js إذا لم تكن محملة
 * @returns {Promise<void>}
 */
async function ensureChartJS() {
    if (typeof Chart === 'undefined') {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('فشل تحميل Chart.js'));
            document.head.appendChild(script);
        });
    }
}

// ==============================
// دوال للتصدير (للاستخدام في الصفحات)
// ==============================

// تصدير الدوال إلى النطاق العام لتكون متاحة في onclick وغيرها
window.switchTab = switchTab;
window.handleStudentLogin = handleStudentLogin;
window.handleTeacherLogin = handleTeacherLogin;
window.handleAdminLogin = handleAdminLogin;
window.showSupportModal = showSupportModal;
window.closeSupportModal = closeSupportModal;
window.sendSupportMessage = sendSupportMessage;
window.createBreadcrumb = createBreadcrumb;
window.filterTable = filterTable;
window.showNotification = showNotification;
window.toggleGuide = toggleGuide;
window.ensureChartJS = ensureChartJS;

console.log('✅ main.js loaded (معدل)');
