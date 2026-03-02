class ExamSystem {
    constructor() {
        this.currentExam = null;
        this.questions = [];
        this.answers = new Map(); // تخزين الإجابات (questionId -> {answer, type, timestamp})
        this.timer = null;
        this.timeLeft = 0;
        this.examStarted = false;
        this.monitoringInterval = null;
        this.lastResult = null;
        this.examStartTime = null;
        this.suspiciousActivities = [];
        this.autoSaveInterval = null;
        this.warningShown = {
            fiveMinutes: false,
            oneMinute: false,
            tenSeconds: false
        };
        console.log('📝 نظام الاختبارات جاهز');
    }

    /**
     * بدء اختبار
     * @param {string} examId - معرف الاختبار
     * @param {string} studentId - معرف الطالب
     * @returns {Promise<Object>} نتيجة العملية
     */
    async startExam(examId, studentId) {
        try {
            const exam = await db.get('exams', examId);
            if (!exam) throw new Error('الاختبار غير موجود');

            // التحقق من الجدول الزمني
            if (exam.schedule && exam.schedule.startDate) {
                const now = new Date();
                const start = new Date(exam.schedule.startDate);
                const end = new Date(exam.schedule.endDate);
                
                if (now < start) throw new Error('لم يحن موعد الاختبار بعد');
                if (now > end) throw new Error('انتهى وقت الاختبار');
            }

            // التحقق من عدد المحاولات
            const canEnter = await auth.preventMultipleEntries(examId, studentId);
            if (!canEnter) throw new Error('لقد استنفذت عدد المحاولات المسموح به');

            // البحث عن جلسة غير مكتملة سابقة
            const incomplete = await auth.getIncompleteExamSession(studentId, examId);
            
            if (incomplete) {
                const startTime = new Date(incomplete.startTime);
                const now = new Date();
                const elapsedSeconds = Math.floor((now - startTime) / 1000);
                this.timeLeft = (exam.duration * 60) - elapsedSeconds;
                
                if (this.timeLeft <= 0) {
                    // انتهى الوقت، نعتبر الاختبار منتهياً
                    await this.submitExam(true);
                    throw new Error('انتهى وقت الاختبار');
                }
                
                // استعادة الإجابات السابقة
                if (incomplete.answers && Array.isArray(incomplete.answers)) {
                    this.answers = new Map(incomplete.answers);
                }
                this.examStartTime = startTime.toISOString();
            } else {
                this.timeLeft = exam.duration * 60;
                this.examStartTime = new Date().toISOString();
            }

            // تحميل الأسئلة
            const questions = await this.loadQuestions(examId);
            if (questions.length === 0) throw new Error('لا توجد أسئلة في هذا الاختبار');

            // إذا كان الاختبار عشوائيًا، نختار الأسئلة المطلوبة
            if (exam.randomSelection && exam.randomCount > 0) {
                this.questions = this.selectRandomQuestions(questions, exam.randomCount);
            } else {
                this.questions = questions.sort((a, b) => (a.order || 0) - (b.order || 0));
            }

            this.currentExam = exam;
            this.examStarted = true;
            auth.setExamStatus(true);

            // بدء المؤقت والمراقبة والحفظ التلقائي
            this.startTimer();
            this.startMonitoring();
            this.startAutoSave();

            // تسجيل بدء الاختبار
            await auth.logActivity('exam_start', { examId });

            return { success: true, exam: this.currentExam, questions: this.questions };
        } catch (error) {
            console.error('فشل بدء الاختبار:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * تحميل أسئلة الاختبار
     * @param {string} examId 
     * @returns {Promise<Array>}
     */
    async loadQuestions(examId) {
        return await db.getByIndex('questions', 'examId', examId);
    }

    /**
     * اختيار أسئلة عشوائية
     * @param {Array} questions 
     * @param {number} count 
     * @returns {Array}
     */
    selectRandomQuestions(questions, count) {
        const shuffled = [...questions].sort(() => 0.5 - Math.random());
        return shuffled.slice(0, Math.min(count, questions.length));
    }

    /**
     * بدء المؤقت
     */
    startTimer() {
        if (this.timer) clearInterval(this.timer);
        this.timer = setInterval(() => {
            this.timeLeft--;
            this.updateTimerDisplay();

            // تحذيرات الوقت
            if (this.timeLeft === 300 && !this.warningShown.fiveMinutes) {
                this.warningShown.fiveMinutes = true;
                this.showNotification('تبقى 5 دقائق على انتهاء الاختبار');
            } else if (this.timeLeft === 60 && !this.warningShown.oneMinute) {
                this.warningShown.oneMinute = true;
                this.showNotification('تبقى دقيقة واحدة فقط');
            } else if (this.timeLeft === 10 && !this.warningShown.tenSeconds) {
                this.warningShown.tenSeconds = true;
                this.showNotification('تبقى 10 ثوانٍ');
            }

            if (this.timeLeft <= 0) {
                this.endExam(true); // إنهاء تلقائي
            }
        }, 1000);
    }

    /**
     * تحديث عرض المؤقت
     */
    updateTimerDisplay() {
        const timerElement = document.getElementById('exam-timer');
        if (!timerElement) return;

        const minutes = Math.floor(this.timeLeft / 60);
        const seconds = this.timeLeft % 60;
        const formatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        timerElement.textContent = formatted;
        
        // تغيير اللون عند قرب النهاية
        if (this.timeLeft < 300) {
            timerElement.classList.add('warning');
        } else {
            timerElement.classList.remove('warning');
        }
    }

    /**
     * عرض إشعار للمستخدم
     * @param {string} message 
     */
    showNotification(message) {
        if (window.notifications) {
            notifications.showInAppNotification({
                title: 'تنبيه',
                body: message,
                icon: 'fa-clock'
            });
        } else {
            alert(message);
        }
    }

    /**
     * بدء المراقبة
     */
    startMonitoring() {
        this.monitoringInterval = setInterval(() => {
            this.checkSuspiciousActivity();
        }, 5000);
    }

    /**
     * التحقق من الأنشطة المشبوهة
     */
    async checkSuspiciousActivity() {
        if (document.hidden) {
            await this.logSuspiciousActivity('window_switch', { hidden: true });
        }
        if (!document.hasFocus()) {
            await this.logSuspiciousActivity('tab_switch', { hasFocus: false });
        }

        // التحقق من وجود نوافذ متعددة (محاولة)
        if (window.opener && !window.opener.closed) {
            await this.logSuspiciousActivity('multiple_windows', { opener: true });
        }
    }

    /**
     * تسجيل نشاط مشبوه
     * @param {string} type 
     * @param {Object} details 
     */
    async logSuspiciousActivity(type, details = {}) {
        const activity = {
            type,
            details,
            timestamp: new Date().toISOString(),
            timeLeft: this.timeLeft
        };
        this.suspiciousActivities.push(activity);
        
        await auth.logActivity('suspicious_activity', {
            examId: this.currentExam?.id,
            ...activity
        });

        // عرض تنبيه للمستخدم (اختياري)
        if (type === 'tab_switch' || type === 'window_switch') {
            this.showNotification('تم تسجيل محاولة التبديل بين التبويبات');
        }
    }

    /**
     * بدء الحفظ التلقائي كل 30 ثانية
     */
    startAutoSave() {
        this.autoSaveInterval = setInterval(() => {
            this.autoSave();
        }, 30000);
    }

    /**
     * حفظ الإجابة
     * @param {string} questionId 
     * @param {any} answer 
     * @param {string} type - نوع الإجابة (text, file, etc.)
     */
    async saveAnswer(questionId, answer, type = 'text') {
        this.answers.set(questionId, {
            answer,
            type,
            timestamp: new Date().toISOString()
        });
        
        // حفظ فوري في localStorage للطوارئ
        localStorage.setItem(`exam_${this.currentExam?.id}_answers`, 
            JSON.stringify(Array.from(this.answers.entries())));
    }

    /**
     * الحفظ التلقائي في قاعدة البيانات
     */
    async autoSave() {
        if (!this.currentExam || !auth.currentUser) return;
        
        try {
            const existing = await auth.getIncompleteExamSession(auth.currentUser.id, this.currentExam.id);
            const answersArray = Array.from(this.answers.entries());
            
            if (existing) {
                existing.answers = answersArray;
                existing.lastActivity = new Date().toISOString();
                await db.update('results', existing);
            } else {
                const result = {
                    id: db.generateUUID(),
                    studentId: auth.currentUser.id,
                    studentName: auth.currentUser.name,
                    examId: this.currentExam.id,
                    examTitle: this.currentExam.title,
                    answers: answersArray,
                    startTime: this.examStartTime,
                    completed: false,
                    deviceInfo: auth.getDeviceInfo(),
                    suspiciousActivities: this.suspiciousActivities
                };
                await db.add('results', result);
            }
            console.log('💾 تم الحفظ التلقائي في', new Date().toLocaleTimeString());
        } catch (error) {
            console.error('فشل الحفظ التلقائي:', error);
        }
    }

    /**
     * تقديم الاختبار
     * @param {boolean} auto - هل هو تقديم تلقائي؟
     * @returns {Promise<Object>}
     */
    async submitExam(auto = false) {
        if (!auto) {
            if (!confirm('هل أنت متأكد من إنهاء الاختبار؟ لا يمكنك العودة بعد التقديم.')) {
                return { success: false, cancelled: true };
            }
        }

        try {
            // إيقاف المؤقت والمراقبة
            this.stopAllIntervals();

            // حساب النتيجة
            const result = await this.calculateResult();

            // إنشاء سجل النتيجة
            const examResult = {
                id: db.generateUUID(),
                studentId: auth.currentUser.id,
                studentName: auth.currentUser.name,
                examId: this.currentExam.id,
                examTitle: this.currentExam.title,
                answers: Array.from(this.answers.entries()),
                score: result.score,
                totalScore: result.total,
                percentage: result.percentage,
                startTime: this.examStartTime,
                endTime: new Date().toISOString(),
                duration: Math.floor((new Date() - new Date(this.examStartTime)) / 1000),
                suspiciousActivities: this.suspiciousActivities,
                deviceInfo: auth.getDeviceInfo(),
                completed: true,
                autoSubmitted: auto
            };

            // حذف الجلسة غير المكتملة إن وجدت
            const incomplete = await auth.getIncompleteExamSession(auth.currentUser.id, this.currentExam.id);
            if (incomplete) {
                await db.delete('results', incomplete.id);
            }

            // إضافة النتيجة الجديدة
            await db.add('results', examResult);
            
            // مسح الإجابات المؤقتة
            localStorage.removeItem(`exam_${this.currentExam.id}_answers`);

            // تحديث حالة المستخدم
            auth.setExamStatus(false);
            this.lastResult = examResult;

            // تسجيل النشاط
            await auth.logActivity('exam_submit', { 
                examId: this.currentExam.id, 
                score: result.percentage,
                auto 
            });

            return { success: true, result: examResult };
        } catch (error) {
            console.error('فشل تقديم الاختبار:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * إيقاف جميع المؤقتات
     */
    stopAllIntervals() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
            this.monitoringInterval = null;
        }
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
            this.autoSaveInterval = null;
        }
        this.examStarted = false;
    }

    /**
     * حساب النتيجة
     * @returns {Promise<Object>}
     */
    async calculateResult() {
        let totalScore = 0;
        let earnedScore = 0;

        for (const question of this.questions) {
            const questionScore = question.score || 1;
            totalScore += questionScore;

            const answer = this.answers.get(question.id);
            if (!answer) continue;

            if (question.type === 'multiple_choice' || question.type === 'true_false') {
                if (answer.answer === question.correctAnswer) {
                    earnedScore += questionScore;
                }
            } else if (question.type === 'open') {
                // الأسئلة المفتوحة تحتاج تصحيح يدوي، نأخذ الدرجة المخزنة مؤقتاً إن وجدت
                earnedScore += answer.grade || 0;
            } else if (question.type === 'file_upload') {
                // ملف مرفق، يحتاج تصحيح يدوي
                earnedScore += answer.grade || 0;
            }
        }

        const percentage = totalScore > 0 ? (earnedScore / totalScore) * 100 : 0;
        return {
            score: earnedScore,
            total: totalScore,
            percentage: Math.round(percentage * 100) / 100
        };
    }

    /**
     * إنهاء الاختبار (عند انتهاء الوقت مثلاً)
     * @param {boolean} auto 
     */
    async endExam(auto = false) {
        if (auto) {
            this.showNotification('انتهى الوقت! سيتم تقديم الاختبار تلقائياً.');
        }
        await this.submitExam(auto);
    }

    /**
     * الحصول على نتائج اختبار معين
     * @param {string} examId 
     * @returns {Promise<Array>}
     */
    async getExamResults(examId) {
        return await db.getByIndex('results', 'examId', examId);
    }

    /**
     * توليد رابط دخول للاختبار
     * @param {string} examId 
     * @returns {Promise<string>}
     */
    async generateExamLink(examId) {
        const exam = await db.get('exams', examId);
        if (!exam) return null;

        const token = this.generateAccessToken();
        exam.links = exam.links || [];
        
        const expiresIn = exam.linkExpiryDays || 7;
        exam.links.push({
            token,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + expiresIn * 24 * 60 * 60 * 1000).toISOString(),
            usedBy: []
        });

        await db.update('exams', exam);
        return `${window.location.origin}/exam-system/pages/exam-access.html?token=${token}`;
    }

    /**
     * توليد رمز وصول عشوائي
     * @returns {string}
     */
    generateAccessToken() {
        return 'ex_' + db.generateUUID().replace(/-/g, '').substring(0, 16);
    }

    /**
     * التحقق من صحة رمز الوصول
     * @param {string} token 
     * @returns {Promise<Object>}
     */
    async validateExamToken(token) {
        const exams = await db.getAll('exams');
        for (const exam of exams) {
            const link = exam.links?.find(l => l.token === token);
            if (link) {
                const now = new Date();
                const expires = new Date(link.expiresAt);
                if (now > expires) {
                    return { valid: false, reason: 'انتهت صلاحية الرابط' };
                }
                return { 
                    valid: true, 
                    examId: exam.id, 
                    examTitle: exam.title,
                    examDuration: exam.duration,
                    token
                };
            }
        }
        return { valid: false, reason: 'رابط غير صالح' };
    }

    /**
     * تسجيل استخدام الرابط
     * @param {string} token 
     * @param {string} studentId 
     */
    async registerTokenUsage(token, studentId) {
        const exams = await db.getAll('exams');
        for (const exam of exams) {
            const link = exam.links?.find(l => l.token === token);
            if (link && !link.usedBy.includes(studentId)) {
                link.usedBy.push(studentId);
                await db.update('exams', exam);
                break;
            }
        }
    }

    /**
     * إعادة ضبط نظام الامتحان (للخروج)
     */
    reset() {
        this.stopAllIntervals();
        this.currentExam = null;
        this.questions = [];
        this.answers.clear();
        this.suspiciousActivities = [];
        this.warningShown = {
            fiveMinutes: false,
            oneMinute: false,
            tenSeconds: false
        };
        auth.setExamStatus(false);
    }
}

// إنشاء كائن عام لنظام الامتحانات
const examSystem = new ExamSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = examSystem;
}
