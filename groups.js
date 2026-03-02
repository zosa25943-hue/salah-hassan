class StudyGroups {
    constructor() {
        this.groups = [];
        console.log('👥 نظام مجموعات الدراسة جاهز');
    }

    /**
     * إنشاء مجموعة دراسة جديدة
     * @param {Object} groupData - بيانات المجموعة
     * @returns {Promise<string>} معرف المجموعة
     */
    async createGroup(groupData) {
        try {
            const group = {
                id: db.generateUUID(),
                name: groupData.name,
                description: groupData.description || '',
                creatorId: groupData.creatorId, // معرف منشئ المجموعة (طالب أو معلم)
                college: groupData.college,
                course: groupData.course,
                isPrivate: groupData.isPrivate || false,
                joinCode: groupData.isPrivate ? this.generateJoinCode() : null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                members: [groupData.creatorId], // الأعضاء (مصفوفة معرفات)
                pendingRequests: [], // طلبات الانضمام (إذا كانت خاصة)
                discussions: [], // المناقشات
                sharedResources: [], // الموارد المشتركة
                events: [], // الأحداث (لقاءات افتراضية)
                settings: {
                    allowPosts: true,
                    allowResources: true,
                    allowEvents: true,
                    ...groupData.settings
                }
            };

            await db.add('study_groups', group);
            await auth.logActivity('create_group', { groupId: group.id, groupName: group.name });
            return group.id;
        } catch (error) {
            console.error('فشل إنشاء المجموعة:', error);
            throw error;
        }
    }

    /**
     * توليد رمز انضمام عشوائي للمجموعات الخاصة
     * @returns {string}
     */
    generateJoinCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    }

    /**
     * انضمام طالب إلى مجموعة
     * @param {string} groupId 
     * @param {string} studentId 
     * @param {string} joinCode - رمز الانضمام إذا كانت المجموعة خاصة
     * @returns {Promise<boolean>}
     */
    async joinGroup(groupId, studentId, joinCode = null) {
        try {
            const group = await db.get('study_groups', groupId);
            if (!group) throw new Error('المجموعة غير موجودة');

            // تحقق إذا كان العضو موجوداً بالفعل
            if (group.members.includes(studentId)) {
                throw new Error('أنت بالفعل عضو في هذه المجموعة');
            }

            // إذا كانت المجموعة خاصة، تحقق من رمز الانضمام
            if (group.isPrivate) {
                if (!joinCode || joinCode !== group.joinCode) {
                    // إضافة إلى طلبات الانضمام بدلاً من الرفض
                    if (!group.pendingRequests.includes(studentId)) {
                        group.pendingRequests.push(studentId);
                        await db.update('study_groups', group);
                        // إشعار منشئ المجموعة
                        await this.notifyGroupCreator(group.creatorId, studentId, groupId);
                    }
                    return false; // لم يتم الانضمام المباشر
                }
            }

            // انضمام مباشر
            group.members.push(studentId);
            group.updatedAt = new Date().toISOString();
            await db.update('study_groups', group);

            // تسجيل النشاط
            await auth.logActivity('join_group', { groupId, studentId });

            // إشعار الأعضاء
            await this.notifyMembers(groupId, studentId, 'انضم عضو جديد');

            return true;
        } catch (error) {
            console.error('فشل الانضمام للمجموعة:', error);
            throw error;
        }
    }

    /**
     * مغادرة عضو مجموعة
     * @param {string} groupId 
     * @param {string} memberId 
     */
    async leaveGroup(groupId, memberId) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');

        group.members = group.members.filter(id => id !== memberId);
        group.updatedAt = new Date().toISOString();

        // إذا كان المغادر هو منشئ المجموعة، ننقل الملكية لأقدم عضو
        if (group.creatorId === memberId && group.members.length > 0) {
            group.creatorId = group.members[0];
        }

        await db.update('study_groups', group);
        await auth.logActivity('leave_group', { groupId, memberId });
    }

    /**
     * الموافقة على طلب انضمام (للمجموعات الخاصة)
     * @param {string} groupId 
     * @param {string} studentId 
     * @param {string} adminId - منشئ المجموعة أو مشرف
     */
    async approveJoinRequest(groupId, studentId, adminId) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');
        if (group.creatorId !== adminId) throw new Error('غير مصرح');

        // إزالة من الطلبات وإضافة للأعضاء
        group.pendingRequests = group.pendingRequests.filter(id => id !== studentId);
        group.members.push(studentId);
        group.updatedAt = new Date().toISOString();
        await db.update('study_groups', group);

        // إشعار الطالب بالموافقة
        await this.notifyMember(studentId, groupId, 'تم قبول طلب انضمامك');
    }

    /**
     * رفض طلب انضمام
     * @param {string} groupId 
     * @param {string} studentId 
     * @param {string} adminId 
     */
    async rejectJoinRequest(groupId, studentId, adminId) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');
        if (group.creatorId !== adminId) throw new Error('غير مصرح');

        group.pendingRequests = group.pendingRequests.filter(id => id !== studentId);
        await db.update('study_groups', group);

        // إشعار الطالب بالرفض (اختياري)
        await this.notifyMember(studentId, groupId, 'تم رفض طلب انضمامك');
    }

    /**
     * إضافة مناقشة جديدة
     * @param {string} groupId 
     * @param {Object} discussion - { authorId, title, content, attachments }
     */
    async addDiscussion(groupId, discussion) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');

        const newDiscussion = {
            id: db.generateUUID(),
            authorId: discussion.authorId,
            title: discussion.title,
            content: discussion.content,
            attachments: discussion.attachments || [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            likes: [],
            replies: []
        };

        group.discussions.push(newDiscussion);
        group.updatedAt = new Date().toISOString();
        await db.update('study_groups', group);

        // إشعار الأعضاء
        await this.notifyMembers(groupId, discussion.authorId, `مناقشة جديدة: ${discussion.title}`);

        return newDiscussion.id;
    }

    /**
     * الرد على مناقشة
     * @param {string} groupId 
     * @param {string} discussionId 
     * @param {Object} reply - { authorId, content }
     */
    async addReply(groupId, discussionId, reply) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');

        const discussion = group.discussions.find(d => d.id === discussionId);
        if (!discussion) throw new Error('المناقشة غير موجودة');

        const newReply = {
            id: db.generateUUID(),
            authorId: reply.authorId,
            content: reply.content,
            createdAt: new Date().toISOString(),
            likes: []
        };

        discussion.replies.push(newReply);
        discussion.updatedAt = new Date().toISOString();
        group.updatedAt = new Date().toISOString();
        await db.update('study_groups', group);

        // إشعار صاحب المناقشة (إذا لم يكن هو نفسه)
        if (discussion.authorId !== reply.authorId) {
            await this.notifyMember(discussion.authorId, groupId, 'هناك رد جديد على مناقشتك');
        }

        return newReply.id;
    }

    /**
     * إعجاب بمناقشة أو رد
     * @param {string} groupId 
     * @param {string} discussionId 
     * @param {string} replyId - اختياري (إذا كان null فالإعجاب على المناقشة)
     * @param {string} userId 
     */
    async toggleLike(groupId, discussionId, replyId, userId) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');

        const discussion = group.discussions.find(d => d.id === discussionId);
        if (!discussion) throw new Error('المناقشة غير موجودة');

        let target;
        if (replyId) {
            target = discussion.replies.find(r => r.id === replyId);
            if (!target) throw new Error('الرد غير موجود');
        } else {
            target = discussion;
        }

        if (!target.likes) target.likes = [];

        const index = target.likes.indexOf(userId);
        if (index === -1) {
            target.likes.push(userId);
        } else {
            target.likes.splice(index, 1);
        }

        group.updatedAt = new Date().toISOString();
        await db.update('study_groups', group);
    }

    /**
     * مشاركة مورد (ملف، رابط) في المجموعة
     * @param {string} groupId 
     * @param {Object} resource - { uploaderId, title, type, url, fileData }
     */
    async shareResource(groupId, resource) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');

        const newResource = {
            id: db.generateUUID(),
            uploaderId: resource.uploaderId,
            title: resource.title,
            type: resource.type, // pdf, video, link, etc.
            url: resource.url || null,
            fileData: resource.fileData || null, // إذا كان ملفاً مرفوعاً
            createdAt: new Date().toISOString(),
            downloads: 0,
            likes: []
        };

        group.sharedResources.push(newResource);
        group.updatedAt = new Date().toISOString();
        await db.update('study_groups', group);

        // إشعار الأعضاء
        await this.notifyMembers(groupId, resource.uploaderId, `مورد جديد: ${resource.title}`);

        return newResource.id;
    }

    /**
     * إنشاء حدث (لقاء) في المجموعة
     * @param {string} groupId 
     * @param {Object} event - { creatorId, title, description, startTime, endTime, meetingLink }
     */
    async createEvent(groupId, event) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');

        const newEvent = {
            id: db.generateUUID(),
            creatorId: event.creatorId,
            title: event.title,
            description: event.description,
            startTime: event.startTime,
            endTime: event.endTime,
            meetingLink: event.meetingLink || null,
            createdAt: new Date().toISOString(),
            attendees: []
        };

        group.events.push(newEvent);
        group.updatedAt = new Date().toISOString();
        await db.update('study_groups', group);

        // إشعار الأعضاء
        await this.notifyMembers(groupId, event.creatorId, `حدث جديد: ${event.title}`);

        return newEvent.id;
    }

    /**
     * تأكيد حضور حدث
     * @param {string} groupId 
     * @param {string} eventId 
     * @param {string} userId 
     */
    async attendEvent(groupId, eventId, userId) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');

        const event = group.events.find(e => e.id === eventId);
        if (!event) throw new Error('الحدث غير موجود');

        if (!event.attendees.includes(userId)) {
            event.attendees.push(userId);
            await db.update('study_groups', group);
        }
    }

    /**
     * إرسال إشعار لجميع أعضاء المجموعة
     * @param {string} groupId 
     * @param {string} exceptUserId - مستثنى (لا ترسل له)
     * @param {string} message 
     */
    async notifyMembers(groupId, exceptUserId, message) {
        const group = await db.get('study_groups', groupId);
        if (!group) return;

        for (const memberId of group.members) {
            if (memberId === exceptUserId) continue;
            if (window.notifications) {
                await notifications.sendToUser(memberId, {
                    title: 'مجموعة دراسة',
                    body: message,
                    icon: 'fa-users',
                    data: { groupId }
                });
            }
        }
    }

    /**
     * إرسال إشعار لعضو معين
     * @param {string} userId 
     * @param {string} groupId 
     * @param {string} message 
     */
    async notifyMember(userId, groupId, message) {
        if (window.notifications) {
            await notifications.sendToUser(userId, {
                title: 'مجموعة دراسة',
                body: message,
                icon: 'fa-users',
                data: { groupId }
            });
        }
    }

    /**
     * إرسال إشعار لمنشئ المجموعة بوجود طلب انضمام
     * @param {string} creatorId 
     * @param {string} studentId 
     * @param {string} groupId 
     */
    async notifyGroupCreator(creatorId, studentId, groupId) {
        const student = await db.get('students', studentId);
        const group = await db.get('study_groups', groupId);
        if (student && group) {
            await this.notifyMember(creatorId, groupId, `طلب انضمام جديد من ${student.name} إلى مجموعة ${group.name}`);
        }
    }

    /**
     * الحصول على مجموعات الطالب
     * @param {string} studentId 
     * @returns {Promise<Array>}
     */
    async getStudentGroups(studentId) {
        const allGroups = await db.getAll('study_groups');
        return allGroups.filter(g => g.members.includes(studentId));
    }

    /**
     * الحصول على المجموعات المتاحة للانضمام (العامة)
     * @param {Object} filters - { college, course }
     * @returns {Promise<Array>}
     */
    async getAvailableGroups(filters = {}) {
        let groups = await db.getAll('study_groups');
        groups = groups.filter(g => !g.isPrivate); // فقط العامة

        if (filters.college) {
            groups = groups.filter(g => g.college === filters.college);
        }
        if (filters.course) {
            groups = groups.filter(g => g.course === filters.course);
        }

        return groups.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    /**
     * البحث في مجموعات
     * @param {string} query 
     * @returns {Promise<Array>}
     */
    async searchGroups(query) {
        const allGroups = await db.getAll('study_groups');
        const lowerQuery = query.toLowerCase();
        return allGroups.filter(g => 
            g.name.toLowerCase().includes(lowerQuery) || 
            g.description?.toLowerCase().includes(lowerQuery)
        );
    }

    /**
     * حذف مجموعة (للمنشئ أو المشرف)
     * @param {string} groupId 
     * @param {string} userId 
     */
    async deleteGroup(groupId, userId) {
        const group = await db.get('study_groups', groupId);
        if (!group) throw new Error('المجموعة غير موجودة');
        if (group.creatorId !== userId) throw new Error('غير مصرح');

        await db.delete('study_groups', groupId);
        await auth.logActivity('delete_group', { groupId });
    }

    /**
     * تعيين مشرفين إضافيين (حالياً فقط المنشئ)
     * @param {string} groupId 
     * @param {string} userId 
     * @param {Array} newAdmins 
     */
    async addAdmins(groupId, userId, newAdmins) {
        // يمكن توسيعها لاحقاً
        throw new Error('غير مدعوم حالياً');
    }
}

// إنشاء كائن عام لمجموعات الدراسة
const studyGroups = new StudyGroups();

// تصدير للاستخدام في الوحدات الأخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = studyGroups;
}
