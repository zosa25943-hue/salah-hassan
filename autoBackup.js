class AutoBackup {
    constructor() {
        this.backupInterval = null;
        this.lastBackup = null;
        this.defaultIntervalHours = 24; // كل 24 ساعة
        console.log('💾 نظام النسخ الاحتياطي التلقائي جاهز');
    }

    /**
     * بدء النسخ الاحتياطي التلقائي بفاصل زمني محدد
     * @param {number} intervalHours - عدد الساعات بين كل نسخة (افتراضي 24)
     */
    startAutoBackup(intervalHours = this.defaultIntervalHours) {
        if (this.backupInterval) {
            this.stopAutoBackup();
        }
        this.backupInterval = setInterval(() => {
            this.performBackup().then(success => {
                if (success) {
                    console.log('✅ اكتمل النسخ الاحتياطي التلقائي في', new Date().toLocaleString());
                }
            }).catch(err => {
                console.error('❌ فشل النسخ الاحتياطي التلقائي:', err);
            });
        }, intervalHours * 60 * 60 * 1000);
        console.log(`🔄 جدولة النسخ الاحتياطي التلقائي كل ${intervalHours} ساعة`);
    }

    /**
     * إيقاف النسخ الاحتياطي التلقائي
     */
    stopAutoBackup() {
        if (this.backupInterval) {
            clearInterval(this.backupInterval);
            this.backupInterval = null;
            console.log('⏹️ تم إيقاف النسخ الاحتياطي التلقائي');
        }
    }

    /**
     * تنفيذ نسخة احتياطية يدوياً أو تلقائياً
     * @param {string} password - كلمة مرور التشفير (إذا لم تُقدم، سيطلب من المستخدم)
     * @returns {Promise<boolean>} نجاح العملية
     */
    async performBackup(password = null) {
        try {
            // طلب كلمة المرور إذا لم تكن مقدمة
            if (!password) {
                password = prompt('أدخل كلمة مرور لتشفير النسخة الاحتياطية:');
                if (!password) {
                    console.warn('❌ تم إلغاء النسخ الاحتياطي: لم يتم توفير كلمة مرور');
                    return false;
                }
            }

            console.log('🔄 جاري إنشاء نسخة احتياطية...');

            // جمع جميع البيانات من قاعدة البيانات
            const backup = {
                timestamp: new Date().toISOString(),
                version: '4.0', // إصدار النظام
                students: await db.getAll('students'),
                teachers: await db.getAll('teachers'),
                admins: await db.getAll('admins'),
                exams: await db.getAll('exams'),
                questions: await db.getAll('questions'),
                results: await db.getAll('results'),
                activities: await db.getAll('activities'),
                resources: await db.getAll('resources'),
                notifications: await db.getAll('notifications'),
                classes: await db.getAll('classes'),
                settings: await db.getAll('settings'),
                study_groups: await db.getAll('study_groups'),
                peer_reviews: await db.getAll('peer_reviews'),
                oral_responses: await db.getAll('oral_responses'),
                sessions: await db.getAll('sessions'),
                user_devices: await db.getAll('user_devices')
            };

            // تشفير البيانات
            const encrypted = await security.encryptData(backup, password);

            // حفظ معلومات النسخة في قاعدة البيانات (للأرشفة)
            const backupRecord = {
                id: db.generateUUID(),
                timestamp: backup.timestamp,
                size: JSON.stringify(encrypted).length,
                version: backup.version,
                type: 'full'
            };
            await db.add('backups', backupRecord);

            // تنزيل الملف
            this.downloadBackup(encrypted, backup.timestamp);

            // تحديث آخر نسخة
            this.lastBackup = backup.timestamp;

            // تسجيل النشاط
            await auth.logActivity('auto_backup_created', { timestamp: backup.timestamp, size: backupRecord.size });

            // إشعار المستخدم
            if (window.notifications) {
                notifications.showInAppNotification({
                    title: 'تم إنشاء النسخة الاحتياطية',
                    body: `تم حفظ نسخة احتياطية بتاريخ ${new Date(backup.timestamp).toLocaleString('ar-EG')}`,
                    icon: 'fa-check-circle'
                });
            }

            return true;
        } catch (error) {
            console.error('فشل إنشاء النسخة الاحتياطية:', error);
            if (window.notifications) {
                notifications.showInAppNotification({
                    title: 'خطأ في النسخ الاحتياطي',
                    body: error.message,
                    icon: 'fa-exclamation-triangle'
                });
            }
            return false;
        }
    }

    /**
     * تنزيل ملف النسخة الاحتياطية
     * @param {Object} encryptedData - البيانات المشفرة
     * @param {string} timestamp - الطابع الزمني
     */
    downloadBackup(encryptedData, timestamp) {
        const blob = new Blob([JSON.stringify(encryptedData)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_${timestamp.replace(/[:.]/g, '-')}.enc`; // اسم آمن
        a.click();
        URL.revokeObjectURL(url);
    }

    /**
     * استعادة النظام من نسخة احتياطية
     * @param {string|File} backupSource - معرف النسخة في قاعدة البيانات أو ملف مرفوع
     * @param {string} password - كلمة مرور فك التشفير
     * @returns {Promise<Object>} نتيجة العملية
     */
    async restoreFromBackup(backupSource, password) {
        try {
            let encryptedData;

            // إذا كان المصدر معرفاً (من قاعدة البيانات)
            if (typeof backupSource === 'string') {
                const backupRecord = await db.get('backups', backupSource);
                if (!backupRecord) throw new Error('النسخة غير موجودة في قاعدة البيانات');
                // نحتاج إلى استرجاع البيانات المشفرة من الملف؟ عادةً لا تخزن البيانات الكبيرة في IndexedDB
                // هنا نفترض أننا نخزن البيانات في قاعدة البيانات أيضاً (قد يكون غير عملي)
                // الأفضل: التحميل من ملف خارجي
                throw new Error('الاستعادة من المعرف غير مدعومة حالياً، يرجى استخدام ملف');
            } else {
                // مصدر هو ملف مرفوع
                encryptedData = await this.readBackupFile(backupSource);
            }

            // فك التشفير
            const backup = await security.decryptData(encryptedData, password);

            // التحقق من الإصدار
            if (!backup.version || !backup.version.startsWith('4.')) {
                throw new Error('إصدار النسخة غير متوافق مع النظام الحالي');
            }

            // تأكيد المستخدم
            if (!confirm('هل أنت متأكد من استعادة النظام من هذه النسخة؟ سيتم استبدال جميع البيانات الحالية.')) {
                return { success: false, cancelled: true };
            }

            console.log('🔄 جاري استعادة النظام...');

            // قائمة الجداول المراد استعادتها
            const stores = ['students','teachers','admins','exams','questions','results','activities','resources','notifications','classes','settings','study_groups','peer_reviews','oral_responses','sessions','user_devices'];
            for (const store of stores) {
                if (backup[store]) {
                    // مسح الجدول أولاً
                    await db.clearStore(store).catch(() => {});
                    // إدراج البيانات الجديدة
                    for (const item of backup[store]) {
                        await db.add(store, item).catch(e => console.warn(`فشل إدراج عنصر في ${store}:`, e));
                    }
                }
            }

            // تسجيل النشاط
            await auth.logActivity('restore_from_backup', { timestamp: backup.timestamp });

            // إشعار المستخدم
            if (window.notifications) {
                notifications.showInAppNotification({
                    title: 'تمت الاستعادة بنجاح',
                    body: `تم استعادة النظام من نسخة ${new Date(backup.timestamp).toLocaleString('ar-EG')}`,
                    icon: 'fa-check-circle'
                });
            }

            return { success: true, timestamp: backup.timestamp };
        } catch (error) {
            console.error('فشل استعادة النظام:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * قراءة ملف النسخة الاحتياطية وتحويله إلى كائن
     * @param {File} file 
     * @returns {Promise<Object>}
     */
    readBackupFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target.result);
                    resolve(data);
                } catch (err) {
                    reject(new Error('ملف غير صالح'));
                }
            };
            reader.onerror = () => reject(new Error('فشل قراءة الملف'));
            reader.readAsText(file);
        });
    }

    /**
     * الحصول على تاريخ النسخ الاحتياطية المخزنة في قاعدة البيانات
     * @returns {Promise<Array>} مصفوفة من سجلات النسخ
     */
    async getBackupHistory() {
        return await db.getAll('backups');
    }

    /**
     * حذف سجل نسخة احتياطية (وليس الملف نفسه)
     * @param {string} backupId 
     */
    async deleteBackupRecord(backupId) {
        await db.delete('backups', backupId);
    }

    /**
     * تنظيف النسخ القديمة (حذف السجلات الأقدم من مدة)
     * @param {number} days - الاحتفاظ بالنسخ الأحدث من هذا العدد من الأيام
     */
    async cleanOldBackups(days = 30) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        const backups = await db.getAll('backups');
        for (const b of backups) {
            if (new Date(b.timestamp) < cutoff) {
                await db.delete('backups', b.id);
            }
        }
    }

    /**
     * إجراء نسخة احتياطية فورية مع طلب كلمة مرور
     */
    async backupNow() {
        return await this.performBackup();
    }
}

// إنشاء كائن عام للنسخ الاحتياطي التلقائي
const autoBackup = new AutoBackup();

// تصدير للاستخدام في الوдиницах الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = autoBackup;
}
