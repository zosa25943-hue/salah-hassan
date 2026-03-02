class AdaptiveLearning {
    constructor() {
        this.recommendations = [];
        this.difficultyLevels = ['سهل', 'متوسط', 'صعب'];
        this.studentModel = new Map(); // تخزين نموذج الطالب (نقاط القوة والضعف)
        console.log('🧠 نظام التعلم التكيفي جاهز');
    }

    /**
     * تحليل أداء الطالب عبر جميع نتائجه السابقة
     * @param {string} studentId - معرف الطالب
     * @returns {Promise<Object>} نموذج الطالب المحلل
     */
    async analyzeStudentPerformance(studentId) {
        const results = await db.getByIndex('results', 'studentId', studentId);
        if (results.length === 0) {
            return { message: 'لا توجد نتائج سابقة للطالب' };
        }

        // تجميع الإحصائيات حسب المادة/الدورة
        const stats = {
            totalExams: results.length,
            completedExams: results.filter(r => r.completed).length,
            averageScore: 0,
            bestScore: 0,
            worstScore: 100,
            byCourse: {},
            byQuestionType: {
                multiple_choice: { total: 0, correct: 0 },
                true_false: { total: 0, correct: 0 },
                open: { total: 0, averageGrade: 0 }
            },
            weakTopics: [],
            strongTopics: []
        };

        let totalScore = 0;
        const courseScores = {};

        for (const result of results) {
            if (!result.completed) continue;

            const score = result.percentage || 0;
            totalScore += score;
            stats.bestScore = Math.max(stats.bestScore, score);
            stats.worstScore = Math.min(stats.worstScore, score);

            // تحليل حسب الدورة
            const exam = await db.get('exams', result.examId);
            if (exam) {
                const course = exam.course || 'غير محدد';
                if (!courseScores[course]) {
                    courseScores[course] = { total: 0, count: 0 };
                }
                courseScores[course].total += score;
                courseScores[course].count++;
            }

            // تحليل حسب نوع السؤال
            if (result.answers) {
                for (const [qId, ans] of result.answers) {
                    const question = await db.get('questions', qId);
                    if (!question) continue;

                    const type = question.type;
                    if (type === 'multiple_choice' || type === 'true_false') {
                        stats.byQuestionType[type].total++;
                        if (ans.answer === question.correctAnswer) {
                            stats.byQuestionType[type].correct++;
                        }
                    } else if (type === 'open') {
                        stats.byQuestionType.open.total++;
                        stats.byQuestionType.open.averageGrade += ans.grade || 0;
                    }
                }
            }
        }

        // حساب المتوسطات
        stats.averageScore = totalScore / stats.completedExams;

        // متوسط درجات كل دورة
        for (const [course, data] of Object.entries(courseScores)) {
            stats.byCourse[course] = data.total / data.count;
            if (stats.byCourse[course] >= 70) {
                stats.strongTopics.push(course);
            } else if (stats.byCourse[course] < 50) {
                stats.weakTopics.push(course);
            }
        }

        // متوسط درجات الأسئلة المفتوحة
        if (stats.byQuestionType.open.total > 0) {
            stats.byQuestionType.open.averageGrade /= stats.byQuestionType.open.total;
        }

        // حساب نسب النجاح حسب النوع
        for (const type of ['multiple_choice', 'true_false']) {
            const t = stats.byQuestionType[type];
            if (t.total > 0) {
                t.percentage = (t.correct / t.total) * 100;
            }
        }

        this.studentModel.set(studentId, stats);
        return stats;
    }

    /**
     * توليد توصيات مخصصة للطالب بناءً على تحليل أدائه
     * @param {string} studentId 
     * @returns {Promise<Array>} مصفوفة من التوصيات
     */
    async generateRecommendations(studentId) {
        const stats = await this.analyzeStudentPerformance(studentId);
        const recommendations = [];

        // توصيات بناءً على المواد الضعيفة
        for (const topic of stats.weakTopics || []) {
            recommendations.push({
                type: 'weak_topic',
                title: `تحسين في ${topic}`,
                description: `تحتاج إلى مزيد من التدريب في مادة ${topic}. متوسط درجاتك الحالي: ${stats.byCourse[topic]?.toFixed(2)}%`,
                priority: 'high',
                actions: [
                    { type: 'practice', label: 'تدريبات إضافية', target: topic },
                    { type: 'resources', label: 'مصادر تعليمية', target: topic }
                ]
            });
        }

        // توصيات بناءً على نوع الأسئلة
        if (stats.byQuestionType.multiple_choice.percentage < 60) {
            recommendations.push({
                type: 'question_type',
                title: 'تحسين مهارات الاختيار من متعدد',
                description: 'نسبة إجاباتك الصحيحة في أسئلة الاختيار من متعدد منخفضة. حاول التركيز على فهم الخيارات.',
                priority: 'medium',
                actions: [
                    { type: 'tips', label: 'نصائح لحل الاختيارات', target: 'multiple_choice' }
                ]
            });
        }

        if (stats.byQuestionType.true_false.percentage < 60) {
            recommendations.push({
                type: 'question_type',
                title: 'تحسين مهارات صح/خطأ',
                description: 'أسئلة صح/خطأ تحتاج إلى دقة في القراءة. تدرب على تحديد التفاصيل الدقيقة.',
                priority: 'medium',
                actions: [
                    { type: 'tips', label: 'نصائح لحل صح/خطأ', target: 'true_false' }
                ]
            });
        }

        // توصية عامة بناءً على المعدل
        if (stats.averageScore < 50) {
            recommendations.push({
                type: 'general',
                title: 'بداية قوية',
                description: 'معدلك العام يحتاج إلى تحسين. ننصح بالبدء بمراجعة الأساسيات والتدرب على اختبارات بسيطة.',
                priority: 'high',
                actions: [
                    { type: 'basic_course', label: 'دورة أساسيات', target: 'basics' }
                ]
            });
        } else if (stats.averageScore >= 80) {
            recommendations.push({
                type: 'general',
                title: 'متفوق! حافظ على مستواك',
                description: 'أداؤك ممتاز. يمكنك التحدي باختبارات متقدمة أو مساعدة زملائك.',
                priority: 'low',
                actions: [
                    { type: 'advanced', label: 'اختبارات متقدمة', target: 'advanced' },
                    { type: 'mentor', label: 'كن مرشداً', target: 'mentor' }
                ]
            });
        }

        // توصية بمراجعة الأخطاء
        recommendations.push({
            type: 'review',
            title: 'مراجعة الأخطاء السابقة',
            description: 'مراجعة إجاباتك الخاطئة تساعد على تفاديها مستقبلاً.',
            priority: 'medium',
            actions: [
                { type: 'review', label: 'مراجعة الأخطاء', target: 'mistakes' }
            ]
        });

        this.recommendations = recommendations;
        return recommendations;
    }

    /**
     * البحث عن اختبارات مشابهة لاختبار معين ولكن بمستوى صعوبة مختلف
     * @param {Object} exam - كائن الاختبار
     * @param {string} difficulty - المستوى المطلوب (أسهل، أصعب)
     * @returns {Promise<Array>} قائمة بالاختبارات المقترحة
     */
    async findSimilarExams(exam, difficulty) {
        const allExams = await db.getAll('exams');
        const similar = allExams.filter(e => 
            e.college === exam.college && 
            e.course === exam.course && 
            e.id !== exam.id &&
            e.status === 'published'
        );

        // هنا يمكن إضافة منطق لتحديد مستوى الصعوبة بناءً على متوسط نتائج الطلاب
        // حالياً نرجع تشابه عشوائي
        return similar.slice(0, 5);
    }

    /**
     * توليد خطة دراسية مخصصة للطالب
     * @param {string} studentId 
     * @returns {Promise<Object>} خطة دراسية
     */
    async generateStudyPlan(studentId) {
        const stats = await this.analyzeStudentPerformance(studentId);
        const recommendations = await this.generateRecommendations(studentId);

        const plan = {
            studentId,
            generatedAt: new Date().toISOString(),
            basedOn: stats,
            recommendations: recommendations,
            schedule: []
        };

        // إنشاء جدول زمني مقترح (أيام الأسبوع)
        const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
        let dayIndex = 0;

        for (const topic of stats.weakTopics || []) {
            if (dayIndex >= days.length) dayIndex = 0;
            plan.schedule.push({
                day: days[dayIndex++],
                topic: topic,
                duration: 60, // دقيقة
                type: 'study',
                description: `مراجعة ${topic} وحل تدريبات`
            });
        }

        // إضافة جلسات تدريب على أنواع الأسئلة
        if (stats.byQuestionType.multiple_choice.percentage < 70) {
            if (dayIndex >= days.length) dayIndex = 0;
            plan.schedule.push({
                day: days[dayIndex++],
                topic: 'أسئلة اختيار من متعدد',
                duration: 45,
                type: 'practice',
                description: 'حل مجموعة من أسئلة الاختيار من متعدد'
            });
        }

        // إضافة اختبارات تجريبية
        if (dayIndex >= days.length) dayIndex = 0;
        plan.schedule.push({
            day: days[dayIndex++],
            topic: 'اختبار تجريبي شامل',
            duration: 90,
            type: 'exam',
            description: 'تطبيق اختبار كامل لقياس التقدم'
        });

        return plan;
    }

    /**
     * تقدير مستوى صعوبة سؤال بناءً على إحصائيات سابقة
     * @param {string} questionId 
     * @returns {Promise<string>} مستوى الصعوبة (سهل، متوسط، صعب)
     */
    async getQuestionDifficulty(questionId) {
        const question = await db.get('questions', questionId);
        if (!question) return 'متوسط';

        // البحث في جميع النتائج التي تحتوي هذا السؤال
        const results = await db.getAll('results');
        let correct = 0;
        let total = 0;

        for (const result of results) {
            if (!result.completed) continue;
            const answer = result.answers?.find(a => a[0] === questionId);
            if (answer) {
                total++;
                if (question.type === 'multiple_choice' || question.type === 'true_false') {
                    if (answer[1].answer === question.correctAnswer) correct++;
                }
            }
        }

        if (total === 0) return 'متوسط';
        const ratio = correct / total;
        if (ratio >= 0.7) return 'سهل';
        if (ratio >= 0.4) return 'متوسط';
        return 'صعب';
    }

    /**
     * الحصول على السؤال التالي بشكل تكيفي بناءً على أداء الطالب في السؤال الحالي
     * @param {string} currentQuestionId 
     * @param {boolean} isCorrect - هل أجاب الطالب إجابة صحيحة؟
     * @param {string} examId 
     * @returns {Promise<Object>} السؤال التالي أو null
     */
    async getNextQuestionAdaptive(currentQuestionId, isCorrect, examId) {
        const questions = await db.getByIndex('questions', 'examId', examId);
        const currentIndex = questions.findIndex(q => q.id === currentQuestionId);
        if (currentIndex === -1 || currentIndex === questions.length - 1) return null;

        let nextIndex = currentIndex + 1;
        const currentDifficulty = await this.getQuestionDifficulty(currentQuestionId);

        // إذا كانت الإجابة صحيحة، ننتقل لسؤال أصعب قليلاً
        if (isCorrect) {
            for (let i = currentIndex + 1; i < questions.length; i++) {
                const diff = await this.getQuestionDifficulty(questions[i].id);
                if (diff === 'صعب' || (diff === 'متوسط' && currentDifficulty === 'سهل')) {
                    nextIndex = i;
                    break;
                }
            }
        } else {
            // إذا كانت الإجابة خاطئة، ننتقل لسؤال أسهل
            for (let i = currentIndex + 1; i < questions.length; i++) {
                const diff = await this.getQuestionDifficulty(questions[i].id);
                if (diff === 'سهل' || (diff === 'متوسط' && currentDifficulty === 'صعب')) {
                    nextIndex = i;
                    break;
                }
            }
        }

        return questions[nextIndex];
    }

    /**
     * تقدير مستوى الطالب الكلي (مبتدئ، متوسط، متقدم)
     * @param {string} studentId 
     * @returns {Promise<string>}
     */
    async estimateStudentLevel(studentId) {
        const stats = await this.analyzeStudentPerformance(studentId);
        const avg = stats.averageScore || 0;
        if (avg >= 80) return 'متقدم';
        if (avg >= 50) return 'متوسط';
        return 'مبتدئ';
    }

    /**
     * الحصول على مصادر تعليمية مقترحة بناءً على نقاط الضعف
     * @param {string} studentId 
     * @returns {Promise<Array>}
     */
    async getRecommendedResources(studentId) {
        const stats = await this.analyzeStudentPerformance(studentId);
        const resources = [];

        for (const topic of stats.weakTopics || []) {
            const res = await db.getByIndex('resources', 'course', topic);
            resources.push(...res);
        }

        return resources.slice(0, 10);
    }
}

// إنشاء كائن عام للتعلم التكيفي
const adaptive = new AdaptiveLearning();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = adaptive;
}
