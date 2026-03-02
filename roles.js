class RoleManager {
    constructor() {
        this.roles = {
            admin: {
                name: 'مدير النظام',
                permissions: ['*'] // كل الصلاحيات
            },
            teacher: {
                name: 'معلم',
                permissions: [
                    'view_exams',
                    'create_exam',
                    'edit_exam',
                    'delete_exam',
                    'view_results',
                    'grade_questions',
                    'generate_reports',
                    'view_students',
                    'manage_questions'
                ]
            },
            student: {
                name: 'طالب',
                permissions: [
                    'view_own_exams',
                    'take_exam',
                    'view_own_results',
                    'view_own_profile',
                    'download_resources'
                ]
            }
        };

        // هيكل التسلسل الهرمي للصلاحيات (الصلاحية الأم تشمل الصلاحيات الفرعية)
        this.permissionHierarchy = {
            'view_exams': ['view_own_exams'],
            'edit_exam': ['view_exams', 'create_exam'],
            'delete_exam': ['view_exams', 'edit_exam'],
            'view_results': ['view_own_results'],
            'manage_questions': ['create_question', 'edit_question', 'delete_question'],
            'grade_questions': ['view_results']
        };

        console.log('👥 مدير الأدوار جاهز');
    }

    /**
     * التحقق مما إذا كان المستخدم يملك صلاحية معينة
     * @param {Object} user - كائن المستخدم (يجب أن يحتوي على role)
     * @param {string} permission - اسم الصلاحية المطلوبة
     * @returns {boolean}
     */
    hasPermission(user, permission) {
        if (!user || !user.role) return false;
        
        // المشرف لديه كل الصلاحيات
        if (user.role === 'admin') return true;

        const rolePerms = this.roles[user.role]?.permissions || [];
        
        // تحقق مباشر
        if (rolePerms.includes(permission)) return true;
        
        // تحقق من التسلسل الهرمي
        return this.checkHierarchy(rolePerms, permission);
    }

    /**
     * التحقق من التسلسل الهرمي للصلاحيات
     * @param {Array} userPerms - صلاحيات المستخدم
     * @param {string} target - الصلاحية المطلوبة
     * @returns {boolean}
     */
    checkHierarchy(userPerms, target) {
        for (const perm of userPerms) {
            const children = this.permissionHierarchy[perm] || [];
            if (children.includes(target)) return true;
            // بحث عميق
            if (this.checkHierarchy(children, target)) return true;
        }
        return false;
    }

    /**
     * إضافة دور جديد
     * @param {string} roleName - اسم الدور (مفتاح)
     * @param {Object} roleData - { name: string, permissions: Array }
     */
    addRole(roleName, roleData) {
        if (this.roles[roleName]) {
            console.warn(`الدور ${roleName} موجود بالفعل، سيتم تحديثه`);
        }
        this.roles[roleName] = roleData;
    }

    /**
     * تحديث صلاحيات دور
     * @param {string} roleName 
     * @param {Array} permissions 
     */
    updateRolePermissions(roleName, permissions) {
        if (this.roles[roleName]) {
            this.roles[roleName].permissions = permissions;
        } else {
            console.error(`الدور ${roleName} غير موجود`);
        }
    }

    /**
     * الحصول على صلاحيات مستخدم
     * @param {Object} user 
     * @returns {Array}
     */
    getUserPermissions(user) {
        if (!user || !user.role) return [];
        if (user.role === 'admin') return ['*']; // كل الصلاحيات
        return this.roles[user.role]?.permissions || [];
    }

    /**
     * التحقق من إمكانية وصول المستخدم لصفحة معينة
     * @param {Object} user 
     * @param {string} page - اسم الصفحة (مثل student-dashboard.html)
     * @returns {boolean}
     */
    canAccessPage(user, page) {
        // قواعد الوصول للصفحات
        const pagePermissions = {
            'student-dashboard.html': ['view_own_exams'],
            'exam.html': ['take_exam'],
            'teacher-dashboard.html': ['view_exams', 'create_exam'],
            'admin-panel.html': ['*'], // المشرف فقط
            'exam-access.html': [], // متاح للجميع (حتى غير المسجلين)
            'forgot-password.html': [], // متاح للجميع
            'reset-password.html': [] // متاح للجميع
        };

        const required = pagePermissions[page];
        if (!required) return true; // إذا لم تحدد الصفحة، نسمح بالوصول
        
        // إذا كانت الصفحة تتطلب صلاحيات معينة
        if (required.length === 0) return true; // عامة

        // المشرف يمر
        if (user?.role === 'admin') return true;

        // المستخدم غير مسجل ولا الصفحة عامة -> ممنوع
        if (!user) return false;

        // تحقق من أن المستخدم لديه واحدة على الأقل من الصلاحيات المطلوبة
        return required.some(p => this.hasPermission(user, p));
    }

    /**
     * الحصول على قائمة بجميع الأدوار
     * @returns {Object}
     */
    getAllRoles() {
        return this.roles;
    }

    /**
     * الحصول على اسم دور بالعربية
     * @param {string} roleKey 
     * @returns {string}
     */
    getRoleName(roleKey) {
        return this.roles[roleKey]?.name || roleKey;
    }

    /**
     * التحقق مما إذا كان المستخدم مشرفاً
     * @param {Object} user 
     * @returns {boolean}
     */
    isAdmin(user) {
        return user?.role === 'admin';
    }

    /**
     * التحقق مما إذا كان المستخدم معلماً
     * @param {Object} user 
     * @returns {boolean}
     */
    isTeacher(user) {
        return user?.role === 'teacher';
    }

    /**
     * التحقق مما إذا كان المستخدم طالباً
     * @param {Object} user 
     * @returns {boolean}
     */
    isStudent(user) {
        return user?.role === 'student';
    }

    /**
     * التحقق من صلاحية تعديل بيانات مستخدم (للمشرف أو لنفسه)
     * @param {Object} currentUser - المستخدم الحالي
     * @param {string} targetUserId - معرف المستخدم المستهدف
     * @returns {boolean}
     */
    canEditUser(currentUser, targetUserId) {
        if (!currentUser) return false;
        // المشرف يمكنه تعديل أي مستخدم
        if (currentUser.role === 'admin') return true;
        // المستخدم يمكنه تعديل بيانات نفسه فقط
        return currentUser.id === targetUserId;
    }

    /**
     * التحقق من صلاحية حذف مستخدم (للمشرف فقط)
     * @param {Object} currentUser 
     * @returns {boolean}
     */
    canDeleteUser(currentUser) {
        return currentUser?.role === 'admin';
    }

    /**
     * التحقق من صلاحية إنشاء اختبار
     * @param {Object} user 
     * @returns {boolean}
     */
    canCreateExam(user) {
        return this.hasPermission(user, 'create_exam');
    }

    /**
     * التحقق من صلاحية تصحيح أسئلة اختبار معين
     * @param {Object} user 
     * @param {Object} exam - كائن الاختبار
     * @returns {boolean}
     */
    canGradeExam(user, exam) {
        if (!user || !exam) return false;
        // المشرف أو معلم هذا الاختبار
        return user.role === 'admin' || (user.role === 'teacher' && exam.teacherId === user.id);
    }
}

// إنشاء كائن عام لإدارة الأدوار
const roles = new RoleManager();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = roles;
}
