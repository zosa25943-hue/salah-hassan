// تحديد المسار الأساسي تلقائياً (يدعم المجلدات الفرعية مثل /exam-system/)
const BASE_URL = self.location.pathname.replace(/\/[^\/]*$/, '/');
const CACHE_NAME = 'exam-system-v4';
const OFFLINE_PAGE = BASE_URL + 'offline.html';

// الملفات المراد تخزينها مؤقتاً (محدثة لتشمل جميع الملفات الأساسية)
const urlsToCache = [
    BASE_URL,
    BASE_URL + 'index.html',
    BASE_URL + 'offline.html',
    BASE_URL + 'css/style.css',
    BASE_URL + 'css/dark-mode.css',
    BASE_URL + 'js/security.js',
    BASE_URL + 'js/database.js',
    BASE_URL + 'js/auth.js',
    BASE_URL + 'js/exam.js',
    BASE_URL + 'js/teacher.js',
    BASE_URL + 'js/admin.js',
    BASE_URL + 'js/performance.js',
    BASE_URL + 'js/analytics.js',
    BASE_URL + 'js/i18n.js',
    BASE_URL + 'js/notifications.js',
    BASE_URL + 'js/roles.js',
    BASE_URL + 'js/certificates.js',
    BASE_URL + 'js/adaptive.js',
    BASE_URL + 'js/groups.js',
    BASE_URL + 'js/peerReview.js',
    BASE_URL + 'js/oralExam.js',
    BASE_URL + 'js/resources.js',
    BASE_URL + 'js/smartNotifications.js',
    BASE_URL + 'js/autoBackup.js',
    BASE_URL + 'js/api.js',
    BASE_URL + 'js/seed.js',
    BASE_URL + 'js/main.js',
    BASE_URL + 'pages/student-dashboard.html',
    BASE_URL + 'pages/teacher-dashboard.html',
    BASE_URL + 'pages/exam.html',
    BASE_URL + 'pages/admin-panel.html',
    BASE_URL + 'pages/exam-access.html',
    BASE_URL + 'pages/forgot-password.html',
    BASE_URL + 'pages/reset-password.html',
    BASE_URL + 'manifest.json',
    BASE_URL + 'assets/icons/icon-72.png',
    BASE_URL + 'assets/icons/icon-96.png',
    BASE_URL + 'assets/icons/icon-128.png',
    BASE_URL + 'assets/icons/icon-144.png',
    BASE_URL + 'assets/icons/icon-152.png',
    BASE_URL + 'assets/icons/icon-192.png',
    BASE_URL + 'assets/icons/icon-384.png',
    BASE_URL + 'assets/icons/icon-512.png',
    BASE_URL + 'assets/icons/badge.png',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css',
    'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700&display=swap',
    'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js'
];

// التثبيت والتخزين المؤقت
self.addEventListener('install', event => {
    console.log('🔄 جاري تثبيت Service Worker...');
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('✅ تخزين الملفات الأساسية...');
                return cache.addAll(urlsToCache);
            })
            .then(() => {
                console.log('✅ تم التثبيت بنجاح');
                return self.skipWaiting(); // تفعيل الـ worker الجديد فوراً
            })
            .catch(error => {
                console.error('❌ فشل التخزين المؤقت:', error);
            })
    );
});

// التنشيط وتنظيف الكاش القديم
self.addEventListener('activate', event => {
    console.log('🔄 جاري تفعيل Service Worker...');
    const cacheWhitelist = [CACHE_NAME];
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (!cacheWhitelist.includes(cacheName)) {
                        console.log('🗑️ حذف الكاش القديم:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            console.log('✅ التفعيل كامل والتحكم بالصفحات');
            return self.clients.claim(); // السيطرة على جميع الصفحات المفتوحة
        })
    );
});

