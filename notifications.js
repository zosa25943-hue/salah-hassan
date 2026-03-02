class NotificationSystem {
    constructor() {
        this.socket = null;
        this.notifications = [];
        this.unreadCount = 0;
        this.permission = Notification.permission;
        this.wsUrl = 'wss://your-server.com/notifications'; // استبدل بالعنوان الفعلي
        this.reconnectAttempts = 0;
        this.maxReconnect = 5;
        this.init();
        console.log('🔔 نظام الإشعارات جاهز');
    }

    /**
     * تهيئة النظام: طلب الإذن، تحميل الإشعارات، إعداد WebSocket
     */
    async init() {
        await this.requestPermission();
        await this.loadFromDB();
        this.setupServiceWorker();
        this.connectWebSocket();
        this.updateBadge();
    }

    /**
     * طلب إذن الإشعارات من المستخدم
     */
    async requestPermission() {
        if (!('Notification' in window)) {
            console.warn('المتصفح لا يدعم الإشعارات');
            return;
        }
        if (this.permission === 'default') {
            this.permission = await Notification.requestPermission();
        }
    }

    /**
     * تسجيل Service Worker لدعم الإشعارات دون اتصال
     */
    setupServiceWorker() {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
            navigator.serviceWorker.register('/sw.js')
                .then(reg => {
                    console.log('✅ Service Worker registered', reg);
                    this.subscribeToPush(reg);
                })
                .catch(err => console.error('❌ Service Worker registration failed', err));
        }
    }

    /**
     * الاشتراك في الإشعارات الفورية (Push)
     * @param {ServiceWorkerRegistration} registration
     */
    async subscribeToPush(registration) {
        try {
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: this.urlBase64ToUint8Array('YOUR_PUBLIC_VAPID_KEY') // استبدل
            });
            console.log('✅ Push subscription', subscription);
            // إرسال الاشتراك إلى الخادم
            await fetch('/api/push/subscribe', {
                method: 'POST',
                body: JSON.stringify(subscription),
                headers: { 'Content-Type': 'application/json' }
            });
        } catch (err) {
            console.error('❌ Push subscription failed', err);
        }
    }

    /**
     * تحويل مفتاح VAPID من Base64 إلى Uint8Array
     */
    urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    /**
     * الاتصال بخادم WebSocket لتلقي الإشعارات الفورية
     */
    connectWebSocket() {
        if (!this.wsUrl) return;
        try {
            this.socket = new WebSocket(this.wsUrl);
            this.socket.onopen = () => {
                console.log('✅ WebSocket connected');
                this.reconnectAttempts = 0;
                // إرسال مصادقة إذا كان المستخدم مسجلاً
                if (auth.currentUser) {
                    this.socket.send(JSON.stringify({
                        type: 'auth',
                        token: auth.sessionToken
                    }));
                }
            };
            this.socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleIncomingMessage(data);
                } catch (e) {
                    console.warn('Invalid WebSocket message', e);
                }
            };
            this.socket.onclose = () => {
                console.log('WebSocket disconnected');
                this.reconnectWebSocket();
            };
            this.socket.onerror = (err) => {
                console.error('WebSocket error', err);
            };
        } catch (err) {
            console.error('WebSocket connection failed', err);
        }
    }

    /**
     * إعادة الاتصال عند انقطاع WebSocket
     */
    reconnectWebSocket() {
        if (this.reconnectAttempts >= this.maxReconnect) return;
        this.reconnectAttempts++;
        setTimeout(() => {
            console.log('🔄 Reconnecting WebSocket...');
            this.connectWebSocket();
        }, 3000 * this.reconnectAttempts);
    }

    /**
     * معالجة الرسالة الواردة من WebSocket
     * @param {Object} data
     */
    handleIncomingMessage(data) {
        switch (data.type) {
            case 'notification':
                this.showNotification(data.notification);
                break;
            case 'exam_start':
                this.showNotification({
                    title: 'بدأ الاختبار',
                    body: `الاختبار ${data.examTitle} بدأ الآن`,
                    icon: 'fa-file-alt'
                });
                break;
            case 'exam_reminder':
                this.showNotification({
                    title: 'تذكير باختبار',
                    body: data.message,
                    icon: 'fa-clock'
                });
                break;
            default:
                console.log('Unknown message type', data);
        }
    }

    /**
     * تحميل الإشعارات من قاعدة البيانات للمستخدم الحالي
     */
    async loadFromDB() {
        if (!auth.currentUser) return;
        const notifs = await db.getByIndex('notifications', 'userId', auth.currentUser.id);
        this.notifications = notifs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        this.unreadCount = this.notifications.filter(n => !n.read).length;
        this.updateBadge();
    }

    /**
     * عرض إشعار (سطح المكتب + داخلي)
     * @param {Object} notification - { title, body, icon, data, userId }
     */
    showNotification(notification) {
        // إضافة للإشعارات المخزنة
        this.notifications.unshift({
            ...notification,
            id: notification.id || db.generateUUID(),
            timestamp: notification.timestamp || new Date().toISOString(),
            read: false
        });
        this.unreadCount++;
        this.updateBadge();

        // حفظ في قاعدة البيانات إذا كان مرتبطاً بمستخدم
        if (notification.userId) {
            db.add('notifications', {
                id: notification.id || db.generateUUID(),
                userId: notification.userId,
                title: notification.title,
                body: notification.body,
                icon: notification.icon,
                data: notification.data,
                timestamp: new Date().toISOString(),
                read: false
            });
        }

        // إشعار سطح المكتب
        if (this.permission === 'granted') {
            const options = {
                body: notification.body,
                icon: notification.icon || '/assets/icons/icon-192.png',
                badge: '/assets/icons/badge.png',
                data: notification.data,
                vibrate: [200, 100, 200],
                requireInteraction: true
            };
            const n = new Notification(notification.title, options);
            n.onclick = () => {
                window.focus();
                n.close();
                if (notification.data?.url) {
                    window.location.href = notification.data.url;
                }
            };
        }

        // إشعار داخلي (toast)
        this.showInAppNotification(notification);
    }

    /**
     * عرض إشعار داخلي (toast) يختفي بعد فترة
     * @param {Object} notification
     */
    showInAppNotification(notification) {
        const container = document.getElementById('notification-container');
        if (!container) return;

        const el = document.createElement('div');
        el.className = 'in-app-notification';
        el.innerHTML = `
            <div class="notification-icon">
                <i class="fas ${notification.icon || 'fa-bell'}"></i>
            </div>
            <div class="notification-content">
                <div class="notification-title">${notification.title}</div>
                <div class="notification-body">${notification.body}</div>
            </div>
            <button class="notification-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;
        container.appendChild(el);

        // إزالة تلقائية بعد 5 ثوان
        setTimeout(() => {
            if (el.parentElement) el.remove();
        }, 5000);
    }

    /**
     * إرسال إشعار إلى مستخدم معين (من خلال WebSocket أو API)
     * @param {string} userId 
     * @param {Object} notification 
     */
    async sendToUser(userId, notification) {
        // تخزين في قاعدة البيانات المحلية
        const notifId = db.generateUUID();
        await db.add('notifications', {
            id: notifId,
            userId,
            ...notification,
            timestamp: new Date().toISOString(),
            read: false
        });

        // إذا كان المستخدم الحالي، اعرضه فوراً
        if (auth.currentUser && auth.currentUser.id === userId) {
            this.showNotification({ id: notifId, ...notification });
        }

        // إرسال عبر WebSocket إذا كان متصلاً
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({
                type: 'send_notification',
                target: userId,
                notification
            }));
        }
    }

    /**
     * إرسال إشعار إلى جميع طلاب اختبار معين
     * @param {string} examId 
     * @param {Object} notification 
     */
    async sendToExamStudents(examId, notification) {
        const results = await db.getByIndex('results', 'examId', examId);
        const studentIds = [...new Set(results.map(r => r.studentId))];
        for (const id of studentIds) {
            await this.sendToUser(id, notification);
        }
    }

    /**
     * إرسال إشعار إلى جميع المستخدمين (للمشرف)
     * @param {Object} notification 
     */
    async sendToAll(notification) {
        const students = await db.getAll('students');
        const teachers = await db.getAll('teachers');
        const allUsers = [...students.map(s => s.id), ...teachers.map(t => t.id)];
        for (const id of allUsers) {
            await this.sendToUser(id, notification);
        }
    }

    /**
     * تحديث شارة الإشعارات في الواجهة
     */
    updateBadge() {
        const badge = document.getElementById('notification-badge');
        if (!badge) return;
        if (this.unreadCount > 0) {
            badge.textContent = this.unreadCount;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }

    /**
     * الحصول على عدد الإشعارات غير المقروءة للمستخدم الحالي
     * @returns {number}
     */
    getUnreadCount() {
        return this.unreadCount;
    }

    /**
     * الحصول على قائمة الإشعارات للمستخدم الحالي
     * @param {boolean} onlyUnread 
     * @returns {Array}
     */
    getNotifications(onlyUnread = false) {
        if (onlyUnread) {
            return this.notifications.filter(n => !n.read);
        }
        return this.notifications;
    }

    /**
     * تحديد إشعار كمقروء
     * @param {string} notificationId 
     */
    async markAsRead(notificationId) {
        const notif = this.notifications.find(n => n.id === notificationId);
        if (notif && !notif.read) {
            notif.read = true;
            this.unreadCount--;
            this.updateBadge();
            // تحديث في قاعدة البيانات
            const dbNotif = await db.get('notifications', notificationId);
            if (dbNotif) {
                dbNotif.read = true;
                await db.update('notifications', dbNotif);
            }
        }
    }

    /**
     * تحديد جميع الإشعارات كمقروءة
     */
    async markAllAsRead() {
        for (const n of this.notifications) {
            if (!n.read) {
                n.read = true;
                const dbNotif = await db.get('notifications', n.id);
                if (dbNotif) {
                    dbNotif.read = true;
                    await db.update('notifications', dbNotif);
                }
            }
        }
        this.unreadCount = 0;
        this.updateBadge();
    }

    /**
     * حذف إشعار
     * @param {string} notificationId 
     */
    async deleteNotification(notificationId) {
        this.notifications = this.notifications.filter(n => n.id !== notificationId);
        if (this.notifications.find(n => n.id === notificationId && !n.read)) {
            this.unreadCount--;
        }
        this.updateBadge();
        await db.delete('notifications', notificationId);
    }

    /**
     * مسح جميع الإشعارات للمستخدم الحالي
     */
    async clearAll() {
        for (const n of this.notifications) {
            await db.delete('notifications', n.id);
        }
        this.notifications = [];
        this.unreadCount = 0;
        this.updateBadge();
    }
}

// إنشاء كائن عام لنظام الإشعارات
const notifications = new NotificationSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = notifications;
}
