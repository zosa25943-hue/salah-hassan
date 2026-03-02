class OralExamSystem {
    constructor() {
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.recordingStream = null;
        this.isRecording = false;
        this.currentQuestionId = null;
        this.currentExamId = null;
        this.currentStudentId = null;
        console.log('🎤 نظام الاختبارات الشفهية جاهز');
    }

    /**
     * طلب إذن الوصول إلى الكاميرا والميكروفون
     * @param {Object} constraints - إعدادات الوسائط (صوت فقط أو فيديو)
     * @returns {Promise<MediaStream>}
     */
    async requestMediaPermissions(constraints = { audio: true, video: true }) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            return stream;
        } catch (err) {
            console.error('فشل الوصول إلى الوسائط:', err);
            throw new Error('لا يمكن الوصول إلى الكاميرا أو الميكروفون. تأكد من منح الأذونات.');
        }
    }

    /**
     * بدء التسجيل لسؤال معين
     * @param {string} examId - معرف الاختبار
     * @param {string} questionId - معرف السؤال
     * @param {string} studentId - معرف الطالب
     * @param {Object} options - خيارات (صوت فقط أو فيديو)
     * @returns {Promise<boolean>}
     */
    async startRecording(examId, questionId, studentId, options = { audio: true, video: false }) {
        try {
            if (this.isRecording) {
                throw new Error('يوجد تسجيل قيد التنفيذ بالفعل');
            }

            this.recordingStream = await this.requestMediaPermissions(options);
            // تحديد نوع MIME المناسب
            const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') 
                ? 'video/webm;codecs=vp9,opus'
                : (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus') 
                    ? 'video/webm;codecs=vp8,opus' 
                    : 'video/webm');

            this.mediaRecorder = new MediaRecorder(this.recordingStream, {
                mimeType: mimeType
            });

            this.recordedChunks = [];
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordedChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                this.saveRecording(examId, questionId, studentId);
            };

            this.mediaRecorder.start();
            this.isRecording = true;
            this.currentExamId = examId;
            this.currentQuestionId = questionId;
            this.currentStudentId = studentId;

            return true;
        } catch (err) {
            console.error('فشل بدء التسجيل:', err);
            throw err;
        }
    }

    /**
     * إيقاف التسجيل الحالي
     */
    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.recordingStream.getTracks().forEach(track => track.stop()); // إيقاف جميع المسارات
            this.isRecording = false;
        }
    }

    /**
     * حفظ التسجيل في قاعدة البيانات
     * @param {string} examId 
     * @param {string} questionId 
     * @param {string} studentId 
     */
    async saveRecording(examId, questionId, studentId) {
        if (this.recordedChunks.length === 0) {
            console.warn('لا توجد بيانات مسجلة');
            return;
        }

        const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
        const reader = new FileReader();

        reader.onload = async () => {
            try {
                const base64Data = reader.result.split(',')[1]; // إزالة رأس البيانات
                const oralResponse = {
                    id: db.generateUUID(),
                    examId,
                    questionId,
                    studentId,
                    recording: base64Data,
                    mimeType: 'video/webm',
                    duration: this.calculateDuration(), // يمكن تحسينها لاحقاً
                    createdAt: new Date().toISOString(),
                    graded: false,
                    score: null,
                    comment: ''
                };

                await db.add('oral_responses', oralResponse);

                // إشعار الطالب بأن التسجيل تم حفظه
                if (window.notifications) {
                    notifications.showInAppNotification({
                        title: 'تم حفظ التسجيل',
                        body: 'تم حفظ إجابتك الشفهية بنجاح',
                        icon: 'fa-check-circle'
                    });
                }

                await auth.logActivity('oral_response_saved', { examId, questionId });
            } catch (err) {
                console.error('فشل حفظ التسجيل:', err);
            }
        };

        reader.readAsDataURL(blob);
    }

    /**
     * حساب مدة التسجيل (تقريبية)
     * @returns {number} المدة بالثواني
     */
    calculateDuration() {
        // يمكن تحسينها باستخدام performance.now في بداية ونهاية التسجيل
        return 0;
    }

    /**
     * تشغيل تسجيل معين
     * @param {string} responseId - معرف الرد
     * @param {HTMLElement} container - عنصر HTML لوضع عنصر الفيديو/الصوت
     */
    async playRecording(responseId, container) {
        try {
            const response = await db.get('oral_responses', responseId);
            if (!response) throw new Error('التسجيل غير موجود');

            // إنشاء عنصر وسائط مناسب
            const mediaElement = response.mimeType.startsWith('audio') 
                ? document.createElement('audio') 
                : document.createElement('video');

            mediaElement.src = `data:${response.mimeType};base64,${response.recording}`;
            mediaElement.controls = true;
            mediaElement.style.maxWidth = '100%';
            mediaElement.style.maxHeight = '400px';

            container.innerHTML = ''; // تنظيف
            container.appendChild(mediaElement);
            mediaElement.play().catch(e => console.warn('تعذر التشغيل التلقائي', e));
        } catch (err) {
            console.error('فشل تشغيل التسجيل:', err);
            container.innerHTML = `<p class="error">${err.message}</p>`;
        }
    }

    /**
     * الحصول على جميع الردود الشفهية لاختبار معين
     * @param {string} examId 
     * @returns {Promise<Array>}
     */
    async getResponsesByExam(examId) {
        return await db.getByIndex('oral_responses', 'examId', examId);
    }

    /**
     * الحصول على ردود طالب معين
     * @param {string} studentId 
     * @returns {Promise<Array>}
     */
    async getResponsesByStudent(studentId) {
        return await db.getByIndex('oral_responses', 'studentId', studentId);
    }

    /**
     * الحصول على ردود لسؤال معين
     * @param {string} questionId 
     * @returns {Promise<Array>}
     */
    async getResponsesByQuestion(questionId) {
        return await db.getByIndex('oral_responses', 'questionId', questionId);
    }

    /**
     * تصحيح رد شفهي (إعطاء درجة وتعليق)
     * @param {string} responseId 
     * @param {number} score 
     * @param {string} comment 
     * @returns {Promise<Object>}
     */
    async gradeResponse(responseId, score, comment = '') {
        try {
            const response = await db.get('oral_responses', responseId);
            if (!response) throw new Error('الرد غير موجود');

            response.score = parseFloat(score);
            response.comment = comment;
            response.graded = true;
            response.gradedAt = new Date().toISOString();

            await db.update('oral_responses', response);

            // تحديث نتيجة الطالب في الاختبار إذا لزم الأمر
            await this.updateStudentExamScore(response.examId, response.studentId);

            await auth.logActivity('grade_oral_response', { responseId, score });

            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    }

    /**
     * تحديث درجة الطالب في الاختبار بناءً على الدرجات الشفهية (إذا كان الاختبار يمزج بين أنواع)
     * @param {string} examId 
     * @param {string} studentId 
     */
    async updateStudentExamScore(examId, studentId) {
        // الحصول على نتيجة الطالب في هذا الاختبار
        const results = await db.getByIndex('results', 'studentId', studentId);
        const examResult = results.find(r => r.examId === examId && r.completed);
        if (!examResult) return;

        // الحصول على جميع الردود الشفهية للطالب لهذا الاختبار
        const oralResponses = await this.getResponsesByStudent(studentId);
        const examOralResponses = oralResponses.filter(r => r.examId === examId && r.graded);

        if (examOralResponses.length === 0) return;

        // حساب متوسط الدرجات الشفهية (يمكن تخصيص الوزن)
        const totalOralScore = examOralResponses.reduce((sum, r) => sum + (r.score || 0), 0);
        const avgOralScore = totalOralScore / examOralResponses.length;

        // دمج مع الدرجة الموجودة (إذا كان هناك أسئلة أخرى)
        // هنا نفترض أن الدرجة الشفهية تضاف كسؤال منفصل
        // يمكن تطويرها لاحقاً حسب متطلبات النظام
        console.log(`متوسط الدرجات الشفهية للطالب ${studentId}: ${avgOralScore}`);
    }

    /**
     * حذف رد شفهي (للمعلم/المشرف)
     * @param {string} responseId 
     */
    async deleteResponse(responseId) {
        await db.delete('oral_responses', responseId);
    }

    /**
     * حذف جميع ردود اختبار معين
     * @param {string} examId 
     */
    async deleteResponsesForExam(examId) {
        const responses = await this.getResponsesByExam(examId);
        for (const res of responses) {
            await db.delete('oral_responses', res.id);
        }
    }

    /**
     * تصدير ردود اختبار معين إلى ملف JSON (للمعلم)
     * @param {string} examId 
     */
    async exportResponses(examId) {
        const responses = await this.getResponsesByExam(examId);
        const dataStr = JSON.stringify(responses, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `oral_responses_${examId}_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    /**
     * التحقق من دعم المتصفح للتسجيل
     * @returns {boolean}
     */
    isSupported() {
        return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }
}

// إنشاء كائن عام للاختبارات الشفهية
const oralExam = new OralExamSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = oralExam;
}
