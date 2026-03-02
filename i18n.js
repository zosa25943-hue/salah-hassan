class I18n {
    constructor() {
        this.currentLang = localStorage.getItem('lang') || 'ar';
        this.translations = {};
        this.supportedLangs = ['ar', 'en'];
        this.fallbackLang = 'ar';
        this.init();
    }

    /**
     * تهيئة النظام: تحميل الترجمات، تطبيق اللغة، إعداد المستمعين
     */
    async init() {
        await this.loadTranslations();
        this.applyLanguage();
        this.setupLanguageSelector();
        console.log(`🌐 نظام الترجمة جاهز باللغة: ${this.currentLang}`);
    }

    /**
     * تحميل ملفات الترجمة (مضمنة هنا للتبسيط)
     */
    async loadTranslations() {
        // الترجمات العربية
        const ar = {
            // عام
            welcome: 'مرحباً',
            loading: 'جاري التحميل...',
            success: 'تمت العملية بنجاح',
            error: 'حدث خطأ',
            warning: 'تحذير',
            info: 'معلومات',
            confirm: 'تأكيد',
            cancel: 'إلغاء',
            save: 'حفظ',
            delete: 'حذف',
            edit: 'تعديل',
            add: 'إضافة',
            search: 'بحث',
            filter: 'تصفية',
            clear: 'مسح',
            back: 'رجوع',
            next: 'التالي',
            previous: 'السابق',
            close: 'إغلاق',
            open: 'فتح',
            yes: 'نعم',
            no: 'لا',
            ok: 'موافق',
            all: 'الكل',
            none: 'لا شيء',
            actions: 'إجراءات',
            details: 'تفاصيل',
            summary: 'ملخص',
            status: 'الحالة',
            date: 'التاريخ',
            time: 'الوقت',
            from: 'من',
            to: 'إلى',
            total: 'المجموع',
            count: 'العدد',
            average: 'المتوسط',
            min: 'الحد الأدنى',
            max: 'الحد الأقصى',
            percent: 'النسبة المئوية',
            score: 'الدرجة',
            grade: 'التقدير',
            pass: 'ناجح',
            fail: 'راسب',
            male: 'ذكر',
            female: 'أنثى',
            name: 'الاسم',
            phone: 'رقم الهاتف',
            email: 'البريد الإلكتروني',
            password: 'كلمة المرور',
            code: 'الرقم السري',
            college: 'الكلية',
            course: 'الدورة',
            class: 'الفصل',
            teacher: 'المعلم',
            student: 'طالب',
            admin: 'مدير',
            role: 'الدور',
            permissions: 'الصلاحيات',
            createdAt: 'تاريخ الإنشاء',
            updatedAt: 'تاريخ التحديث',
            lastLogin: 'آخر دخول',
            active: 'نشط',
            inactive: 'غير نشط',
            deleted: 'محذوف',
            draft: 'مسودة',
            published: 'منشور',
            archived: 'مؤرشف',
            completed: 'مكتمل',
            pending: 'قيد الانتظار',
            unknown: 'غير معروف',
            not_specified: 'غير محدد',

            // تسجيل الدخول
            login: 'تسجيل الدخول',
            logout: 'تسجيل الخروج',
            username: 'اسم المستخدم',
            forgot_password: 'نسيت كلمة المرور؟',
            reset_password: 'إعادة تعيين كلمة المرور',
            current_password: 'كلمة المرور الحالية',
            new_password: 'كلمة المرور الجديدة',
            confirm_password: 'تأكيد كلمة المرور',
            password_mismatch: 'كلمتا المرور غير متطابقتين',
            password_changed: 'تم تغيير كلمة المرور بنجاح',
            send_reset_link: 'إرسال رابط إعادة التعيين',
            reset_link_sent: 'تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني',
            back_to_login: 'العودة إلى تسجيل الدخول',
            welcome_message: 'مرحباً بك في منصة الاختبارات الذكية',
            message_sent: 'تم إرسال رسالتك بنجاح',

            // لوحة التحكم
            dashboard: 'لوحة التحكم',
            exams: 'الاختبارات',
            results: 'النتائج',
            profile: 'الملف الشخصي',
            settings: 'الإعدادات',
            help: 'مساعدة',
            about: 'حول',
            version: 'الإصدار',
            all_rights_reserved: 'جميع الحقوق محفوظة',
            language: 'اللغة',
            theme: 'المظهر',
            dark_mode: 'الوضع المظلم',
            light_mode: 'الوضع الفاتح',
            notifications: 'الإشعارات',
            support: 'الدعم الفني',
            change_password: 'تغيير كلمة المرور',

            // الاختبارات
            exam_title: 'عنوان الاختبار',
            exam_duration: 'المدة (دقائق)',
            exam_questions: 'الأسئلة',
            exam_code: 'رمز الاختبار',
            exam_status: 'حالة الاختبار',
            exam_description: 'وصف الاختبار',
            exam_instructions: 'تعليمات الاختبار',
            exam_schedule: 'جدولة الاختبار',
            exam_start_date: 'تاريخ البدء',
            exam_end_date: 'تاريخ الانتهاء',
            exam_max_attempts: 'عدد المحاولات المسموح بها',
            exam_passing_score: 'درجة النجاح (%)',
            exam_random_selection: 'اختيار عشوائي للأسئلة',
            exam_random_count: 'عدد الأسئلة العشوائية',
            exam_shuffle_questions: 'خلط الأسئلة',
            exam_show_results: 'عرض النتائج فوراً',
            exam_allow_review: 'السماح بالمراجعة',
            exam_link: 'رابط الاختبار',
            exam_link_expiry: 'صلاحية الرابط (أيام)',
            exam_participants: 'المشاركون',
            exam_results: 'نتائج الاختبار',
            exam_analytics: 'تحليلات الاختبار',
            exam_report: 'تقرير الاختبار',
            create_exam: 'إنشاء اختبار جديد',
            edit_exam: 'تعديل الاختبار',
            delete_exam: 'حذف الاختبار',
            start_exam: 'بدء الاختبار',
            submit_exam: 'تقديم الاختبار',
            continue_exam: 'استكمال الاختبار',
            review_exam: 'مراجعة الاختبار',
            time_remaining: 'الوقت المتبقي',
            time_up: 'انتهى الوقت',
            points: 'درجة',
            question: 'سؤال',
            of: 'من',
            answer: 'إجابة',
            correct_answer: 'الإجابة الصحيحة',
            your_answer: 'إجابتك',
            not_answered: 'لم يتم الإجابة',
            attached_file: 'ملف مرفق',
            file_uploaded: 'تم رفع الملف',
            write_answer: 'اكتب إجابتك هنا...',
            confirm_submit: 'هل أنت متأكد من إنهاء الاختبار؟ لا يمكنك العودة بعد التقديم.',
            you_got: 'لقد حصلت على',
            exam_result: 'نتيجة الاختبار',
            review_answers: 'مراجعة الإجابات',
            back_to_dashboard: 'العودة للوحة التحكم',
            no_exams_available: 'لا توجد اختبارات متاحة حالياً',
            no_questions: 'لا توجد أسئلة',
            add_question: 'إضافة سؤال',
            question_text: 'نص السؤال',
            question_type: 'نوع السؤال',
            multiple_choice: 'اختيار من متعدد',
            true_false: 'صح/خطأ',
            open: 'مقالي',
            file_upload: 'رفع ملف',
            options: 'الخيارات',
            media: 'وسائط (صورة/صوت/فيديو)',
            score_per_question: 'الدرجة',
            correct_answer_placeholder: 'الإجابة الصحيحة',
            save_question: 'حفظ السؤال',
            import_questions: 'استيراد أسئلة',
            export_questions: 'تصدير أسئلة',
            imported: 'تم استيراد {count} سؤال',
            exam_created: 'تم إنشاء الاختبار بنجاح',
            question_added: 'تم إضافة السؤال بنجاح',
            enter_exam_id: 'أدخل معرف الاختبار',
            copied: 'تم النسخ',
            grades_saved: 'تم حفظ الدرجات',

            // الطالب
            my_exams: 'اختباراتي',
            my_results: 'نتائجي',
            my_statistics: 'إحصائياتي',
            available_exams: 'الاختبارات المتاحة',
            completed_exams: 'الاختبارات المنجزة',
            average_score: 'المعدل العام',
            best_score: 'أفضل نتيجة',
            recommendations: 'توصيات لتحسين أدائك',
            no_recommendations: 'لا توجد توصيات حالياً',
            leaderboard: 'المتصدرين',
            resources: 'الموارد التعليمية',
            no_resources: 'لا توجد موارد',
            download: 'تحميل',
            like: 'إعجاب',
            likes: 'إعجابات',
            downloads: 'تحميلات',
            title: 'العنوان',
            type: 'النوع',
            certificate: 'شهادة',

            // المعلم
            my_exams_teacher: 'اختباراتي',
            create_exam_teacher: 'إنشاء اختبار',
            questions_bank: 'بنك الأسئلة',
            pending_grading: 'في انتظار التصحيح',
            grade_questions: 'تصحيح الأسئلة',
            save_grades: 'حفظ الدرجات',
            grades_saved: 'تم حفظ الدرجات',
            comment: 'تعليق',
            results_count: 'عدد النتائج',
            link: 'رابط',
            copy_link: 'نسخ الرابط',
            schedule_exam: 'جدولة الاختبار',
            send_reminders: 'إرسال تذكيرات',
            exam_analytics_teacher: 'تحليلات الاختبار',
            generate_report: 'توليد تقرير',
            export_csv: 'تصدير CSV',
            export_pdf: 'تصدير PDF',
            no_exams: 'لا توجد اختبارات',

            // المشرف
            admin_panel: 'لوحة التحكم',
            manage_students: 'إدارة الطلاب',
            manage_teachers: 'إدارة المعلمين',
            manage_classes: 'إدارة الفصول',
            manage_exams: 'إدارة الاختبارات',
            system_settings: 'إعدادات النظام',
            backup: 'نسخ احتياطي',
            restore: 'استعادة',
            create_backup: 'إنشاء نسخة احتياطية',
            restore_backup: 'استعادة من نسخة',
            backup_history: 'تاريخ النسخ الاحتياطية',
            backup_password: 'كلمة مرور النسخة',
            restore_password: 'كلمة مرور فك التشفير',
            backup_created: 'تم إنشاء النسخة الاحتياطية',
            restored: 'تمت الاستعادة',
            enter_backup_password: 'أدخل كلمة مرور للنسخ الاحتياطي',
            enter_restore_password: 'أدخل كلمة مرور فك التشفير',
            system_analytics: 'إحصائيات النظام',
            total_students: 'إجمالي الطلاب',
            total_teachers: 'إجمالي المعلمين',
            total_exams: 'إجمالي الاختبارات',
            total_results: 'إجمالي النتائج',
            active_students: 'الطلاب النشطون',
            active_teachers: 'المعلمون النشطون',
            published_exams: 'الاختبارات المنشورة',
            completed_results: 'النتائج المكتملة',
            daily_activity: 'النشاط اليومي',
            search_global: 'بحث عام',
            class_name: 'اسم الفصل',
            add_student: 'إضافة طالب',
            add_teacher: 'إضافة معلم',
            add_class: 'إضافة فصل',
            import_csv: 'استيراد من CSV',
            export_csv: 'تصدير إلى CSV',
            delete_permanent: 'حذف نهائي',
            move_to_archive: 'نقل إلى الأرشيف',
            settings_saved: 'تم حفظ الإعدادات',
            students_count: 'عدد الطلاب',
            students_report: 'تقرير الطلاب',
            teachers_report: 'تقرير المعلمين',
            exams_report: 'تقرير الاختبارات',
            performance_report: 'تقرير الأداء',

            // رسائل الخطأ
            error_occurred: 'حدث خطأ غير متوقع',
            network_error: 'خطأ في الشبكة',
            unauthorized: 'غير مصرح بالوصول',
            forbidden: 'محظور',
            not_found: 'غير موجود',
            invalid_data: 'بيانات غير صالحة',
            required_field: 'هذا الحقل مطلوب',
            invalid_email: 'بريد إلكتروني غير صالح',
            invalid_phone: 'رقم هاتف غير صالح',
            password_too_short: 'كلمة المرور قصيرة جداً (8 أحرف على الأقل)',
            passwords_not_match: 'كلمتا المرور غير متطابقتين',
            user_exists: 'المستخدم موجود بالفعل',
            login_failed: 'فشل تسجيل الدخول، تحقق من بياناتك',
            session_expired: 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً',
            no_data: 'لا توجد بيانات',
            confirm_delete: 'هل أنت متأكد من الحذف؟',
            operation_cancelled: 'تم إلغاء العملية',
            invalid_token: 'الرمز غير صالح أو منتهي الصلاحية',
            invalid_link: 'رابط غير صالح',

            // أشياء أخرى
            search_dot: 'بحث...',
            filter_dot: 'تصفية...',
            select: 'اختر',
            select_all: 'اختر الكل',
            deselect_all: 'إلغاء اختيار الكل',
            show: 'عرض',
            hide: 'إخفاء',
            expand: 'توسيع',
            collapse: 'طي',
            ascending: 'تصاعدي',
            descending: 'تنازلي',
            sort_by: 'ترتيب حسب',
            group_by: 'تجميع حسب',
            apply: 'تطبيق',
            reset: 'إعادة تعيين',
            loading_data: 'جاري تحميل البيانات...',
            no_more_data: 'لا يوجد المزيد من البيانات',
            load_more: 'تحميل المزيد',
            download_file: 'تحميل الملف',
            upload_file: 'رفع ملف',
            drop_file: 'أفلت الملف هنا أو انقر للرفع',
            file_too_large: 'الملف كبير جداً',
            file_type_not_allowed: 'نوع الملف غير مسموح به',
            processing: 'جاري المعالجة...',
            done: 'تم',
            warning_irreversible: 'هذا الإجراء لا يمكن التراجع عنه',
            weak: 'ضعيفة',
            medium: 'متوسطة',
            strong: 'قوية',
            password_requirements: '• 8 أحرف على الأقل<br>• حرف كبير واحد على الأقل<br>• حرف صغير واحد على الأقل<br>• رقم واحد على الأقل',
            monitoring_active: 'المراقبة نشطة',
            exit_warning: 'سيتم تسجيل أي محاولة خروج',
            minutes: 'دقيقة',
            added: 'تمت الإضافة',

            // دليل المستخدم
            guide_student: 'يمكنك تسجيل الدخول باستخدام الاسم ورقم الهاتف والرقم السري المقدم من المالك. لا يمكن الدخول من جهاز آخر غير المعتمد.',
            guide_teacher: 'يمكنك إنشاء الاختبارات وإدارة الأسئلة ومشاهدة النتائج. يمكنك استعادة كلمة المرور عبر البريد الإلكتروني.',
            guide_admin: 'يمكنك إدارة المستخدمين والفصول وإنشاء التقارير والنسخ الاحتياطي.',

            // تذييل
            footer_rights: 'جميع الحقوق محفوظة للأستاذة / صلاح حسان',
            footer_contact: 'للتواصل: support@example.com',

            // صفحات استعادة كلمة المرور
            reset_info: 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور.',
            reset_password_info: 'أدخل كلمة المرور الجديدة وتأكيدها.',
            set_new_password: 'تعيين كلمة مرور جديدة',
            note_reset_for_teachers: 'هذه الخدمة متاحة فقط للمعلمين والمشرفين. الطلاب لا يمكنهم استعادة كلمة المرور، ويجب عليهم التواصل مع إدارة النظام.',

            // صفحات الدخول للاختبار
            exam_access: 'الدخول إلى الاختبار',
            enter_exam: 'دخول إلى الاختبار',
            back_home: 'العودة للرئيسية',
            retry: 'إعادة المحاولة',
            offline_title: 'أنت غير متصل بالإنترنت',
            offline_message: 'يبدو أن اتصالك بالإنترنت قد انقطع. يرجى التحقق من اتصالك والمحاولة مرة أخرى.'
        };

        // الترجمات الإنجليزية
        const en = {
            // General
            welcome: 'Welcome',
            loading: 'Loading...',
            success: 'Operation completed successfully',
            error: 'An error occurred',
            warning: 'Warning',
            info: 'Information',
            confirm: 'Confirm',
            cancel: 'Cancel',
            save: 'Save',
            delete: 'Delete',
            edit: 'Edit',
            add: 'Add',
            search: 'Search',
            filter: 'Filter',
            clear: 'Clear',
            back: 'Back',
            next: 'Next',
            previous: 'Previous',
            close: 'Close',
            open: 'Open',
            yes: 'Yes',
            no: 'No',
            ok: 'OK',
            all: 'All',
            none: 'None',
            actions: 'Actions',
            details: 'Details',
            summary: 'Summary',
            status: 'Status',
            date: 'Date',
            time: 'Time',
            from: 'From',
            to: 'To',
            total: 'Total',
            count: 'Count',
            average: 'Average',
            min: 'Minimum',
            max: 'Maximum',
            percent: 'Percentage',
            score: 'Score',
            grade: 'Grade',
            pass: 'Pass',
            fail: 'Fail',
            male: 'Male',
            female: 'Female',
            name: 'Name',
            phone: 'Phone',
            email: 'Email',
            password: 'Password',
            code: 'Code',
            college: 'College',
            course: 'Course',
            class: 'Class',
            teacher: 'Teacher',
            student: 'Student',
            admin: 'Admin',
            role: 'Role',
            permissions: 'Permissions',
            createdAt: 'Created At',
            updatedAt: 'Updated At',
            lastLogin: 'Last Login',
            active: 'Active',
            inactive: 'Inactive',
            deleted: 'Deleted',
            draft: 'Draft',
            published: 'Published',
            archived: 'Archived',
            completed: 'Completed',
            pending: 'Pending',
            unknown: 'Unknown',
            not_specified: 'Not specified',

            // Login
            login: 'Login',
            logout: 'Logout',
            username: 'Username',
            forgot_password: 'Forgot password?',
            reset_password: 'Reset password',
            current_password: 'Current password',
            new_password: 'New password',
            confirm_password: 'Confirm password',
            password_mismatch: 'Passwords do not match',
            password_changed: 'Password changed successfully',
            send_reset_link: 'Send reset link',
            reset_link_sent: 'Reset link sent to your email',
            back_to_login: 'Back to login',
            welcome_message: 'Welcome to the Smart Exam Platform',
            message_sent: 'Your message has been sent',

            // Dashboard
            dashboard: 'Dashboard',
            exams: 'Exams',
            results: 'Results',
            profile: 'Profile',
            settings: 'Settings',
            help: 'Help',
            about: 'About',
            version: 'Version',
            all_rights_reserved: 'All rights reserved',
            language: 'Language',
            theme: 'Theme',
            dark_mode: 'Dark Mode',
            light_mode: 'Light Mode',
            notifications: 'Notifications',
            support: 'Support',
            change_password: 'Change Password',

            // Exams
            exam_title: 'Exam Title',
            exam_duration: 'Duration (minutes)',
            exam_questions: 'Questions',
            exam_code: 'Exam Code',
            exam_status: 'Exam Status',
            exam_description: 'Description',
            exam_instructions: 'Instructions',
            exam_schedule: 'Schedule',
            exam_start_date: 'Start Date',
            exam_end_date: 'End Date',
            exam_max_attempts: 'Max Attempts',
            exam_passing_score: 'Passing Score (%)',
            exam_random_selection: 'Random Question Selection',
            exam_random_count: 'Random Questions Count',
            exam_shuffle_questions: 'Shuffle Questions',
            exam_show_results: 'Show Results Immediately',
            exam_allow_review: 'Allow Review',
            exam_link: 'Exam Link',
            exam_link_expiry: 'Link Expiry (days)',
            exam_participants: 'Participants',
            exam_results: 'Exam Results',
            exam_analytics: 'Exam Analytics',
            exam_report: 'Exam Report',
            create_exam: 'Create Exam',
            edit_exam: 'Edit Exam',
            delete_exam: 'Delete Exam',
            start_exam: 'Start Exam',
            submit_exam: 'Submit Exam',
            continue_exam: 'Continue Exam',
            review_exam: 'Review Exam',
            time_remaining: 'Time Remaining',
            time_up: 'Time is up',
            points: 'points',
            question: 'Question',
            of: 'of',
            answer: 'Answer',
            correct_answer: 'Correct Answer',
            your_answer: 'Your Answer',
            not_answered: 'Not answered',
            attached_file: 'Attached file',
            file_uploaded: 'File uploaded',
            write_answer: 'Write your answer here...',
            confirm_submit: 'Are you sure you want to submit? You cannot go back.',
            you_got: 'You got',
            exam_result: 'Exam Result',
            review_answers: 'Review Answers',
            back_to_dashboard: 'Back to Dashboard',
            no_exams_available: 'No exams available',
            no_questions: 'No questions',
            add_question: 'Add Question',
            question_text: 'Question Text',
            question_type: 'Question Type',
            multiple_choice: 'Multiple Choice',
            true_false: 'True/False',
            open: 'Open Ended',
            file_upload: 'File Upload',
            options: 'Options',
            media: 'Media (image/audio/video)',
            score_per_question: 'Score',
            correct_answer_placeholder: 'Correct Answer',
            save_question: 'Save Question',
            import_questions: 'Import Questions',
            export_questions: 'Export Questions',
            imported: 'Imported {count} questions',
            exam_created: 'Exam created successfully',
            question_added: 'Question added successfully',
            enter_exam_id: 'Enter exam ID',
            copied: 'Copied',
            grades_saved: 'Grades saved',

            // Student
            my_exams: 'My Exams',
            my_results: 'My Results',
            my_statistics: 'My Statistics',
            available_exams: 'Available Exams',
            completed_exams: 'Completed Exams',
            average_score: 'Average Score',
            best_score: 'Best Score',
            recommendations: 'Recommendations',
            no_recommendations: 'No recommendations',
            leaderboard: 'Leaderboard',
            resources: 'Resources',
            no_resources: 'No resources',
            download: 'Download',
            like: 'Like',
            likes: 'Likes',
            downloads: 'Downloads',
            title: 'Title',
            type: 'Type',
            certificate: 'Certificate',

            // Teacher
            my_exams_teacher: 'My Exams',
            create_exam_teacher: 'Create Exam',
            questions_bank: 'Question Bank',
            pending_grading: 'Pending Grading',
            grade_questions: 'Grade Questions',
            save_grades: 'Save Grades',
            grades_saved: 'Grades saved',
            comment: 'Comment',
            results_count: 'Results count',
            link: 'Link',
            copy_link: 'Copy Link',
            schedule_exam: 'Schedule Exam',
            send_reminders: 'Send Reminders',
            exam_analytics_teacher: 'Exam Analytics',
            generate_report: 'Generate Report',
            export_csv: 'Export CSV',
            export_pdf: 'Export PDF',
            no_exams: 'No exams',

            // Admin
            admin_panel: 'Admin Panel',
            manage_students: 'Manage Students',
            manage_teachers: 'Manage Teachers',
            manage_classes: 'Manage Classes',
            manage_exams: 'Manage Exams',
            system_settings: 'System Settings',
            backup: 'Backup',
            restore: 'Restore',
            create_backup: 'Create Backup',
            restore_backup: 'Restore Backup',
            backup_history: 'Backup History',
            backup_password: 'Backup Password',
            restore_password: 'Restore Password',
            backup_created: 'Backup created',
            restored: 'Restored',
            enter_backup_password: 'Enter backup password',
            enter_restore_password: 'Enter restore password',
            system_analytics: 'System Analytics',
            total_students: 'Total Students',
            total_teachers: 'Total Teachers',
            total_exams: 'Total Exams',
            total_results: 'Total Results',
            active_students: 'Active Students',
            active_teachers: 'Active Teachers',
            published_exams: 'Published Exams',
            completed_results: 'Completed Results',
            daily_activity: 'Daily Activity',
            search_global: 'Global Search',
            class_name: 'Class Name',
            add_student: 'Add Student',
            add_teacher: 'Add Teacher',
            add_class: 'Add Class',
            import_csv: 'Import CSV',
            export_csv: 'Export CSV',
            delete_permanent: 'Delete Permanently',
            move_to_archive: 'Move to Archive',
            settings_saved: 'Settings saved',
            students_count: 'Students count',
            students_report: 'Students Report',
            teachers_report: 'Teachers Report',
            exams_report: 'Exams Report',
            performance_report: 'Performance Report',

            // Error messages
            error_occurred: 'An unexpected error occurred',
            network_error: 'Network error',
            unauthorized: 'Unauthorized access',
            forbidden: 'Forbidden',
            not_found: 'Not found',
            invalid_data: 'Invalid data',
            required_field: 'This field is required',
            invalid_email: 'Invalid email',
            invalid_phone: 'Invalid phone number',
            password_too_short: 'Password too short (min 8 characters)',
            passwords_not_match: 'Passwords do not match',
            user_exists: 'User already exists',
            login_failed: 'Login failed, check your credentials',
            session_expired: 'Session expired, please login again',
            no_data: 'No data',
            confirm_delete: 'Are you sure you want to delete?',
            operation_cancelled: 'Operation cancelled',
            invalid_token: 'Invalid or expired token',
            invalid_link: 'Invalid link',

            // Misc
            search_dot: 'Search...',
            filter_dot: 'Filter...',
            select: 'Select',
            select_all: 'Select All',
            deselect_all: 'Deselect All',
            show: 'Show',
            hide: 'Hide',
            expand: 'Expand',
            collapse: 'Collapse',
            ascending: 'Ascending',
            descending: 'Descending',
            sort_by: 'Sort by',
            group_by: 'Group by',
            apply: 'Apply',
            reset: 'Reset',
            loading_data: 'Loading data...',
            no_more_data: 'No more data',
            load_more: 'Load more',
            download_file: 'Download file',
            upload_file: 'Upload file',
            drop_file: 'Drop file here or click to upload',
            file_too_large: 'File too large',
            file_type_not_allowed: 'File type not allowed',
            processing: 'Processing...',
            done: 'Done',
            warning_irreversible: 'This action cannot be undone',
            weak: 'Weak',
            medium: 'Medium',
            strong: 'Strong',
            password_requirements: '• At least 8 characters<br>• At least one uppercase letter<br>• At least one lowercase letter<br>• At least one number',
            monitoring_active: 'Monitoring active',
            exit_warning: 'Any exit attempt will be logged',
            minutes: 'minutes',
            added: 'Added',

            // User guide
            guide_student: 'You can log in using your name, phone number, and the secret code provided by the owner. You cannot log in from another device.',
            guide_teacher: 'You can create exams, manage questions, and view results. You can reset your password via email.',
            guide_admin: 'You can manage users, classes, generate reports, and backup.',

            // Footer
            footer_rights: 'All rights reserved to Prof. Salah Hassan',
            footer_contact: 'Contact: support@example.com',

            // Reset password pages
            reset_info: 'Enter your email address and we will send you a password reset link.',
            reset_password_info: 'Enter your new password and confirm it.',
            set_new_password: 'Set New Password',
            note_reset_for_teachers: 'This service is only available for teachers and admins. Students cannot reset their password; they must contact the system administration.',

            // Exam access pages
            exam_access: 'Exam Access',
            enter_exam: 'Enter Exam',
            back_home: 'Back to Home',
            retry: 'Retry',
            offline_title: 'You are offline',
            offline_message: 'It seems your internet connection is lost. Please check your connection and try again.'
        };

        this.translations = { ar, en };
    }

    /**
     * تغيير اللغة الحالية
     * @param {string} lang - 'ar' أو 'en'
     */
    setLanguage(lang) {
        if (!this.supportedLangs.includes(lang)) {
            console.warn(`اللغة ${lang} غير مدعومة، سيتم استخدام العربية`);
            lang = 'ar';
        }
        this.currentLang = lang;
        localStorage.setItem('lang', lang);
        this.applyLanguage();
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.documentElement.lang = lang;
        
        window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang } }));
    }

    /**
     * الحصول على نص مترجم
     * @param {string} key - مفتاح الترجمة
     * @param {Object} params - معاملات للاستبدال (مثل {count})
     * @returns {string} النص المترجم
     */
    translate(key, params = {}) {
        let text = this.translations[this.currentLang]?.[key] || this.translations[this.fallbackLang]?.[key] || key;
        
        // استبدال المتغيرات مثل {count}
        Object.keys(params).forEach(p => {
            text = text.replace(new RegExp(`\\{${p}\\}`, 'g'), params[p]);
        });
        
        return text;
    }

    /**
     * تطبيق اللغة الحالية على جميع العناصر ذات السمات data-i18n
     */
    applyLanguage() {
        // تحديث النصوص
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            el.textContent = this.translate(key);
        });

        // تحديث الـ placeholders
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.getAttribute('data-i18n-placeholder');
            el.placeholder = this.translate(key);
        });

        // تحديث الـ value
        document.querySelectorAll('[data-i18n-value]').forEach(el => {
            const key = el.getAttribute('data-i18n-value');
            el.value = this.translate(key);
        });

        // تحديث الـ title
        document.querySelectorAll('[data-i18n-title]').forEach(el => {
            const key = el.getAttribute('data-i18n-title');
            el.title = this.translate(key);
        });

        const selector = document.getElementById('language-selector');
        if (selector) {
            selector.value = this.currentLang;
        }
    }

    /**
     * إعداد مستمع الحدث لمحدد اللغة
     */
    setupLanguageSelector() {
        const selector = document.getElementById('language-selector');
        if (selector) {
            selector.value = this.currentLang;
            selector.addEventListener('change', (e) => {
                this.setLanguage(e.target.value);
            });
        }
    }

    /**
     * إضافة ترجمة جديدة أو تحديثها
     * @param {string} lang 
     * @param {string} key 
     * @param {string} value 
     */
    addTranslation(lang, key, value) {
        if (!this.translations[lang]) {
            this.translations[lang] = {};
        }
        this.translations[lang][key] = value;
    }

    /**
     * الحصول على اللغة الحالية
     * @returns {string}
     */
    getCurrentLang() {
        return this.currentLang;
    }

    /**
     * هل اللغة الحالية هي العربية؟
     * @returns {boolean}
     */
    isRTL() {
        return this.currentLang === 'ar';
    }
}

// إنشاء كائن عام للترجمة
const i18n = new I18n();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = i18n;
}
