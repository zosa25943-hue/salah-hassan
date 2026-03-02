class CertificateSystem {
    constructor() {
        this.templates = {
            default: {
                name: 'النمط الافتراضي',
                background: '#ffffff',
                border: '#2196f3',
                title: 'شهادة إتمام',
                subtitle: 'نظام الاختبارات المتقدم',
                footer: 'مع تحيات إدارة النظام',
                titleColor: '#1976d2',
                textColor: '#333333',
                accentColor: '#ff9800'
            },
            academic: {
                name: 'النمط الأكاديمي',
                background: '#f8f9fa',
                border: '#4caf50',
                title: 'شهادة تفوق أكاديمي',
                subtitle: 'كلية اللغات والترجمة',
                footer: 'عميد الكلية',
                titleColor: '#2e7d32',
                textColor: '#212121',
                accentColor: '#ffb300'
            },
            professional: {
                name: 'النمط المهني',
                background: '#e3f2fd',
                border: '#0d47a1',
                title: 'شهادة إكمال دورة مهنية',
                subtitle: 'مركز التدريب والتطوير',
                footer: 'مدير المركز',
                titleColor: '#0d47a1',
                textColor: '#263238',
                accentColor: '#f57c00'
            }
        };
        // خطوط مدمجة بصيغة base64 (يمكن استبدالها بخطوط فعلية)
        this.fonts = {
            Cairo: 'AAEAAA...' // هنا نضع محتوى الخط بصيغة base64 (لن ندرجه فعلياً في هذا المثال)
        };
        console.log('📜 نظام الشهادات جاهز');
    }

    /**
     * تحميل مكتبة jsPDF إذا لم تكن محملة
     * @returns {Promise<void>}
     */
    async loadPDFLibrary() {
        if (typeof window.jspdf === 'undefined') {
            await this.loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        }
    }

    /**
     * تحميل سكريبت خارجي
     * @param {string} src 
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
     * توليد شهادة للطالب بعد اجتياز اختبار
     * @param {Object} result - كائن النتيجة (من نتائج الاختبار)
     * @param {Object} student - كائن الطالب
     * @param {Object} exam - كائن الاختبار
     * @param {string} templateName - اسم النمط (default, academic, professional)
     * @param {Object} customData - بيانات إضافية للتخصيص (مثل توقيع، شعار)
     * @returns {Promise<void>}
     */
    async generateCertificate(result, student, exam, templateName = 'default', customData = {}) {
        await this.loadPDFLibrary();
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        });

        // دعم العربية - نحتاج إلى خط يدعم العربية
        // يمكن إضافة خط Cairo إذا كان متوفراً بصيغة base64
        try {
            doc.addFileToVFS('Cairo-Regular.ttf', this.getFontBase64());
            doc.addFont('Cairo-Regular.ttf', 'Cairo', 'normal');
            doc.setFont('Cairo');
        } catch (e) {
            console.warn('تعذر تحميل الخط، سيتم استخدام الخط الافتراضي');
        }

        // تفعيل الكتابة من اليمين لليسار
        doc.setR2L(true);

        const template = this.templates[templateName] || this.templates.default;

        // خلفية بيضاء
        doc.setFillColor(this.hexToRgb(template.background));
        doc.rect(0, 0, 297, 210, 'F');

        // إطار مزخرف بلون الحدود
        doc.setDrawColor(this.hexToRgb(template.border));
        doc.setLineWidth(2);
        doc.rect(10, 10, 277, 190);

        // شعار (اختياري)
        if (customData.logo) {
            try {
                doc.addImage(customData.logo, 'PNG', 20, 20, 30, 30);
            } catch (e) {
                console.warn('فشل إضافة الشعار', e);
            }
        }

        // عنوان الشهادة
        doc.setFontSize(36);
        doc.setTextColor(this.hexToRgb(template.titleColor));
        doc.text(template.title, 148.5, 50, { align: 'center' });

        // السطر التعريفي
        doc.setFontSize(18);
        doc.setTextColor(this.hexToRgb(template.textColor));
        doc.text('يشهد النظام بأن', 148.5, 80, { align: 'center' });

        // اسم الطالب
        doc.setFontSize(32);
        doc.setTextColor(this.hexToRgb(template.accentColor));
        doc.text(student.name, 148.5, 100, { align: 'center' });

        // نص الإنجاز
        doc.setFontSize(18);
        doc.setTextColor(this.hexToRgb(template.textColor));
        const passStatus = (result.percentage >= (exam.passingScore || 50)) ? 'بنجاح' : '';
        doc.text(`قد اجتاز اختبار "${exam.title}" ${passStatus}`, 148.5, 120, { align: 'center' });

        // التاريخ والنتيجة
        doc.setFontSize(16);
        doc.text(`بتاريخ: ${new Date(result.endTime).toLocaleDateString('ar-EG')}`, 148.5, 135, { align: 'center' });
        doc.text(`بتقدير: ${result.percentage}%`, 148.5, 145, { align: 'center' });

        // توقيع أو ختم
        if (customData.signature) {
            try {
                doc.addImage(customData.signature, 'PNG', 50, 160, 40, 20);
            } catch (e) {
                console.warn('فشل إضافة التوقيع', e);
            }
        }
        doc.setFontSize(14);
        doc.setTextColor(this.hexToRgb(template.textColor));
        doc.text(template.footer, 50, 180);
        if (customData.stamp) {
            try {
                doc.addImage(customData.stamp, 'PNG', 200, 160, 30, 30);
            } catch (e) {
                console.warn('فشل إضافة الختم', e);
            }
        }

        // حفظ الملف
        const fileName = `شهادة_${student.name}_${exam.title}_${new Date().toISOString().slice(0,10)}.pdf`;
        doc.save(fileName);
    }

    /**
     * تحويل لون hex إلى كائن rgb لمكتبة jsPDF
     * @param {string} hex 
     * @returns {Array} [r, g, b]
     */
    hexToRgb(hex) {
        const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? [
            parseInt(result[1], 16),
            parseInt(result[2], 16),
            parseInt(result[3], 16)
        ] : [0, 0, 0];
    }

    /**
     * الحصول على قاعدة 64 لخط Cairo (يتم تضمينه لاحقاً)
     * @returns {string}
     */
    getFontBase64() {
        // في المشروع الفعلي، يجب تحميل ملف الخط وتحويله إلى base64
        // نعيد سلسلة فارغة حالياً، وسيتم استبدالها عند التطبيق
        return '';
    }

    /**
     * إضافة نمط جديد للشهادات
     * @param {string} name 
     * @param {Object} template 
     */
    addTemplate(name, template) {
        this.templates[name] = template;
    }

    /**
     * تحديث نمط موجود
     * @param {string} name 
     * @param {Object} updates 
     */
    updateTemplate(name, updates) {
        if (this.templates[name]) {
            this.templates[name] = { ...this.templates[name], ...updates };
        }
    }

    /**
     * الحصول على قائمة الأنماط المتاحة
     * @returns {Array}
     */
    getTemplateList() {
        return Object.entries(this.templates).map(([key, val]) => ({
            id: key,
            name: val.name
        }));
    }

    /**
     * معاينة الشهادة قبل التحميل (فتح PDF في نافذة جديدة)
     * @param {Object} result 
     * @param {Object} student 
     * @param {Object} exam 
     * @param {string} templateName 
     */
    async previewCertificate(result, student, exam, templateName = 'default') {
        await this.loadPDFLibrary();
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        });

        doc.setR2L(true);
        const template = this.templates[templateName] || this.templates.default;

        doc.setFillColor(this.hexToRgb(template.background));
        doc.rect(0, 0, 297, 210, 'F');
        doc.setDrawColor(this.hexToRgb(template.border));
        doc.setLineWidth(2);
        doc.rect(10, 10, 277, 190);
        doc.setFontSize(36);
        doc.setTextColor(this.hexToRgb(template.titleColor));
        doc.text(template.title, 148.5, 50, { align: 'center' });
        doc.setFontSize(18);
        doc.setTextColor(this.hexToRgb(template.textColor));
        doc.text('يشهد النظام بأن', 148.5, 80, { align: 'center' });
        doc.setFontSize(32);
        doc.setTextColor(this.hexToRgb(template.accentColor));
        doc.text(student.name, 148.5, 100, { align: 'center' });
        doc.setFontSize(18);
        doc.setTextColor(this.hexToRgb(template.textColor));
        doc.text(`قد اجتاز اختبار "${exam.title}"`, 148.5, 120, { align: 'center' });
        doc.text(`بتاريخ: ${new Date(result.endTime).toLocaleDateString('ar-EG')}`, 148.5, 135, { align: 'center' });
        doc.text(`بتقدير: ${result.percentage}%`, 148.5, 145, { align: 'center' });

        // فتح المعاينة في نافذة جديدة
        const pdfBlob = doc.output('blob');
        const url = URL.createObjectURL(pdfBlob);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    /**
     * إرسال الشهادة بالبريد الإلكتروني (يتطلب خادم)
     * @param {string} email 
     * @param {Object} result 
     * @param {Object} student 
     * @param {Object} exam 
     */
    async emailCertificate(email, result, student, exam) {
        // هذه الوظيفة تحتاج إلى تكامل مع خدمة بريد (مثل EmailJS أو خادم خاص)
        console.log('إرسال الشهادة إلى البريد', email);
        if (window.smartNotifications) {
            // يمكن استخدام smartNotifications لإرسال البريد
            await smartNotifications.sendEmail(null, {
                to: email,
                subject: 'شهادة إتمام اختبار',
                body: `مرحباً ${student.name}، نرفق لك شهادة إتمام اختبار ${exam.title}.`
            });
        } else {
            alert('سيتم إرسال الشهادة إلى بريدك الإلكتروني قريباً');
        }
    }
}

// إنشاء كائن عام لنظام الشهادات
const certificates = new CertificateSystem();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = certificates;
}
