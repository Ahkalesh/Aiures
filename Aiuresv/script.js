    // ==========================================
        // إعدادات Firebase
        // ==========================================
         // Import the functions you need from the SDKs you need
//   import { initializeApp } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-app.js";
//   import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-analytics.js";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries

  // Your web app's Firebase configuration
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
    const firebaseConfig = {
    apiKey: "AIzaSyDiIAcqaVJAM65lx-QFZ_BQNP4hHU3Do6s",
    authDomain: "home-ee8dd.firebaseapp.com",
    projectId: "home-ee8dd",
    storageBucket: "home-ee8dd.firebasestorage.app",
    messagingSenderId: "19621238660",
    appId: "1:19621238660:web:8c5681b19815cd2f9fafd1",
    measurementId: "G-BBBJ476KT1"
  };

    firebase.initializeApp(firebaseConfig);
        const db = firebase.firestore();

        // المتغيرات العامة
        let currentUser = null; // actual logged-in user ID or 'admin'
        let currentUserDisplayName = '';
        let currentUserCollege = '';
        let isAdmin = false;
        let allBookings = [];
        let allEmails = [];
        let allHalls = [];
        let allUsers = [];
        
        let currentEditHallId = null; 
        let currentEditBookingId = null;
        let currentEditUserId = null; // لتغيير كلمة المرور

        // ==========================================
        // التهيئة (Init)
        // ==========================================
        async function initApp() {
            await initUsers();
            await initHalls();
            await autoDeleteOldBookings();
            await autoDeleteOldemails();
        }

        function applyUserCollegeSelection(college) {
            const collegeSelect = document.getElementById('collegeSelect');
            if (!college) {
                collegeSelect.value = '';
                collegeSelect.disabled = false;
                return;
            }
            collegeSelect.value = college;
            collegeSelect.disabled = true;
        }

        // تهيئة المستخدمين في قاعدة البيانات
        async function initUsers() {
            const docUser = await db.collection("users").doc("user").get();
            if (!docUser.exists) {
                await db.collection("users").doc("user").set({ user: "user", password: "password", role: "user" });
            }
            const docAdmin = await db.collection("users").doc("admin").get();
            if (!docAdmin.exists) {
                await db.collection("users").doc("admin").set({ user: "admin", password: "password", role: "admin" });
            }
        }

        // ==========================================
        // تهيئة المدرجات
        // ==========================================
        async function initHalls() {
            const snapshot = await db.collection("halls").limit(1).get();
            if (snapshot.empty) {
                const defaultHalls = [];
                for (let name of defaultHalls) await db.collection("halls").add({ name: name });
                console.log("تم تهيئة المدرجات الافتراضية.");
            }
        }
        async function autoDeleteOldBookings() {
            const now = new Date().getTime();
            const twentyFourHoursAgo = now - (24 * 60 * 60 * 1000);

            try {
                // جلب جميع الحجوزات للفحص
                const snapshot = await db.collection("bookings").get();
                const batch = db.batch();
                let deletedCount = 0;

                snapshot.forEach(doc => {
                    const b = doc.data();
                    // دمج التاريخ والوقت لتكوين كائن Date صالح للمقارنة
                    const bookingTime = new Date(`${b.date}T${b.time}`);
                    
                    // إذا كان وقت الحجز أقدم من 24 ساعة مضت
                    if (bookingTime.getTime() < twentyFourHoursAgo) {
                        batch.delete(db.collection("bookings").doc(doc.id));
                        deletedCount++;
                    }
                });

                if (deletedCount > 0) {
                    await batch.commit();
                    console.log(`تم حذف ${deletedCount} حجز تلقائياً لمرور 24 ساعة عليها.`);
                    showToast(`تم تنظيف ${deletedCount} حجز قديم تلقائياً`, 'info');
                }
            } catch (error) {
                console.error("خطأ في الحذف التلقائي:", error);
            }
        }
         async function autoDeleteOldemails() {
            const now = new Date().getTime();
            const twentyFourHoursAgo = now - (24 * 60 * 60 * 1000);

            try {
                // جلب جميع الايميلات للفحص
                const snapshot = await db.collection("emails").get();
                const batch = db.batch();
                let deletedCount = 0;

                snapshot.forEach(doc => {
                    const b = doc.data();
                    // استخدم حقل createdAt (Timestamp) إن وجد، وإلا جرب حقل date/time
                    let emailTimeMs = null;
                    if (b.createdAt && typeof b.createdAt.toDate === 'function') {
                        emailTimeMs = b.createdAt.toDate().getTime();
                    } else if (b.createdAt && b.createdAt.seconds) {
                        emailTimeMs = b.createdAt.seconds * 1000;
                    } else if (b.date && b.time) {
                        emailTimeMs = new Date(`${b.date}T${b.time}`).getTime();
                    }

                    // إذا كان وقت الايميل صالحاً وأقدم من 24 ساعة مضت
                    if (emailTimeMs && emailTimeMs < twentyFourHoursAgo) {
                        batch.delete(db.collection("emails").doc(doc.id));
                        deletedCount++;
                    }
                });

                if (deletedCount > 0) {
                    await batch.commit();
                    console.log(`تم حذف ${deletedCount} ايميلات تلقائياً لمرور 24 ساعة عليها.`);
                    showToast(`تم تنظيف ${deletedCount} ايميلات قديمة تلقائياً`, 'info');
                }
            } catch (error) {
                console.error("خطأ في الحذف التلقائي:", error);
            }
        }

        // ==========================================
        // إدارة الدخول والتبويبات
        // ==========================================
           async function checkSession() {
            if (currentUser) {
                document.getElementById('loginScreen').style.display = 'none';
                document.getElementById('dashboardScreen').style.display = 'block';
                const name = isAdmin ? 'المدير العام' : (currentUserDisplayName || 'المستخدم العام');
                document.getElementById('displayUserName').innerHTML = `<i class="fas fa-${isAdmin?'user-shield':'user'}"></i> ${name}`;
                
                if(isAdmin) {
                    document.getElementById('adminTabBtn').classList.remove('hidden');
                    document.getElementById('adminOnlyPanel').classList.remove('hidden');
                    loadAdminData();
                    loadUsers(); // تحميل قائمة المستخدمين للمدير
                } else {
                    document.getElementById('adminTabBtn').classList.add('hidden');
                    document.getElementById('adminOnlyPanel').classList.add('hidden');
                    applyUserCollegeSelection(currentUserCollege);
                    loadUserBookings();
                }
                loadHalls();
            } else {
                document.getElementById('loginScreen').style.display = 'flex';
                document.getElementById('dashboardScreen').style.display = 'none';
            }
        }

        function switchRole(role) {
            document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
            document.getElementById('userLoginForm').classList.add('hidden');
            document.getElementById('adminLoginForm').classList.add('hidden');
            if (role === 'user') {
                document.getElementById('btnRoleUser').classList.add('active');
                document.getElementById('userLoginForm').classList.remove('hidden');
            } else {
                document.getElementById('btnRoleAdmin').classList.add('active');
                document.getElementById('adminLoginForm').classList.remove('hidden');
            }
        }

        function switchTab(tab) {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));

            // hide all views
            const views = ['view-booking', 'view-mybookings', 'view-admin'];
            views.forEach(id => document.getElementById(id).classList.add('hidden'));

            // permission check for admin tab
            if (tab === 'admin' && !isAdmin) {
                showToast('لا تملك صلاحية الوصول', 'error');
                return;
            }

            // show requested view
            const viewId = tab === 'booking' ? 'view-booking' : (tab === 'mybookings' ? 'view-mybookings' : 'view-admin');
            document.getElementById(viewId).classList.remove('hidden');

            // mark tab button active
            const btn = document.querySelector(`.tab-btn[onclick="switchTab('${tab}')"]`);
            if (btn) btn.classList.add('active');

            // load data for views when needed
            if (tab === 'mybookings') loadUserBookings();
            if (tab === 'admin') loadAdminData();
        }

        async function userLogin() {
            const u = document.getElementById('userid').value;
            const p = document.getElementById('userPassword').value;
            const doc = await db.collection("users").doc(u).get();
            if (doc.exists) {
                const data = doc.data();
                if (data.user === u && data.password === p) {
                    currentUser = u;
                    currentUserDisplayName = data.user || u;
                    currentUserCollege = data.college || '';
                    isAdmin = false;
                    showToast('تم تسجيل الدخول', 'success'); checkSession();
                    switchTab('booking');
                    return;
                }
            }
            showToast('بيانات خاطئة', 'error');
        }

        async function adminLogin() {
            const u = document.getElementById('adminUsername').value;
            const p = document.getElementById('adminPassword').value;
            const doc = await db.collection("users").doc("admin").get();
            if (doc.exists) {
                const data = doc.data();
                if (data.user === u && data.password === p) {
                    currentUser = 'admin';
                    currentUserDisplayName = 'المدير العام';
                    currentUserCollege = '';
                    isAdmin = true;
                    showToast('تم دخول المدير', 'success'); checkSession();
                    switchTab('admin');
                    return;
                }
            }
            showToast('بيانات خاطئة', 'error');
        }

        function logout() { currentUser = null; isAdmin = false; checkSession(); document.getElementById('bookingForm').reset(); }

        // ==========================================
        // إدارة المستخدمين وكلمات المرور (Admin Only)
        // ==========================================
        function loadUsers() {
            if(!isAdmin) return;
            const listContainer = document.getElementById('usersListContainer');
            listContainer.innerHTML = '';

            db.collection("users").onSnapshot(snapshot => {
                allUsers = [];
                listContainer.innerHTML = '';
                
                snapshot.forEach(doc => {
                    const userData = doc.data();
                    userData.id = doc.id; // ID المستند في فايربيس
                    allUsers.push(userData);

                    const item = document.createElement('div');
                    item.className = 'list-item';
                    
                    // التحقق هل هو المدير نفسه
                    const isSelf = (userData.user === 'admin');
                    
                    item.innerHTML = `
                        <div>
                            <strong>${userData.user}</strong>
                            <small style="display:block; color:#777;">${isSelf ? '(أنت - المدير)' : '(مستخدم)'}${userData.college ? ' - ' + userData.college : ''}</small>
                        </div>
                        <button onclick="openChangeUserPassModal('${doc.id}', '${userData.user}')" class="btn btn-warning btn-sm">
                            <i class="fas fa-key"></i> تغيير كلمة المرور
                        </button>
                    `;
                    listContainer.appendChild(item);
                });
            });
        }
        async function addnewuser() {
            const name = document.getElementById('newUserNameInput').value.trim();
            const college = document.getElementById('newUserCollegeSelect').value;
            if(!name) return showToast('أدخل اسم المستخدم', 'error');
            if(!college) return showToast('اختر الكلية', 'error');

            const userRef = db.collection("users").doc(name);
            const doc = await userRef.get();
            if (doc.exists) {
                showToast('اسم المستخدم موجود بالفعل', 'error');
                return;
            }
            await userRef.set({ user: name, password: "Aiu#2026", role: "user", college: college });
            document.getElementById('newUserNameInput').value = '';
            document.getElementById('newUserCollegeSelect').value = '';
            showToast('تمت إضافة المستخدم', 'success');
        }
        function deleteuser() {
            const name = document.getElementById('newUserNameInput').value.trim();
            if(!name) return showToast('أدخل اسم المستخدم', 'error');
            if(name === 'admin') return showToast('لا يمكنك حذف المدير', 'error');
            if (!confirm('حذف المستخدم نهائياً؟')) return;
            db.collection("users").doc(name).delete()
                .then(() => {
                    document.getElementById('newUserNameInput').value = '';
                    showToast('تم الحذف', 'success');
                })
                .catch(err => showToast('خطأ: ' + err.message, 'error'));
        }


        function openChangeUserPassModal(id, username) {
            currentEditUserId = id;
            document.getElementById('userPassModalTitle').innerText = `تغيير كلمة المرور: ${username}`;
            document.getElementById('adminUserNewPass').value = '';
            document.getElementById('adminUserConfirmPass').value = '';
            document.getElementById('changeUserPassModal').style.display = 'flex';
        }

        async function saveAdminUserPassChange() {
            const newPass = document.getElementById('adminUserNewPass').value;
            const confirmPass = document.getElementById('adminUserConfirmPass').value;

            if(!newPass || !confirmPass) return showToast('يرجى ملء جميع الحقول', 'error');
            if(newPass !== confirmPass) return showToast('كلمات المرور غير متطابقة', 'error');

            await db.collection("users").doc(currentEditUserId).update({ password: newPass });
            closeModal('changeUserPassModal');
            showToast('تم تغيير كلمة المرور بنجاح', 'success');
        }

        function logout() { currentUser = null; currentUserDisplayName = ''; currentUserCollege = ''; isAdmin = false; checkSession(); document.getElementById('bookingForm').reset(); applyUserCollegeSelection(''); }

        // ==========================================
        // إدارة المدرجات (Halls Management)
        // ==========================================
        function loadHalls() {
            const select = document.getElementById('hallSelect');
            const editSelect = document.getElementById('newHallForBooking');
            select.innerHTML = '<option value="">-- اختر المدرج --</option>';
            editSelect.innerHTML = '';

            db.collection("halls").onSnapshot(snapshot => {
                allHalls = []; 
                const listContainer = document.getElementById('hallsListContainer');
                if(isAdmin) listContainer.innerHTML = '';
                else listContainer.innerHTML = ''; // Should be hidden anyway

                snapshot.forEach(doc => {
                    const hallData = doc.data();
                    hallData.id = doc.id;
                    allHalls.push(hallData);

                    // تعبئة القوائم
                    const opt = document.createElement('option');
                    opt.value = hallData.name; opt.text = hallData.name;
                    select.appendChild(opt);

                    const optEdit = document.createElement('option');
                    optEdit.value = hallData.name; optEdit.text = hallData.name;
                    editSelect.appendChild(optEdit);

                    // قائمة الإدارة للمدير
                    if(isAdmin) {
                        const item = document.createElement('div');
                        item.className = 'hall-item';
                        item.innerHTML = `
                            <span><i class="fas fa-door-open"></i> ${hallData.name}</span>
                            <div>
                                <button onclick="openEditHallName('${doc.id}', '${hallData.name}')" class="btn btn-warning btn-sm"><i class="fas fa-edit"></i></button>
                                <button onclick="deleteHall('${doc.id}')" class="btn btn-danger btn-sm"><i class="fas fa-trash"></i></button>
                            </div>
                        `;
                        listContainer.appendChild(item);
                    }
                });
            });
        }

        function addNewHall() {
            const name = document.getElementById('newHallNameInput').value;
            if(name) {
                db.collection("halls").add({ name: name });
                document.getElementById('newHallNameInput').value = '';
                showToast('تمت إضافة المدرج', 'success');
            } else showToast('أدخل اسم المدرج', 'error');
        }

        function openEditHallName(id, currentName) {
            currentEditHallId = id;
            document.getElementById('editHallNameInput').value = currentName;
            document.getElementById('editHallNameModal').style.display = 'flex';
        }

        function saveHallNameEdit() {
            const newName = document.getElementById('editHallNameInput').value;
            if(newName && currentEditHallId) {
                db.collection("halls").doc(currentEditHallId).update({ name: newName });
                closeModal('editHallNameModal');
                showToast('تم التعديل', 'success');
            }
        }

        function deleteHall(id) {
            if(confirm('حذف المدرج نهائياً؟')) {
                db.collection("halls").doc(id).delete();
                showToast('تم الحذف', 'success');
            }
        }

        // ==========================================
        // منطق الحجز (Booking)
        // ==========================================
        document.getElementById('bookingForm').addEventListener('submit', async function(e) {
            e.preventDefault();
            const nameInput = document.getElementById('nameInput').value;
            const college = document.getElementById('collegeSelect').value;
            const hallName = document.getElementById('hallSelect').value;
            const date = document.getElementById('date').value;
            const time = document.getElementById('time').value;
            const duration = document.getElementById('duration').value;
            
            const [h, m] = time.split(':').map(Number);
            const endMins = (h * 60 + m) + (duration * 60);
            const endTime = `${String(Math.floor(endMins/60)).padStart(2,'0')}:${String(endMins%60).padStart(2,'0')}`;
              
            // فحص التعارضات
            const conflictRes = await db.collection("bookings")
                .where("hallName", "==", hallName).where("date", "==", date).where("status", "==", "approved").get();
            
            let conflict = false;
            conflictRes.forEach(doc => {
                const b = doc.data();
                if (time < b.endTime && endTime > b.time) conflict = true;
            });

            if (conflict) return showToast('المدرج محجوز في هذا الوقت', 'error');

            const bookingData = {
                userId: isAdmin ? 'admin' : currentUser || 'user',
                userName: isAdmin ? 'المدير العام' : (currentUserDisplayName || nameInput),
                userEmail: isAdmin ? 'admin@univ.edu' : `${currentUser || 'user'}@univ.edu`,
                college: college, // إضافة الكلية
                hallName: hallName,
                date: date,
                time: time,
                // unified timestamp for ordering and indexing
                dateTime: firebase.firestore.Timestamp.fromDate(new Date(`${date}T${time}`)),
                duration: duration,
                endTime: endTime,
                status: 'pending',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };

            await db.collection("bookings").add(bookingData);
            await db.collection("emails").add({
                subject: `طلب حجز: ${hallName}`,
                sender: bookingData.userName,
                body: `الكلية: ${college} | التاريخ: ${date} - ${time}` + ` | المدة: ${duration} ساعة`,
                isRead: false,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            showToast('تم إرسال الطلب', 'success');
            this.reset();
            if(!isAdmin) loadUserBookings();
        });

        // ==========================================
        // البيانات والعرض
        // ==========================================
        function loadUserBookings() {
            // Show all bookings for every logged-in account.
            db.collection("bookings").orderBy("dateTime", "desc").onSnapshot(snapshot => {
                const tbody = document.querySelector('#userBookingsTable tbody');
                tbody.innerHTML = '';
                if(snapshot.empty) { document.getElementById('userEmptyState').style.display = 'block'; return; }
                document.getElementById('userEmptyState').style.display = 'none';
                
                snapshot.forEach(doc => {
                    const b = doc.data();
                    const tr = document.createElement('tr');
                    // إضافة عمود الكلية
                    tr.innerHTML = `
                        <td>${b.userName}</td>
                        <td>${b.college || '-'}</td>
                        <td>${b.hallName}</td>
                        <td>${b.date}</td>
                        <td>${b.time}</td>
                        <td>${b.duration}</td>
                        <td><span class="status-badge status-${b.status}">${b.status}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            });
        }

        function loadAdminData() {
            // Order admin view by unified `dateTime` timestamp
            db.collection("bookings").orderBy("dateTime", "desc").onSnapshot(snap => {
                allBookings = [];
                snap.forEach(doc => allBookings.push({id: doc.id, ...doc.data()}));
                renderAdminTable();
            });

            db.collection("emails").orderBy("createdAt", "desc").onSnapshot(snap => {
                allEmails = [];
                snap.forEach(doc => allEmails.push({id: doc.id, ...doc.data()}));
                renderEmailList();
            });
        }

        function renderAdminTable() {
            const tbody = document.querySelector('#adminTable tbody');
            tbody.innerHTML = '';
            allBookings.forEach(b => {
                const tr = document.createElement('tr');
                let actions = '';
                if(b.status === 'pending') {
                    actions = `
                        <button onclick="updateStatus('${b.id}', 'approved')" class="btn btn-success btn-sm"><i class="fas fa-check"></i></button>
                        <button onclick="updateStatus('${b.id}', 'rejected')" class="btn btn-danger btn-sm"><i class="fas fa-times"></i></button>
                        <button onclick="openEditBookingHall('${b.id}', '${b.hallName}')" class="btn btn-warning btn-sm"><i class="fas fa-edit"></i></button>
                        <button onclick="deleteBooking('${b.id}')" class="btn btn-danger btn-sm"><i class="fas fa-trash"></i></button>
                    `;
                } else {
                    actions = `<span style="color:#aaa; font-size:0.8rem;">تمت</span>`;
                }

                tr.innerHTML = `
                    <td>${b.userName}</td>
                    <td>${b.college || '-'}</td>
                    <td>${b.hallName}</td>
                    <td>${b.date}<br>${b.time}</td>
                    <td>${b.duration}</td>
                    <td><span class="status-badge status-${b.status}">${b.status}</span></td>
                    <td>${actions}</td>
                `;
                tbody.appendChild(tr);
            });
        }

        function renderEmailList() {
            const list = document.getElementById('emailList');
            list.innerHTML = '';
            const unread = allEmails.filter(e => !e.isRead).length;
            if(unread > 0) showToast(`لديك ${unread} رسالة جديدة`, 'info');

            allEmails.forEach(e => {
                const div = document.createElement('div');
                div.style.cssText = `padding:15px; border:1px solid #eee; margin-bottom:10px; border-radius:5px; background:${e.isRead?'white':'#e8f4fd'}; cursor:pointer;`;
                div.innerHTML = `<strong>${e.subject}</strong><br><small>${e.sender} | ${new Date(e.createdAt?.seconds*1000).toLocaleTimeString()}</small>`;
                list.appendChild(div);
            });
        }

        function updateStatus(id, status) {
            db.collection("bookings").doc(id).update({status: status});
            showToast(status === 'approved' ? 'تمت الموافقة' : 'تم الرفض', 'success');
        }

        function deleteBooking(id) {
            if(confirm('حذف الطلب نهائياً؟')) {
                db.collection("bookings").doc(id).delete();
                showToast('تم الحذف', 'info');
            }
        }

        function openEditBookingHall(id, currentHall) {
            currentEditBookingId = id;
            const select = document.getElementById('newHallForBooking');
            select.value = currentHall;
            document.getElementById('editBookingHallModal').style.display = 'flex';
        }

        async function saveBookingHallEdit() {
            const newHall = document.getElementById('newHallForBooking').value;
            const booking = allBookings.find(b => b.id === currentEditBookingId);
            
            const conflictRes = await db.collection("bookings")
                .where("hallName", "==", newHall).where("date", "==", booking.date).where("status", "==", "approved").get();
            
            let conflict = false;
            conflictRes.forEach(doc => {
                if(doc.id !== currentEditBookingId) {
                    const existing = doc.data();
                    if(booking.time < existing.endTime && booking.endTime > booking.time) conflict = true;
                }
            });

            if(conflict) return showToast('المدرج الجديد محجوز في هذا الوقت', 'error');
            await db.collection("bookings").doc(currentEditBookingId).update({ hallName: newHall });
            closeModal('editBookingHallModal');
            showToast('تم تغيير المدرج', 'success');
        }

        function closeModal(id) { document.getElementById(id).style.display = 'none'; }
        function showToast(msg, type) {
            const t = document.createElement('div');
            t.className = 'toast';
            t.style.borderRightColor = type==='error'?'red':type==='success'?'green':'blue';
            t.innerHTML = `<i class="fas ${type==='success'?'fa-check':type==='error'?'fa-times':'fa-info'}"></i> ${msg}`;
            document.getElementById('toast-container').appendChild(t);
            setTimeout(() => t.remove(), 3000);
        }

        document.getElementById('date').min = new Date().toISOString().split("T")[0];
        initApp();