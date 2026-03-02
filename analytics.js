class AnalyticsSystem {
    constructor() {
        this.charts = {};
        this.chartInstances = new Map();
        console.log('📊 نظام التحليلات جاهز');
    }

    /**
     * تهيئة مكتبة الرسوم البيانية (Chart.js) إذا لم تكن محملة
     * @returns {Promise<void>}
     */
    async initCharts() {
        if (typeof Chart === 'undefined') {
            await this.loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js');
        }
    }

    /**
     * تحميل سكريبت خارجي ديناميكياً
     * @param {string} src - رابط السكريبت
     * @returns {Promise<void>}
     */
    loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`فشل تحميل ${src}`));
            document.head.appendChild(script);
        });
    }

    /**
     * رسم توزيع الدرجات لاختبار معين (رسم بياني أعمدة)
     * @param {string} containerId - معرف العنصر الذي سيحتوي الرسم
     * @param {Object} data - بيانات التوزيع { '0-10': 5, '10-20': 8, ... }
     * @param {string} examTitle - عنوان الاختبار (للتسمية)
     */
    async drawScoreDistribution(containerId, data, examTitle = '') {
        const container = document.getElementById(containerId);
        if (!container) {
            console.error(`العنصر ${containerId} غير موجود`);
            return;
        }

        await this.initCharts();

        container.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.id = `chart-${Date.now()}`;
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        const labels = Object.keys(data);
        const values = Object.values(data);

        const chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'عدد الطلاب',
                    data: values,
                    backgroundColor: 'rgba(33, 150, 243, 0.7)',
                    borderColor: '#1976d2',
                    borderWidth: 1,
                    borderRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top',
                        labels: { font: { family: 'Cairo' } }
                    },
                    title: {
                        display: true,
                        text: examTitle ? `توزيع درجات اختبار: ${examTitle}` : 'توزيع الدرجات',
                        font: { family: 'Cairo', size: 16 }
                    },
                    tooltip: {
                        rtl: true,
                        titleFont: { family: 'Cairo' },
                        bodyFont: { family: 'Cairo' }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1, font: { family: 'Cairo' } }
                    },
                    x: { ticks: { font: { family: 'Cairo' } } }
                }
            }
        });

        this.chartInstances.set(canvas.id, chart);
    }

    /**
     * رسم تقدم الطالب عبر الزمن (خط بياني)
     * @param {string} containerId 
     * @param {Array} data - مصفوفة من الكائنات { date, score }
     * @param {string} studentName 
     */
    async drawProgressOverTime(containerId, data, studentName = '') {
        const container = document.getElementById(containerId);
        if (!container) return;

        await this.initCharts();

        container.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.id = `progress-${Date.now()}`;
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        const labels = data.map(d => d.date);
        const scores = data.map(d => d.score);

        const chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'الدرجة (%)',
                    data: scores,
                    borderColor: '#4caf50',
                    backgroundColor: 'rgba(76, 175, 80, 0.1)',
                    tension: 0.3,
                    fill: true,
                    pointBackgroundColor: '#4caf50',
                    pointBorderColor: '#fff',
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: true, position: 'top' },
                    title: {
                        display: true,
                        text: studentName ? `تقدم الطالب: ${studentName}` : 'تقدم الطالب عبر الاختبارات',
                        font: { family: 'Cairo', size: 16 }
                    },
                    tooltip: { rtl: true }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        ticks: { callback: (v) => v + '%' }
                    }
                }
            }
        });

        this.chartInstances.set(canvas.id, chart);
    }

    /**
     * رسم مقارنة أداء بين اختبارات متعددة (رسم عمودي)
     * @param {string} containerId 
     * @param {Array} examData - مصفوفة { examName, averageScore }
     */
    async drawExamComparison(containerId, examData) {
        const container = document.getElementById(containerId);
        if (!container) return;

        await this.initCharts();

        container.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.id = `compare-${Date.now()}`;
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        const labels = examData.map(d => d.examName);
        const scores = examData.map(d => d.averageScore);

        const chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'متوسط الدرجات (%)',
                    data: scores,
                    backgroundColor: 'rgba(255, 152, 0, 0.7)',
                    borderColor: '#f57c00',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    title: {
                        display: true,
                        text: 'مقارنة متوسطات الاختبارات',
                        font: { family: 'Cairo', size: 16 }
                    }
                },
                scales: {
                    y: { beginAtZero: true, max: 100 }
                }
            }
        });

        this.chartInstances.set(canvas.id, chart);
    }

    /**
     * رسم دائري (Pie) لتوزيع الحالات (ناجح/راسب)
     * @param {string} containerId 
     * @param {number} passed 
     * @param {number} failed 
     */
    async drawPassFailPie(containerId, passed, failed) {
        const container = document.getElementById(containerId);
        if (!container) return;

        await this.initCharts();

        container.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.id = `pie-${Date.now()}`;
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        const chart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: ['ناجح', 'راسب'],
                datasets: [{
                    data: [passed, failed],
                    backgroundColor: ['#4caf50', '#f44336'],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { position: 'top' },
                    title: {
                        display: true,
                        text: 'نسبة النجاح والرسوب',
                        font: { family: 'Cairo', size: 16 }
                    },
                    tooltip: { rtl: true }
                }
            }
        });

        this.chartInstances.set(canvas.id, chart);
    }

    /**
     * تحليل أداء الطالب في اختبار معين (تفصيل لكل سؤال)
     * @param {string} studentId 
     * @param {string} examId 
     * @returns {Promise<Object>}
     */
    async analyzeStudentExamPerformance(studentId, examId) {
        const result = (await db.getByIndex('results', 'studentId', studentId))
            .find(r => r.examId === examId && r.completed);
        if (!result) return null;

        const questions = await db.getByIndex('questions', 'examId', examId);
        const answers = new Map(result.answers || []);

        const analysis = {
            studentId,
            examId,
            totalScore: result.score,
            maxScore: result.totalScore,
            percentage: result.percentage,
            questions: []
        };

        for (const q of questions) {
            const userAnswer = answers.get(q.id);
            let isCorrect = false;
            if (userAnswer && (q.type === 'multiple_choice' || q.type === 'true_false')) {
                isCorrect = userAnswer.answer === q.correctAnswer;
            }

            analysis.questions.push({
                questionId: q.id,
                text: q.text,
                type: q.type,
                userAnswer: userAnswer ? userAnswer.answer : null,
                correctAnswer: q.correctAnswer,
                isCorrect,
                score: q.score || 1,
                earned: (q.type === 'multiple_choice' || q.type === 'true_false') 
                    ? (isCorrect ? (q.score || 1) : 0)
                    : (userAnswer ? (userAnswer.grade || 0) : 0),
                comment: userAnswer?.comment || ''
            });
        }

        return analysis;
    }

    /**
     * الحصول على إحصائيات سريعة لمشرف
     * @returns {Promise<Object>}
     */
    async getQuickStats() {
        const students = await db.getAll('students');
        const teachers = await db.getAll('teachers');
        const exams = await db.getAll('exams');
        const results = await db.getAll('results');
        const today = new Date().toISOString().split('T')[0];

        const activeStudents = students.filter(s => s.status === 'active').length;
        const activeTeachers = teachers.filter(t => t.status === 'active').length;
        const publishedExams = exams.filter(e => e.status === 'published').length;
        const completedToday = results.filter(r => r.completed && r.endTime?.startsWith(today)).length;

        return {
            totalStudents: students.length,
            activeStudents,
            totalTeachers: teachers.length,
            activeTeachers,
            totalExams: exams.length,
            publishedExams,
            totalResults: results.length,
            completedToday,
            lastUpdate: new Date().toISOString()
        };
    }

    /**
     * تصدير التحليلات إلى PDF (يتطلب مكتبة jsPDF)
     * @param {Array|Object} reportData - بيانات التقرير (مصفوفة من الأزواج label/value أو كائن)
     */
    async exportToPDF(reportData) {
        if (typeof window.jspdf === 'undefined') {
            await this.loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        // دعم العربية (نحتاج لخط)
        doc.addFileToVFS('Cairo-Regular.ttf', this.getFontBase64());
        doc.addFont('Cairo-Regular.ttf', 'Cairo', 'normal');
        doc.setFont('Cairo');
        doc.setR2L(true);

        doc.setFontSize(22);
        doc.setTextColor(33, 150, 243);
        doc.text('تقرير تحليلات النظام', 105, 20, { align: 'center' });

        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text(`تاريخ التقرير: ${new Date().toLocaleDateString('ar-EG')}`, 105, 30, { align: 'center' });

        let y = 40;
        const lineHeight = 8;

        // دعم استقبال مصفوفة أو كائن
        const dataArray = Array.isArray(reportData) ? reportData : Object.entries(reportData);

        for (const [key, value] of dataArray) {
            if (value && typeof value === 'object') {
                // نتجاوز الكائنات المعقدة
                continue;
            }
            doc.setFontSize(11);
            doc.text(`${key}: ${value}`, 10, y);
            y += lineHeight;

            if (y > 280) {
                doc.addPage();
                y = 20;
            }
        }

        doc.save(`تقرير_${Date.now()}.pdf`);
    }

    /**
     * الحصول على قاعدة 64 لخط Cairo (يتم تضمينه لاحقاً)
     * @returns {string}
     */
    getFontBase64() {
        // يجب إضافة ملف الخط كـ base64 هنا، لكننا سنعيد سلسلة فارغة حالياً
        // في التطبيق الفعلي، يجب وضع محتوى الخط هنا أو تحميله من ملف خارجي
        console.warn('لم يتم تضمين خط Cairo بعد، قد لا تظهر العربية بشكل صحيح');
        return '';
    }

    /**
     * تنظيف الرسوم البيانية القديمة لمنع تسرب الذاكرة
     */
    destroyAllCharts() {
        this.chartInstances.forEach((chart, id) => {
            chart.destroy();
        });
        this.chartInstances.clear();
    }
}

// إنشاء كائن عام للتحليلات
const analytics = new AnalyticsSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = analytics;
}
