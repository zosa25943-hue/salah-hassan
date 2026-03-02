class ResourceManager {
    constructor() {
        this.resources = [];
        console.log('📚 مدير الموارد التعليمية جاهز');
    }

    /**
     * إضافة مورد جديد (ملف أو رابط)
     * @param {Object} resourceData - بيانات المورد
     * @returns {Promise<string>} معرف المورد
     */
    async addResource(resourceData) {
        try {
            // معالجة الملف إذا كان موجوداً
            let fileData = null;
            if (resourceData.file) {
                fileData = await this.processFile(resourceData.file);
            }

            const resource = {
                id: db.generateUUID(),
                title: resourceData.title,
                description: resourceData.description || '',
                type: resourceData.type, // pdf, video, image, link, etc.
                category: resourceData.category || 'general',
                college: resourceData.college || null,
                course: resourceData.course || null,
                tags: resourceData.tags || [],
                uploaderId: resourceData.uploaderId,
                uploaderName: resourceData.uploaderName,
                fileData: fileData,
                url: resourceData.url || null,
                thumbnail: resourceData.thumbnail || null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                downloads: 0,
                likes: 0,
                likedBy: [],
                views: 0,
                comments: [],
                status: 'published' // published, draft, archived
            };

            await db.add('resources', resource);
            await auth.logActivity('add_resource', { resourceId: resource.id, title: resource.title });

            return resource.id;
        } catch (error) {
            console.error('فشل إضافة المورد:', error);
            throw error;
        }
    }

    /**
     * معالجة ملف وتحويله إلى Base64
     * @param {File} file 
     * @returns {Promise<Object>}
     */
    processFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                resolve({
                    name: file.name,
                    type: file.type,
                    size: file.size,
                    data: e.target.result.split(',')[1] // base64 بدون الرأس
                });
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * الحصول على الموارد مع فلترة
     * @param {Object} filters - { college, course, type, category, search }
     * @param {Object} pagination - { page, limit }
     * @returns {Promise<Object>} { items, total }
     */
    async getResources(filters = {}, pagination = { page: 1, limit: 20 }) {
        let resources = await db.getAll('resources');
        
        // تطبيق الفلاتر
        if (filters.college) {
            resources = resources.filter(r => r.college === filters.college);
        }
        if (filters.course) {
            resources = resources.filter(r => r.course === filters.course);
        }
        if (filters.type) {
            resources = resources.filter(r => r.type === filters.type);
        }
        if (filters.category) {
            resources = resources.filter(r => r.category === filters.category);
        }
        if (filters.status) {
            resources = resources.filter(r => r.status === filters.status);
        }
        if (filters.search) {
            const searchLower = filters.search.toLowerCase();
            resources = resources.filter(r => 
                r.title.toLowerCase().includes(searchLower) || 
                r.description.toLowerCase().includes(searchLower) ||
                r.tags.some(tag => tag.toLowerCase().includes(searchLower))
            );
        }

        // ترتيب: الأحدث أولاً
        resources.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        // تطبيق الصفحات
        const total = resources.length;
        const start = (pagination.page - 1) * pagination.limit;
        const items = resources.slice(start, start + pagination.limit);

        return { items, total };
    }

    /**
     * الحصول على مورد بواسطة المعرف
     * @param {string} resourceId 
     * @returns {Promise<Object>}
     */
    async getResource(resourceId) {
        const resource = await db.get('resources', resourceId);
        if (resource) {
            // زيادة عدد المشاهدات
            resource.views = (resource.views || 0) + 1;
            await db.update('resources', resource);
        }
        return resource;
    }

    /**
     * تحديث بيانات مورد
     * @param {string} resourceId 
     * @param {Object} updates 
     * @returns {Promise<Object>}
     */
    async updateResource(resourceId, updates) {
        try {
            const resource = await db.get('resources', resourceId);
            if (!resource) throw new Error('المورد غير موجود');

            // إذا كان هناك ملف جديد، نعالجه
            if (updates.file) {
                updates.fileData = await this.processFile(updates.file);
                delete updates.file;
            }

            Object.assign(resource, updates, { updatedAt: new Date().toISOString() });
            await db.update('resources', resource);
            await auth.logActivity('update_resource', { resourceId });

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * حذف مورد
     * @param {string} resourceId 
     * @param {boolean} permanent 
     * @returns {Promise<Object>}
     */
    async deleteResource(resourceId, permanent = false) {
        try {
            const resource = await db.get('resources', resourceId);
            if (!resource) throw new Error('المورد غير موجود');

            if (permanent) {
                await db.delete('resources', resourceId);
            } else {
                resource.status = 'archived';
                resource.updatedAt = new Date().toISOString();
                await db.update('resources', resource);
            }

            await auth.logActivity('delete_resource', { resourceId, permanent });
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * تحميل مورد (زيادة عداد التحميلات)
     * @param {string} resourceId 
     * @returns {Promise<Object>} بيانات المورد أو رابط التحميل
     */
    async downloadResource(resourceId) {
        const resource = await db.get('resources', resourceId);
        if (!resource) throw new Error('المورد غير موجود');

        // زيادة عداد التحميلات
        resource.downloads = (resource.downloads || 0) + 1;
        await db.update('resources', resource);

        // إذا كان رابطاً خارجياً
        if (resource.url) {
            window.open(resource.url, '_blank');
            return { type: 'url', url: resource.url };
        }

        // إذا كان ملفاً
        if (resource.fileData) {
            const byteCharacters = atob(resource.fileData.data);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: resource.fileData.type });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = resource.fileData.name;
            a.click();
            URL.revokeObjectURL(url);
            return { type: 'file', name: resource.fileData.name };
        }

        throw new Error('لا توجد بيانات للتحميل');
    }

    /**
     * إعجاب بمورد
     * @param {string} resourceId 
     * @param {string} userId 
     */
    async likeResource(resourceId, userId) {
        const resource = await db.get('resources', resourceId);
        if (!resource) throw new Error('المورد غير موجود');

        if (!resource.likedBy) resource.likedBy = [];
        const index = resource.likedBy.indexOf(userId);
        
        if (index === -1) {
            // إضافة إعجاب
            resource.likedBy.push(userId);
            resource.likes = (resource.likes || 0) + 1;
        } else {
            // إزالة إعجاب
            resource.likedBy.splice(index, 1);
            resource.likes = Math.max(0, (resource.likes || 0) - 1);
        }

        await db.update('resources', resource);
        return { likes: resource.likes, liked: index === -1 };
    }

    /**
     * إضافة تعليق على مورد
     * @param {string} resourceId 
     * @param {Object} comment - { userId, userName, content }
     * @returns {Promise<Object>}
     */
    async addComment(resourceId, comment) {
        const resource = await db.get('resources', resourceId);
        if (!resource) throw new Error('المورد غير موجود');

        const newComment = {
            id: db.generateUUID(),
            userId: comment.userId,
            userName: comment.userName,
            content: comment.content,
            createdAt: new Date().toISOString(),
            likes: 0,
            likedBy: []
        };

        if (!resource.comments) resource.comments = [];
        resource.comments.push(newComment);
        await db.update('resources', resource);

        // إشعار صاحب المورد (إذا لم يكن هو نفسه)
        if (resource.uploaderId !== comment.userId && window.notifications) {
            await notifications.sendToUser(resource.uploaderId, {
                title: 'تعليق جديد',
                body: `علق ${comment.userName} على موردك "${resource.title}"`,
                icon: 'fa-comment',
                data: { resourceId }
            });
        }

        return newComment;
    }

    /**
     * حذف تعليق
     * @param {string} resourceId 
     * @param {string} commentId 
     * @param {string} userId - للتحقق من الصلاحية
     */
    async deleteComment(resourceId, commentId, userId) {
        const resource = await db.get('resources', resourceId);
        if (!resource) throw new Error('المورد غير موجود');

        const commentIndex = resource.comments?.findIndex(c => c.id === commentId);
        if (commentIndex === -1 || commentIndex === undefined) throw new Error('التعليق غير موجود');

        const comment = resource.comments[commentIndex];
        // التحقق: فقط صاحب التعليق أو صاحب المورد أو مشرف يمكنه الحذف
        if (comment.userId !== userId && resource.uploaderId !== userId) {
            throw new Error('غير مصرح لك بحذف هذا التعليق');
        }

        resource.comments.splice(commentIndex, 1);
        await db.update('resources', resource);
    }

    /**
     * الحصول على إحصائيات الموارد (للمشرف)
     * @returns {Promise<Object>}
     */
    async getStats() {
        const resources = await db.getAll('resources');
        const total = resources.length;
        const byType = {};
        const byCollege = {};
        let totalDownloads = 0;
        let totalLikes = 0;
        let totalViews = 0;

        resources.forEach(r => {
            // حسب النوع
            byType[r.type] = (byType[r.type] || 0) + 1;
            // حسب الكلية
            if (r.college) {
                byCollege[r.college] = (byCollege[r.college] || 0) + 1;
            }
            totalDownloads += r.downloads || 0;
            totalLikes += r.likes || 0;
            totalViews += r.views || 0;
        });

        return {
            total,
            byType,
            byCollege,
            totalDownloads,
            totalLikes,
            totalViews,
            lastUpdate: new Date().toISOString()
        };
    }

    /**
     * البحث المتقدم في الموارد
     * @param {string} query 
     * @returns {Promise<Array>}
     */
    async search(query) {
        const resources = await db.getAll('resources');
        const lowerQuery = query.toLowerCase();
        return resources.filter(r => 
            r.title.toLowerCase().includes(lowerQuery) ||
            r.description.toLowerCase().includes(lowerQuery) ||
            r.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
        ).slice(0, 20);
    }

    /**
     * الحصول على الموارد الأكثر تحميلاً
     * @param {number} limit 
     * @returns {Promise<Array>}
     */
    async getTopDownloaded(limit = 10) {
        const resources = await db.getAll('resources');
        return resources
            .sort((a, b) => (b.downloads || 0) - (a.downloads || 0))
            .slice(0, limit);
    }

    /**
     * الحصول على الموارد الأكثر إعجاباً
     * @param {number} limit 
     * @returns {Promise<Array>}
     */
    async getTopLiked(limit = 10) {
        const resources = await db.getAll('resources');
        return resources
            .sort((a, b) => (b.likes || 0) - (a.likes || 0))
            .slice(0, limit);
    }

    /**
     * الحصول على أحدث الموارد
     * @param {number} limit 
     * @returns {Promise<Array>}
     */
    async getRecent(limit = 10) {
        const resources = await db.getAll('resources');
        return resources
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, limit);
    }

    /**
     * اقتراح موارد مشابهة بناءً على علامات التصنيف
     * @param {string} resourceId 
     * @param {number} limit 
     * @returns {Promise<Array>}
     */
    async getSimilar(resourceId, limit = 5) {
        const resource = await db.get('resources', resourceId);
        if (!resource) return [];

        const resources = await db.getAll('resources');
        const similar = resources.filter(r => 
            r.id !== resourceId &&
            r.status === 'published' &&
            (
                r.college === resource.college ||
                r.course === resource.course ||
                r.tags.some(tag => resource.tags.includes(tag))
            )
        );

        // ترتيب حسب عدد التطابقات
        similar.sort((a, b) => {
            const scoreA = this.similarityScore(a, resource);
            const scoreB = this.similarityScore(b, resource);
            return scoreB - scoreA;
        });

        return similar.slice(0, limit);
    }

    /**
     * حساب درجة التشابه بين موردين
     * @param {Object} a 
     * @param {Object} b 
     * @returns {number}
     */
    similarityScore(a, b) {
        let score = 0;
        if (a.college === b.college) score += 2;
        if (a.course === b.course) score += 3;
        if (a.type === b.type) score += 1;
        const commonTags = a.tags.filter(tag => b.tags.includes(tag)).length;
        score += commonTags;
        return score;
    }

    /**
     * تصدير جميع الموارد إلى CSV (للمشرف)
     * @returns {Promise<string>}
     */
    async exportToCSV() {
        const resources = await db.getAll('resources');
        const headers = ['العنوان', 'النوع', 'التصنيف', 'الكلية', 'الدورة', 'تاريخ الرفع', 'التحميلات', 'الإعجابات', 'المشاهدات'];
        let csv = headers.join(',') + '\n';

        resources.forEach(r => {
            const row = [
                `"${r.title}"`,
                r.type,
                r.category,
                r.college || '',
                r.course || '',
                new Date(r.createdAt).toLocaleDateString('ar-EG'),
                r.downloads || 0,
                r.likes || 0,
                r.views || 0
            ];
            csv += row.join(',') + '\n';
        });

        return csv;
    }
}

// إنشاء كائن عام لإدارة الموارد
const resources = new ResourceManager();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = resources;
}
