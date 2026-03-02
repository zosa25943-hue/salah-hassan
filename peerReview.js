class PeerReview {
    constructor() {
        this.reviews = []; // cache مؤقت
        console.log('👥 نظام مراجعة الأقران جاهز');
    }

    /**
     * تعيين مراجعات الأقران لاختبار معين (للمعلم)
     * @param {string} examId - معرف الاختبار
     * @param {Object} options - خيارات التوزيع (مثل عدد مراجعات لكل طالب)
     * @returns {Promise<Object>} نتيجة العملية
     */
    async assignPeerReviews(examId, options = {}) {
        try {
            const exam = await db.get('exams', examId);
            if (!exam) throw new Error('الاختبار غير موجود');

            // الحصول على جميع النتائج المكتملة لهذا الاختبار
            const results = await db.getByIndex('results', 'examId', examId);
            const completedResults = results.filter(r => r.completed);

            if (completedResults.length < 2) {
                throw new Error('عدد النتائج المكتملة أقل من 2، لا يمكن توزيع مراجعات');
            }

            // الحصول على الأسئلة المفتوحة (التي تحتاج مراجعة)
            const questions = await db.getByIndex('questions', 'examId', examId);
            const openQuestions = questions.filter(q => q.type === 'open' || q.type === 'file_upload');

            if (openQuestions.length === 0) {
                throw new Error('لا توجد أسئلة مفتوحة تحتاج مراجعة');
            }

            const studentIds = completedResults.map(r => r.studentId);
            const reviewsPerStudent = options.reviewsPerStudent || 2; // عدد المراجعات لكل طالب

            // خلط القائمة لتوزيع عشوائي
            const shuffled = this.shuffleArray([...studentIds]);

            // إنشاء مهام المراجعة
            const reviewTasks = [];
            const usedPairs = new Set(); // لمنع التكرار (مراجع-مراجَع)

            for (let i = 0; i < shuffled.length; i++) {
                const reviewerId = shuffled[i];
                let assigned = 0;

                // نختار مراجَعين مختلفين
                for (let j = 0; j < shuffled.length && assigned < reviewsPerStudent; j++) {
                    if (i === j) continue; // لا يراجع نفسه
                    const revieweeId = shuffled[j];
                    const pairKey = `${reviewerId}-${revieweeId}`;
                    if (!usedPairs.has(pairKey)) {
                        usedPairs.add(pairKey);
                        assigned++;

                        // إنشاء مهمة لكل سؤال مفتوح على حدة (أو يمكن دمجها)
                        for (const question of openQuestions) {
                            const reviewTask = {
                                id: db.generateUUID(),
                                examId,
                                reviewerId,
                                revieweeId,
                                questionId: question.id,
                                questionText: question.text,
                                maxScore: question.score || 1,
                                status: 'pending', // pending, submitted, late
                                assignedAt: new Date().toISOString(),
                                deadline: options.deadline || null,
                                submittedAt: null,
                                score: null,
                                comment: ''
                            };
                            reviewTasks.push(reviewTask);
                        }
                    }
                }
            }

            // حفظ جميع المهام في قاعدة البيانات
            for (const task of reviewTasks) {
                await db.add('peer_reviews', task);
            }

            await auth.logActivity('assign_peer_reviews', { examId, count: reviewTasks.length });

            return { success: true, count: reviewTasks.length };
        } catch (error) {
            console.error('فشل تعيين مراجعات الأقران:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * خلط مصفوفة (خوارزمية فيشر-ياتس)
     * @param {Array} array 
     * @returns {Array}
     */
    shuffleArray(array) {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    /**
     * الحصول على مراجعات معلقة لطالب معين (كمراجع)
     * @param {string} studentId 
     * @param {string} examId - اختياري
     * @returns {Promise<Array>}
     */
    async getPendingReviewsForReviewer(studentId, examId = null) {
        let reviews = await db.getByIndex('peer_reviews', 'reviewerId', studentId);
        reviews = reviews.filter(r => r.status === 'pending');
        if (examId) {
            reviews = reviews.filter(r => r.examId === examId);
        }
        return reviews;
    }

    /**
     * الحصول على مراجعات معلقة لطالب معين (كمراجَع)
     * @param {string} studentId 
     * @param {string} examId 
     * @returns {Promise<Array>}
     */
    async getPendingReviewsForReviewee(studentId, examId = null) {
        let reviews = await db.getByIndex('peer_reviews', 'revieweeId', studentId);
        reviews = reviews.filter(r => r.status === 'pending');
        if (examId) {
            reviews = reviews.filter(r => r.examId === examId);
        }
        return reviews;
    }

    /**
     * تقديم مراجعة
     * @param {string} reviewId 
     * @param {Object} data - { score, comment }
     * @returns {Promise<Object>}
     */
    async submitReview(reviewId, data) {
        try {
            const review = await db.get('peer_reviews', reviewId);
            if (!review) throw new Error('المراجعة غير موجودة');
            if (review.status !== 'pending') throw new Error('تم تقديم هذه المراجعة مسبقاً');

            review.score = parseFloat(data.score) || 0;
            review.comment = data.comment || '';
            review.status = 'submitted';
            review.submittedAt = new Date().toISOString();

            await db.update('peer_reviews', review);

            // التحقق مما إذا كانت جميع مراجعات هذا الطالب قد اكتملت
            await this.checkReviewCompletion(review.reviewerId, review.examId);

            await auth.logActivity('submit_peer_review', { reviewId });

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * التحقق مما إذا كان المراجع قد أكمل جميع مراجعاته
     * @param {string} reviewerId 
     * @param {string} examId 
     */
    async checkReviewCompletion(reviewerId, examId) {
        const pending = await this.getPendingReviewsForReviewer(reviewerId, examId);
        if (pending.length === 0) {
            // جميع المراجعات مكتملة، يمكن إرسال إشعار أو تحديث حالة
            if (window.notifications) {
                await notifications.sendToUser(reviewerId, {
                    title: 'اكتملت مراجعاتك',
                    body: 'لقد أكملت جميع مراجعات الأقران المطلوبة.',
                    icon: 'fa-check-circle'
                });
            }
        }
    }

    /**
     * حساب درجة الطالب في اختبار بناءً على مراجعات الأقران
     * (عادة تُدمج مع درجة المعلم)
     * @param {string} studentId 
     * @param {string} examId 
     * @returns {Promise<Object>}
     */
    async calculatePeerScore(studentId, examId) {
        // الحصول على جميع المراجعات التي تلقاها الطالب (كمراجَع)
        const reviews = await db.getByIndex('peer_reviews', 'revieweeId', studentId);
        const examReviews = reviews.filter(r => r.examId === examId && r.status === 'submitted');

        if (examReviews.length === 0) {
            return { average: null, count: 0 };
        }

        // تجميع الدرجات لكل سؤال
        const questionScores = {};
        for (const rev of examReviews) {
            if (!questionScores[rev.questionId]) {
                questionScores[rev.questionId] = [];
            }
            questionScores[rev.questionId].push(rev.score);
        }

        // حساب متوسط كل سؤال
        const averages = {};
        for (const [qId, scores] of Object.entries(questionScores)) {
            const sum = scores.reduce((a, b) => a + b, 0);
            averages[qId] = sum / scores.length;
        }

        // حساب متوسط عام
        const allScores = examReviews.map(r => r.score);
        const totalAverage = allScores.reduce((a, b) => a + b, 0) / allScores.length;

        return {
            totalAverage,
            byQuestion: averages,
            count: examReviews.length
        };
    }

    /**
     * الحصول على إحصائيات المراجعات لاختبار معين (للمعلم)
     * @param {string} examId 
     * @returns {Promise<Object>}
     */
    async getReviewStats(examId) {
        const reviews = await db.getByIndex('peer_reviews', 'examId', examId);
        const total = reviews.length;
        const submitted = reviews.filter(r => r.status === 'submitted').length;
        const pending = reviews.filter(r => r.status === 'pending').length;

        // تجميع حسب المراجع
        const reviewerStats = {};
        for (const rev of reviews) {
            if (!reviewerStats[rev.reviewerId]) {
                reviewerStats[rev.reviewerId] = { total: 0, submitted: 0 };
            }
            reviewerStats[rev.reviewerId].total++;
            if (rev.status === 'submitted') reviewerStats[rev.reviewerId].submitted++;
        }

        return {
            examId,
            totalReviews: total,
            submitted,
            pending,
            completionRate: total > 0 ? (submitted / total) * 100 : 0,
            reviewerStats
        };
    }

    /**
     * تذكير الطلاب بالمراجعات المعلقة
     * @param {string} examId 
     */
    async sendReminders(examId) {
        const reviews = await db.getByIndex('peer_reviews', 'examId', examId);
        const pendingByReviewer = {};

        for (const rev of reviews) {
            if (rev.status === 'pending') {
                if (!pendingByReviewer[rev.reviewerId]) {
                    pendingByReviewer[rev.reviewerId] = 0;
                }
                pendingByReviewer[rev.reviewerId]++;
            }
        }

        for (const [reviewerId, count] of Object.entries(pendingByReviewer)) {
            if (window.notifications) {
                await notifications.sendToUser(reviewerId, {
                    title: 'تذكير بمراجعات الأقران',
                    body: `لا يزال لديك ${count} مراجعة معلقة. يرجى إكمالها في أقرب وقت.`,
                    icon: 'fa-clock',
                    data: { examId }
                });
            }
        }
    }

    /**
     * حذف مراجعة (للمشرف)
     * @param {string} reviewId 
     */
    async deleteReview(reviewId) {
        await db.delete('peer_reviews', reviewId);
    }

    /**
     * حذف جميع مراجعات اختبار (للمشرف)
     * @param {string} examId 
     */
    async deleteReviewsForExam(examId) {
        const reviews = await db.getByIndex('peer_reviews', 'examId', examId);
        for (const rev of reviews) {
            await db.delete('peer_reviews', rev.id);
        }
    }
}

// إنشاء كائن عام لمراجعة الأقران
const peerReview = new PeerReview();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = peerReview;
}
