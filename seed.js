async function seedDatabase() {
    console.log('🌱 جاري التحقق من وجود بيانات أولية...');

    // التحقق من وجود مشرفين مسبقاً
    const admins = await db.getAll('admins');
    if (admins.length > 0) {
        console.log('✅ توجد بيانات بالفعل، تخطي عملية البذر');
        return;
    }

    console.log('🚀 بدء إنشاء البيانات الأولية...');

    try {
        // ========== إنشاء المشرف ==========
        const adminPassword = await security.hashPassword('admin123');
        const admin = {
            id: db.generateUUID(),
            username: 'admin',
            passwordHash: adminPassword,
            name: 'مدير النظام',
            email: 'admin@example.com',
            role: 'admin',
            createdAt: new Date().toISOString()
        };
        await db.add('admins', admin);
        console.log('✅ تم إنشاء المشرف: admin / admin123');

        // ========== إنشاء معلم ==========
        const teacherPass = await security.hashPassword('teacher123');
        const teacher1 = {
            id: db.generateUUID(),
            name: 'أحمد محمد',
            email: 'ahmed@teacher.com',
            passwordHash: teacherPass,
            phone: '0123456789',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            status: 'active',
            permissions: ['view_exams', 'create_exams', 'grade_questions']
        };
        await db.add('teachers', teacher1);
        console.log('✅ تم إنشاء معلم: ahmed@teacher.com / teacher123');

        // ========== إنشاء طلاب ==========
        const student1Data = {
            name: 'محمد علي',
            phone: '0111111111',
            code: '1234',
            college: 'languages',
            course: 'A1.1'
        };
        const encrypted1 = await security.encryptData(student1Data, student1Data.code);
        const student1 = {
            id: db.generateUUID(),
            encryptedData: encrypted1,
            name: student1Data.name,
            phone: student1Data.phone,
            college: student1Data.college,
            course: student1Data.course,
            createdAt: new Date().toISOString(),
            status: 'active',
            exams: [],
            classes: []
        };
        await db.add('students', student1);

        const student2Data = {
            name: 'فاطمة أحمد',
            phone: '0122222222',
            code: '5678',
            college: 'computer',
            course: ''
        };
        const encrypted2 = await security.encryptData(student2Data, student2Data.code);
        const student2 = {
            id: db.generateUUID(),
            encryptedData: encrypted2,
            name: student2Data.name,
            phone: student2Data.phone,
            college: student2Data.college,
            course: student2Data.course,
            createdAt: new Date().toISOString(),
            status: 'active',
            exams: [],
            classes: []
        };
        await db.add('students', student2);
        console.log('✅ تم إنشاء طالبين: محمد علي (كود 1234) وفاطمة أحمد (كود 5678)');

        // ========== إنشاء فصل ==========
        const class1 = {
            id: db.generateUUID(),
            name: 'مستوى A1.1 - الفترة الصباحية',
            college: 'languages',
            teacherId: teacher1.id,
            students: [student1.id],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            description: 'فصل اللغة الإنجليزية للمبتدئين',
            code: 'CLS-' + Math.random().toString(36).substring(2, 8).toUpperCase()
        };
        await db.add('classes', class1);
        console.log('✅ تم إنشاء فصل');

        // ========== إنشاء اختبار تجريبي ==========
        const exam1 = {
            id: db.generateUUID(),
            title: 'اختبار تجريبي - لغة إنجليزية A1.1',
            description: 'اختبار قصير لمستوى A1.1 لتقييم المفردات الأساسية',
            instructions: 'اقرأ كل سؤال بعناية. لديك 30 دقيقة. يمكنك العودة للأسئلة السابقة.',
            duration: 30,
            maxAttempts: 2,
            passingScore: 60,
            college: 'languages',
            course: 'A1.1',
            teacherId: teacher1.id,
            teacherName: teacher1.name,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            status: 'published',
            code: 'EXM-' + Math.random().toString(36).substring(2, 8).toUpperCase() + '-' + Date.now().toString().slice(-4),
            questions: [],
            participants: [],
            results: [],
            links: [],
            randomSelection: false,
            shuffleQuestions: false,
            showResultsImmediately: true,
            allowReview: true
        };
        await db.add('exams', exam1);
        console.log('✅ تم إنشاء اختبار: "اختبار تجريبي - لغة إنجليزية A1.1"');

        // ========== إنشاء أسئلة للاختبار ==========
        // سؤال اختيار من متعدد
        const q1 = {
            id: db.generateUUID(),
            examId: exam1.id,
            text: 'ما معنى كلمة "Book"؟',
            type: 'multiple_choice',
            options: ['كتاب', 'قلم', 'مكتب', 'كرسي'],
            correctAnswer: 'كتاب',
            score: 2,
            order: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            stats: { timesAnswered: 0, timesCorrect: 0, averageTime: 0 }
        };
        await db.add('questions', q1);

        // سؤال اختيار من متعدد آخر
        const q2 = {
            id: db.generateUUID(),
            examId: exam1.id,
            text: 'اختر الترجمة الصحيحة: "I am a student"',
            type: 'multiple_choice',
            options: ['أنا طالب', 'أنا معلم', 'أنا طبيبة', 'أنا مهندس'],
            correctAnswer: 'أنا طالب',
            score: 2,
            order: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            stats: { timesAnswered: 0, timesCorrect: 0, averageTime: 0 }
        };
        await db.add('questions', q2);

        // سؤال صح/خطأ
        const q3 = {
            id: db.generateUUID(),
            examId: exam1.id,
            text: 'السماء زرقاء',
            type: 'true_false',
            options: ['صح', 'خطأ'],
            correctAnswer: 'صح',
            score: 1,
            order: 2,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            stats: { timesAnswered: 0, timesCorrect: 0, averageTime: 0 }
        };
        await db.add('questions', q3);

        // سؤال مفتوح
        const q4 = {
            id: db.generateUUID(),
            examId: exam1.id,
            text: 'اكتب جملة مفيدة باللغة الإنجليزية تستخدم فيها كلمة "study"',
            type: 'open',
            options: [],
            correctAnswer: '',
            score: 3,
            order: 3,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            stats: { timesAnswered: 0, timesCorrect: 0, averageTime: 0 }
        };
        await db.add('questions', q4);

        // تحديث قائمة الأسئلة في الاختبار
        exam1.questions = [q1.id, q2.id, q3.id, q4.id];
        await db.update('exams', exam1);
        console.log('✅ تم إنشاء 4 أسئلة للاختبار');

        // ========== إنشاء نتيجة تجريبية للطالب الأول ==========
        const result1 = {
            id: db.generateUUID(),
            studentId: student1.id,
            studentName: student1.name,
            examId: exam1.id,
            examTitle: exam1.title,
            answers: [
                [q1.id, { answer: 'كتاب', type: 'text', timestamp: new Date().toISOString() }],
                [q2.id, { answer: 'أنا طالب', type: 'text', timestamp: new Date().toISOString() }],
                [q3.id, { answer: 'صح', type: 'text', timestamp: new Date().toISOString() }],
                [q4.id, { answer: 'I study English every day.', type: 'text', timestamp: new Date().toISOString(), grade: 2, comment: 'جملة جيدة، حاول استخدام كلمات أكثر' }]
            ],
            score: 7,
            totalScore: 8,
            percentage: 87.5,
            startTime: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
            endTime: new Date().toISOString(),
            duration: 45 * 60,
            suspiciousActivities: [],
            completed: true,
            deviceInfo: auth.getDeviceInfo()
        };
        await db.add('results', result1);
        console.log('✅ تم إنشاء نتيجة تجريبية للطالب محمد علي');

        // ========== إنشاء مورد تعليمي ==========
        const resource1 = {
            id: db.generateUUID(),
            title: 'ملخص قواعد اللغة الإنجليزية - المستوى A1',
            description: 'ملخص PDF يشرح أساسيات القواعد للمبتدئين',
            type: 'pdf',
            category: 'grammar',
            college: 'languages',
            course: 'A1.1',
            tags: ['قواعد', 'مبتدئين', 'PDF'],
            uploaderId: teacher1.id,
            uploaderName: teacher1.name,
            fileData: null, // لا يوجد ملف حقيقي، يمكن إضافة ملف تجريبي
            url: 'https://example.com/sample.pdf',
            thumbnail: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            downloads: 0,
            likes: 0,
            likedBy: [],
            views: 0,
            comments: [],
            status: 'published'
        };
        await db.add('resources', resource1);
        console.log('✅ تم إنشاء مورد تعليمي');

        // ========== إنشاء إعدادات النظام ==========
        const settings = {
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
        await db.add('settings', settings);
        console.log('✅ تم إنشاء إعدادات النظام');

        console.log('🎉 تم إنشاء جميع البيانات الأولية بنجاح!');
    } catch (error) {
        console.error('❌ فشل إنشاء البيانات الأولية:', error);
    }
}

// تنفيذ البذر عند تحميل الصفحة (مع تأخير بسيط لتهيئة قاعدة البيانات)
document.addEventListener('DOMContentLoaded', () => {
    // تأخير لضمان تهيئة db
    setTimeout(seedDatabase, 1000);
});

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = seedDatabase;
}
