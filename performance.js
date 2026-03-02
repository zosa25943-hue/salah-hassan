class PerformanceOptimizer {
    constructor() {
        this.initLazyLoading();
        this.initImageOptimization();
        this.setupCaching();
        this.monitorPerformance();
        this.initResourceHints();
        console.log('⚡ محسن الأداء جاهز');
    }

    /**
     * تفعيل التحميل البطيء للصور (Lazy Loading)
     */
    initLazyLoading() {
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        const src = img.dataset.src;
                        if (src) {
                            img.src = src;
                            img.classList.add('loaded');
                            imageObserver.unobserve(img);
                        }
                    }
                });
            }, {
                rootMargin: '50px 0px',
                threshold: 0.01
            });

            document.querySelectorAll('img[data-src]').forEach(img => imageObserver.observe(img));
        } else {
            // للمتصفحات القديمة
            document.querySelectorAll('img[data-src]').forEach(img => {
                img.src = img.dataset.src;
            });
        }
    }

    /**
     * تحسين الصور: تحويل إلى WebP إذا كان المتصفح يدعمه
     */
    initImageOptimization() {
        if (this.supportsWebP()) {
            document.documentElement.classList.add('webp');
            
            document.querySelectorAll('img[data-src]').forEach(img => {
                const src = img.dataset.src;
                if (src && src.match(/\.(jpg|jpeg|png)$/i)) {
                    img.dataset.src = src.replace(/\.(jpg|jpeg|png)$/i, '.webp');
                }
            });
        }
    }

    /**
     * التحقق من دعم المتصفح لصيغة WebP
     * @returns {boolean}
     */
    supportsWebP() {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        return canvas.toDataURL('image/webp').startsWith('data:image/webp');
    }

    /**
     * إعداد التخزين المؤقت باستخدام Cache API
     */
    setupCaching() {
        if ('caches' in window) {
            window.addEventListener('load', () => {
                caches.open('exam-system-static-v1').then(cache => {
                    cache.addAll([
                        '/exam-system/',
                        '/exam-system/index.html',
                        '/exam-system/css/style.css',
                        '/exam-system/css/dark-mode.css',
                        '/exam-system/js/security.js',
                        '/exam-system/js/database.js',
                        '/exam-system/js/auth.js',
                        '/exam-system/js/exam.js',
                        '/exam-system/js/teacher.js',
                        '/exam-system/js/admin.js',
                        '/exam-system/js/performance.js',
                        '/exam-system/js/analytics.js',
                        '/exam-system/js/i18n.js',
                        '/exam-system/js/notifications.js',
                        '/exam-system/js/main.js',
                        'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css',
                        'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700&display=swap'
                    ]).catch(err => console.warn('تحذير: فشل إضافة بعض الملفات للكاش', err));
                });
            });
        }
    }

    /**
     * إضافة تلميحات للمتصفح لتحسين التحميل (preconnect, prefetch)
     */
    initResourceHints() {
        const preconnectUrls = [
            'https://fonts.googleapis.com',
            'https://fonts.gstatic.com',
            'https://cdnjs.cloudflare.com',
            'https://cdn.jsdelivr.net'
        ];

        preconnectUrls.forEach(url => {
            const link = document.createElement('link');
            link.rel = 'preconnect';
            link.href = url;
            link.crossOrigin = 'anonymous';
            document.head.appendChild(link);
        });

        // تلميحات للصفحات المحتملة (إذا كان المستخدم في الصفحة الرئيسية)
        if (window.location.pathname.includes('index.html') || window.location.pathname === '/exam-system/') {
            const pagesToPrefetch = [
                '/exam-system/pages/student-dashboard.html',
                '/exam-system/pages/teacher-dashboard.html',
                '/exam-system/pages/admin-panel.html'
            ];
            pagesToPrefetch.forEach(page => {
                const link = document.createElement('link');
                link.rel = 'prefetch';
                link.href = page;
                link.as = 'document';
                document.head.appendChild(link);
            });
        }
    }

    /**
     * مراقبة أداء الصفحة وإرسال البيانات
     */
    monitorPerformance() {
        if ('performance' in window) {
            window.addEventListener('load', () => {
                // قياس أداء التحميل
                const timing = performance.timing;
                const loadTime = timing.loadEventEnd - timing.navigationStart;
                const domReadyTime = timing.domContentLoadedEventEnd - timing.navigationStart;
                
                console.log(`📊 وقت تحميل الصفحة: ${loadTime}ms`);
                console.log(`📊 وقت جاهزية DOM: ${domReadyTime}ms`);

                this.sendPerformanceMetric('page_load', loadTime);
                this.sendPerformanceMetric('dom_ready', domReadyTime);

                // تحليل الموارد البطيئة
                if (performance.getEntriesByType) {
                    const resources = performance.getEntriesByType('resource');
                    resources.forEach(resource => {
                        if (resource.duration > 1000) {
                            console.warn(`⚠️ مورد بطيء: ${resource.name} (${resource.duration}ms)`);
                        }
                    });
                }
            });

            // مراقبة الذاكرة (إذا كانت متاحة)
            if ('memory' in performance) {
                setInterval(() => {
                    const memory = performance.memory;
                    if (memory) {
                        const usedMB = Math.round(memory.usedJSHeapSize / (1024 * 1024));
                        console.log(`💾 الذاكرة المستخدمة: ${usedMB} MB`);
                        if (memory.usedJSHeapSize > memory.jsHeapSizeLimit * 0.9) {
                            console.warn('⚠️ تحذير: اقتراب استهلاك الذاكرة من الحد الأقصى');
                        }
                    }
                }, 30000);
            }
        }
    }

    /**
     * إرسال قياس أداء إلى قاعدة البيانات (للمشرفين)
     * @param {string} metric 
     * @param {number} value 
     */
    sendPerformanceMetric(metric, value) {
        if (window.db && db.add) {
            db.add('performance_logs', {
                id: db.generateUUID(),
                metric,
                value,
                url: window.location.pathname,
                timestamp: new Date().toISOString(),
                userAgent: navigator.userAgent
            }).catch(e => console.warn('فشل تسجيل القياس', e));
        }
    }

    /**
     * ضغط البيانات (للاستخدام مع التخزين المحلي)
     * @param {Object} data 
     * @returns {Promise<Uint8Array>}
     */
    async compressData(data) {
        const encoder = new TextEncoder();
        const uint8Array = encoder.encode(JSON.stringify(data));

        if ('CompressionStream' in window) {
            const cs = new CompressionStream('gzip');
            const writer = cs.writable.getWriter();
            writer.write(uint8Array);
            writer.close();
            const compressed = await new Response(cs.readable).arrayBuffer();
            return new Uint8Array(compressed);
        }
        
        // إذا لم يدعم الضغط، نعيد البيانات كما هي
        return uint8Array;
    }

    /**
     * فك ضغط البيانات
     * @param {Uint8Array} compressed 
     * @returns {Promise<Object>}
     */
    async decompressData(compressed) {
        if ('DecompressionStream' in window) {
            const ds = new DecompressionStream('gzip');
            const writer = ds.writable.getWriter();
            writer.write(compressed);
            writer.close();
            const decompressed = await new Response(ds.readable).arrayBuffer();
            const decoder = new TextDecoder();
            return JSON.parse(decoder.decode(decompressed));
        }
        return JSON.parse(new TextDecoder().decode(compressed));
    }

    /**
     * تخزين بيانات كبيرة في IndexedDB مع ضغط اختياري
     * @param {string} key 
     * @param {Object} data 
     * @param {boolean} compress 
     */
    async storeLargeData(key, data, compress = false) {
        try {
            let value = data;
            if (compress) {
                value = await this.compressData(data);
            }
            localStorage.setItem(key, JSON.stringify({
                compressed: compress,
                data: Array.from(value), // تحويل Uint8Array إلى مصفوفة عادية
                timestamp: Date.now()
            }));
        } catch (e) {
            console.error('فشل تخزين البيانات الكبيرة', e);
        }
    }

    /**
     * استرجاع بيانات كبيرة
     * @param {string} key 
     * @returns {Promise<Object>}
     */
    async retrieveLargeData(key) {
        const item = localStorage.getItem(key);
        if (!item) return null;

        try {
            const { compressed, data, timestamp } = JSON.parse(item);
            if (compressed) {
                const uint8 = new Uint8Array(data);
                return await this.decompressData(uint8);
            }
            return data;
        } catch (e) {
            console.error('فشل استرجاع البيانات', e);
            return null;
        }
    }

    /**
     * تفريغ الذاكرة المؤقتة (localStorage) عند الحاجة
     * @param {number} maxAge - أقصى عمر للبيانات بالأيام
     */
    clearOldCache(maxAge = 7) {
        const now = Date.now();
        const maxAgeMs = maxAge * 24 * 60 * 60 * 1000;

        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            try {
                const item = JSON.parse(localStorage.getItem(key));
                if (item.timestamp && (now - item.timestamp) > maxAgeMs) {
                    localStorage.removeItem(key);
                }
            } catch (e) {
                // ليس JSON، نتجاهل
            }
        }
    }
}

// إنشاء كائن عام لتحسين الأداء
const performanceOptimizer = new PerformanceOptimizer();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = performanceOptimizer;
}
