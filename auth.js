class AuthSystem {
    constructor() {
        this.currentUser = null;
        this.sessionToken = null;
        this.activeSessions = new Map();
        this.loginAttempts = new Map(); // تتبع محاولات الدخول الفاشلة
        this.initAutoLogout();
        this.initSecurityListeners();
        console.log('🔐 نظام المصادقة جاهز');
    }

    /**
     * إعداد مستمعات الأمان (منع النسخ/اللصق، التبديل بين التبويبات)
     */
    initSecurityListeners() {
        // منع النسخ واللصق أثناء الامتحان
        document.addEventListener('copy', (e) => {
            if (this.currentUser?.inExam) {
                e.preventDefault();
                this.logActivity('copy_attempt', { detail: 'محاولة نسخ أثناء الامتحان' });
            }
        });

        document.addEventListener('paste', (e) => {
            if (this.currentUser?.inExam) {
                e.preventDefault();
                this.logActivity('paste_attempt', { detail: 'محاولة لصق أثناء الامتحان' });
            }
        });

        // كشف محاولة أخذ لقطة شاشة
        document.addEventListener('keyup', (e) => {
            if (e.key === 'PrintScreen' && this.currentUser?.inExam) {
                this.logActivity('screenshot_attempt', { detail: 'محاولة أخذ لقطة شاشة' });
                if (window.notifications) {
                    notifications.showInAppNotification({
                        title: 'تنبيه',
                        body: 'تم تسجيل محاولة أخذ لقطة شاشة',
                        icon: 'fa-camera'
                    });
                }
            }
        });

        // منع القائمة اليمنى أثناء الامتحان
        document.addEventListener('contextmenu', (e) => {
            if (this.currentUser?.inExam) {
                e.preventDefault();
                this.logActivity('contextmenu_attempt');
            }
        });

        // تحذير عند محاولة إغلاق النافذة أثناء الامتحان
        window.addEventListener('beforeunload', (e) => {
            if (this.currentUser?.inExam) {
                e.preventDefault();
                e.returnValue = 'لا يمكنك الخروج من الاختبار الآن. سيتم تسجيل محاولتك.';
                this.logActivity('exit_attempt', { detail: 'محاولة إغلاق النافذة' });
            }
        });

        // كشف التبديل بين التبويبات
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.currentUser?.inExam) {
                this.logActivity('tab_switch', { detail: 'تم التبديل إلى تبويب آخر' });
                if (window.examSystem) {
                    examSystem.logSuspiciousActivity('tab_switch');
                }
            }
        });
    }

    /**
     * إعداد تسجيل الخروج التلقائي بعد فترة عدم نشاط
     */
    initAutoLogout() {
        let lastActivity = Date.now();
        const events = ['mousemove', 'keypress', 'click', 'scroll', 'touchstart'];

        const updateActivity = () => {
            lastActivity = Date.now();
        };

        events.forEach(e => window.addEventListener(e, updateActivity));

        // التحقق كل دقيقة
        setInterval(() => {
            if (this.currentUser && !this.currentUser.inExam) { // لا نسحب أثناء الامتحان
                // استخدام مدة الجلسة من الإعدادات (افتراضي 30 دقيقة)
                const settings = adminSystem?.systemSettings || { sessionTimeout: 30 };
                const timeoutMinutes = settings.sessionTimeout || 30;
                if (Date.now() - lastActivity > timeoutMinutes * 60 * 1000) {
                    this.logout(true); // تسجيل خروج تلقائي
                    if (window.notifications) {
                        notifications.showInAppNotification({
                            title: 'تسجيل خروج تلقائي',
                            body: 'تم تسجيل خروجك لعدم النشاط',
                            icon: 'fa-clock'
                        });
                    }
                    window.location.href = '/exam-system/index.html';
                }
            }
        }, 60000);
    }

    /**
     * تسجيل الدخول
     * @param {string} type - نوع المستخدم (student, teacher, admin)
     * @param {Object} credentials - بيانات الدخول
     * @returns {Promise<Object>} نتيجة العملية
     */
    async login(type, credentials) {
        try {
            // التحقق من محاولات الدخول الفاشلة (حماية من brute force)
            const ipKey = 'login_attempts_' + (credentials.ip || 'unknown');
            const attempts = this.loginAttempts.get(ipKey) || 0;
            if (attempts >= 5) {
                const waitTime = Math.pow(2, attempts - 5) * 60 * 1000; // تأخير تصاعدي
                throw new Error(`تم تجاوز عدد المحاولات المسموح به. الرجاء الانتظار ${Math.ceil(waitTime/60000)} دقائق.`);
            }

            let user = null;
            switch(type) {
                case 'student':
                    user = await this.authenticateStudent(credentials);
                    break;
                case 'teacher':
                    user = await this.authenticateTeacher(credentials);
                    break;
                case 'admin':
                    user = await this.authenticateAdmin(credentials);
                    break;
                default:
                    throw new Error('نوع مستخدم غير صالح');
            }

            if (user) {
                // التحقق من بصمة الجهاز (لمنع الدخول من هاتف آخر)
                const deviceValid = await this.validateDeviceForUser(user.id);
                if (!deviceValid) {
                    throw new Error('لا يمكن تسجيل الدخول من هذا الجهاز. الجهاز غير معروف.');
                }

                // التحقق من وجود جلسة نشطة
                const hasActiveSession = await this.checkActiveSession(user.id);
                if (hasActiveSession) {
                    const force = confirm('يوجد جلسة نشطة لهذا الحساب. هل تريد إنهاء الجلسات الأخرى والمتابعة؟');
                    if (!force) {
                        throw new Error('يوجد جلسة نشطة حالياً');
                    } else {
                        await this.terminateOtherSessions(user.id);
                    }
                }

                // إنشاء رمز جلسة جديد
                this.sessionToken = this.generateToken();
                this.currentUser = {
                    ...user,
                    type,
                    sessionToken: this.sessionToken,
                    loginTime: new Date().toISOString(),
                    inExam: false
                };

                // حفظ الجلسة في قاعدة البيانات
                await this.saveSession(this.currentUser);

                // تسجيل النشاط
                await this.logActivity('login', { type, userId: user.id });

                // إعادة تعيين عداد المحاولات الفاشلة
                this.loginAttempts.delete(ipKey);

                // حفظ بصمة الجهاز للمستخدم (لأول مرة)
                await this.saveDeviceFingerprintForUser(user.id);

                return { success: true, user: this.currentUser };
            } else {
                // زيادة عداد المحاولات الفاشلة
                this.loginAttempts.set(ipKey, attempts + 1);
                throw new Error('بيانات الدخول غير صحيحة');
            }
        } catch (error) {
            console.error('فشل تسجيل الدخول:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * مصادقة طالب
     * @param {Object} credentials 
     * @returns {Promise<Object|null>}
     */
    async authenticateStudent(credentials) {
        const students = await db.getByIndex('students', 'phone', credentials.phone);
        if (students.length === 0) return null;
        const student = students[0];
        
        // فك تشفير البيانات إذا كانت مشفرة
        let studentData = student;
        if (student.encryptedData) {
            try {
                studentData = await security.decryptData(student.encryptedData, credentials.code);
            } catch (e) {
                console.warn('فشل فك التشفير، قد تكون البيانات غير مشفرة');
            }
        }

        // التحقق من الاسم والرقم السري
        if (studentData.code === credentials.code && 
            studentData.name.toLowerCase() === credentials.name.toLowerCase()) {
            return {
                id: student.id,
                name: studentData.name,
                phone: studentData.phone,
                college: studentData.college,
                course: studentData.course,
                status: student.status,
                createdAt: student.createdAt
            };
        }
        return null;
    }

    /**
     * مصادقة معلم
     * @param {Object} credentials 
     * @returns {Promise<Object|null>}
     */
    async authenticateTeacher(credentials) {
        const teachers = await db.getByIndex('teachers', 'email', credentials.email);
        if (teachers.length === 0) return null;
        const teacher = teachers[0];
        const isValid = await security.verifyPassword(credentials.password, teacher.passwordHash);
        return isValid ? teacher : null;
    }

    /**
     * مصادقة مدير
     * @param {Object} credentials 
     * @returns {Promise<Object|null>}
     */
    async authenticateAdmin(credentials) {
        const admins = await db.getAll('admins');
        for (const admin of admins) {
            if (admin.username === credentials.username) {
                const isValid = await security.verifyPassword(credentials.password, admin.passwordHash);
                if (isValid) return admin;
            }
        }
        return null;
    }

    /**
     * توليد رمز جلسة عشوائي
     * @returns {string}
     */
    generateToken() {
        return 'sess_' + db.generateUUID() + '_' + Date.now();
    }

    /**
     * التحقق من وجود جلسة نشطة لمستخدم
     * @param {string} userId 
     * @returns {Promise<boolean>}
     */
    async checkActiveSession(userId) {
        const sessions = await db.getByIndex('sessions', 'userId', userId);
        return sessions.filter(s => s.active).length > 0;
    }

    /**
     * إنهاء جميع الجلسات الأخرى لمستخدم
     * @param {string} userId 
     */
    async terminateOtherSessions(userId) {
        const sessions = await db.getByIndex('sessions', 'userId', userId);
        for (const session of sessions) {
            if (session.active) {
                session.active = false;
                session.terminatedAt = new Date().toISOString();
                session.terminationReason = 'forced_by_new_login';
                await db.update('sessions', session);
            }
        }
    }

    /**
     * حفظ الجلسة في قاعدة البيانات
     * @param {Object} user 
     */
    async saveSession(user) {
        const session = {
            id: db.generateUUID(),
            userId: user.id,
            userType: user.type,
            token: this.sessionToken,
            active: true,
            startTime: new Date().toISOString(),
            lastActivity: new Date().toISOString(),
            deviceInfo: this.getDeviceInfo(),
            ip: await this.getClientIP()
        };
        await db.add('sessions', session);
        this.activeSessions.set(user.id, session);
        
        // تخزين في sessionStorage
        sessionStorage.setItem('sessionToken', this.sessionToken);
        sessionStorage.setItem('userType', user.type);
        sessionStorage.setItem('userId', user.id);
    }

    /**
     * الحصول على معلومات الجهاز
     * @returns {Object}
     */
    getDeviceInfo() {
        return {
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            language: navigator.language,
            screenSize: `${screen.width}x${screen.height}`,
            colorDepth: screen.colorDepth,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            cookiesEnabled: navigator.cookieEnabled,
            doNotTrack: navigator.doNotTrack
        };
    }

    /**
     * الحصول على عنوان IP (تقريبي)
     * @returns {Promise<string>}
     */
    async getClientIP() {
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            const data = await response.json();
            return data.ip;
        } catch (e) {
            return 'unknown';
        }
    }

    /**
     * تسجيل الخروج
     * @param {boolean} auto - هل هو تلقائي؟
     */
    async logout(auto = false) {
        if (this.currentUser) {
            // تحديث الجلسة في قاعدة البيانات
            const sessions = await db.getByIndex('sessions', 'token', this.sessionToken);
            if (sessions.length) {
                const session = sessions[0];
                session.active = false;
                session.endTime = new Date().toISOString();
                session.logoutType = auto ? 'auto' : 'manual';
                await db.update('sessions', session);
            }

            // تسجيل النشاط
            await this.logActivity('logout', { auto });

            // مسح التخزين المحلي
            sessionStorage.removeItem('sessionToken');
            sessionStorage.removeItem('userType');
            sessionStorage.removeItem('userId');
            localStorage.removeItem('exam_answers'); // مسح إجابات الامتحانات المؤقتة

            this.currentUser = null;
            this.sessionToken = null;
        }
    }

    /**
     * تسجيل نشاط في قاعدة البيانات
     * @param {string} action 
     * @param {Object} details 
     */
    async logActivity(action, details = {}) {
        if (!window.db) return;
        const activity = {
            id: db.generateUUID(),
            userId: this.currentUser?.id,
            userType: this.currentUser?.type,
            action,
            details,
            timestamp: new Date().toISOString(),
            deviceInfo: this.getDeviceInfo(),
            url: window.location.href
        };
        await db.add('activities', activity).catch(e => console.warn('فشل تسجيل النشاط', e));
    }

    /**
     * التحقق من صحة الجلسة الحالية
     * @returns {Promise<boolean>}
     */
    async validateSession() {
        if (!this.sessionToken) {
            this.sessionToken = sessionStorage.getItem('sessionToken');
        }
        if (!this.sessionToken) return false;

        const sessions = await db.getByIndex('sessions', 'token', this.sessionToken);
        if (sessions.length && sessions[0].active) {
            const session = sessions[0];
            // تحديث آخر نشاط
            session.lastActivity = new Date().toISOString();
            await db.update('sessions', session);

            // استرجاع بيانات المستخدم
            const user = await db.get('students', session.userId) ||
                        await db.get('teachers', session.userId) ||
                        await db.get('admins', session.userId);
            if (user) {
                this.currentUser = user;
                this.currentUser.type = session.userType;
                this.currentUser.sessionToken = this.sessionToken;
                return true;
            }
        }
        return false;
    }

    /**
     * منع الدخول المتعدد لنفس الامتحان
     * @param {string} examId 
     * @param {string} studentId 
     * @returns {Promise<boolean>}
     */
    async preventMultipleEntries(examId, studentId) {
        const results = await db.getByIndex('results', 'studentId', studentId);
        const examAttempts = results.filter(r => r.examId === examId && r.completed);
        const exam = await db.get('exams', examId);
        return examAttempts.length < (exam.maxAttempts || 1);
    }

    /**
     * الحصول على جلسة امتحان غير مكتملة
     * @param {string} studentId 
     * @param {string} examId 
     * @returns {Promise<Object>}
     */
    async getIncompleteExamSession(studentId, examId) {
        const results = await db.getByIndex('results', 'studentId', studentId);
        return results.find(r => r.examId === examId && !r.completed);
    }

    /**
     * تحديث حالة الامتحان للمستخدم الحالي
     * @param {boolean} inExam 
     */
    setExamStatus(inExam) {
        if (this.currentUser) {
            this.currentUser.inExam = inExam;
            if (inExam) {
                document.body.classList.add('exam-mode');
            } else {
                document.body.classList.remove('exam-mode');
            }
        }
    }

    /**
     * تغيير كلمة المرور (للمعلمين والمدراء)
     * @param {string} oldPassword 
     * @param {string} newPassword 
     * @returns {Promise<Object>}
     */
    async changePassword(oldPassword, newPassword) {
        try {
            if (!this.currentUser) throw new Error('لا يوجد مستخدم مسجل');

            let user;
            let storeName;
            if (this.currentUser.type === 'teacher') {
                user = await db.get('teachers', this.currentUser.id);
                storeName = 'teachers';
            } else if (this.currentUser.type === 'admin') {
                user = await db.get('admins', this.currentUser.id);
                storeName = 'admins';
            } else {
                throw new Error('لا يمكن تغيير كلمة المرور لهذا النوع من المستخدمين');
            }

            // التحقق من كلمة المرور القديمة
            const isValid = await security.verifyPassword(oldPassword, user.passwordHash);
            if (!isValid) throw new Error('كلمة المرور القديمة غير صحيحة');

            // تشفير كلمة المرور الجديدة
            const newHash = await security.hashPassword(newPassword);
            user.passwordHash = newHash;
            await db.update(storeName, user);

            await this.logActivity('change_password');
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * حفظ بصمة الجهاز للمستخدم
     * @param {string} userId 
     */
    async saveDeviceFingerprintForUser(userId) {
        if (!window.security) return;
        const fingerprint = window.deviceFingerprint || await security.generateDeviceFingerprint();
        // تخزين في جدول user_devices
        const devices = await db.getByIndex('user_devices', 'userId', userId);
        const existing = devices.find(d => d.fingerprint === fingerprint);
        if (!existing) {
            await db.add('user_devices', {
                id: db.generateUUID(),
                userId,
                fingerprint,
                firstSeen: new Date().toISOString(),
                lastSeen: new Date().toISOString()
            });
        } else {
            existing.lastSeen = new Date().toISOString();
            await db.update('user_devices', existing);
        }
    }

    /**
     * التحقق من بصمة الجهاز للمستخدم
     * @param {string} userId 
     * @returns {Promise<boolean>}
     */
    async validateDeviceForUser(userId) {
        if (!window.security) return true; // إذا لم توجد بصمة، نسمح مؤقتاً
        const fingerprint = await security.generateDeviceFingerprint();
        const devices = await db.getByIndex('user_devices', 'userId', userId);
        return devices.some(d => d.fingerprint === fingerprint);
    }
}

// إنشاء كائن عام للمصادقة
const auth = new AuthSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = auth;
}
