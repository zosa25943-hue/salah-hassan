class SecurityManager {
    constructor() {
        this.csrfToken = this.generateCSRFToken();
        this.setupSecurityHeaders();
        this.setupCSP();
        this.storeCSRFToken();
        this.initCopyPasteProtection();
        this.initScreenshotProtection();
        this.initDeviceFingerprint();
        console.log('🔒 مدير الأمان جاهز');
    }

    /**
     * توليد رمز CSRF عشوائي آمن
     * @returns {string} الرمز المشفر base64
     */
    generateCSRFToken() {
        const array = new Uint8Array(32);
        crypto.getRandomValues(array);
        return btoa(String.fromCharCode(...array));
    }

    /**
     * تخزين الرمز في sessionStorage
     */
    storeCSRFToken() {
        sessionStorage.setItem('csrfToken', this.csrfToken);
    }

    /**
     * استرجاع رمز CSRF
     * @returns {string} الرمز
     */
    getCSRFToken() {
        return sessionStorage.getItem('csrfToken') || this.csrfToken;
    }

    /**
     * التحقق من صحة الرمز
     * @param {string} token - الرمز المراد التحقق منه
     * @returns {boolean}
     */
    validateCSRFToken(token) {
        return token === this.getCSRFToken();
    }

    /**
     * إضافة رؤوس أمان إلى الصفحة عبر meta tags
     */
    setupSecurityHeaders() {
        this.addMeta('http-equiv', 'X-Content-Type-Options', 'nosniff');
        this.addMeta('http-equiv', 'X-Frame-Options', 'DENY');
        this.addMeta('http-equiv', 'X-XSS-Protection', '1; mode=block');
        this.addMeta('name', 'referrer', 'no-referrer');
    }

    /**
     * دالة مساعدة لإضافة meta tag
     * @param {string} attr - اسم الخاصية (http-equiv أو name)
     * @param {string} value - قيمة الخاصية
     * @param {string} content - محتوى الوسم
     */
    addMeta(attr, value, content) {
        const meta = document.createElement('meta');
        meta.setAttribute(attr, value);
        meta.content = content;
        document.head.appendChild(meta);
    }

    /**
     * ضبط سياسة أمان المحتوى (CSP) مع nonce ديناميكي
     */
    setupCSP() {
        const nonce = this.generateCSRFToken().substring(0, 16);
        const cspMeta = document.createElement('meta');
        cspMeta.httpEquiv = 'Content-Security-Policy';
        cspMeta.content = `
            default-src 'self';
            script-src 'self' 'nonce-${nonce}' https://cdnjs.cloudflare.com https://fonts.googleapis.com https://cdn.jsdelivr.net;
            style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com;
            font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com;
            img-src 'self' data: https:;
            connect-src 'self' https://api.ipify.org;
            frame-ancestors 'none';
            base-uri 'self';
            form-action 'self';
        `.replace(/\s+/g, ' ').trim();
        document.head.appendChild(cspMeta);
        window.__nonce = nonce;
    }

    /**
     * تنظيف المدخلات لمنع XSS
     * @param {any} input - المدخل
     * @returns {any} النص المنظف أو القيمة الأصلية
     */
    sanitizeInput(input) {
        if (typeof input !== 'string') return input;
        return input.replace(/[&<>"']/g, function(m) {
            if (m === '&') return '&amp;';
            if (m === '<') return '&lt;';
            if (m === '>') return '&gt;';
            if (m === '"') return '&quot;';
            if (m === "'") return '&#39;';
            return m;
        });
    }

    /**
     * ترميز النص لاستخدامه في HTML بشكل آمن
     * @param {string} str - النص
     * @returns {string} النص بعد ترميزه
     */
    escapeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    /**
     * تسجيل حدث أمني في قاعدة البيانات
     * @param {Object} event - تفاصيل الحدث
     */
    logSecurityEvent(event) {
        const securityLog = {
            type: event.type,
            details: event.details,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
            url: window.location.href
        };
        if (window.db && db.add) {
            db.add('security_logs', securityLog).catch(e => console.warn('فشل تسجيل الحدث الأمني', e));
        } else {
            console.warn('⚠️ حدث أمني:', securityLog);
        }
    }

    /**
     * توليد مفتاح من كلمة مرور باستخدام PBKDF2
     * @param {string} password - كلمة المرور
     * @param {Uint8Array} salt - الملح
     * @returns {Promise<CryptoKey>} المفتاح المشتق
     */
    async deriveKeyFromPassword(password, salt) {
        const encoder = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            encoder.encode(password),
            { name: 'PBKDF2' },
            false,
            ['deriveKey']
        );
        return crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }

    /**
     * تشفير البيانات بكلمة مرور (تستخدم AES-GCM)
     * @param {Object} data - البيانات المراد تشفيرها
     * @param {string} password - كلمة المرور
     * @returns {Promise<Object>} الكائن المشفر (salt, iv, data)
     */
    async encryptData(data, password) {
        const encoder = new TextEncoder();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await this.deriveKeyFromPassword(password, salt);
        const encrypted = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            encoder.encode(JSON.stringify(data))
        );
        return {
            salt: Array.from(salt),
            iv: Array.from(iv),
            data: Array.from(new Uint8Array(encrypted))
        };
    }

    /**
     * فك تشفير البيانات بكلمة مرور
     * @param {Object} encryptedData - الكائن المشفر (من encryptData)
     * @param {string} password - كلمة المرور
     * @returns {Promise<Object>} البيانات الأصلية
     */
    async decryptData(encryptedData, password) {
        const salt = new Uint8Array(encryptedData.salt);
        const iv = new Uint8Array(encryptedData.iv);
        const data = new Uint8Array(encryptedData.data);
        const key = await this.deriveKeyFromPassword(password, salt);
        const decrypted = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            data
        );
        const decoder = new TextDecoder();
        return JSON.parse(decoder.decode(decrypted));
    }

    /**
     * توليد هاش آمن لكلمة المرور (لتخزينها)
     * @param {string} password - كلمة المرور
     * @returns {Promise<Object>} الملح والهاش
     */
    async hashPassword(password) {
        const encoder = new TextEncoder();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const key = await crypto.subtle.importKey(
            'raw',
            encoder.encode(password),
            { name: 'PBKDF2' },
            false,
            ['deriveBits']
        );
        const hash = await crypto.subtle.deriveBits(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-256'
            },
            key,
            256
        );
        return {
            salt: Array.from(salt),
            hash: Array.from(new Uint8Array(hash))
        };
    }

    /**
     * التحقق من كلمة المرور مقابل الهاش المخزن
     * @param {string} password - كلمة المرور المدخلة
     * @param {Object} storedHash - الهاش المخزن (من hashPassword)
     * @returns {Promise<boolean>} صحة كلمة المرور
     */
    async verifyPassword(password, storedHash) {
        const encoder = new TextEncoder();
        const salt = new Uint8Array(storedHash.salt);
        const key = await crypto.subtle.importKey(
            'raw',
            encoder.encode(password),
            { name: 'PBKDF2' },
            false,
            ['deriveBits']
        );
        const hash = await crypto.subtle.deriveBits(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-256'
            },
            key,
            256
        );
        const hashArray = Array.from(new Uint8Array(hash));
        return hashArray.every((val, idx) => val === storedHash.hash[idx]);
    }

    /**
     * منع النسخ واللصق داخل التطبيق (خاصة أثناء الامتحان)
     */
    initCopyPasteProtection() {
        document.addEventListener('copy', (e) => {
            if (window.auth?.currentUser?.inExam) {
                e.preventDefault();
                this.logSecurityEvent({ type: 'copy_attempt', details: 'محاولة نسخ أثناء الامتحان' });
                if (window.examSystem) {
                    examSystem.logSuspiciousActivity('copy_attempt');
                }
                if (window.notifications) {
                    notifications.showInAppNotification({
                        title: 'تنبيه أمني',
                        body: 'لا يمكنك النسخ أثناء الامتحان',
                        icon: 'fa-shield-alt'
                    });
                }
            }
        });

        document.addEventListener('paste', (e) => {
            if (window.auth?.currentUser?.inExam) {
                e.preventDefault();
                this.logSecurityEvent({ type: 'paste_attempt', details: 'محاولة لصق أثناء الامتحان' });
                if (window.examSystem) {
                    examSystem.logSuspiciousActivity('paste_attempt');
                }
                if (window.notifications) {
                    notifications.showInAppNotification({
                        title: 'تنبيه أمني',
                        body: 'لا يمكنك اللصق أثناء الامتحان',
                        icon: 'fa-shield-alt'
                    });
                }
            }
        });

        document.addEventListener('cut', (e) => {
            if (window.auth?.currentUser?.inExam) {
                e.preventDefault();
                this.logSecurityEvent({ type: 'cut_attempt', details: 'محاولة قص أثناء الامتحان' });
                if (window.examSystem) {
                    examSystem.logSuspiciousActivity('cut_attempt');
                }
            }
        });

        document.addEventListener('contextmenu', (e) => {
            if (window.auth?.currentUser?.inExam) {
                e.preventDefault();
                this.logSecurityEvent({ type: 'contextmenu', details: 'محاولة فتح قائمة السياق' });
                if (window.examSystem) {
                    examSystem.logSuspiciousActivity('contextmenu_attempt');
                }
            }
        });
    }

    /**
     * منع لقطة الشاشة (محاولة الكشف)
     */
    initScreenshotProtection() {
        // كشف مفتاح PrintScreen
        document.addEventListener('keyup', (e) => {
            if (e.key === 'PrintScreen') {
                this.logSecurityEvent({ type: 'screenshot_attempt', details: 'محاولة أخذ لقطة شاشة' });
                if (window.auth?.currentUser?.inExam) {
                    examSystem.logSuspiciousActivity('screenshot_attempt');
                }
                if (window.notifications) {
                    notifications.showInAppNotification({
                        title: 'تنبيه أمني',
                        body: 'تم تسجيل محاولة أخذ لقطة شاشة',
                        icon: 'fa-camera'
                    });
                }
            }
        });

        // كشف فقدان التركيز (قد يكون تحول إلى نافذة أخرى)
        window.addEventListener('blur', () => {
            if (window.auth?.currentUser?.inExam) {
                setTimeout(() => {
                    if (document.hidden) {
                        examSystem.logSuspiciousActivity('window_blur');
                    }
                }, 100);
            }
        });

        // إضافة class للمنع عند الامتحان (لمنع select all, etc)
        document.addEventListener('DOMContentLoaded', () => {
            if (window.auth?.currentUser?.inExam) {
                document.body.classList.add('exam-mode');
            }
        });
    }

    /**
     * إنشاء بصمة فريدة للجهاز (لمنع الدخول من هاتف آخر)
     * @returns {Promise<string>} بصمة الجهاز
     */
    async generateDeviceFingerprint() {
        const components = [
            navigator.userAgent,
            navigator.language,
            navigator.platform,
            screen.width + 'x' + screen.height,
            screen.colorDepth,
            new Date().getTimezoneOffset(),
            navigator.hardwareConcurrency || 'unknown',
            navigator.deviceMemory || 'unknown',
        ];

        // إضافة بصمة Canvas
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = 50;
        const ctx = canvas.getContext('2d');
        ctx.textBaseline = 'top';
        ctx.font = '14px Cairo';
        ctx.fillStyle = '#f60';
        ctx.fillRect(0, 0, 100, 50);
        ctx.fillStyle = '#069';
        ctx.fillText('ExamSystem', 2, 15);
        const canvasFingerprint = canvas.toDataURL();

        components.push(canvasFingerprint);

        const fingerprintString = components.join('|');

        // إنشاء هاش للبصمة
        const encoder = new TextEncoder();
        const data = encoder.encode(fingerprintString);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return hashHex;
    }

    /**
     * حفظ بصمة الجهاز في localStorage
     */
    async initDeviceFingerprint() {
        try {
            let fingerprint = localStorage.getItem('deviceFingerprint');
            if (!fingerprint) {
                fingerprint = await this.generateDeviceFingerprint();
                localStorage.setItem('deviceFingerprint', fingerprint);
            }
            window.deviceFingerprint = fingerprint;
        } catch (e) {
            console.warn('فشل إنشاء بصمة الجهاز', e);
        }
    }

    /**
     * التحقق من أن الجهاز الحالي هو نفسه الذي استخدم في تسجيل الدخول
     * (يمكن استدعاؤها بعد تسجيل الدخول)
     */
    async validateDevice() {
        const storedFingerprint = localStorage.getItem('deviceFingerprint');
        if (!storedFingerprint) return true;
        const currentFingerprint = await this.generateDeviceFingerprint();
        return storedFingerprint === currentFingerprint;
    }
}

// إنشاء كائن عام للأمان
const security = new SecurityManager();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = security;
}
