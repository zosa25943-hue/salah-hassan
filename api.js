class API {
    constructor() {
        this.endpoints = {
            students: '/api/students',
            teachers: '/api/teachers',
            admins: '/api/admins',
            exams: '/api/exams',
            questions: '/api/questions',
            results: '/api/results',
            classes: '/api/classes',
            resources: '/api/resources',
            notifications: '/api/notifications',
            activities: '/api/activities'
        };
        console.log('🌐 واجهة API جاهزة');
    }

    /**
     * تنسيق الاستجابة الناجحة
     * @param {any} data - البيانات
     * @param {number} status - كود الحالة
     * @returns {Object} استجابة منسقة
     */
    response(data, status = 200) {
        return {
            status,
            data,
            timestamp: new Date().toISOString(),
            success: true
        };
    }

    /**
     * تنسيق استجابة الخطأ
     * @param {Error|string} error - الخطأ
     * @param {number} status - كود الحالة
     * @returns {Object}
     */
    errorResponse(error, status = 500) {
        return {
            status,
            error: error.message || error,
            timestamp: new Date().toISOString(),
            success: false
        };
    }

    /**
     * جلب البيانات (GET)
     * @param {string} endpoint - نقطة النهاية (مثل 'students')
     * @param {Object} params - معاملات الاستعلام (اختياري)
     * @returns {Promise<Object>}
     */
    async get(endpoint, params = {}) {
        try {
            // إزالة الـ slash في البداية إذا وجد
            const cleanEndpoint = endpoint.replace(/^\/+|\/+$/g, '');
            
            // التحقق من وجود نقطة النهاية
            if (!this.endpoints[cleanEndpoint] && cleanEndpoint !== 'search') {
                return this.errorResponse('Endpoint not found', 404);
            }

            // معالجة البحث العام
            if (cleanEndpoint === 'search') {
                if (!params.q) return this.response([], 200);
                const results = await adminSystem.globalSearch(params.q);
                return this.response(results);
            }

            let data = [];

            // جلب حسب المعرف إذا كان موجوداً
            if (params.id) {
                const item = await db.get(cleanEndpoint, params.id);
                return this.response(item || null);
            }

            // جلب جميع السجلات
            data = await db.getAll(cleanEndpoint);

            // تطبيق الفلاتر (إذا كانت params.filter عبارة عن JSON string)
            if (params.filter) {
                try {
                    const filter = JSON.parse(params.filter);
                    data = data.filter(item => {
                        return Object.entries(filter).every(([key, val]) => item[key] === val);
                    });
                } catch (e) {
                    return this.errorResponse('Invalid filter format', 400);
                }
            }

            // ترتيب
            if (params.sort) {
                const [field, order] = params.sort.split(':');
                data.sort((a, b) => {
                    const aVal = a[field];
                    const bVal = b[field];
                    if (order === 'desc') {
                        return (bVal > aVal) ? 1 : (bVal < aVal) ? -1 : 0;
                    }
                    return (aVal > bVal) ? 1 : (aVal < bVal) ? -1 : 0;
                });
            }

            // تحديد الصفحة
            if (params.page && params.limit) {
                const page = parseInt(params.page);
                const limit = parseInt(params.limit);
                const start = (page - 1) * limit;
                data = data.slice(start, start + limit);
            }

            return this.response(data);
        } catch (err) {
            return this.errorResponse(err);
        }
    }

    /**
     * إنشاء مورد جديد (POST)
     * @param {string} endpoint 
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async post(endpoint, data) {
        try {
            const cleanEndpoint = endpoint.replace(/^\/+|\/+$/g, '');
            
            let result;
            switch (cleanEndpoint) {
                case 'students':
                    result = await adminSystem.addStudent(data);
                    break;
                case 'teachers':
                    result = await adminSystem.addTeacher(data);
                    break;
                case 'exams':
                    // إذا كان المستخدم معلماً، استخدم teacherSystem
                    if (auth.currentUser?.type === 'teacher') {
                        result = await teacherSystem.createExam(data);
                    } else {
                        result = { success: false, error: 'غير مصرح' };
                    }
                    break;
                case 'questions':
                    // يتطلب examId داخل البيانات
                    if (!data.examId) {
                        return this.errorResponse('examId مطلوب', 400);
                    }
                    result = await teacherSystem.addQuestion(data.examId, data);
                    break;
                case 'classes':
                    result = await adminSystem.createClass(data);
                    break;
                case 'resources':
                    result = await resources.addResource(data);
                    break;
                case 'results':
                    result = await db.add('results', data);
                    result = { success: true, id: result };
                    break;
                default:
                    // محاولة إضافة مباشرة إلى db
                    const id = await db.add(cleanEndpoint, data);
                    result = { success: true, id };
            }

            if (result.success) {
                return this.response({ 
                    id: result.id || result.studentId || result.teacherId || result.examId || result.classId 
                }, 201);
            } else {
                return this.errorResponse(result.error, 400);
            }
        } catch (err) {
            return this.errorResponse(err, 500);
        }
    }

    /**
     * تحديث مورد (PUT)
     * @param {string} endpoint 
     * @param {string} id 
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async put(endpoint, id, data) {
        try {
            const cleanEndpoint = endpoint.replace(/^\/+|\/+$/g, '');
            
            // التحقق من وجود السجل
            const existing = await db.get(cleanEndpoint, id);
            if (!existing) {
                return this.errorResponse('Not found', 404);
            }

            let result;
            switch (cleanEndpoint) {
                case 'students':
                    result = await adminSystem.updateStudent(id, data);
                    break;
                case 'teachers':
                    result = await adminSystem.updateTeacher(id, data);
                    break;
                case 'exams':
                    result = await teacherSystem.updateExam(id, data);
                    break;
                case 'questions':
                    result = await teacherSystem.updateQuestion(id, data);
                    break;
                case 'classes':
                    result = await adminSystem.updateClass(id, data);
                    break;
                case 'resources':
                    result = await resources.updateResource(id, data);
                    break;
                default:
                    // تحديث مباشر
                    const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
                    await db.update(cleanEndpoint, updated);
                    result = { success: true };
            }

            if (result.success) {
                return this.response({ success: true });
            } else {
                return this.errorResponse(result.error, 400);
            }
        } catch (err) {
            return this.errorResponse(err);
        }
    }

    /**
     * حذف مورد (DELETE)
     * @param {string} endpoint 
     * @param {string} id 
     * @returns {Promise<Object>}
     */
    async delete(endpoint, id) {
        try {
            const cleanEndpoint = endpoint.replace(/^\/+|\/+$/g, '');
            
            const existing = await db.get(cleanEndpoint, id);
            if (!existing) {
                return this.errorResponse('Not found', 404);
            }

            let result;
            switch (cleanEndpoint) {
                case 'students':
                    result = await adminSystem.deleteStudent(id, false); // أرشفة
                    break;
                case 'teachers':
                    result = await adminSystem.deleteTeacher(id, false);
                    break;
                case 'exams':
                    result = await teacherSystem.deleteExam(id, false);
                    break;
                case 'questions':
                    result = await teacherSystem.deleteQuestion(id);
                    break;
                case 'classes':
                    result = await adminSystem.deleteClass(id);
                    break;
                case 'resources':
                    result = await resources.deleteResource(id, false);
                    break;
                default:
                    await db.delete(cleanEndpoint, id);
                    result = { success: true };
            }

            if (result.success) {
                return this.response({ success: true });
            } else {
                return this.errorResponse(result.error, 400);
            }
        } catch (err) {
            return this.errorResponse(err);
        }
    }

    /**
     * تنفيذ إجراء مخصص (POST إلى /action)
     * @param {string} action - اسم الإجراء
     * @param {Object} data - البيانات
     * @returns {Promise<Object>}
     */
    async action(action, data) {
        try {
            switch (action) {
                case 'login':
                    return this.response(await auth.login(data.type, data.credentials));
                case 'logout':
                    await auth.logout();
                    return this.response({ success: true });
                case 'backup':
                    return this.response(await autoBackup.backupNow());
                case 'restore':
                    return this.response(await autoBackup.restoreFromBackup(data.file, data.password));
                case 'grade_open':
                    return this.response(await teacherSystem.gradeOpenQuestions(data.examId, data.grades));
                case 'generate_certificate':
                    await certificates.generateCertificate(data.result, data.student, data.exam, data.template);
                    return this.response({ success: true });
                default:
                    return this.errorResponse('Action not found', 404);
            }
        } catch (err) {
            return this.errorResponse(err);
        }
    }
}

// إنشاء كائن عام للـ API
const api = new API();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
}
