class SmartNotificationSystem {
    constructor() {
        this.emailEnabled = false;
        this.smsEnabled = false;
        this.wsEnabled = false;
        this.socket = null;
        this.wsUrl = 'wss://your-server.com/ws'; // استبدل بالعنوان الفعلي
        this.reconnectAttempts = 0;
        this.maxReconnect = 5;
        this.initEmailJS();
        this.initWebSocket();
        this.startReminderScheduler();
        console.log('📧 نظام الإشعارات الذكية جاهز');
    }

    /**
     * تهيئة EmailJS إذا كانت المكتبة محملة
     */
    initEmailJS() {
        if (typeof emailjs !== 'undefined') {
            emailjs.init('YOUR_USER_ID'); // استبدل بمعرف المستخدم الفعلي
            this.emailEnabled = true;
            console.log('✅ EmailJS initialized');
        } else {
            console.warn('⚠️ EmailJS not loaded, email notifications disabled');
        }
    }

    /**
     * تهيئة WebSocket للتحديثات الفورية
     */
    initWebSocket() {
        if (!this.wsUrl) return;
        try {
            this.socket = new WebSocket(this.wsUrl);
            this.socket.onopen = () => {
                console.log('✅ WebSocket connected');
                this.wsEnabled = true;
                this.reconnectAttempts = 0;
                if (auth.currentUser) {
                    this.socket.send(JSON.stringify({
                        type: 'auth',
                        token: auth.sessionToken
                    }));
                }
            };
            this.socket.onclose = () => {
                console.log('WebSocket disconnected');
                this.wsEnabled = false;
                this.reconnectWebSocket();
            };
            this.socket.onerror = (err) => {
                console.error('WebSocket error', err);
                this.wsEnabled = false;
            };
            this.socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleIncomingMessage(data);
                } catch (e) {
                    console.warn('Invalid WebSocket message', e);
                }
            };
        } catch (err) {
            console.error('WebSocket connection failed', err);
        }
    }

    /**
     * إعادة اتصال WebSocket عند الانقطاع
     */
    reconnectWebSocket() {
        if (this.reconnectAttempts >= this.maxReconnect) return;
        this.reconnectAttempts++;
        setTimeout(() => {
            console.log('🔄 Reconnecting WebSocket...');
            this.initWebSocket();
        }, 3000 * this.reconnectAttempts);
    }

    /**
     * معالجة الرسائل الواردة عبر WebSocket
     * @param {Object} data 
     */
    handleIncomingMessage(data) {
        switch (data.type) {
            case 'notification':
                // إشعار جديد
                if (window.notifications) {
                    notifications.showNotification(data.notification);
                }
                break;
            case 'exam_start':
                // بدء اختبار
                if (window.notifications) {
                    notifications.showNotification({
                        title: 'بدأ الاختبار',
                        body: `الاختبار ${data.examTitle} بدأ الآن`,
                        icon: 'fa-file-alt'
                    });
                }
                break;
            case 'exam_reminder':
                // تذكير باختبار
                if (window.notifications) {
                    notifications.showNotification({
                        title: 'تذكير باختبار',
                        body: data.message,
                        icon: 'fa-clock'
                    });
                }
                break;
            case 'grade_released':
                // صدور نتيجة
                if (window.notifications) {
                    notifications.showNotification({
                        title: 'نتيجة جديدة',
                        body: `تم نشر نتيجة اختبار ${data.examTitle}`,
                        icon: 'fa-star'
                    });
                }
                break;
            default:
                console.log('Unknown message type', data);
        }
    }

    /**
     * إرسال إشعار لمستخدم معين (يدعم البريد والإشعار الداخلي و WebSocket)
     * @param {string} userId 
     * @param {Object} notification - { title, body, icon, data, email, sms }
     * @returns {Promise<string>} معرف الإشعار
     */
    async sendNotification(userId, notification) {
        // تخزين في قاعدة البيانات
        const notifId = db.generateUUID();
        await db.add('notifications', {
            id: notifId,
            userId,
            ...notification,
            read: false,
            timestamp: new Date().toISOString()
        });

        // إرسال إشعار داخلي إذا كان المستخدم هو الحالي
        if (auth.currentUser && auth.currentUser.id === userId && window.notifications) {
            notifications.showNotification({ id: notifId, ...notification });
        }

        // إرسال بريد إلكتروني إذا مطلوب
        if (this.emailEnabled && notification.email) {
            await this.sendEmail(userId, notification);
        }

        // إرسال عبر WebSocket إذا كان متصلاً
        if (this.wsEnabled && this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({
                type: 'notification',
                target: userId,
                notification: { id: notifId, ...notification }
            }));
        }

        return notifId;
    }

    /**
     * إرسال بريد إلكتروني باستخدام EmailJS
     * @param {string} userId 
     * @param {Object} notification 
     */
    async sendEmail(userId, notification) {
        if (!this.emailEnabled) return;

        try {
            const user = await db.get('students', userId) ||
                        await db.get('teachers', userId) ||
                        await db.get('admins', userId);
            if (!user || !user.email) {
                console.warn('User has no email', userId);
                return;
            }

            const templateParams = {
                to_email: user.email,
                to_name: user.name,
                from_name: 'نظام الاختبارات المتقدم',
                subject: notification.title,
                message: notification.body,
                ...notification.data
            };

            await emailjs.send('default_service', 'template_id', templateParams);
            console.log('📧 Email sent to', user.email);
        } catch (err) {
            console.error('Email sending failed:', err);
        }
    }

    /**
     * إرسال رسالة نصية (SMS) - تحتاج إلى خدمة خارجية
     * @param {string} userId 
     * @param {Object} notification 
     */
    async sendSMS(userId, notification) {
        if (!this.smsEnabled) return;
        // تنفيذ إرسال SMS عبر خدمة مثل Twilio
        console.log('SMS would be sent to', userId, notification);
    }

    /**
     * الحصول على الإشعارات غير المقروءة لمستخدم
     * @param {string} userId 
     * @returns {Promise<Array>}
     */
    async getUnreadNotifications(userId) {
        const notifs = await db.getByIndex('notifications', 'userId', userId);
        return notifs.filter(n => !n.read).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }

    /**
     * تحديد إشعار كمقروء
     * @param {string} notificationId 
     */
    async markAsRead(notificationId) {
        const notif = await db.get('notifications', notificationId);
        if (notif) {
            notif.read = true;
            await db.update('notifications', notif);
            if (window.notifications) {
                notifications.unreadCount = Math.max(0, notifications.unreadCount - 1);
                notifications.updateBadge();
            }
        }
    }

    /**
     * تحديد جميع إشعارات مستخدم كمقروءة
     * @param {string} userId 
     */
    async markAllAsRead(userId) {
        const notifs = await db.getByIndex('notifications', 'userId', userId);
        for (const n of notifs) {
            if (!n.read) {
                n.read = true;
                await db.update('notifications', n);
            }
        }
        if (window.notifications) {
            notifications.unreadCount = 0;
            notifications.updateBadge();
        }
    }

    /**
     * حذف إشعار
     * @param {string} notificationId 
     */
    async deleteNotification(notificationId) {
        await db.delete('notifications', notificationId);
    }

    /**
     * إرسال إشعار لجميع طلاب اختبار معين
     * @param {string} examId 
     * @param {Object} notification 
     */
    async sendToExamStudents(examId, notification) {
        const results = await db.getByIndex('results', 'examId', examId);
        const studentIds = [...new Set(results.map(r => r.studentId))];
        for (const id of studentIds) {
            await this.sendNotification(id, notification);
        }
    }

    /**
     * إرسال إشعار لجميع المستخدمين (طلاب ومعلمين)
     * @param {Object} notification 
     */
    async sendToAll(notification) {
        const students = await db.getAll('students');
        const teachers = await db.getAll('teachers');
        const allUsers = [...students.map(s => s.id), ...teachers.map(t => t.id)];
        for (const id of allUsers) {
            await this.sendNotification(id, notification);
        }
    }

    /**
     * بدء جدولة التذكيرات: تذكير بالاختبارات القادمة
     */
    startReminderScheduler() {
        // التحقق كل ساعة
        setInterval(() => {
            this.sendExamReminders();
        }, 60 * 60 * 1000);
    }

    /**
     * إرسال تذكيرات للاختبارات القريبة
     */
    async sendExamReminders() {
        const exams = await db.getAll('exams');
        const now = new Date();

        for (const exam of exams) {
            if (!exam.schedule || !exam.schedule.startDate) continue;

            const examDate = new Date(exam.schedule.startDate);
            const diffHours = (examDate - now) / (1000 * 60 * 60);

            // تذكير قبل 24 ساعة
            if (diffHours <= 24 && diffHours > 23) {
                await this.sendToExamStudents(exam.id, {
                    title: 'تذكير باقتراب الاختبار',
                    body: `يبدأ اختبار "${exam.title}" بعد 24 ساعة`,
                    icon: 'fa-clock',
                    email: true,
                    data: { examId: exam.id }
                });
            }
            // تذكير قبل ساعة
            else if (diffHours <= 1 && diffHours > 0) {
                await this.sendToExamStudents(exam.id, {
                    title: 'تذكير أخير',
                    body: `يبدأ اختبار "${exam.title}" بعد ساعة واحدة`,
                    icon: 'fa-exclamation-triangle',
                    email: true,
                    data: { examId: exam.id }
                });
            }
        }
    }

    /**
     * إرسال إعادة تعيين كلمة المرور عبر البريد (للمعلمين والمشرفين فقط)
     * @param {string} email 
     * @returns {Promise<Object>}
     */
    async sendPasswordReset(email) {
        try {
            // البحث عن المعلمين والمشرفين فقط (الطلاب لا يمكنهم استعادة كلمة المرور)
            const teachers = await db.getByIndex('teachers', 'email', email);
            const admins = await db.getAll('admins').then(a => a.find(ad => ad.email === email));
            const user = teachers[0] || admins;
            if (!user) throw new Error('البريد الإلكتروني غير مسجل أو غير مصرح باستعادة كلمة المرور');

            const token = db.generateUUID();
            const resetExpires = Date.now() + 3600000; // ساعة واحدة

            if (user.role === 'teacher') {
                user.resetToken = token;
                user.resetExpires = resetExpires;
                await db.update('teachers', user);
            } else if (user.role === 'admin') {
                user.resetToken = token;
                user.resetExpires = resetExpires;
                await db.update('admins', user);
            }

            if (this.emailEnabled) {
                const resetLink = `${window.location.origin}/exam-system/pages/reset-password.html?token=${token}`;
                await emailjs.send('default_service', 'reset_template', {
                    to_email: email,
                    to_name: user.name,
                    reset_link: resetLink
                });
            }

            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    }

    /**
     * التحقق من رمز إعادة تعيين كلمة المرور
     * @param {string} token 
     * @returns {Promise<Object>}
     */
    async verifyResetToken(token) {
        const teachers = await db.getAll('teachers');
        for (const t of teachers) {
            if (t.resetToken === token && t.resetExpires > Date.now()) {
                return { valid: true, user: t, type: 'teacher' };
            }
        }
        const admins = await db.getAll('admins');
        for (const a of admins) {
            if (a.resetToken === token && a.resetExpires > Date.now()) {
                return { valid: true, user: a, type: 'admin' };
            }
        }
        return { valid: false };
    }

    /**
     * إعادة تعيين كلمة المرور باستخدام الرمز
     * @param {string} token 
     * @param {string} newPassword 
     * @returns {Promise<Object>}
     */
    async resetPassword(token, newPassword) {
        const verification = await this.verifyResetToken(token);
        if (!verification.valid) {
            return { success: false, error: 'الرمز غير صالح أو منتهي الصلاحية' };
        }

        const passwordHash = await security.hashPassword(newPassword);
        if (verification.type === 'teacher') {
            verification.user.passwordHash = passwordHash;
            delete verification.user.resetToken;
            delete verification.user.resetExpires;
            await db.update('teachers', verification.user);
        } else {
            verification.user.passwordHash = passwordHash;
            delete verification.user.resetToken;
            delete verification.user.resetExpires;
            await db.update('admins', verification.user);
        }

        return { success: true };
    }

    /**
     * إرسال إشعار فوري (دون تخزين) عبر WebSocket فقط
     * @param {string} userId 
     * @param {Object} notification 
     */
    sendInstantNotification(userId, notification) {
        if (this.wsEnabled && this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({
                type: 'instant_notification',
                target: userId,
                notification
            }));
        }
    }
}

// إنشاء كائن عام للإشعارات الذكية
const smartNotifications = new SmartNotificationSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = smartNotifications;
}
