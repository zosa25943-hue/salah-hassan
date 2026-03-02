class TeacherSystem {
    constructor() {
        this.currentTeacher = null;
        this.tempMediaStore = new Map(); // للتخزين المؤقت للوسائط أثناء إنشاء الأسئلة
        console.log('👨‍🏫 نظام المعلم جاهز');
    }

    /**
     * تعيين المعلم الحالي (يُستدعى بعد تسجيل الدخول)
     * @param {Object} teacher 
     */
    setCurrentTeacher(teacher) {
        this.currentTeacher = teacher;
    }

    // ==============================
    // إدارة الاختبارات
    // ==============================

    /**
     * إنشاء اختبار جديد
     * @param {Object} examData - بيانات الاختبار
     * @returns {Promise<Object>} نتيجة العملية ومعرف الاختبار
     */
    async createExam(examData) {
        try {
            if (!examData.title) throw new Error('عنوان الاختبار مطلوب');
            if (!examData.duration || examData.duration < 1) throw new Error('المدة يجب أن تكون دقيقة على الأقل');

            const exam = {
                id: db.generateUUID(),
                ...examData,
                teacherId: auth.currentUser.id,
                teacherName: auth.currentUser.name,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                status: examData.status || 'draft', // draft, published, archived, deleted
                code: this.generateExamCode(),
                questions: [], // معرفات الأسئلة
                participants: [], // الطلاب الذين دخلوا
                results: [], // معرفات النتائج
                links: [],
                randomSelection: examData.randomSelection || false,
                randomCount: examData.randomCount || 0,
                shuffleQuestions: examData.shuffleQuestions || false,
                showResultsImmediately: examData.showResultsImmediately || false,
                allowReview: examData.allowReview || true,
                maxAttempts: examData.maxAttempts || 1,
                passingScore: examData.passingScore || 50,
                college: examData.college || null,
                course: examData.course || null,
                description: examData.description || '',
                instructions: examData.instructions || '',
                schedule: examData.schedule || null,
                tags: examData.tags || []
            };

            await db.add('exams', exam);
            await auth.logActivity('create_exam', { examId: exam.id, examTitle: exam.title });

            return { success: true, examId: exam.id, examCode: exam.code };
        } catch (error) {
            console.error('فشل إنشاء الاختبار:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * تحديث بيانات اختبار
     * @param {string} examId 
     * @param {Object} updates 
     * @returns {Promise<Object>}
     */
    async updateExam(examId, updates) {
        try {
            const exam = await db.get('exams', examId);
            if (!exam) throw new Error('الاختبار غير موجود');
            
            if (exam.teacherId !== auth.currentUser.id) {
                throw new Error('لا تملك صلاحية تعديل هذا الاختبار');
            }

            const updatedExam = {
                ...exam,
                ...updates,
                updatedAt: new Date().toISOString()
            };

            await db.update('exams', updatedExam);
            await auth.logActivity('update_exam', { examId });

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * حذف اختبار (نقل إلى الأرشيف أو حذف فعلي)
     * @param {string} examId 
     * @param {boolean} permanent - حذف نهائي؟
     * @returns {Promise<Object>}
     */
    async deleteExam(examId, permanent = false) {
        try {
            const exam = await db.get('exams', examId);
            if (!exam) throw new Error('الاختبار غير موجود');
            
            if (exam.teacherId !== auth.currentUser.id) {
                throw new Error('لا تملك صلاحية حذف هذا الاختبار');
            }

            if (permanent) {
                const questions = await db.getByIndex('questions', 'examId', examId);
                for (const q of questions) {
                    await db.delete('questions', q.id);
                }
                await db.delete('exams', examId);
            } else {
                exam.status = 'deleted';
                exam.updatedAt = new Date().toISOString();
                await db.update('exams', exam);
            }

            await auth.logActivity('delete_exam', { examId, permanent });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * توليد رمز فريد للاختبار
     * @returns {string}
     */
    generateExamCode() {
        const prefix = 'EXM';
        const random = Math.random().toString(36).substring(2, 8).toUpperCase();
        const timestamp = Date.now().toString().slice(-4);
        return `${prefix}-${random}-${timestamp}`;
    }

    /**
     * جلب اختبارات المعلم الحالي
     * @param {Object} filters - فلترة (status, college, etc.)
     * @returns {Promise<Array>}
     */
    async getMyExams(filters = {}) {
        const allExams = await db.getByIndex('exams', 'teacherId', auth.currentUser.id);
        let filtered = allExams;

        if (filters.status) filtered = filtered.filter(e => e.status === filters.status);
        if (filters.college) filtered = filtered.filter(e => e.college === filters.college);
        if (filters.course) filtered = filtered.filter(e => e.course === filters.course);
        if (filters.search) {
            const searchLower = filters.search.toLowerCase();
            filtered = filtered.filter(e => 
                e.title.toLowerCase().includes(searchLower) || 
                e.code?.toLowerCase().includes(searchLower)
            );
        }

        return filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    // ==============================
    // إدارة الأسئلة
    // ==============================

    /**
     * إضافة سؤال إلى اختبار
     * @param {string} examId 
     * @param {Object} questionData 
     * @returns {Promise<Object>}
     */
    async addQuestion(examId, questionData) {
        try {
            const exam = await db.get('exams', examId);
            if (!exam) throw new Error('الاختبار غير موجود');
            if (exam.teacherId !== auth.currentUser.id) throw new Error('غير مصرح');

            let media = null;
            if (questionData.mediaFile) {
                media = await this.processMediaFile(questionData.mediaFile);
            }

            const question = {
                id: db.generateUUID(),
                ...questionData,
                media,
                examId,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                order: questionData.order !== undefined ? questionData.order : await this.getNextOrder(examId),
                stats: {
                    timesAnswered: 0,
                    timesCorrect: 0,
                    averageTime: 0
                }
            };

            await db.add('questions', question);

            if (!exam.questions) exam.questions = [];
            exam.questions.push(question.id);
            exam.updatedAt = new Date().toISOString();
            await db.update('exams', exam);

            await auth.logActivity('add_question', { examId, questionId: question.id });

            return { success: true, questionId: question.id };
        } catch (error) {
            console.error('فشل إضافة السؤال:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * تحديث سؤال
     * @param {string} questionId 
     * @param {Object} updates 
     * @returns {Promise<Object>}
     */
    async updateQuestion(questionId, updates) {
        try {
            const question = await db.get('questions', questionId);
            if (!question) throw new Error('السؤال غير موجود');

            const exam = await db.get('exams', question.examId);
            if (exam.teacherId !== auth.currentUser.id) throw new Error('غير مصرح');

            const updated = {
                ...question,
                ...updates,
                updatedAt: new Date().toISOString()
            };

            if (updates.mediaFile) {
                updated.media = await this.processMediaFile(updates.mediaFile);
            }

            await db.update('questions', updated);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * حذف سؤال
     * @param {string} questionId 
     * @returns {Promise<Object>}
     */
    async deleteQuestion(questionId) {
        try {
            const question = await db.get('questions', questionId);
            if (!question) throw new Error('السؤال غير موجود');

            const exam = await db.get('exams', question.examId);
            if (exam.teacherId !== auth.currentUser.id) throw new Error('غير مصرح');

            exam.questions = exam.questions.filter(id => id !== questionId);
            exam.updatedAt = new Date().toISOString();
            await db.update('exams', exam);

            await db.delete('questions', questionId);

            await auth.logActivity('delete_question', { examId: exam.id, questionId });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * معالجة ملف وسائط (صورة، فيديو، صوت) وتحويله إلى Base64
     * @param {File} file 
     * @returns {Promise<Object>}
     */
    processMediaFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                resolve({
                    type: file.type,
                    data: e.target.result.split(',')[1],
                    name: file.name,
                    size: file.size
                });
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * الحصول على الترتيب التالي لسؤال في اختبار
     * @param {string} examId 
     * @returns {Promise<number>}
     */
    async getNextOrder(examId) {
        const questions = await db.getByIndex('questions', 'examId', examId);
        if (questions.length === 0) return 0;
        return Math.max(...questions.map(q => q.order || 0)) + 1;
    }

    /**
     * إعادة ترتيب الأسئلة
     * @param {string} examId 
     * @param {Array<string>} newOrder 
     * @returns {Promise<Object>}
     */
    async reorderQuestions(examId, newOrder) {
        try {
            const questions = await db.getByIndex('questions', 'examId', examId);
            for (let i = 0; i < newOrder.length; i++) {
                const q = questions.find(q => q.id === newOrder[i]);
                if (q) {
                    q.order = i;
                    await db.update('questions', q);
                }
            }
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * استيراد أسئلة من ملف Excel
     * @param {string} examId 
     * @param {File} file 
     * @returns {Promise<Object>}
     */
    async importQuestionsFromExcel(examId, file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const sheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[sheetName];
                    const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                    const headers = json[0];
                    const rows = json.slice(1);
                    
                    const questions = [];
                    for (const row of rows) {
                        if (row.length === 0) continue;
                        
                        const question = {
                            text: row[headers.indexOf('السؤال')] || row[0],
                            type: row[headers.indexOf('النوع')] || 'multiple_choice',
                            options: row[headers.indexOf('الخيارات')] ? 
                                row[headers.indexOf('الخيارات')].split(';').map(s => s.trim()) : [],
                            correctAnswer: row[headers.indexOf('الإجابة الصحيحة')] || '',
                            score: parseFloat(row[headers.indexOf('الدرجة')]) || 1
                        };

                        const result = await this.addQuestion(examId, question);
                        questions.push(result.questionId);
                    }

                    resolve({ success: true, count: questions.length });
                } catch (error) {
                    reject({ success: false, error: error.message });
                }
            };
            reader.onerror = () => reject({ success: false, error: 'فشل قراءة الملف' });
            reader.readAsArrayBuffer(file);
        });
    }

    /**
     * تصدير الأسئلة إلى ملف Excel
     * @param {string} examId 
     */
    async exportQuestionsToExcel(examId) {
        const questions = await db.getByIndex('questions', 'examId', examId);
        const data = questions.map(q => ({
            'السؤال': q.text,
            'النوع': q.type,
            'الخيارات': q.options ? q.options.join(';') : '',
            'الإجابة الصحيحة': q.correctAnswer,
            'الدرجة': q.score
        }));

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'أسئلة');
        
        const exam = await db.get('exams', examId);
        const fileName = `أسئلة_${exam.title}_${new Date().toISOString().slice(0,10)}.xlsx`;
        
        XLSX.writeFile(workbook, fileName);
    }

    // ==============================
    // تصحيح الأسئلة المفتوحة
    // ==============================

    /**
     * تصحيح الأسئلة المفتوحة لاختبار معين
     * @param {string} examId 
     * @param {Object} gradesWithComments 
     * @returns {Promise<Object>}
     */
    async gradeOpenQuestions(examId, gradesWithComments) {
        try {
            const results = await db.getByIndex('results', 'examId', examId);
            const questions = await db.getByIndex('questions', 'examId', examId);
            
            for (const result of results) {
                if (!result.completed) continue;

                let updated = false;
                const answers = result.answers || [];

                for (let i = 0; i < answers.length; i++) {
                    const [qId, ans] = answers[i];
                    const key = `${result.id}-${qId}`;
                    
                    if (gradesWithComments[key]) {
                        ans.grade = parseFloat(gradesWithComments[key].grade) || 0;
                        ans.comment = gradesWithComments[key].comment || '';
                        ans.graded = true;
                        ans.gradedAt = new Date().toISOString();
                        updated = true;
                    }
                }

                if (updated) {
                    const examQuestions = questions.filter(q => q.examId === examId);
                    let earned = 0;
                    let total = 0;

                    for (const q of examQuestions) {
                        total += q.score || 1;
                        const ans = answers.find(a => a[0] === q.id);
                        if (ans) {
                            if (q.type === 'open' || q.type === 'file_upload') {
                                earned += ans[1].grade || 0;
                            } else if (ans[1].answer === q.correctAnswer) {
                                earned += q.score || 1;
                            }
                        }
                    }

                    result.score = earned;
                    result.totalScore = total;
                    result.percentage = total ? (earned / total) * 100 : 0;
                    result.updatedAt = new Date().toISOString();

                    await db.update('results', result);
                }
            }

            await auth.logActivity('grade_questions', { examId });
            return { success: true };
        } catch (error) {
            console.error('فشل تصحيح الأسئلة:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * الحصول على الأسئلة التي تحتاج تصحيح (المفتوحة ورفع الملفات)
     * @param {string} examId 
     * @returns {Promise<Array>}
     */
    async getPendingGradingQuestions(examId) {
        const results = await db.getByIndex('results', 'examId', examId);
        const questions = await db.getByIndex('questions', 'examId', examId);
        const openQuestions = questions.filter(q => q.type === 'open' || q.type === 'file_upload');
        
        const pending = [];
        for (const result of results) {
            if (!result.completed) continue;
            
            for (const answer of result.answers || []) {
                const [qId, ans] = answer;
                const question = openQuestions.find(q => q.id === qId);
                if (question && !ans.graded) {
                    pending.push({
                        resultId: result.id,
                        studentId: result.studentId,
                        studentName: result.studentName,
                        questionId: qId,
                        questionText: question.text,
                        answer: ans.answer,
                        answerType: ans.type,
                        maxScore: question.score || 1,
                        result
                    });
                }
            }
        }
        return pending;
    }

    // ==============================
    // التحليلات والتقارير
    // ==============================

    /**
     * الحصول على تحليلات لاختبار معين
     * @param {string} examId 
     * @returns {Promise<Object>}
     */
    async getExamAnalytics(examId) {
        const exam = await db.get('exams', examId);
        if (!exam) return null;

        const results = await db.getByIndex('results', 'examId', examId);
        const completedResults = results.filter(r => r.completed);

        if (completedResults.length === 0) {
            return {
                examId,
                examTitle: exam.title,
                totalParticipants: results.length,
                completedExams: 0,
                message: 'لا توجد نتائج مكتملة بعد'
            };
        }

        const analytics = {
            examId,
            examTitle: exam.title,
            totalParticipants: results.length,
            completedExams: completedResults.length,
            averageScore: 0,
            medianScore: 0,
            highestScore: 0,
            lowestScore: 100,
            standardDeviation: 0,
            scoreDistribution: {
                '0-10': 0, '10-20': 0, '20-30': 0, '30-40': 0, '40-50': 0,
                '50-60': 0, '60-70': 0, '70-80': 0, '80-90': 0, '90-100': 0
            },
            passRate: 0,
            averageTime: 0,
            questionAnalysis: [],
            suspiciousActivities: 0,
            topPerformers: [],
            strugglingStudents: []
        };

        let totalScore = 0;
        let totalTime = 0;
        const scores = [];

        for (const r of completedResults) {
            const score = r.percentage || 0;
            totalScore += score;
            scores.push(score);
            
            analytics.highestScore = Math.max(analytics.highestScore, score);
            analytics.lowestScore = Math.min(analytics.lowestScore, score);
            
            const range = Math.floor(score / 10) * 10;
            const key = `${range}-${range+10}`;
            if (analytics.scoreDistribution[key] !== undefined) {
                analytics.scoreDistribution[key]++;
            }

            if (r.duration) totalTime += r.duration;
            if (r.suspiciousActivities) analytics.suspiciousActivities += r.suspiciousActivities.length;

            if (score >= 85) {
                analytics.topPerformers.push({ studentId: r.studentId, studentName: r.studentName, score });
            } else if (score < 50) {
                analytics.strugglingStudents.push({ studentId: r.studentId, studentName: r.studentName, score });
            }
        }

        analytics.averageScore = totalScore / completedResults.length;
        analytics.passRate = (completedResults.filter(r => (r.percentage || 0) >= (exam.passingScore || 50)).length / completedResults.length) * 100;
        analytics.averageTime = totalTime / completedResults.length;

        scores.sort((a, b) => a - b);
        const mid = Math.floor(scores.length / 2);
        analytics.medianScore = scores.length % 2 === 0 ? 
            (scores[mid - 1] + scores[mid]) / 2 : scores[mid];

        const variance = scores.reduce((acc, val) => acc + Math.pow(val - analytics.averageScore, 2), 0) / scores.length;
        analytics.standardDeviation = Math.sqrt(variance);

        const questions = await db.getByIndex('questions', 'examId', examId);
        for (const q of questions) {
            const qa = {
                questionId: q.id,
                text: q.text,
                type: q.type,
                score: q.score || 1,
                correctCount: 0,
                wrongCount: 0,
                unansweredCount: 0,
                averageTime: 0,
                difficulty: 'متوسط'
            };

            for (const r of completedResults) {
                const answer = r.answers?.find(a => a[0] === q.id);
                if (answer) {
                    if (q.type === 'multiple_choice' || q.type === 'true_false') {
                        if (answer[1].answer === q.correctAnswer) qa.correctCount++;
                        else qa.wrongCount++;
                    }
                } else {
                    qa.unansweredCount++;
                }
            }

            const totalAnswered = qa.correctCount + qa.wrongCount;
            if (totalAnswered > 0) {
                const correctRatio = qa.correctCount / totalAnswered;
                if (correctRatio >= 0.7) qa.difficulty = 'سهل';
                else if (correctRatio >= 0.4) qa.difficulty = 'متوسط';
                else qa.difficulty = 'صعب';
            }

            analytics.questionAnalysis.push(qa);
        }

        return analytics;
    }

    /**
     * توليد تقرير بصيغة HTML أو CSV
     * @param {string} examId 
     * @param {string} format - 'detailed', 'summary', 'csv'
     * @returns {Promise<string>}
     */
    async generateReport(examId, format = 'detailed') {
        const exam = await db.get('exams', examId);
        const results = await db.getByIndex('results', 'examId', examId);
        const analytics = await this.getExamAnalytics(examId);

        if (format === 'summary') {
            return this.generateSummaryReport(exam, results, analytics);
        } else if (format === 'csv') {
            return this.generateCSVReport(exam, results);
        } else {
            return this.generateDetailedReport(exam, results, analytics);
        }
    }

    generateDetailedReport(exam, results, analytics) {
        const date = new Date().toLocaleDateString('ar-EG');
        let html = `
        <div style="direction:rtl; font-family: 'Cairo', sans-serif; padding:20px;">
            <h1 style="color:#1976d2; text-align:center;">تقرير اختبار: ${exam.title}</h1>
            <p style="text-align:center;">تاريخ التقرير: ${date}</p>
            <hr>
            <h2>إحصائيات عامة</h2>
            <ul>
                <li>إجمالي المشاركين: ${analytics.totalParticipants}</li>
                <li>الاختبارات المكتملة: ${analytics.completedExams}</li>
                <li>متوسط الدرجات: ${analytics.averageScore.toFixed(2)}%</li>
                <li>أعلى درجة: ${analytics.highestScore}%</li>
                <li>أدنى درجة: ${analytics.lowestScore}%</li>
                <li>نسبة النجاح: ${analytics.passRate.toFixed(2)}%</li>
                <li>متوسط الوقت المستغرق: ${Math.floor(analytics.averageTime / 60)}:${Math.floor(analytics.averageTime % 60).toString().padStart(2,'0')} دقيقة</li>
                <li>أنشطة مشبوهة: ${analytics.suspiciousActivities}</li>
            </ul>
            
            <h2>توزيع الدرجات</h2>
            <table border="1" style="width:100%; border-collapse:collapse;">
                <tr><th>الفئة</th><th>عدد الطلاب</th></tr>
        `;
        
        for (const [range, count] of Object.entries(analytics.scoreDistribution)) {
            html += `<tr><td>${range}%</td><td>${count}</td></tr>`;
        }
        
        html += `</table>
            
            <h2>تحليل الأسئلة</h2>
            <table border="1" style="width:100%; border-collapse:collapse;">
                <tr><th>السؤال</th><th>النوع</th><th>الصعوبة</th><th>إجابات صحيحة</th><th>خاطئة</th></tr>
        `;
        
        for (const q of analytics.questionAnalysis) {
            html += `<tr>
                <td>${q.text.substring(0,50)}...</td>
                <td>${q.type}</td>
                <td>${q.difficulty}</td>
                <td>${q.correctCount}</td>
                <td>${q.wrongCount}</td>
            </tr>`;
        }
        
        html += `</table>
            
            <h2>نتائج الطلاب</h2>
            <table border="1" style="width:100%; border-collapse:collapse;">
                <tr><th>الطالب</th><th>الدرجة</th><th>النسبة</th><th>الوقت</th><th>الحالة</th></tr>
        `;
        
        results.forEach(r => {
            const time = r.duration ? `${Math.floor(r.duration / 60)}:${(r.duration % 60).toString().padStart(2,'0')}` : '--:--';
            html += `<tr>
                <td>${r.studentName || 'غير معروف'}</td>
                <td>${r.score || 0}/${r.totalScore || 0}</td>
                <td>${(r.percentage || 0).toFixed(2)}%</td>
                <td>${time}</td>
                <td>${r.completed ? 'مكتمل' : 'غير مكتمل'}</td>
            </tr>`;
        });
        
        html += `</table>
            <p style="margin-top:30px; text-align:center;">جميع الحقوق محفوظة © ${new Date().getFullYear()} الأستاذة/صلاح حسان</p>
        </div>`;
        
        return html;
    }

    generateSummaryReport(exam, results, analytics) {
        return `
        <div style="direction:rtl; font-family: 'Cairo', sans-serif; padding:20px;">
            <h2>ملخص اختبار: ${exam.title}</h2>
            <p>إجمالي الطلاب: ${analytics.totalParticipants}</p>
            <p>المكتملون: ${analytics.completedExams}</p>
            <p>متوسط الدرجات: ${analytics.averageScore.toFixed(2)}%</p>
            <p>نسبة النجاح: ${analytics.passRate.toFixed(2)}%</p>
            <p>أعلى درجة: ${analytics.highestScore}%</p>
            <p>أدنى درجة: ${analytics.lowestScore}%</p>
            <p>تاريخ التقرير: ${new Date().toLocaleDateString('ar-EG')}</p>
        </div>
        `;
    }

    generateCSVReport(exam, results) {
        let csv = 'الطالب,الدرجة,النسبة,وقت البدء,وقت الانتهاء,الوقت المستغرق,الحالة\n';
        
        results.forEach(r => {
            const time = r.duration ? `${Math.floor(r.duration / 60)}:${(r.duration % 60).toString().padStart(2,'0')}` : '--:--';
            csv += `"${r.studentName || 'غير معروف'}",${r.score || 0}/${r.totalScore || 0},${(r.percentage || 0).toFixed(2)}%,${r.startTime || ''},${r.endTime || ''},${time},${r.completed ? 'مكتمل' : 'غير مكتمل'}\n`;
        });
        
        return csv;
    }

    // ==============================
    // جدولة الاختبارات وإرسال الإشعارات
    // ==============================

    /**
     * جدولة اختبار (تحديد موعد البدء والانتهاء)
     * @param {string} examId 
     * @param {Object} scheduleData 
     * @returns {Promise<Object>}
     */
    async scheduleExam(examId, scheduleData) {
        try {
            const exam = await db.get('exams', examId);
            if (!exam) throw new Error('الاختبار غير موجود');
            
            exam.schedule = {
                startDate: scheduleData.startDate,
                endDate: scheduleData.endDate,
                startTime: scheduleData.startTime,
                endTime: scheduleData.endTime,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                reminderBefore: scheduleData.reminderBefore || 24
            };
            exam.updatedAt = new Date().toISOString();
            
            await db.update('exams', exam);
            
            if (scheduleData.notifyStudents) {
                await this.notifyStudentsAboutExam(examId);
            }
            
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * إرسال إشعارات للطلاب المسجلين في اختبار
     * @param {string} examId 
     */
    async notifyStudentsAboutExam(examId) {
        const exam = await db.get('exams', examId);
        const results = await db.getByIndex('results', 'examId', examId);
        const studentIds = [...new Set(results.map(r => r.studentId))];
        
        for (const studentId of studentIds) {
            if (window.smartNotifications) {
                await smartNotifications.sendNotification(studentId, {
                    title: 'موعد اختبار',
                    body: `تم جدولة اختبار ${exam.title} في ${new Date(exam.schedule.startDate).toLocaleString('ar-EG')}`,
                    type: 'exam_schedule',
                    examId: examId
                });
            }
        }
    }

    /**
     * توليد رابط مشاركة للاختبار
     * @param {string} examId 
     * @param {number} expiryDays - مدة صلاحية الرابط بالأيام
     * @returns {Promise<string>}
     */
    async generateShareLink(examId, expiryDays = 7) {
        const exam = await db.get('exams', examId);
        if (!exam) return null;

        const token = db.generateUUID().replace(/-/g, '').substring(0, 16);
        const link = {
            token,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString(),
            usedBy: []
        };

        if (!exam.links) exam.links = [];
        exam.links.push(link);
        await db.update('exams', exam);

        return `${window.location.origin}/exam-system/pages/exam-access.html?token=${token}`;
    }

    /**
     * الحصول على إحصائيات استخدام الروابط
     * @param {string} examId 
     * @returns {Promise<Object>}
     */
    async getLinkStats(examId) {
        const exam = await db.get('exams', examId);
        if (!exam || !exam.links) return { totalLinks: 0, totalUses: 0 };

        const totalUses = exam.links.reduce((acc, link) => acc + (link.usedBy?.length || 0), 0);
        return {
            totalLinks: exam.links.length,
            totalUses,
            links: exam.links.map(l => ({
                token: l.token,
                createdAt: l.createdAt,
                expiresAt: l.expiresAt,
                uses: l.usedBy?.length || 0,
                isActive: new Date(l.expiresAt) > new Date()
            }))
        };
    }
}

// إنشاء كائن عام لنظام المعلم
const teacherSystem = new TeacherSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = teacherSystem;
}
