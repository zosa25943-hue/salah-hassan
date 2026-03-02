class AdminSystem {
    constructor() {
        this.currentAdmin = null;
        this.systemSettings = null;
        console.log('👨‍💼 نظام المشرف جاهز');
    }

    /**
     * تعيين المشرف الحالي (يُستدعى بعد تسجيل الدخول)
     * @param {Object} admin 
     */
    setCurrentAdmin(admin) {
        this.currentAdmin = admin;
    }

    // ==============================
    // إدارة الطلاب
    // ==============================

    /**
     * إضافة طالب جديد
     * @param {Object} studentData - بيانات الطالب
     * @returns {Promise<Object>}
     */
    async addStudent(studentData) {
        try {
            const existing = await db.getByIndex('students', 'phone', studentData.phone);
            if (existing.length > 0) {
                throw new Error('رقم الهاتف مستخدم بالفعل');
            }

            // تشفير البيانات الحساسة
            const encryptedData = await security.encryptData({
                name: studentData.name,
                phone: studentData.phone,
                code: studentData.code
            }, studentData.code);

            const student = {
                id: db.generateUUID(),
                encryptedData,
                name: studentData.name, // للاستخدام السريع غير مشفر
                phone: studentData.phone,
                college: studentData.college,
                course: studentData.course || '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                status: 'active',
                exams: [],
                classes: [],
                lastLogin: null,
                notes: studentData.notes || ''
            };

            await db.add('students', student);
            await auth.logActivity('add_student', { studentId: student.id });

            return { success: true, studentId: student.id };
        } catch (error) {
            console.error('فشل إضافة الطالب:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * تحديث بيانات طالب
     * @param {string} studentId 
     * @param {Object} updates 
     * @returns {Promise<Object>}
     */
    async updateStudent(studentId, updates) {
        try {
            const student = await db.get('students', studentId);
            if (!student) throw new Error('الطالب غير موجود');

            // إذا تم تغيير الرقم السري، نعيد تشفير البيانات
            if (updates.code) {
                const decrypted = await security.decryptData(student.encryptedData, student.code);
                decrypted.code = updates.code;
                student.encryptedData = await security.encryptData(decrypted, updates.code);
                delete updates.code;
            }

            Object.assign(student, updates);
            student.updatedAt = new Date().toISOString();

            await db.update('students', student);
            await auth.logActivity('update_student', { studentId });

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * حذف طالب
     * @param {string} studentId 
     * @param {boolean} permanent - حذف نهائي أم تعطيل فقط
     * @returns {Promise<Object>}
     */
    async deleteStudent(studentId, permanent = false) {
        try {
            const student = await db.get('students', studentId);
            if (!student) throw new Error('الطالب غير موجود');

            if (permanent) {
                // حذف جميع نتائج الطالب
                const results = await db.getByIndex('results', 'studentId', studentId);
                for (const r of results) {
                    await db.delete('results', r.id);
                }
                await db.delete('students', studentId);
            } else {
                student.status = 'deleted';
                student.updatedAt = new Date().toISOString();
                await db.update('students', student);
            }

            await auth.logActivity('delete_student', { studentId, permanent });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * استيراد طلاب من ملف CSV
     * @param {string} csvData - محتوى ملف CSV
     * @returns {Promise<Object>}
     */
    async importStudentsFromCSV(csvData) {
        try {
            const lines = csvData.split('\n').filter(line => line.trim());
            const headers = lines[0].split(',').map(h => h.trim().replace(/^"/, '').replace(/"$/, ''));
            
            const results = [];
            for (let i = 1; i < lines.length; i++) {
                const values = lines[i].split(',').map(v => v.trim().replace(/^"/, '').replace(/"$/, ''));
                const student = {};
                headers.forEach((h, idx) => {
                    student[h] = values[idx] || '';
                });

                const result = await this.addStudent({
                    name: student['الاسم'] || student['name'],
                    phone: student['الهاتف'] || student['phone'],
                    code: student['الرقم السري'] || student['code'] || '1234',
                    college: student['الكلية'] || student['college'] || 'languages',
                    course: student['الدورة'] || student['course'] || ''
                });
                results.push(result);
            }

            const successCount = results.filter(r => r.success).length;
            return { 
                success: true, 
                total: results.length, 
                successCount,
                failed: results.length - successCount
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * تصدير الطلاب إلى CSV
     * @returns {Promise<string>}
     */
    async exportStudentsToCSV() {
        const students = await db.getAll('students');
        const activeStudents = students.filter(s => s.status === 'active');
        
        let csv = 'الاسم,رقم الهاتف,الكلية,الدورة,تاريخ التسجيل,آخر دخول\n';
        
        for (const s of activeStudents) {
            // فك تشفير الاسم للتصدير
            let name = s.name;
            try {
                const decrypted = await security.decryptData(s.encryptedData, s.code);
                name = decrypted.name;
            } catch (e) {}
            
            csv += `"${name}",${s.phone},${s.college},${s.course || ''},${new Date(s.createdAt).toLocaleDateString('ar-EG')},${s.lastLogin ? new Date(s.lastLogin).toLocaleDateString('ar-EG') : ''}\n`;
        }
        
        return csv;
    }

    // ==============================
    // إدارة المعلمين
    // ==============================

    /**
     * إضافة معلم جديد
     * @param {Object} teacherData 
     * @returns {Promise<Object>}
     */
    async addTeacher(teacherData) {
        try {
            const existing = await db.getByIndex('teachers', 'email', teacherData.email);
            if (existing.length > 0) {
                throw new Error('البريد الإلكتروني مستخدم بالفعل');
            }

            const passwordHash = await security.hashPassword(teacherData.password);
            const teacher = {
                id: db.generateUUID(),
                name: teacherData.name,
                email: teacherData.email,
                passwordHash,
                phone: teacherData.phone || '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                status: 'active',
                permissions: teacherData.permissions || ['view_exams', 'create_exams'],
                lastLogin: null,
                notes: teacherData.notes || ''
            };

            await db.add('teachers', teacher);
            await auth.logActivity('add_teacher', { teacherId: teacher.id });

            return { success: true, teacherId: teacher.id };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * تحديث بيانات معلم
     * @param {string} teacherId 
     * @param {Object} updates 
     * @returns {Promise<Object>}
     */
    async updateTeacher(teacherId, updates) {
        try {
            const teacher = await db.get('teachers', teacherId);
            if (!teacher) throw new Error('المعلم غير موجود');

            if (updates.password) {
                teacher.passwordHash = await security.hashPassword(updates.password);
                delete updates.password;
            }

            Object.assign(teacher, updates);
            teacher.updatedAt = new Date().toISOString();

            await db.update('teachers', teacher);
            await auth.logActivity('update_teacher', { teacherId });

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * حذف معلم
     * @param {string} teacherId 
     * @param {boolean} permanent 
     * @returns {Promise<Object>}
     */
    async deleteTeacher(teacherId, permanent = false) {
        try {
            const teacher = await db.get('teachers', teacherId);
            if (!teacher) throw new Error('المعلم غير موجود');

            if (permanent) {
                await db.delete('teachers', teacherId);
            } else {
                teacher.status = 'deleted';
                teacher.updatedAt = new Date().toISOString();
                await db.update('teachers', teacher);
            }

            await auth.logActivity('delete_teacher', { teacherId, permanent });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==============================
    // إدارة الفصول
    // ==============================

    /**
     * إنشاء فصل جديد
     * @param {Object} classData 
     * @returns {Promise<Object>}
     */
    async createClass(classData) {
        try {
            const class_ = {
                id: db.generateUUID(),
                name: classData.name,
                college: classData.college,
                teacherId: classData.teacherId,
                students: classData.students || [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                description: classData.description || '',
                code: this.generateClassCode()
            };

            await db.add('classes', class_);
            await auth.logActivity('create_class', { classId: class_.id });

            return { success: true, classId: class_.id };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * توليد رمز فصل فريد
     * @returns {string}
     */
    generateClassCode() {
        return 'CLS-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    }

    /**
     * تحديث فصل
     * @param {string} classId 
     * @param {Object} updates 
     * @returns {Promise<Object>}
     */
    async updateClass(classId, updates) {
        try {
            const class_ = await db.get('classes', classId);
            if (!class_) throw new Error('الفصل غير موجود');

            Object.assign(class_, updates);
            class_.updatedAt = new Date().toISOString();

            await db.update('classes', class_);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * حذف فصل
     * @param {string} classId 
     * @returns {Promise<Object>}
     */
    async deleteClass(classId) {
        try {
            const class_ = await db.get('classes', classId);
            if (!class_) throw new Error('الفصل غير موجود');

            await db.delete('classes', classId);
            await auth.logActivity('delete_class', { classId });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * إضافة طالب إلى فصل
     * @param {string} classId 
     * @param {string} studentId 
     * @returns {Promise<Object>}
     */
    async addStudentToClass(classId, studentId) {
        try {
            const class_ = await db.get('classes', classId);
            if (!class_) throw new Error('الفصل غير موجود');

            if (!class_.students.includes(studentId)) {
                class_.students.push(studentId);
                class_.updatedAt = new Date().toISOString();
                await db.update('classes', class_);

                const student = await db.get('students', studentId);
                if (student) {
                    if (!student.classes) student.classes = [];
                    if (!student.classes.includes(classId)) {
                        student.classes.push(classId);
                        await db.update('students', student);
                    }
                }
            }

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * إزالة طالب من فصل
     * @param {string} classId 
     * @param {string} studentId 
     * @returns {Promise<Object>}
     */
    async removeStudentFromClass(classId, studentId) {
        try {
            const class_ = await db.get('classes', classId);
            if (!class_) throw new Error('الفصل غير موجود');

            class_.students = class_.students.filter(id => id !== studentId);
            class_.updatedAt = new Date().toISOString();
            await db.update('classes', class_);

            const student = await db.get('students', studentId);
            if (student && student.classes) {
                student.classes = student.classes.filter(id => id !== classId);
                await db.update('students', student);
            }

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==============================
    // إضافة مشرف جديد
    // ==============================

    /**
     * إضافة مشرف جديد (فقط مشرف آخر يمكنه فعل ذلك)
     * @param {Object} adminData 
     * @returns {Promise<Object>}
     */
    async addAdmin(adminData) {
        try {
            const passwordHash = await security.hashPassword(adminData.password);
            const admin = {
                id: db.generateUUID(),
                username: adminData.username,
                passwordHash,
                name: adminData.name,
                email: adminData.email || '',
                role: 'admin',
                createdAt: new Date().toISOString(),
                lastLogin: null
            };

            await db.add('admins', admin);
            await auth.logActivity('add_admin', { adminId: admin.id });
            return { success: true, adminId: admin.id };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==============================
    // إحصائيات النظام والتقارير
    // ==============================

    /**
     * الحصول على إحصائيات شاملة للنظام
     * @returns {Promise<Object>}
     */
    async getSystemAnalytics() {
        const students = await db.getAll('students');
        const teachers = await db.getAll('teachers');
        const exams = await db.getAll('exams');
        const results = await db.getAll('results');
        const activities = await db.getAll('activities');
        const classes = await db.getAll('classes');

        const activeStudents = students.filter(s => s.status === 'active').length;
        const activeTeachers = teachers.filter(t => t.status === 'active').length;
        const publishedExams = exams.filter(e => e.status === 'published').length;
        const completedResults = results.filter(r => r.completed).length;

        // آخر 7 أيام للنشاط
        const last7Days = [];
        const today = new Date();
        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            last7Days.push(dateStr);
        }

        const dailyActivity = {};
        last7Days.forEach(date => dailyActivity[date] = 0);

        activities.forEach(a => {
            const date = a.timestamp.split('T')[0];
            if (dailyActivity[date] !== undefined) {
                dailyActivity[date]++;
            }
        });

        // متوسط الدرجات
        let avgScore = 0;
        if (completedResults > 0) {
            const totalScore = results.reduce((sum, r) => sum + (r.percentage || 0), 0);
            avgScore = totalScore / completedResults;
        }

        return {
            totalStudents: students.length,
            activeStudents,
            totalTeachers: teachers.length,
            activeTeachers,
            totalExams: exams.length,
            publishedExams,
            totalResults: results.length,
            completedResults,
            averageScore: avgScore.toFixed(2),
            totalClasses: classes.length,
            dailyActivity,
            lastUpdate: new Date().toISOString()
        };
    }

    /**
     * توليد تقرير شامل حسب النوع
     * @param {string} type - students, teachers, exams, performance
     * @param {Object} filters 
     * @returns {Promise<Object>}
     */
    async generateReport(type, filters = {}) {
        switch(type) {
            case 'students':
                return await this.generateStudentsReport(filters);
            case 'teachers':
                return await this.generateTeachersReport(filters);
            case 'exams':
                return await this.generateExamsReport(filters);
            case 'performance':
                return await this.generatePerformanceReport(filters);
            default:
                throw new Error('نوع تقرير غير معروف');
        }
    }

    async generateStudentsReport(filters) {
        let students = await db.getAll('students');
        
        if (filters.college) students = students.filter(s => s.college === filters.college);
        if (filters.course) students = students.filter(s => s.course === filters.course);
        if (filters.status) students = students.filter(s => s.status === filters.status);
        if (filters.classId) {
            const class_ = await db.get('classes', filters.classId);
            if (class_) students = students.filter(s => class_.students.includes(s.id));
        }

        const report = {
            generatedAt: new Date().toISOString(),
            type: 'students',
            filters,
            totalStudents: students.length,
            students: []
        };

        for (const s of students) {
            const results = await db.getByIndex('results', 'studentId', s.id);
            const completed = results.filter(r => r.completed);
            const avg = completed.length > 0 
                ? completed.reduce((sum, r) => sum + (r.percentage || 0), 0) / completed.length 
                : 0;

            report.students.push({
                id: s.id,
                name: s.name,
                phone: s.phone,
                college: s.college,
                course: s.course,
                status: s.status,
                createdAt: s.createdAt,
                lastLogin: s.lastLogin,
                examsTaken: completed.length,
                averageScore: avg.toFixed(2)
            });
        }

        return report;
    }

    async generateTeachersReport(filters) {
        let teachers = await db.getAll('teachers');
        
        if (filters.status) teachers = teachers.filter(t => t.status === filters.status);

        const report = {
            generatedAt: new Date().toISOString(),
            type: 'teachers',
            filters,
            totalTeachers: teachers.length,
            teachers: []
        };

        for (const t of teachers) {
            const exams = await db.getByIndex('exams', 'teacherId', t.id);
            const publishedExams = exams.filter(e => e.status === 'published').length;
            
            report.teachers.push({
                id: t.id,
                name: t.name,
                email: t.email,
                phone: t.phone,
                status: t.status,
                createdAt: t.createdAt,
                lastLogin: t.lastLogin,
                totalExams: exams.length,
                publishedExams,
                permissions: t.permissions
            });
        }

        return report;
    }

    async generateExamsReport(filters) {
        let exams = await db.getAll('exams');
        
        if (filters.teacherId) exams = exams.filter(e => e.teacherId === filters.teacherId);
        if (filters.status) exams = exams.filter(e => e.status === filters.status);
        if (filters.college) exams = exams.filter(e => e.college === filters.college);

        const report = {
            generatedAt: new Date().toISOString(),
            type: 'exams',
            filters,
            totalExams: exams.length,
            exams: []
        };

        for (const e of exams) {
            const results = await db.getByIndex('results', 'examId', e.id);
            const completed = results.filter(r => r.completed);
            const avg = completed.length > 0 
                ? completed.reduce((sum, r) => sum + (r.percentage || 0), 0) / completed.length 
                : 0;

            const teacher = await db.get('teachers', e.teacherId);

            report.exams.push({
                id: e.id,
                title: e.title,
                code: e.code,
                teacher: teacher?.name || 'غير معروف',
                college: e.college,
                course: e.course,
                status: e.status,
                createdAt: e.createdAt,
                questionsCount: e.questions?.length || 0,
                participants: results.length,
                completedCount: completed.length,
                averageScore: avg.toFixed(2)
            });
        }

        return report;
    }

    async generatePerformanceReport(filters) {
        const results = await db.getAll('results');
        const students = await db.getAll('students');
        const exams = await db.getAll('exams');

        let filteredResults = results;
        if (filters.fromDate) {
            const from = new Date(filters.fromDate);
            filteredResults = filteredResults.filter(r => new Date(r.endTime) >= from);
        }
        if (filters.toDate) {
            const to = new Date(filters.toDate);
            filteredResults = filteredResults.filter(r => new Date(r.endTime) <= to);
        }

        const completedResults = filteredResults.filter(r => r.completed);

        const totalStudents = new Set(completedResults.map(r => r.studentId)).size;
        const totalExams = new Set(completedResults.map(r => r.examId)).size;
        
        let overallAverage = 0;
        let passCount = 0;
        if (completedResults.length > 0) {
            overallAverage = completedResults.reduce((sum, r) => sum + (r.percentage || 0), 0) / completedResults.length;
            passCount = completedResults.filter(r => (r.percentage || 0) >= 50).length;
        }

        const distribution = { '0-10':0, '10-20':0, '20-30':0, '30-40':0, '40-50':0, '50-60':0, '60-70':0, '70-80':0, '80-90':0, '90-100':0 };
        completedResults.forEach(r => {
            const score = r.percentage || 0;
            const range = Math.floor(score / 10) * 10;
            const key = `${range}-${range+10}`;
            if (distribution[key]) distribution[key]++;
        });

        const studentScores = {};
        completedResults.forEach(r => {
            if (!studentScores[r.studentId]) studentScores[r.studentId] = [];
            studentScores[r.studentId].push(r.percentage || 0);
        });

        const topPerformers = [];
        const strugglingStudents = [];

        for (const [studentId, scores] of Object.entries(studentScores)) {
            const avg = scores.reduce((a,b) => a+b, 0) / scores.length;
            const student = students.find(s => s.id === studentId);
            if (avg >= 85) {
                topPerformers.push({ studentId, name: student?.name || 'غير معروف', average: avg });
            } else if (avg < 50) {
                strugglingStudents.push({ studentId, name: student?.name || 'غير معروف', average: avg });
            }
        }

        return {
            generatedAt: new Date().toISOString(),
            filters,
            period: filters.period || 'all',
            summary: {
                totalResults: completedResults.length,
                totalStudents,
                totalExams,
                overallAverage: overallAverage.toFixed(2),
                passRate: completedResults.length ? ((passCount / completedResults.length) * 100).toFixed(2) : 0,
                distribution
            },
            topPerformers: topPerformers.sort((a,b) => b.average - a.average).slice(0, 10),
            strugglingStudents: strugglingStudents.sort((a,b) => a.average - b.average).slice(0, 10)
        };
    }

    // ==============================
    // النسخ الاحتياطي والاستعادة
    // ==============================

    /**
     * إنشاء نسخة احتياطية كاملة للنظام
     * @param {string} password - كلمة مرور التشفير
     * @returns {Promise<Object>}
     */
    async backupSystem(password) {
        try {
            if (!password) throw new Error('كلمة المرور مطلوبة للتشفير');

            const backup = {
                timestamp: new Date().toISOString(),
                version: '4.0',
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

            const encrypted = await security.encryptData(backup, password);

            await db.add('backups', {
                id: db.generateUUID(),
                timestamp: backup.timestamp,
                size: JSON.stringify(encrypted).length,
                version: backup.version
            });

            // تنزيل الملف
            const blob = new Blob([JSON.stringify(encrypted)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `backup_${backup.timestamp.replace(/[:.]/g, '-')}.enc`;
            a.click();
            URL.revokeObjectURL(url);

            await auth.logActivity('backup_system', { timestamp: backup.timestamp });
            return { success: true, timestamp: backup.timestamp };
        } catch (error) {
            console.error('فشل النسخ الاحتياطي:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * استعادة النظام من نسخة احتياطية
     * @param {File} backupFile - ملف النسخة
     * @param {string} password - كلمة مرور فك التشفير
     * @returns {Promise<Object>}
     */
    async restoreSystem(backupFile, password) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const encrypted = JSON.parse(e.target.result);
                    const backup = await security.decryptData(encrypted, password);

                    if (!backup.version || !backup.version.startsWith('4.')) {
                        throw new Error('إصدار النسخة غير متوافق مع النظام الحالي');
                    }

                    // استعادة البيانات مع الحفاظ على المعرفات
                    const stores = ['students','teachers','admins','exams','questions','results','activities','resources','notifications','classes','settings','study_groups','peer_reviews','oral_responses','sessions','user_devices'];
                    for (const store of stores) {
                        const items = backup[store];
                        if (Array.isArray(items)) {
                            // مسح الجدول أولاً (اختياري - يمكن الدمج)
                            // await db.clearStore(store);
                            for (const item of items) {
                                const existing = await db.get(store, item.id);
                                if (existing) {
                                    await db.update(store, { ...existing, ...item });
                                } else {
                                    await db.add(store, item);
                                }
                            }
                        }
                    }

                    await auth.logActivity('restore_system', { timestamp: backup.timestamp });
                    resolve({ success: true });
                } catch (err) {
                    resolve({ success: false, error: err.message });
                }
            };
            reader.onerror = () => resolve({ success: false, error: 'فشل قراءة الملف' });
            reader.readAsText(backupFile);
        });
    }

    /**
     * الحصول على تاريخ النسخ الاحتياطية
     * @returns {Promise<Array>}
     */
    async getBackupHistory() {
        return await db.getAll('backups');
    }

    /**
     * حذف سجل نسخة احتياطية
     * @param {string} backupId 
     */
    async deleteBackupRecord(backupId) {
        await db.delete('backups', backupId);
    }

    // ==============================
    // إعدادات النظام
    // ==============================

    /**
     * تحميل إعدادات النظام
     */
    async loadSettings() {
        const settings = await db.get('settings', 'system');
        this.systemSettings = settings || {
            id: 'system',
            primaryColor: '#2196f3',
            secondaryColor: '#1976d2',
            darkMode: false,
            fontFamily: 'Cairo',
            language: 'ar',
            allowRegistration: true,
            maintenanceMode: false,
            backupInterval: 24,
            sessionTimeout: 30,
            updatedAt: new Date().toISOString()
        };
        return this.systemSettings;
    }

    /**
     * حفظ إعدادات النظام
     * @param {Object} settings 
     * @returns {Promise<Object>}
     */
    async saveSettings(settings) {
        try {
            const current = await this.loadSettings();
            const updated = { ...current, ...settings, updatedAt: new Date().toISOString() };
            await db.update('settings', updated);
            this.systemSettings = updated;

            this.applyTheme(updated);
            
            await auth.logActivity('update_settings', settings);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    applyTheme(settings) {
        const root = document.documentElement;
        if (settings.primaryColor) {
            root.style.setProperty('--primary-color', settings.primaryColor);
        }
        if (settings.secondaryColor) {
            root.style.setProperty('--secondary-color', settings.secondaryColor);
        }
        if (settings.darkMode !== undefined) {
            document.body.classList.toggle('dark-mode', settings.darkMode);
        }
        if (settings.fontFamily) {
            root.style.setProperty('--font-family', `'${settings.fontFamily}', sans-serif`);
        }
    }

    /**
     * تبديل وضع الصيانة
     * @param {boolean} enabled 
     */
    async setMaintenanceMode(enabled) {
        const settings = await this.loadSettings();
        settings.maintenanceMode = enabled;
        await this.saveSettings(settings);
    }

    /**
     * البحث الموحد في النظام
     * @param {string} query 
     * @returns {Promise<Object>}
     */
    async globalSearch(query) {
        if (!query || query.length < 2) return {};

        const results = {
            students: [],
            teachers: [],
            exams: [],
            classes: []
        };

        const searchLower = query.toLowerCase();

        const students = await db.getAll('students');
        results.students = students.filter(s => 
            s.name?.toLowerCase().includes(searchLower) || 
            s.phone?.includes(query)
        ).slice(0, 10);

        const teachers = await db.getAll('teachers');
        results.teachers = teachers.filter(t => 
            t.name?.toLowerCase().includes(searchLower) || 
            t.email?.toLowerCase().includes(searchLower)
        ).slice(0, 10);

        const exams = await db.getAll('exams');
        results.exams = exams.filter(e => 
            e.title?.toLowerCase().includes(searchLower) || 
            e.code?.toLowerCase().includes(searchLower)
        ).slice(0, 10);

        const classes = await db.getAll('classes');
        results.classes = classes.filter(c => 
            c.name?.toLowerCase().includes(searchLower)
        ).slice(0, 10);

        return results;
    }

    /**
     * تنظيف البيانات القديمة
     */
    async cleanOldData() {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

        // حذف الجلسات المنتهية منذ أكثر من شهر
        const sessions = await db.getAll('sessions');
        for (const s of sessions) {
            if (!s.active && new Date(s.endTime) < oneMonthAgo) {
                await db.delete('sessions', s.id);
            }
        }

        // حذف سجلات الأنشطة القديمة
        const activities = await db.getAll('activities');
        for (const a of activities) {
            if (new Date(a.timestamp) < oneMonthAgo) {
                await db.delete('activities', a.id);
            }
        }

        return { success: true, message: 'تم تنظيف البيانات القديمة' };
    }
}

// إنشاء كائن عام لنظام المشرف
const adminSystem = new AdminSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = adminSystem;
}
