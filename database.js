class ExamDatabase {
    constructor() {
        this.dbName = 'ExamSystemDB';
        this.dbVersion = 3; // زيادة الإصدار لتحديث الهيكل
        this.db = null;
        this.isInitialized = false;
        this.initPromise = this.initDB();
        console.log('🗄️ مدير قاعدة البيانات جاهز');
    }

    /**
     * تهيئة قاعدة البيانات وترقية الهيكل إذا لزم الأمر
     * @returns {Promise<IDBDatabase>}
     */
    async initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onerror = () => {
                console.error('❌ فشل فتح قاعدة البيانات:', request.error);
                reject(request.error);
            };

            request.onsuccess = () => {
                this.db = request.result;
                this.isInitialized = true;
                console.log('✅ قاعدة البيانات جاهزة');
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                console.log('🔄 ترقية قاعدة البيانات إلى الإصدار', this.dbVersion);

                // إنشاء جداول التخزين (Object Stores) مع الفهارس اللازمة

                // --- الطلاب ---
                if (!db.objectStoreNames.contains('students')) {
                    const store = db.createObjectStore('students', { keyPath: 'id' });
                    store.createIndex('phone', 'phone', { unique: true });
                    store.createIndex('college', 'college', { unique: false });
                    store.createIndex('course', 'course', { unique: false });
                    store.createIndex('status', 'status', { unique: false });
                    store.createIndex('createdAt', 'createdAt', { unique: false });
                }

                // --- المعلمون ---
                if (!db.objectStoreNames.contains('teachers')) {
                    const store = db.createObjectStore('teachers', { keyPath: 'id' });
                    store.createIndex('email', 'email', { unique: true });
                    store.createIndex('status', 'status', { unique: false });
                }

                // --- المدراء ---
                if (!db.objectStoreNames.contains('admins')) {
                    db.createObjectStore('admins', { keyPath: 'id' });
                }

                // --- الاختبارات ---
                if (!db.objectStoreNames.contains('exams')) {
                    const store = db.createObjectStore('exams', { keyPath: 'id' });
                    store.createIndex('code', 'code', { unique: true });
                    store.createIndex('teacherId', 'teacherId', { unique: false });
                    store.createIndex('college', 'college', { unique: false });
                    store.createIndex('course', 'course', { unique: false });
                    store.createIndex('status', 'status', { unique: false });
                    store.createIndex('createdAt', 'createdAt', { unique: false });
                }

                // --- الأسئلة ---
                if (!db.objectStoreNames.contains('questions')) {
                    const store = db.createObjectStore('questions', { keyPath: 'id' });
                    store.createIndex('examId', 'examId', { unique: false });
                    store.createIndex('type', 'type', { unique: false });
                    store.createIndex('order', 'order', { unique: false });
                }

                // --- النتائج ---
                if (!db.objectStoreNames.contains('results')) {
                    const store = db.createObjectStore('results', { keyPath: 'id' });
                    store.createIndex('studentId', 'studentId', { unique: false });
                    store.createIndex('examId', 'examId', { unique: false });
                    store.createIndex('completed', 'completed', { unique: false });
                    store.createIndex('percentage', 'percentage', { unique: false });
                    store.createIndex('startTime', 'startTime', { unique: false });
                }

                // --- الجلسات النشطة ---
                if (!db.objectStoreNames.contains('sessions')) {
                    const store = db.createObjectStore('sessions', { keyPath: 'id' });
                    store.createIndex('token', 'token', { unique: true });
                    store.createIndex('userId', 'userId', { unique: false });
                    store.createIndex('active', 'active', { unique: false });
                }

                // --- سجل الأنشطة ---
                if (!db.objectStoreNames.contains('activities')) {
                    const store = db.createObjectStore('activities', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('userId', 'userId', { unique: false });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                }

                // --- الموارد التعليمية ---
                if (!db.objectStoreNames.contains('resources')) {
                    const store = db.createObjectStore('resources', { keyPath: 'id' });
                    store.createIndex('college', 'college', { unique: false });
                    store.createIndex('course', 'course', { unique: false });
                    store.createIndex('type', 'type', { unique: false });
                }

                // --- مجموعات الدراسة ---
                if (!db.objectStoreNames.contains('study_groups')) {
                    const store = db.createObjectStore('study_groups', { keyPath: 'id' });
                    store.createIndex('creatorId', 'creatorId', { unique: false });
                }

                // --- مراجعات الأقران ---
                if (!db.objectStoreNames.contains('peer_reviews')) {
                    const store = db.createObjectStore('peer_reviews', { keyPath: 'id' });
                    store.createIndex('examId', 'examId', { unique: false });
                    store.createIndex('reviewerId', 'reviewerId', { unique: false });
                    store.createIndex('status', 'status', { unique: false });
                }

                // --- الإجابات الشفهية (المسجلة) ---
                if (!db.objectStoreNames.contains('oral_responses')) {
                    const store = db.createObjectStore('oral_responses', { keyPath: 'id' });
                    store.createIndex('examId', 'examId', { unique: false });
                    store.createIndex('studentId', 'studentId', { unique: false });
                }

                // --- الإشعارات ---
                if (!db.objectStoreNames.contains('notifications')) {
                    const store = db.createObjectStore('notifications', { keyPath: 'id' });
                    store.createIndex('userId', 'userId', { unique: false });
                    store.createIndex('read', 'read', { unique: false });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                }

                // --- النسخ الاحتياطية (metadata) ---
                if (!db.objectStoreNames.contains('backups')) {
                    const store = db.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                }

                // --- سجلات الأمان ---
                if (!db.objectStoreNames.contains('security_logs')) {
                    const store = db.createObjectStore('security_logs', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                }

                // --- تذاكر الدعم الفني ---
                if (!db.objectStoreNames.contains('support_tickets')) {
                    const store = db.createObjectStore('support_tickets', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('userId', 'userId', { unique: false });
                    store.createIndex('status', 'status', { unique: false });
                }

                // --- الفصول الدراسية ---
                if (!db.objectStoreNames.contains('classes')) {
                    const store = db.createObjectStore('classes', { keyPath: 'id' });
                    store.createIndex('teacherId', 'teacherId', { unique: false });
                    store.createIndex('college', 'college', { unique: false });
                }

                // --- إعدادات النظام ---
                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'id' });
                }

                // --- النتائج غير المتزامنة (للعمل دون اتصال) ---
                if (!db.objectStoreNames.contains('unsynced_results')) {
                    const store = db.createObjectStore('unsynced_results', { keyPath: 'id' });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                }

                // --- أجهزة المستخدمين (لبصمات الأجهزة) ---
                if (!db.objectStoreNames.contains('user_devices')) {
                    const store = db.createObjectStore('user_devices', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('userId', 'userId', { unique: false });
                    store.createIndex('fingerprint', 'fingerprint', { unique: false });
                }
            };
        });
    }

    /**
     * التأكد من أن قاعدة البيانات جاهزة قبل أي عملية
     * @returns {Promise<void>}
     */
    async ensureReady() {
        if (!this.isInitialized) {
            await this.initPromise;
        }
    }

    /**
     * توليد UUID فريد
     * @returns {string} UUID
     */
    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            const v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    /**
     * إضافة سجل جديد
     * @param {string} storeName - اسم الجدول
     * @param {Object} data - البيانات
     * @returns {Promise<string>} id السجل المضاف
     */
    async add(storeName, data) {
        await this.ensureReady();
        if (!data.id) data.id = this.generateUUID();
        const transaction = this.db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const request = store.add(data);
            request.onsuccess = () => resolve(data.id);
            request.onerror = (e) => reject(request.error);
        });
    }

    /**
     * الحصول على سجل بواسطة المعرف
     * @param {string} storeName - اسم الجدول
     * @param {string} id - المعرف
     * @returns {Promise<Object>}
     */
    async get(storeName, id) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const request = store.get(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(request.error);
        });
    }

    /**
     * تحديث سجل (يجب أن يحتوي على id)
     * @param {string} storeName - اسم الجدول
     * @param {Object} data - البيانات (بما فيها id)
     * @returns {Promise<string>} id السجل المحدث
     */
    async update(storeName, data) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const request = store.put(data);
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(request.error);
        });
    }

    /**
     * حذف سجل
     * @param {string} storeName - اسم الجدول
     * @param {string} id - المعرف
     * @returns {Promise<void>}
     */
    async delete(storeName, id) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const request = store.delete(id);
            request.onsuccess = () => resolve();
            request.onerror = (e) => reject(request.error);
        });
    }

    /**
     * البحث باستخدام فهرس
     * @param {string} storeName - اسم الجدول
     * @param {string} indexName - اسم الفهرس
     * @param {any} value - القيمة المطلوبة
     * @returns {Promise<Array>} مصفوفة النتائج
     */
    async getByIndex(storeName, indexName, value) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const index = store.index(indexName);
        return new Promise((resolve, reject) => {
            const request = index.getAll(value);
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(request.error);
        });
    }

    /**
     * الحصول على جميع السجلات (تحذير: قد تكون ثقيلة)
     * @param {string} storeName - اسم الجدول
     * @returns {Promise<Array>}
     */
    async getAll(storeName) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(request.error);
        });
    }

    /**
     * الحصول على سجلات مقسمة إلى صفحات
     * @param {string} storeName - اسم الجدول
     * @param {number} page - رقم الصفحة (يبدأ من 1)
     * @param {number} pageSize - حجم الصفحة
     * @returns {Promise<Array>}
     */
    async getAllPaginated(storeName, page = 1, pageSize = 20) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const items = [];
            let count = 0;
            const cursorRequest = store.openCursor();
            cursorRequest.onsuccess = (e) => {
                const cursor = e.target.result;
                if (cursor) {
                    count++;
                    if (count > (page - 1) * pageSize && count <= page * pageSize) {
                        items.push(cursor.value);
                    }
                    cursor.continue();
                } else {
                    resolve(items);
                }
            };
            cursorRequest.onerror = (e) => reject(e.target.error);
        });
    }

    /**
     * مسح جميع البيانات من جدول (للاستخدام في الإدارة فقط)
     * @param {string} storeName 
     * @returns {Promise<void>}
     */
    async clearStore(storeName) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const request = store.clear();
            request.onsuccess = () => resolve();
            request.onerror = (e) => reject(request.error);
        });
    }

    /**
     * إجراء معاملة متعددة (batch)
     * @param {string} storeName 
     * @param {Array<{type: 'add'|'put'|'delete', data: any}>} operations 
     * @returns {Promise<void>}
     */
    async batch(storeName, operations) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            operations.forEach(op => {
                if (op.type === 'add') store.add(op.data);
                else if (op.type === 'put') store.put(op.data);
                else if (op.type === 'delete') store.delete(op.data.id);
            });
            transaction.oncomplete = () => resolve();
            transaction.onerror = (e) => reject(e.target.error);
        });
    }

    /**
     * الحصول على عدد السجلات في جدول
     * @param {string} storeName 
     * @returns {Promise<number>}
     */
    async count(storeName) {
        await this.ensureReady();
        const transaction = this.db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        return new Promise((resolve, reject) => {
            const request = store.count();
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(request.error);
        });
    }
}

// إنشاء كائن عام لقاعدة البيانات
const db = new ExamDatabase();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = db;
}