// استراتيجية الجلب: الكاش أولاً ثم الشبكة
self.addEventListener('fetch', event => {
    // تجاهل الطلبات غير http (مثل chrome-extension)
    if (!event.request.url.startsWith('http')) return;

    const requestUrl = new URL(event.request.url);

    // استراتيجية خاصة بـ API (محاكاة - نمررها للشبكة)
    if (requestUrl.pathname.includes('/api/')) {
        event.respondWith(
            fetch(event.request)
                .then(response => response)
                .catch(() => {
                    return new Response(JSON.stringify({ error: 'غير متصل' }), {
                        status: 503,
                        headers: { 'Content-Type': 'application/json' }
                    });
                })
        );
        return;
    }

    // استراتيجية Cache First للملفات الثابتة
    event.respondWith(
        caches.match(event.request)
            .then(cachedResponse => {
                if (cachedResponse) {
                    return cachedResponse;
                }

                return fetch(event.request)
                    .then(networkResponse => {
                        // تخزين نسخة إذا كانت من نفس المصدر وتم التحميل بنجاح
                        if (networkResponse && networkResponse.status === 200 && 
                            requestUrl.origin === self.location.origin) {
                            const responseToCache = networkResponse.clone();
                            caches.open(CACHE_NAME)
                                .then(cache => {
                                    cache.put(event.request, responseToCache);
                                })
                                .catch(err => console.warn('⚠️ فشل تخزين:', err));
                        }
                        return networkResponse;
                    })
                    .catch(error => {
                        console.warn('⚠️ فشل الجلب:', error);
                        // إذا كان الطلب لصفحة HTML، نعرض صفحة offline
                        if (event.request.mode === 'navigate') {
                            return caches.match(OFFLINE_PAGE);
                        }
                        // للملفات الأخرى، نعيد استجابة خطأ بسيطة
                        return new Response('غير متصل', { status: 503 });
                    });
            })
    );
});

// مزامنة الخلفية للنتائج غير المتزامنة
self.addEventListener('sync', event => {
    if (event.tag === 'sync-exam-results') {
        console.log('🔄 بدء المزامنة الخلفية...');
        event.waitUntil(syncExamResults());
    }
});

// دالة المزامنة مع الخادم (محاكاة - يمكن تطويرها لاحقاً)
async function syncExamResults() {
    try {
        const db = await openDB();
        const unsynced = await db.getAll('unsynced_results') || [];
        console.log(`📤 مزامنة ${unsynced.length} عنصر...`);

        for (const result of unsynced) {
            try {
                // محاكاة إرسال إلى الخادم - يمكن استبدالها بـ fetch حقيقي
                console.log('✅ تمت المزامنة:', result.id);
                // بعد النجاح، نحذف من التخزين المؤقت
                await db.delete('unsynced_results', result.id);
            } catch (e) {
                console.error('❌ خطأ في المزامنة:', e);
            }
        }
    } catch (error) {
        console.error('❌ فشلت المزامنة الخلفية:', error);
    }
}

// فتح قاعدة البيانات IndexedDB
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ExamSystemDB');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('unsynced_results')) {
                db.createObjectStore('unsynced_results', { keyPath: 'id' });
            }
        };
    });
}

// استقبال الإشعارات الفورية
self.addEventListener('push', event => {
    console.log('📬 تم استقبال إشعار فوري', event);

    let data = { 
        title: 'نظام الاختبارات', 
        body: 'لديك إشعار جديد', 
        icon: BASE_URL + 'assets/icons/icon-192.png' 
    };
    if (event.data) {
        try {
            data = JSON.parse(event.data.text());
        } catch (e) {
            data.body = event.data.text();
        }
    }

    const options = {
        body: data.body,
        icon: data.icon || BASE_URL + 'assets/icons/icon-192.png',
        badge: BASE_URL + 'assets/icons/badge.png',
        vibrate: [200, 100, 200],
        data: data.data || {},
        actions: [
            { action: 'open', title: 'فتح' },
            { action: 'close', title: 'إغلاق' }
        ]
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

// التفاعل مع الإشعارات
self.addEventListener('notificationclick', event => {
    console.log('🔔 تم النقر على الإشعار', event.notification);
    event.notification.close();

    if (event.action === 'close') return;

    const urlToOpen = event.notification.data?.url || BASE_URL;

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true })
            .then(windowClients => {
                for (const client of windowClients) {
                    if (client.url === urlToOpen && 'focus' in client) {
                        return client.focus();
                    }
                }
                return clients.openWindow(urlToOpen);
            })
    );
});

// تسجيل الأخطاء
self.addEventListener('error', event => {
    console.error('🚨 خطأ في Service Worker:', event.error);
});

self.addEventListener('unhandledrejection', event => {
    console.error('🚨 رفض غير معالج:', event.reason);
});

console.log('✅ Service Worker جاهز');
